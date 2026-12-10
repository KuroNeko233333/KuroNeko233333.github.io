// Safe Dice Evaluator, Inline Roll Banner, and Entity Hover Previews
import {renderEntityCard} from "./card-renderer.js?v=9704384460ab";
import {getManifestSync, ensureClassesLookup} from "./data-client.js?v=9704384460ab";
import {uniStore} from "./uni-store.js?v=9704384460ab";

const byId = id => document.getElementById(id);

// Only accepts numbers, dice (`d`, `d%`), arithmetic operators, parentheses, and math functions.
export function evaluateRoll(expression) {
  const compact = String(expression || "")
    .toLowerCase()
    .replace(/\s+(piercing|slashing|bludgeoning|necrotic|radiant|fire|cold|lightning|thunder|acid|poison|psychic|force|穿刺|挥砍|钝击|黯蚀|光耀|火焰|寒冷|闪电|雷鸣|强酸|毒素|心灵|力场)(?=\s|$)/g, "")
    .replace(/\s+x\s+|×/g, "*")
    .replace(/÷/g, "/")
    .replace(/\s+/g, "");
  const tokens = compact.match(/(?:\d+(?:\.\d+)?)|floor|ceil|round|max|min|abs|[d()+*/^%,+-]/g) || [];
  if (!tokens.length || tokens.length > 256 || tokens.join("") !== compact) {
    throw new Error("此骰式需要额外参数");
  }
  let cursor = 0;
  let budget = 10000;
  const details = [];

  function number() {
    const token = tokens[cursor++];
    if (!/^\d+(\.\d+)?$/.test(token)) throw new Error("骰式中的数值无效");
    return Number(token);
  }

  function dice(n) {
    cursor++;
    const sides = tokens[cursor] === "%" ? (cursor++, 100) : number();
    if (!Number.isSafeInteger(n) || !Number.isSafeInteger(sides) || n < 0 || n > budget || sides < 0 || sides > 1e7) {
      throw new Error("骰数或面数超出范围");
    }
    budget -= n;
    const rolls = Array.from({length: n}, () => (sides === 0 ? 0 : 1 + Math.floor(Math.random() * sides)));
    details.push(`${n}d${sides} [${rolls.slice(0, 16).join(", ")}${n > 16 ? "…" : ""}]`);
    return rolls.reduce((sum, v) => sum + v, 0);
  }

  function close() {
    if (tokens[cursor++] !== ")") throw new Error("骰式缺少右括号");
  }

  function atom() {
    const t = tokens[cursor];
    if (t === "+" || t === "-") {
      cursor++;
      return (t === "-" ? -1 : 1) * atom();
    }
    if (t === "d") return dice(1);
    if (t === "(") {
      cursor++;
      const n = sum();
      close();
      return tokens[cursor] === "d" ? dice(n) : n;
    }
    if (["floor", "ceil", "round", "abs", "max", "min"].includes(t)) {
      cursor++;
      if (tokens[cursor++] !== "(") throw new Error("骰式缺少左括号");
      const args = [sum()];
      while (tokens[cursor] === ",") {
        cursor++;
        args.push(sum());
      }
      close();
      return Math[t](...args);
    }
    const n = number();
    return tokens[cursor] === "d" ? dice(n) : n;
  }

  function power() {
    const x = atom();
    if (tokens[cursor] !== "^") return x;
    cursor++;
    return x ** power();
  }

  function product() {
    let x = power();
    while (["*", "/", "%"].includes(tokens[cursor])) {
      const op = tokens[cursor++];
      const y = power();
      x = op === "*" ? x * y : op === "/" ? x / y : x % y;
    }
    return x;
  }

  function sum() {
    let x = product();
    while (["+", "-"].includes(tokens[cursor])) {
      const op = tokens[cursor++];
      const y = product();
      x += op === "+" ? y : -y;
    }
    return x;
  }

  const total = sum();
  if (cursor !== tokens.length || !Number.isFinite(total)) {
    throw new Error("无法计算这一骰式");
  }
  return {total, details};
}

function chooseOption(label, options) {
  if (options.length < 2) return options[0];
  const raw = window.prompt(`${label}\n${options.map((v, i) => `${i + 1}. ${v}`).join("\n")}`, "1");
  if (raw === null) return null;
  const value = options[Number(raw) - 1];
  if (!value) throw new Error("没有选择有效的骰式");
  return value;
}

function executeElementRoll(el) {
  const output = byId("roll-result");
  if (!output) return;
  try {
    const entry = JSON.parse(el.dataset.rollEntry || "{}");
    const alternatives = String(el.dataset.roll || "")
      .split(";")
      .map(s => s.trim())
      .filter(Boolean);
    let expr = chooseOption("选择骰式", alternatives);
    if (expr == null) return;
    if (entry.prompt?.options) {
      const k = chooseOption(entry.prompt.entry || "选择等级", Object.keys(entry.prompt.options));
      if (k == null) return;
      if (entry.prompt.options[k]) expr += "+" + entry.prompt.options[k];
    }
    if (expr === "average") throw new Error("原资料只给出平均值，缺少可掷的骰式");

    let cancelled = false;
    expr = expr.replace(/@pb\b|@srd5e\.userchar\.pb|@classes\.[a-z]+\.levels/gi, token => {
      const isPb = token.toLowerCase().endsWith("pb");
      const label = isPb ? "熟练加值" : "职业等级";
      const v = window.prompt(`角色的${label}`, isPb ? "2" : "1");
      if (v == null) {
        cancelled = true;
        return "0";
      }
      if (!/^-?\d+$/.test(v.trim())) throw new Error(`请输入有效的${label}`);
      return String(Number(v));
    });
    expr = expr.replace(/#\$prompt_number(?::([^$]*))?\$#/gi, (_, metadata = "") => {
      const opts = Object.fromEntries(
        metadata
          .split(",")
          .filter(Boolean)
          .map(s => s.trim().split("="))
      );
      const v = window.prompt(opts.title || "请输入数值", opts.default || "0");
      if (v == null) {
        cancelled = true;
        return "0";
      }
      if (v.trim() === "" || !Number.isFinite(+v) || +v < Number(opts.min ?? -Infinity) || +v > Number(opts.max ?? Infinity)) {
        throw new Error("数值超出骰式范围");
      }
      return `(${Number(v)})`;
    });
    if (cancelled) return;

    const {total, details} = evaluateRoll(expr);
    let result = `${expr} = ${total}`;
    if (details.length) result += `　${details.join("，")}`;

    const cells = el.closest("th")?.closest("table")?.querySelectorAll("td[data-roll-min]") || [];
    for (const cell of cells) {
      for (const r of cell.parentElement.parentElement.querySelectorAll("tr.is-rolled")) {
        r.classList.remove("is-rolled");
      }
      break;
    }
    for (const cell of cells) {
      if (+cell.dataset.rollMin <= total && total <= +cell.dataset.rollMax) {
        cell.parentElement?.classList.add("is-rolled");
        const rowText = [...(cell.parentElement?.cells || [])]
          .filter(c => c !== cell)
          .map(c => c.textContent.trim())
          .filter(Boolean)
          .join(" · ");
        if (rowText) result += `　${rowText}`;
        break;
      }
    }
    output.textContent = result;
    document.dispatchEvent(new CustomEvent("catalog-roll", {detail: result}));
  } catch (err) {
    output.textContent = `${el.dataset.roll} · ${err.message}`;
  }
  const close = document.createElement("button");
  close.type = "button";
  close.textContent = "关闭";
  close.onclick = () => {
    output.hidden = true;
  };
  output.append(close);
  output.hidden = false;
}

export function attachInteractions(getPreview) {
  const panel = byId("preview");
  if (!panel) return;
  let serial = 0;
  let timer = null;
  let closeTimer = null;
  let anchor = null;

  function hide() {
    clearTimeout(timer);
    clearTimeout(closeTimer);
    serial++;
    anchor = null;
    panel.hidden = true;
    panel.replaceChildren();
  }

  function place() {
    if (!anchor) return;
    const a = anchor.getBoundingClientRect();
    const p = panel.getBoundingClientRect();
    const left =
      a.right + p.width + 12 < innerWidth
        ? a.right + 8
        : Math.max(4, Math.min(innerWidth - p.width - 4, a.left));
    const top = Math.max(4, Math.min(innerHeight - p.height - 4, a.bottom + 5));
    panel.style.left = `${left}px`;
    panel.style.top = `${top}px`;
  }

  function targetOf(el) {
    if (!(el instanceof Element)) return null;
    const node = el.closest("[data-hover-html], [data-entity-id], [data-hover-page], .rows a");
    if (!node || panel.contains(node)) return null;
    // Avoid redundantly previewing global-search rows or active nav tabs
    if (node.closest("#tabs") || node.classList.contains("result")) return null;
    if (node.dataset.hoverHtml) return {node, html: node.dataset.hoverHtml};
    if (node.dataset.entityId) {
      return {
        node,
        id: node.dataset.entityId,
        page: node.dataset.hoverPage || "",
      };
    }
    if (node.dataset.hoverPage) {
      return {
        node,
        page: node.dataset.hoverPage,
        hash: node.dataset.hoverHash || "",
      };
    }
    return {
      node,
      id: node.dataset.id || "",
      page: (node.dataset.page || "").replace(/\.html$/, ""),
      hash: (node.hash || "").slice(1),
    };
  }

  function show(target) {
    clearTimeout(closeTimer);
    if (target.node === anchor) return;
    hide();
    const ticket = ++serial;
    anchor = target.node;
    timer = setTimeout(async () => {
      try {
        const res = target.html ? {html: target.html} : await getPreview(target);
        if (ticket !== serial || !anchor?.isConnected || !res) {
          if (ticket === serial) hide();
          return;
        }
        const surface = anchor.closest("dialog[open]") || document.body;
        if (panel.parentElement !== surface) surface.append(panel);

        panel.replaceChildren();
        panel.classList.toggle("card-preview", !!res.entity || !!res.cardNode);
        const lang = uniStore.getState().lang;

        if (res.outside) {
          const note = document.createElement("p");
          note.textContent = lang === "en" ? "Out of current scope." : "此条目在当前范围外。";
          panel.append(note);
        }
        if (res.cardNode) {
          panel.append(res.cardNode);
        } else if (res.entity) {
          if (res.entity.kind === "spell") await ensureClassesLookup().catch(() => null);
          if (ticket !== serial || !anchor?.isConnected) return;
          const {table} = renderEntityCard(res.entity, res.page || "", {
            manifest: getManifestSync(),
            preferredLang: lang,
            scopeState: res.scopeState || null,
            preview: true,
          });
          panel.append(table);
        } else if (res.html) {
          const wrap = document.createElement("div");
          wrap.innerHTML = res.html;
          panel.append(wrap);
        } else {
          hide();
          return;
        }
        panel.hidden = false;
        place();
      } catch {
        if (ticket === serial) hide();
      }
    }, 240);
  }

  document.addEventListener("pointerover", e => {
    if (panel.contains(e.target)) {
      clearTimeout(closeTimer);
      return;
    }
    if (e.pointerType === "touch") return;
    const target = targetOf(e.target);
    if (target) show(target);
  });

  document.addEventListener("pointerout", e => {
    if (
      (!anchor?.contains(e.target) && !panel.contains(e.target)) ||
      (e.relatedTarget instanceof Node && (anchor?.contains(e.relatedTarget) || panel.contains(e.relatedTarget)))
    ) {
      return;
    }
    clearTimeout(closeTimer);
    closeTimer = setTimeout(hide, 100);
  });

  document.addEventListener("focusin", e => {
    if (panel.contains(e.target)) return;
    const target = targetOf(e.target);
    if (target && e.target instanceof Element && e.target.matches(":focus-visible")) show(target);
    else hide();
  });

  document.addEventListener("keydown", e => {
    if (e.key === "Escape") {
      hide();
      const rr = byId("roll-result");
      if (rr) rr.hidden = true;
    }
    if (["Enter", " "].includes(e.key) && e.target instanceof Element && e.target.matches("[data-roll]")) {
      e.preventDefault();
      executeElementRoll(e.target);
    }
  });

  document.addEventListener("click", e => {
    const dice = e.target instanceof Element ? e.target.closest("[data-roll]") : null;
    if (dice) {
      e.preventDefault();
      executeElementRoll(dice);
    } else if (!(e.target instanceof Node) || !panel.contains(e.target)) {
      hide();
    }
  });

  for (const event of ["scroll", "resize"]) {
    window.addEventListener(
      event,
      e => {
        if (!(e.target instanceof Node) || !panel.contains(e.target)) hide();
      },
      true
    );
  }
}
