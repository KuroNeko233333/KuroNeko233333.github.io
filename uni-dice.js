// @ts-check
// Canonical Dice & Pure Arithmetic Expression Evaluator (`5etools-uni`)
// Shared by topbar/inline rollers (`item-interactions.js`), Statgen (`statgen-dice.js`),
// and monster summon/companion roll scaling (`monster-scaler.js`).

/** @typedef {import("../types/uni.js").DiceEvalOptions} DiceEvalOptions */
/** @typedef {import("../types/uni.js").DiceEvalResult} DiceEvalResult */
/** @typedef {import("../types/uni.js").DiceInspectResult} DiceInspectResult */

const DAMAGE_SUFFIX_RE =
  /(?:\s+(?:piercing|slashing|bludgeoning|necrotic|radiant|fire|cold|lightning|thunder|acid|poison|psychic|force)(?:\s+damage)?|\s*(?:穿刺|挥砍|钝击|黯蚀|暗蚀|光耀|火焰|寒冷|闪电|雷鸣|强酸|毒素|心灵|力场)(?:伤害)?)(?=\s|[+＋\-−–—),]|外加|加上?|$)/gi;

export const DICE_ZH_PLUS_RE =
  /(?<=[\d)\sA-Za-z值阶位级害刺砍击蚀耀焰冷电鸣酸素灵场])\s*(?:外加|加上?)\s*(?=[\d(@A-Za-z]|你的|熟练加值|召唤法术|召唤职业|法术)/g;

export const DICE_SPELL_VAR_RE =
  /@?\bsummonspelllevel(?=\b|d(?:\d|%|\())|(?:召唤法术(?:等级|环阶)|法术(?:位)?环阶|法术环位)/gi;
export const DICE_CLASS_VAR_RE =
  /@?\bsummonclasslevel(?=\b|d(?:\d|%|\())|召唤职业等级/gi;
export const DICE_PB_VAR_RE =
  /@?(?:\bpb(?=\b|d(?:\d|%|\())|(?:你的)?熟练加值)/gi;

/**
 * Inspect whether a roll formula references known summon/proficiency variables.
 * @param {string} formula
 * @returns {DiceInspectResult}
 */
export function inspectDiceVariables(formula) {
  const s = String(formula || "");
  return {
    hasPb: new RegExp(DICE_PB_VAR_RE.source, "i").test(s),
    hasSummonSpellLevel: new RegExp(DICE_SPELL_VAR_RE.source, "i").test(s),
    hasSummonClassLevel: new RegExp(DICE_CLASS_VAR_RE.source, "i").test(s),
  };
}

const DICE_MOD_GROUP = "(?:(?:kh|kl|dh|dl|mi|ma)\\d+|(?:ro|r)(?:<=|>=|<|>|=)?-?\\d+)*";
const DICE_TERM_RE = new RegExp(`(?<![a-z])(\\d*)d(%|\\d+)(${DICE_MOD_GROUP})(?![a-z])`, "gi");
const CLOSE_PAREN_DICE_RE = new RegExp(`\\)d(%|\\d+)(${DICE_MOD_GROUP})(?![a-z])`, "i");
const MATH_FN_TAIL_RE = /\b(floor|ceil|round|max|min|abs|sign)\s*$/i;
const MULTI_ARG_FN_TAIL_RE = /\b(max|min)\s*$/i;
const MOD_PART_RE = /(kh|kl|dh|dl|mi|ma)(\d+)|(ro|r)(<=|>=|<|>|=)?(-?\d+)/gi;
const SLOT_TOKEN_RE = /\x00S(\d+)\x00/g;

/**
 * Strip thousands-separator commas (e.g. `10,000`, `1,000`) while preserving
 * argument commas inside `max(...)`/`min(...)`.
 * @param {string} str
 * @returns {string}
 */
function stripThousandsCommas(str) {
  if (!str.includes(",")) return str;
  /** @type {boolean[]} */
  const parenStack = [];
  let out = "";
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (ch === "(") {
      parenStack.push(MULTI_ARG_FN_TAIL_RE.test(str.slice(0, i)));
      out += ch;
    } else if (ch === ")") {
      if (parenStack.length) parenStack.pop();
      out += ch;
    } else if (
      ch === "," &&
      (parenStack.length === 0 || !parenStack[parenStack.length - 1]) &&
      i > 0 &&
      /\d/.test(str[i - 1]) &&
      /^\d{3}(?!\d)/.test(str.slice(i + 1))
    ) {
      continue;
    } else {
      out += ch;
    }
  }
  return out;
}

/**
 * Normalize Unicode math operators (`−`, `–`, `—`, `＋`, `×`, `÷`, `x` multiplication).
 * @param {string} str
 * @returns {string}
 */
function normalizeOperators(str) {
  return stripThousandsCommas(
    String(str ?? "")
      .replace(/（/g, "(")
      .replace(/）/g, ")")
      .replace(/[\u2212\u2013\u2014－]/g, "-")
      .replace(/＋/g, "+")
      .replace(/(?<=[\d)])\s*x\s*(?=[\d(])|\s+x\s+|×/gi, "*")
      .replace(/÷/g, "/")
  );
}

/**
 * @param {string} str
 * @param {number} openIdx
 * @returns {number}
 */
function findMatchingCloseParen(str, openIdx) {
  let depth = 0;
  for (let i = openIdx; i < str.length; i++) {
    if (str[i] === "(") depth++;
    else if (str[i] === ")") {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

/**
 * @param {string} str
 * @param {number} closeIdx
 * @returns {number}
 */
function findMatchingOpenParen(str, closeIdx) {
  let depth = 0;
  for (let i = closeIdx; i >= 0; i--) {
    if (str[i] === ")") depth++;
    else if (str[i] === "(") {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

/**
 * @param {number} val
 * @param {string} op
 * @param {number} target
 * @returns {boolean}
 */
function evalCompare(val, op, target) {
  if (op === "=" || op === "") return val === target;
  if (op === "<") return val < target;
  if (op === "<=") return val <= target;
  if (op === ">") return val > target;
  if (op === ">=") return val >= target;
  return false;
}

/**
 * Pure deterministic recursive-descent arithmetic evaluator (no dice `d`).
 * Supports decimals (`.305`), scientific notation (`1e-3`), `^` and `**`, `* / % + -`,
 * unary `+/-`, parentheses, and `floor`/`ceil`/`round`/`max`/`min`/`abs`/`sign`.
 * @param {string} expression
 * @returns {number}
 */
export function evaluateArithmetic(expression) {
  const compact = normalizeOperators(expression).trim().replace(/\s+/g, "");
  if (!compact) throw new Error("算术表达式为空");
  const tokens =
    compact.match(
      /(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?|floor|ceil|round|max|min|abs|sign|\*\*|[()+*/^%,-]/gi
    ) || [];
  if (!tokens.length || tokens.length > 256 || tokens.join("") !== compact) {
    throw new Error("无法计算这一算术表达式");
  }

  let cur = 0;

  function close() {
    if (tokens[cur++] !== ")") throw new Error("表达式缺少右括号");
  }

  /** @returns {number} */
  function atom() {
    const raw = tokens[cur];
    if (raw === "(") {
      cur++;
      const n = sum();
      close();
      return n;
    }
    const low = raw?.toLowerCase();
    if (low === "floor" || low === "ceil" || low === "round" || low === "abs" || low === "max" || low === "min" || low === "sign") {
      cur++;
      if (tokens[cur++] !== "(") throw new Error("函数调用缺少左括号");
      const args = [sum()];
      while (tokens[cur] === ",") {
        cur++;
        args.push(sum());
      }
      close();
      if (low === "max") return Math.max(...args);
      if (low === "min") return Math.min(...args);
      if (args.length !== 1) throw new Error(`${low}() 仅接受 1 个参数`);
      return Math[low](args[0]);
    }
    const tok = tokens[cur++];
    if (!tok || !/^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(tok)) {
      throw new Error("表达式中的数值无效");
    }
    return Number(tok);
  }

  /** @returns {number} */
  function power() {
    const base = atom();
    if (tokens[cur] !== "^" && tokens[cur] !== "**") return base;
    cur++;
    return base ** unary();
  }

  /** @returns {number} */
  function unary() {
    if (tokens[cur] === "+" || tokens[cur] === "-") {
      const sign = tokens[cur++] === "-" ? -1 : 1;
      return sign * unary();
    }
    return power();
  }

  /** @returns {number} */
  function product() {
    let x = unary();
    while (tokens[cur] === "*" || tokens[cur] === "/" || tokens[cur] === "%") {
      const op = tokens[cur++];
      const y = unary();
      x = op === "*" ? x * y : op === "/" ? x / y : x % y;
    }
    return x;
  }

  /** @returns {number} */
  function sum() {
    let x = product();
    while (tokens[cur] === "+" || tokens[cur] === "-") {
      const op = tokens[cur++];
      const y = product();
      x += op === "+" ? y : -y;
    }
    return x;
  }

  const total = sum();
  if (cur !== tokens.length || !Number.isFinite(total)) {
    throw new Error("无法计算这一表达式");
  }
  return total;
}

/**
 * Roll a single `NdF<mods>` dice term.
 * @param {number} n
 * @param {number} faces
 * @param {string} modStr
 * @param {{remaining: number}} budget
 * @returns {{total: number; detail: string; txt: string}}
 */
function rollSingleTerm(n, faces, modStr, budget) {
  if (!Number.isSafeInteger(n) || !Number.isSafeInteger(faces) || n < 0 || n > budget.remaining || faces < 0 || faces > 1e7) {
    throw new Error("骰数或面数超出范围");
  }
  budget.remaining -= n;
  const mods = [...String(modStr || "").matchAll(MOD_PART_RE)];
  const termTag = `${n}d${faces}${modStr || ""}`;
  const dieRoll = () => (faces === 0 ? 0 : 1 + Math.floor(Math.random() * faces));

  const entries = Array.from({length: n}, () => ({val: dieRoll(), kept: true}));

  for (const m of mods) {
    const kind = m[3]?.toLowerCase();
    if (kind === "ro") {
      const op = m[4] || "=";
      const t = Number(m[5]);
      for (const e of entries) {
        if (evalCompare(e.val, op, t)) e.val = dieRoll();
      }
    } else if (kind === "r") {
      const op = m[4] || "=";
      const t = Number(m[5]);
      for (const e of entries) {
        let guard = 0;
        while (evalCompare(e.val, op, t) && guard++ < 20) {
          e.val = dieRoll();
        }
      }
    }
  }

  for (const m of mods) {
    const kind = m[1]?.toLowerCase();
    if (!kind) continue;
    const count = Number(m[2]);
    if (kind === "mi") {
      for (const e of entries) {
        if (e.val < count) e.val = count;
      }
      continue;
    }
    if (kind === "ma") {
      for (const e of entries) {
        if (e.val > count) e.val = count;
      }
      continue;
    }
    const activeIdx = entries.map((e, idx) => ({e, idx})).filter(x => x.e.kept);
    activeIdx.sort((a, b) => a.e.val - b.e.val);
    /** @type {Set<number> | null} */
    let keepSet = null;
    if (kind === "kh") {
      keepSet = count <= 0 ? new Set() : new Set(activeIdx.slice(Math.max(0, activeIdx.length - count)).map(x => x.idx));
    } else if (kind === "kl") {
      keepSet = new Set(activeIdx.slice(0, Math.max(0, count)).map(x => x.idx));
    } else if (kind === "dl") {
      keepSet = new Set(activeIdx.slice(Math.max(0, count)).map(x => x.idx));
    } else if (kind === "dh") {
      keepSet = new Set(activeIdx.slice(0, Math.max(0, activeIdx.length - Math.max(0, count))).map(x => x.idx));
    }
    if (keepSet) {
      const keep = keepSet;
      entries.forEach((e, idx) => {
        if (e.kept && !keep.has(idx)) e.kept = false;
      });
    }
  }

  let total = 0;
  /** @type {string[]} */
  const txtParts = [];
  for (const e of entries) {
    if (!e.kept) {
      txtParts.push(`(${e.val})`);
      continue;
    }
    total += e.val;
    txtParts.push(String(e.val));
  }

  const shownTxt = txtParts.length > 16 ? `${txtParts.slice(0, 16).join(", ")}…` : txtParts.join(", ");
  return {
    total,
    detail: `${termTag} [${shownTxt}]`,
    txt: `[${txtParts.join(", ")}]`,
  };
}

/**
 * Parse a dice face token (`%` or positive integer string).
 * @param {string} fStr
 * @returns {number}
 */
function parseFaces(fStr) {
  return String(fStr || "") === "%" ? 100 : Number(fStr);
}

/**
 * Full canonical dice + arithmetic evaluator supporting damage-type suffix stripping,
 * variables (`pb`, `summonSpellLevel`, `summonClassLevel`), dynamic `(expr)d(sides)`,
 * and interactive modifiers (`kh`/`kl`/`dh`/`dl`/`mi`/`ma`/`r`/`ro`).
 * @param {string} rawFormula
 * @param {DiceEvalOptions} [options]
 * @returns {DiceEvalResult}
 */
export function evaluateDice(rawFormula, options = {}) {
  const formula = String(rawFormula || "").trim();
  const variables = options.variables || {};
  let expr = normalizeOperators(
    String(rawFormula || "")
      .replace(/\s*\[[^\[\]]+\]/g, "")
      .replace(DAMAGE_SUFFIX_RE, "")
      .replace(/\bplus\b/gi, "+")
      .replace(DICE_ZH_PLUS_RE, "+")
  ).trim();
  if (!expr) throw new Error("此骰式需要额外参数");

  expr = expr
    .replace(new RegExp(DICE_SPELL_VAR_RE.source, "gi"), `(${variables.summonSpellLevel ?? 1})`)
    .replace(new RegExp(DICE_CLASS_VAR_RE.source, "gi"), `(${variables.summonClassLevel ?? 1})`)
    .replace(new RegExp(DICE_PB_VAR_RE.source, "gi"), `(${variables.pb ?? 2})`);

  const budget = {remaining: 10000};
  /** @type {string[]} */
  const details = [];
  /** @type {Array<{arith: string; txt: string}>} */
  const slots = [];

  /**
   * @param {string} arith
   * @param {string} txt
   * @returns {string}
   */
  const allocSlot = (arith, txt) => {
    const id = slots.length;
    slots.push({arith, txt});
    return `\x00S${id}\x00`;
  };

  /**
   * @param {string} tpl
   * @param {"arith" | "txt"} key
   * @returns {string}
   */
  const resolveSlots = (tpl, key) => {
    let out = tpl;
    for (let guard = 0; guard < 16 && out.includes("\x00S"); guard++) {
      out = out.replace(SLOT_TOKEN_RE, (_, id) => slots[Number(id)][key]);
    }
    return out;
  };

  /**
   * @param {string} sub
   * @returns {string}
   */
  const expandToTokens = sub => {
    let cur = sub;

    // 1. Dynamic dice sides `Nd(expr)` / `(expr)d(expr)` -> rewrite `d(expr)` into `d<faces>`
    for (let guard = 0; guard < 32; guard++) {
      const m = /(?<![a-z])d\(/i.exec(cur);
      if (!m) break;
      const openIdx = m.index + 1;
      const closeIdx = findMatchingCloseParen(cur, openIdx);
      if (closeIdx < 0) throw new Error("表达式缺少右括号");
      const sideRaw = cur.slice(openIdx + 1, closeIdx);
      const sideTpl = expandToTokens(sideRaw);
      const faces = evaluateArithmetic(resolveSlots(sideTpl, "arith"));
      if (!Number.isSafeInteger(faces) || faces < 0 || faces > 1e7) {
        throw new Error("骰数或面数超出范围");
      }
      cur = cur.slice(0, m.index) + `d${faces}` + cur.slice(closeIdx + 1);
    }

    // 2. Dynamic dice count `(expr)dF<mods>` or `fn(expr)dF<mods>`
    for (let guard = 0; guard < 32; guard++) {
      const m = CLOSE_PAREN_DICE_RE.exec(cur);
      if (!m) break;
      const closeIdx = m.index;
      const openIdx = findMatchingOpenParen(cur, closeIdx);
      if (openIdx < 0) throw new Error("表达式括号不匹配");
      const prefix = cur.slice(0, openIdx);
      const fnMatch = MATH_FN_TAIL_RE.exec(prefix);
      const startIdx = fnMatch ? openIdx - fnMatch[0].length : openIdx;
      const countRaw = fnMatch ? cur.slice(startIdx, closeIdx + 1) : cur.slice(openIdx + 1, closeIdx);
      const countTpl = expandToTokens(countRaw);
      const n = evaluateArithmetic(resolveSlots(countTpl, "arith"));
      const faces = parseFaces(m[1]);
      const res = rollSingleTerm(n, faces, m[2], budget);
      details.push(res.detail);
      const token = allocSlot(`(${res.total})`, res.txt);
      cur = cur.slice(0, startIdx) + token + cur.slice(closeIdx + m[0].length);
    }

    // 3. Plain `NdF<mods>` terms
    return cur.replace(new RegExp(DICE_TERM_RE.source, "gi"), (_, nStr, fStr, modStr) => {
      const n = nStr === "" ? 1 : Number(nStr);
      const faces = parseFaces(fStr);
      const res = rollSingleTerm(n, faces, modStr, budget);
      details.push(res.detail);
      return allocSlot(`(${res.total})`, res.txt);
    });
  };

  const tpl = expandToTokens(expr);
  const total = evaluateArithmetic(resolveSlots(tpl, "arith"));
  const txt = slots.length ? resolveSlots(tpl, "txt").trim() : String(total);

  return {
    total,
    details,
    txt,
    formula,
  };
}
