// Clean Native Dice Expression Roller for Statgen & DM Screen Dice Roller
// Supports `4d6kh3`, `4d6dl1`, `3d4dh1`, `2d20kl1`, reroll `r1` / `r<=2`, explode `x6`,
// count successes `cs>=4`, math functions (`floor`, `ceil`, `round`, `abs`, `sign`, `avg`, `dmax`, `dmin`),
// and variables (`pb`, `summonSpellLevel`, `summonClassLevel`).

function evalCompare(val, op, target) {
  if (op === "=" || op === "") return val === target;
  if (op === "<") return val < target;
  if (op === "<=") return val <= target;
  if (op === ">") return val > target;
  if (op === ">=") return val >= target;
  return false;
}

function rollSingleTerm(n, faces, modStr, modeFlag = "normal") {
  if (n < 0 || n > 500 || faces < 0 || faces > 100000) throw new Error("Invalid dice bounds");
  if (modeFlag === "avg") {
    const avg = n * ((faces + 1) / 2);
    return {total: avg, txt: `${avg}`, html: `${avg}`, allMax: false, allMin: false};
  }
  const dieRoll = () => {
    if (faces === 0) return 0;
    if (modeFlag === "max") return faces;
    if (modeFlag === "min") return 1;
    return 1 + Math.floor(Math.random() * faces);
  };

  // Parse modifiers (`kh3`, `dl1`, `dh1`, `kl1`, `r<2`, `x6`, `cs>=4`)
  const mods = [...String(modStr || "").matchAll(/(kh|kl|dh|dl)(\d+)|(r|x|cs)(<=|>=|<|>|=)?(\d+)/gi)];
  let entries = Array.from({length: n}, () => ({val: dieRoll(), kept: true, exploded: false}));

  for (const m of mods) {
    if (m[3]?.toLowerCase() === "r") {
      const op = m[4] || "=";
      const t = Number(m[5]);
      for (const e of entries) {
        let guard = 0;
        while (evalCompare(e.val, op, t) && guard++ < 20) {
          e.val = dieRoll();
        }
      }
    } else if (m[3]?.toLowerCase() === "x") {
      const op = m[4] || "=";
      const t = Number(m[5]);
      const next = [];
      for (const e of entries) {
        next.push(e);
        let cur = e.val;
        let guard = 0;
        while (faces > 1 && evalCompare(cur, op, t) && guard++ < 20) {
          cur = dieRoll();
          next.push({val: cur, kept: true, exploded: true});
        }
      }
      entries = next;
    }
  }

  for (const m of mods) {
    const kind = m[1]?.toLowerCase();
    if (!kind) continue;
    const count = Number(m[2]);
    const activeIdx = entries.map((e, idx) => ({e, idx})).filter(x => x.e.kept);
    activeIdx.sort((a, b) => a.e.val - b.e.val);
    let keepSet;
    if (kind === "kh") keepSet = new Set(activeIdx.slice(Math.max(0, activeIdx.length - count)).map(x => x.idx));
    else if (kind === "kl") keepSet = new Set(activeIdx.slice(0, count).map(x => x.idx));
    else if (kind === "dl") keepSet = new Set(activeIdx.slice(count).map(x => x.idx));
    else if (kind === "dh") keepSet = new Set(activeIdx.slice(0, Math.max(0, activeIdx.length - count)).map(x => x.idx));
    if (keepSet) {
      entries.forEach((e, idx) => {
        if (e.kept && !keepSet.has(idx)) e.kept = false;
      });
    }
  }

  const csMod = mods.find(m => m[3]?.toLowerCase() === "cs");
  let total = 0;
  const htmlParts = [];
  const txtParts = [];
  let keptCount = 0;
  let maxHits = 0;
  let minHits = 0;

  for (const e of entries) {
    if (!e.kept) {
      txtParts.push(`(${e.val})`);
      htmlParts.push(`<span class="rll__dropped">${e.val}</span>`);
      continue;
    }
    keptCount++;
    if (e.val === faces) maxHits++;
    if (e.val === 1) minHits++;
    if (csMod) {
      const ok = evalCompare(e.val, csMod[4] || "=", Number(csMod[5]));
      if (ok) total += 1;
      txtParts.push(String(e.val));
      htmlParts.push(ok ? `<span class="rll__success">${e.val}</span>` : String(e.val));
    } else {
      total += e.val;
      txtParts.push(String(e.val));
      const cls = e.exploded ? "rll__exploded" : e.val === faces ? "rll__max--muted" : e.val === 1 ? "rll__min--muted" : "";
      htmlParts.push(cls ? `<span class="${cls}">${e.val}</span>` : String(e.val));
    }
  }

  return {
    total,
    txt: `[${txtParts.join(", ")}]`,
    html: `[${htmlParts.join(", ")}]`,
    allMax: keptCount > 0 && maxHits === keptCount,
    allMin: keptCount > 0 && minHits === keptCount,
  };
}

function evalExpressionOnce(rawFormula, variables = {}) {
  let expr = String(rawFormula || "").trim();
  if (!expr) throw new Error("Empty formula");

  // Substitute variables
  expr = expr
    .replace(/\bsummonspelllevel\b/gi, String(variables.summonSpellLevel ?? 1))
    .replace(/\bsummonclasslevel\b/gi, String(variables.summonClassLevel ?? 1))
    .replace(/\bpb\b/gi, String(variables.pb ?? 2));

  const txtParts = [];
  const htmlParts = [];
  const allMaxFlags = [];
  const allMinFlags = [];

  // Handle wrapper functions `avg(...)`, `dmax(...)`, `dmin(...)`
  const evalInner = (sub, modeFlag = "normal") => {
    // Expand dice terms `NdF<mods>`
    const replaced = sub.replace(/(\d*)d(%|\d+)((?:(?:kh|kl|dh|dl)\d+|(?:r|x|cs)(?:<=|>=|<|>|=)?\d+)*)/gi, (_, nStr, fStr, modStr) => {
      const n = nStr === "" ? 1 : Number(nStr);
      const faces = fStr === "%" ? 100 : Number(fStr);
      const res = rollSingleTerm(n, faces, modStr, modeFlag);
      txtParts.push(res.txt);
      htmlParts.push(res.html);
      allMaxFlags.push(res.allMax);
      allMinFlags.push(res.allMin);
      return `(${res.total})`;
    });
    return replaced;
  };

  expr = expr.replace(/\b(avg|dmax|dmin)\(([^()]+)\)/gi, (_, fn, inner) => {
    const mode = fn.toLowerCase() === "avg" ? "avg" : fn.toLowerCase() === "dmax" ? "max" : "min";
    return `(${evalInner(inner, mode)})`;
  });

  // Dice pools `{a, b}kh1`
  expr = expr.replace(/\{([^{}]+)\}(?:(kh|kl)(\d+))?/gi, (_, listStr, keepOp, keepCnt) => {
    const vals = listStr.split(",").map(s => evalExpressionOnce(s, variables).total);
    vals.sort((a, b) => a - b);
    const k = Number(keepCnt || 1);
    const chosen = keepOp?.toLowerCase() === "kl" ? vals.slice(0, k) : keepOp?.toLowerCase() === "kh" ? vals.slice(-k) : vals;
    const sum = chosen.reduce((a, b) => a + b, 0);
    txtParts.push(`{${vals.join(", ")}}`);
    htmlParts.push(`{${vals.join(", ")}}`);
    return `(${sum})`;
  });

  const arith = evalInner(expr, "normal").replace(/\s+/g, "");
  // Safe recursive-descent arithmetic evaluator
  const tokens = arith.match(/(?:\d+(?:\.\d+)?)|floor|ceil|round|max|min|abs|sign|[()+*/^%,-]/g) || [];
  if (!tokens.length || tokens.join("") !== arith) throw new Error("Invalid dice formula");

  let cur = 0;
  function close() {
    if (tokens[cur++] !== ")") throw new Error("Unbalanced parenthesis");
  }
  function atom() {
    const t = tokens[cur];
    if (t === "+" || t === "-") {
      cur++;
      return (t === "-" ? -1 : 1) * atom();
    }
    if (t === "(") {
      cur++;
      const v = sum();
      close();
      return v;
    }
    if (["floor", "ceil", "round", "abs", "max", "min", "sign"].includes(t)) {
      cur++;
      if (tokens[cur++] !== "(") throw new Error("Expected (");
      const args = [sum()];
      while (tokens[cur] === ",") {
        cur++;
        args.push(sum());
      }
      close();
      return Math[t](...args);
    }
    const num = Number(tokens[cur++]);
    if (!Number.isFinite(num)) throw new Error("Invalid number");
    return num;
  }
  function power() {
    const x = atom();
    if (tokens[cur] !== "^") return x;
    cur++;
    return x ** power();
  }
  function product() {
    let x = power();
    while (["*", "/", "%"].includes(tokens[cur])) {
      const op = tokens[cur++];
      const y = power();
      x = op === "*" ? x * y : op === "/" ? x / y : x % y;
    }
    return x;
  }
  function sum() {
    let x = product();
    while (["+", "-"].includes(tokens[cur])) {
      const op = tokens[cur++];
      const y = product();
      x += op === "+" ? y : -y;
    }
    return x;
  }

  const total = sum();
  if (cur !== tokens.length || !Number.isFinite(total)) throw new Error("Invalid dice formula");

  return {
    total,
    txt: txtParts.join(" + ") || String(total),
    html: htmlParts.join(" + ") || String(total),
    formula: rawFormula.trim(),
    max: allMaxFlags.length > 0 && allMaxFlags.every(Boolean),
    min: allMinFlags.length > 0 && allMinFlags.every(Boolean),
  };
}

export async function roll(_unusedSource, formula, count, _notify, signal, options = {}) {
  if (signal?.aborted) throw signal.reason || new Error("Aborted");
  if (options?.inspect) {
    return {
      hasPb: /\bpb\b/i.test(formula),
      hasSummonSpellLevel: /\bsummonspelllevel\b/i.test(formula),
      hasSummonClassLevel: /\bsummonclasslevel\b/i.test(formula),
    };
  }
  const n = Math.max(1, Math.min(1000, Number(count) || 1));
  const rolls = Array.from({length: n}, () => {
    const r = evalExpressionOnce(formula, options?.variables || {});
    if (!options?.details) return {total: r.total, txt: r.txt};
    return r;
  });
  return options?.ordered ? rolls : rolls.sort((a, b) => b.total - a.total);
}
