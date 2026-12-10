// Pinned DM Screen Dice Roller — Powered by native `statgen-dice.js` & `kv-store.js`
import {btn, dialog, el, input} from "./screen-ui.js?v=9704384460ab";
import {storage} from "./encounter-store.js?v=9704384460ab";
import {roll} from "./statgen-dice.js?v=9704384460ab";

const macroKey = "dmscreen.macros";
const helpLines = [
  ["Keep highest", "4d6kh3"],
  ["Drop lowest", "4d6dl1"],
  ["Drop highest", "3d4dh1"],
  ["Keep lowest", "3d4kl1"],
  ["Reroll equal", "2d4r1"],
  ["Reroll less or equal", "2d4r<=2"],
  ["Explode equal", "2d4x4"],
  ["Count Successes", "4d6cs>=5"],
  ["Dice pools", "{2d8, 1d6}kh1"],
  ["Rounding", "floor(1.5), ceil(1.5), round(1.5)"],
  ["Average / Max / Min", "avg(8d6), dmax(8d6), dmin(8d6)"],
];

function askNumber(title, value) {
  return new Promise(resolve => {
    const {d, body} = dialog(title);
    const field = input(title, value, () => {});
    field.type = "number";
    field.min = 0;
    let result;
    d.addEventListener("close", () => resolve(result), {once: true});
    body.append(
      field,
      btn("确定", () => {
        result = Math.max(0, Math.trunc(Number(field.value) || 0));
        d.close();
      })
    );
    field.onkeydown = e => {
      if (e.key === "Enter") body.lastChild.click();
    };
    field.focus();
  });
}

function appendDiceDetail(target, html) {
  const allowed = new Set(["rll__dropped", "rll__exploded", "rll__success", "rll__max--muted", "rll__min--muted"]);
  const fragment = el("template");
  fragment.innerHTML = html;
  function copy(out, nd) {
    if (nd.nodeType === Node.TEXT_NODE) {
      out.append(nd.data);
      return;
    }
    const span = nd.nodeName === "SPAN" && allowed.has(nd.className) ? el("span", nd.className) : out;
    if (span !== out) out.append(span);
    for (const ch of nd.childNodes) copy(span, ch);
  }
  for (const nd of fragment.content.childNodes) copy(target, nd);
}

let active = false;
export function enableScreenDice() {
  if (active) return;
  active = true;
  const f = document.getElementById("dice-form");
  const field = document.getElementById("dice-input");
  const log = document.getElementById("dice-log");
  const history = [];
  let draft = "";
  let position = 0;
  let queue = Promise.resolve();
  const signal = new AbortController().signal;

  function out(...parts) {
    const p = el("p", "screen-dice-output");
    p.append(...parts);
    log.append(p);
    log.scrollTop = log.scrollHeight;
    return p;
  }

  log.addEventListener("click", event => {
    const code = event.target.closest("code");
    if (code) {
      field.value = code.textContent;
      field.focus();
    }
  });

  const invalid = () => out('Invalid input! Try "/help"');

  function help() {
    const list = el("ul");
    for (const [label, formula] of helpLines) {
      const li = el("li");
      li.append(label + "; ", el("code", "", formula));
      list.append(li);
    }
    out(list);
  }

  async function dice(formula, label, count = 1, target) {
    const notify = msg => out(msg);
    const variables = {};
    const flags = await roll(null, formula, 1, notify, signal, {inspect: true});
    for (const [flag, key, title, val] of [
      ["hasPb", "pb", "输入熟练加值", 2],
      ["hasSummonSpellLevel", "summonSpellLevel", "输入法术环阶", 1],
      ["hasSummonClassLevel", "summonClassLevel", "输入职业等级", 1],
    ]) {
      if (!flags[flag]) continue;
      const num = await askNumber(title, val);
      if (num == null) return;
      variables[key] = num;
    }
    const results = await roll(null, formula, count, notify, signal, {details: true, ordered: true, variables});
    for (const {total, txt, html, formula: expr, max, min} of results) {
      const rollText = el("span", "screen-dice-result" + (max ? " max" : min ? " min" : ""), String(total));
      const expression = el("i", "screen-dice-formula", expr);
      const copyBtn = btn("Copy to Input", () => {
        field.value = expr.replace(/\s+/g, "");
        field.focus();
      }, "\u270f", "screen-dice-copy");
      const targetText = target == null ? "" : total >= target ? ` ≥${target}` : ` <${target}`;
      const result = el("span", "screen-dice-expression");
      const detail = el("span", "screen-dice-detail");
      if (html) appendDiceDetail(detail, html);
      else detail.textContent = txt;
      result.append(...(label ? [label + ": "] : []), rollText, targetText + " ", expression, " ⇒ ", detail);
      const row = out(result, copyBtn);
      row.classList.add("screen-dice-roll");
    }
  }

  async function macro(parts, invoke) {
    const db = await storage();
    const saved = Object.assign(Object.create(null), await db.getItem(macroKey));
    const [mode, name, formula] = parts;
    if (invoke) return saved[name] ? dice(saved[name], name) : out("Macro #" + name + " not found");
    if (mode === "list" && parts.length === 1) {
      for (const [k, v] of Object.entries(saved)) out(el("code", "", "#" + k), " — " + v);
    } else if (mode === "add" && parts.length === 3 && !name.includes("#")) {
      saved[name] = formula;
      await db.setItem(macroKey, {...saved});
      out("Saved macro #" + name);
    } else if (mode === "remove" && parts.length === 2) {
      if (!(name in saved)) return out("Macro #" + name + " not found");
      delete saved[name];
      await db.setItem(macroKey, {...saved});
      out("Removed macro #" + name);
    } else if (mode !== "clear") invalid();
  }

  async function submit(line) {
    if (line.startsWith("#")) return macro(["", line.slice(1)], true);
    if (!line.startsWith("/")) {
      const divider = line.indexOf(":");
      return divider < 0 ? dice(line) : dice(line.slice(divider + 1), line.slice(0, divider).trim());
    }
    out(el("code", "", line));
    const [cmd, ...parts] = line.split(/\s+/);
    if (["/c", "/cls", "/clear"].includes(cmd)) {
      log.replaceChildren();
      return;
    }
    if (cmd === "/h" || cmd === "/help") {
      help();
      return;
    }
    if (cmd === "/macro") return macro(parts, false);
    if (cmd === "/iterroll" && parts.length) {
      const [formula, raw, target] = parts;
      const count = Number(raw ?? 1);
      if (!Number.isFinite(count) || count < 0 || count > 100) return invalid();
      if (count > 0) {
        return dice(formula, null, Math.ceil(count), target != null && Number.isFinite(Number(target)) ? Number(target) : undefined);
      }
      return;
    }
    invalid();
  }

  f.onsubmit = e => {
    e.preventDefault();
    const line = field.value.trim().replace(/\/r(?:oll)? /gi, "").trim();
    if (!line) return;
    history.push(line);
    position = history.length;
    draft = "";
    field.value = "";
    queue = queue.then(() => submit(line)).catch(invalid);
  };
  field.onkeydown = e => {
    if ((e.key !== "ArrowUp" && e.key !== "ArrowDown") || !history.length) return;
    e.preventDefault();
    if (position === history.length) draft = field.value;
    position = Math.max(0, Math.min(history.length, position + (e.key === "ArrowUp" ? -1 : 1)));
    field.value = history[position] ?? draft;
  };
}
