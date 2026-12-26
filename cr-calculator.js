// @ts-check
// CR Calculator (`crcalculator.html`) — Wired to bilingual `5etools-uni` `tools/rules.json`
import {renderInline} from "./ast-renderer.js?v=b2006b253e6b";
import {closestEl} from "./kit/uni-dom.js?v=b2006b253e6b";

/** @typedef {import("../types/uni.js").UniLang} UniLang */
/** @typedef {import("../types/ast.js").InlineAst} InlineAst */
/** @typedef {{_cr: string; xp: number | string; pb: number; ac: number; hpMin: number; hpMax: number; attackBonus: number; dprMin: number; dprMax: number; saveDc: number}} CrTableRow */
/** @typedef {{key: string; name?: string; nameEn?: string; example?: string; exampleAst?: {zh?: InlineAst; en?: InlineAst}; effect?: string; effectAst?: {zh?: InlineAst; en?: InlineAst}; hasNumberParam?: boolean; hp?: string | number; ac?: string | number; dpr?: string | number; attackBonus?: string | number}} CrFeatureSpec */
/** @typedef {{cr: CrTableRow[]; features?: CrFeatureSpec[]}} CrCalculatorData */

/** @type {Record<string, [number, string, string]>} */
const SIZES = {
  Tiny: [4, "微型", "Tiny"],
  Small: [6, "小型", "Small"],
  Medium: [8, "中型", "Medium"],
  Large: [10, "大型", "Large"],
  Huge: [12, "巨型", "Huge"],
  Gargantuan: [20, "超巨型", "Gargantuan"],
};
/** @param {Array<[string | number, string]>} values */
const options = values => values.map(([v, n]) => `<option value="${v}">${n}</option>`).join("");
/**
 * @param {string} id
 * @param {string} label
 * @param {string} input
 */
const field = (id, label, input) => `<label class="cr-field"><span>${label}</span>${input.replace("<@", '<input id="' + id + '"')}</label>`;
/**
 * @param {string} id
 * @param {string} label
 * @param {number} value
 */
const number = (id, label, value) => field(id, label, '<@ type="number" value="' + value + '">');
/**
 * @param {string} id
 * @param {string} label
 */
const check = (id, label) => field(id, label, '<@ type="checkbox">');
/**
 * @param {string} id
 * @param {string} label
 * @param {Array<[string | number, string]>} values
 */
const select = (id, label, values) => field(id, label, `<select id="${id}">${options(values)}</select>`);
const keys = ["expectedcr", "ac", "dpr", "attackbonus", "saveinstead", "size", "hd", "con", "vulnerabilities", "resistances", "flying", "saveprofs"];

/** @param {string} s */
function fraction(s) {
  return String(s).split("/").map(Number).reduce((a, b) => a / b);
}
/** @param {number} value */
function meanCr(value) {
  if (value > 0 && value <= 0.1875) return "1/8";
  if (value > 0.1875 && value <= 0.375) return "1/4";
  if (value === 0.5 || value === 0.5625) return "1/2";
  return String(Math.round(value));
}

/**
 * @param {string | number | null | undefined} expression
 * @param {number} trait
 * @param {number} expected
 * @param {number} hp
 * @param {number} actual
 * @returns {number}
 */
function effect(expression, trait, expected, hp, actual) {
  if (!expression) return 0;
  if (Number.isFinite(+expression)) return +expression;
  switch (expression) {
    case "trait": return trait;
    case "hp": return hp;
    case "hpActual * 0.33": return actual * 0.33;
    case "trait*3": return trait * 3;
    case "Math.floor((expectedCr <= 10) ? hp * 0.25 : 0)": return Math.floor(expected <= 10 ? hp * 0.25 : 0);
    case "((expectedCr >= 0 && expectedCr <= 4) ? 10*trait : ((expectedCr >= 5 && expectedCr <= 10) ? 20*trait : ((expectedCr >= 11) ? 30*trait : 0)))":
      return trait * (expected >= 11 ? 30 : expected >= 5 ? 20 : expected >= 0 ? 10 : 0);
    case "((expectedCr >= 0 && expectedCr <= 4) ? 7 : ((expectedCr >= 5 && expectedCr <= 10) ? 14 : ((expectedCr >= 11 && expectedCr <= 16) ? 21 : ((expectedCr >= 17) ? 28 : 0))))":
      return expected >= 17 ? 28 : expected >= 11 ? 21 : expected >= 5 ? 14 : expected >= 0 ? 7 : 0;
    default:
      return 0;
  }
}

/**
 * @param {{zh?: InlineAst; en?: InlineAst} | null | undefined} astPair
 * @param {string | null | undefined} rawFallback
 * @param {UniLang} lang
 * @returns {Node}
 */
export function renderFeatureAst(astPair, rawFallback, lang) {
  const ast = lang === "en" ? astPair?.en || astPair?.zh : astPair?.zh || astPair?.en;
  if (ast) return renderInline(ast, {lang});
  return document.createTextNode(String(rawFallback || ""));
}

/**
 * @param {HTMLElement} root
 * @param {CrCalculatorData} data
 * @param {UniLang} [lang]
 */
export function showCr(root, data, lang = "zh") {
  /**
   * @param {string} zh
   * @param {string} en
   */
  const L = (zh, en) => (lang === "en" ? en : zh);
  const rows = data.cr;
  const colHeaders =
    lang === "en"
      ? ["CR", "XP", "Prof.<br>Bonus", "Armor<br>Class", "Hit<br>Points", "Attack<br>Bonus", "Damage /<br>Round", "Save<br>DC"]
      : ["CR", "XP", "熟练<br>加值", "护甲<br>等级", "生命值", "攻击<br>加值", "伤害<br>每轮", "豁免<br>DC"];
  const isMobileCr = typeof window !== "undefined" && window.innerWidth <= 760;
  root.innerHTML = `<section class="cr-page"><div class="cr-columns"><div><div id="croutput">${L("等待计算结束...", "Calculating...")}</div><p class="cr-error" role="status" hidden></p><button id="crcalc_reset" type="button">${L("重置", "Reset")}</button><h4>${L("说明", "Instructions")}</h4><ol><li>${L("输入该生物的预期 CR。", "Enter the expected CR of the creature.")}</li><li>${L("填写该生物的 HP、AC 以及其他防御属性。", "Fill in the creature's HP, AC, and other defensive traits.")}</li><li>${L("填写该生物的攻击属性。DPR（每轮平均伤害）代表三个战斗轮的平均。", "Fill in offensive stats. DPR is averaged over three combat rounds.")}</li><li>${L("勾选该生物所拥有的特殊怪物特性。", "Check any special monster traits that apply.")}</li></ol><small>${L("参考<em>《地下城主指南（2014）》</em>怪物创建章节（第 273–283 页）。点击表格行可自动填入基准数值。", "Based on the <em>Dungeon Master's Guide (2014)</em> monster creation rules (pp. 273–283). Click any table row to load baseline values.")}</small><hr>${field("expectedcr", L("预期 CR：", "Expected CR: "), '<@ value="0" size="2">')}</div><details class="cr-ref-details"${isMobileCr ? "" : " open"}><summary class="cr-table-title">${L("各挑战等级的怪物数据", "Monster Statistics by Challenge Rating")}</summary><div class="cr-table-scroll"><table id="msbcr"><thead><tr>${colHeaders.map(t => "<th>" + t + "</th>").join("")}</tr></thead><tbody>${rows.map((r, i) => `<tr data-index="${i}">${[r._cr, r.xp, r.pb, r.ac, r.hpMin + "-" + r.hpMax, r.attackBonus, r.dprMin + "-" + r.dprMax, r.saveDc].map(v => "<td>" + v + "</td>").join("")}</tr>`).join("")}</tbody></table></div></details></div>
  <hr><div class="cr-columns"><div><h4>${L("防御属性", "Defensive Stats")}</h4>${number("hp", L("生命值：", "Hit Points: "), 1)}${number("ac", L("护甲等级：", "Armor Class: "), 13)}</div>
  <div><h4>${L("攻击属性", "Offensive Stats")}</h4>${number("dpr", L("每轮平均伤害(DPR)：", "Damage per Round (DPR): "), 1)}${number("attackbonus", L("攻击加值/豁免DC：", "Attack Bonus / Save DC: "), 3)}${check("saveinstead", L("使用豁免？", "Use Save DC?"))}</div></div>
  <hr><div class="cr-columns"><div>${select("size", L("体型：", "Size: "), Object.entries(SIZES).map(([k, [, zh, en]]) => [k, L(zh, en)]))}${field("hd", L("生命骰：", "Hit Dice: "), '<span><@ type="number" value="1"><span id="hdval">d8</span></span>')}${number("con", L("体质值：", "Constitution: "), 10)}</div><div>${check("vulnerabilities", L("易伤：", "Vulnerabilities: "))}${select("resistances", L("抗性/免疫：", "Resistances / Immunities: "), [[0, L("无", "None")], ["res", L("抗性", "Resistance")], ["imm", L("免疫", "Immunity")]])}${check("flying", L("飞行且可以在远距离造成伤害(限定CR 0~9)：", "Flying & can deal ranged damage (CR 0–9): "))}${select("saveprofs", L("豁免熟练：", "Saving Throw Proficiencies: "), [[0, "0–2"], [2, "3–4"], [4, "5–6"]])}</div></div><hr><section class="cr-features"><h4>${L("怪物特性", "Monster Features")}</h4><div class="cr-trait"><b></b><b>${L("名称", "Name")}</b><b>${L("范例怪物", "Example Monster")}</b><b>${L("特性描述", "Feature Effect")}</b></div><div id="cr-traits"></div></section></section>`;

  /** @param {string} id */
  const $ = id => /** @type {HTMLElement} */ (root.querySelector("#" + id));
  const entries = (data.features || []).map(f => {
    const row = document.createElement(f.hasNumberParam ? "div" : "label");
    row.className = "cr-trait";
    row.innerHTML = '<span><input type="checkbox">' + (f.hasNumberParam ? '<input type="number" min="0" value="0">' : "") + "</span><span></span><span></span><span></span>";
    const [box, param] = /** @type {NodeListOf<HTMLInputElement>} */ (row.querySelectorAll("input"));
    const nm = (lang === "en" ? f.nameEn || f.name : f.name || f.nameEn) || "";
    if (f.hasNumberParam) {
      const lbl = document.createElement("label");
      lbl.className = "cr-trait-name-lbl";
      lbl.textContent = nm;
      lbl.onclick = () => box.click();
      row.children[1].replaceChildren(lbl);
      param?.setAttribute("aria-label", nm);
    } else {
      row.children[1].textContent = nm;
    }
    row.children[2].replaceChildren(renderFeatureAst(f.exampleAst, f.example, lang));
    row.children[3].replaceChildren(renderFeatureAst(f.effectAst, f.effect, lang));
    const formula = [["HP", f.hp], ["AC", f.ac], ["DPR", f.dpr], ["AB", f.attackBonus]].filter(x => x[1]).map(x => x.join(": ")).join(", ");
    row.title = formula;
    if (formula) {
      const hint = document.createElement("small");
      hint.className = "cr-trait-formula";
      hint.textContent = ` (${formula})`;
      row.children[3].append(hint);
    }
    $("cr-traits").append(row);
    return {box, param, f};
  });

  /** @type {Record<string, HTMLInputElement | HTMLSelectElement>} */
  const ctl = Object.fromEntries([...keys, "hp"].map(k => [k, /** @type {HTMLInputElement | HTMLSelectElement} */ ($(k))]));
  ctl.size.value = "Medium";
  /** @param {string} k */
  const value = k => (ctl[k] instanceof HTMLInputElement && ctl[k].type === "checkbox" ? ctl[k].checked : ctl[k].value);
  /** @param {string} k */
  const n = k => parseInt(String(value(k)), 10);
  const mod = () => Math.floor((n("con") - 10) / 2);
  const average = () => (SIZES[String(value("size"))]?.[0] || 8) / 2 + 0.5 + mod();
  const dice = () => Math.round(n("hp") / average()) || 1;

  const [base, ...saved] = location.hash.slice(1).split(/,(?=mf-)/);
  if (base.split(",").length >= 12) {
    base.split(",").slice(0, 12).forEach((v, i) => {
      const el = ctl[keys[i]];
      if (el instanceof HTMLInputElement && el.type === "checkbox") el.checked = v === "true";
      else el.value = v;
    });
    ctl.hp.value = String(Math.floor(n("hd") * average()));
    for (const {box, param, f} of entries) {
      const val = saved.find(x => x.startsWith(f.key + ":"));
      if (val) {
        box.checked = true;
        if (param) param.value = val.slice(f.key.length + 1);
      }
    }
  }

  /** @type {HTMLElement | null} */
  let selectedRow = null;
  function update() {
    const expected = n("expectedcr"), actual = n("hp"), save = Boolean(value("saveinstead"));
    const rowIndex = rows.findIndex(r => r._cr === value("expectedcr"));
    if (selectedRow?.dataset.index !== String(rowIndex)) {
      selectedRow?.removeAttribute("aria-current");
      selectedRow = $("msbcr").querySelector('[data-index="' + rowIndex + '"]');
      selectedRow?.setAttribute("aria-current", "true");
    }
    let hp = actual * (value("vulnerabilities") ? 0.5 : 1),
      ac = n("ac") + n("saveprofs") + (value("flying") ? 2 : 0),
      attack = n("attackbonus"),
      dpr = n("dpr");
    if (expected >= 0 && value("resistances") !== "0") {
      const immune = value("resistances") === "imm";
      hp *= expected <= 4 ? 2 : expected <= 10 ? (immune ? 2 : 1.5) : expected <= 16 ? (immune ? 1.5 : 1.25) : immune ? 1.25 : 1;
    }
    const hash = keys.map(value);
    for (const {box, param, f} of entries) if (box.checked) hash.push(f.key + ":" + (param ? param.value : true));
    const next = "#" + hash.join(",") + (hash.length === 12 ? "," : "");
    if (location.hash !== next) history.replaceState(history.state, "", next);

    for (const {box, param, f} of entries) {
      if (box.checked) {
        const trait = Number(param?.value || 0);
        hp += effect(f.hp, trait, expected, hp, actual);
        ac += Number(f.ac || 0);
        dpr += effect(f.dpr, trait, expected, hp, actual);
        if (!save) attack += Number(f.attackBonus || 0);
      }
    }
    hp = Math.floor(hp);
    dpr = Math.floor(dpr);
    /**
     * @param {number} amount
     * @param {"hpMin" | "dprMin"} min
     * @param {"hpMax" | "dprMax"} max
     * @param {"ac" | "saveDc" | "attackBonus"} stat
     * @param {number} v
     * @param {number} cap
     * @returns {string}
     */
    function rating(amount, min, max, stat, v, cap) {
      const i = rows.findLastIndex(r => Math.min(cap, amount) >= r[min] && Math.min(cap, amount) <= r[max]);
      return i < 0 ? "0" : rows[Math.min(rows.length - 1, Math.max(0, i - Math.trunc((rows[i][stat] - v) / 2)))]?._cr || "0";
    }
    const def = rating(hp, "hpMin", "hpMax", "ac", ac, 850),
      off = rating(dpr, "dprMin", "dprMax", save ? "saveDc" : "attackBonus", attack, 320);
    const cr = meanCr((fraction(def) + fraction(off)) / 2),
      r = rows.find(x => x._cr === cr) || rows[0],
      hd = dice(),
      s = SIZES[String(value("size"))]?.[0] || 8;
    $("hdval").textContent = "d" + s;
    $("croutput").innerHTML =
      `<h4>${L("挑战等级 CR", "Challenge Rating")}: ${cr}</h4>` +
      [
        `${L("进攻 CR", "Offensive CR")}: ${off}`,
        `${L("防御 CR", "Defensive CR")}: ${def}`,
        `${L("熟练加值", "Proficiency Bonus")}: +${r.pb}`,
        `${L("有效 HP", "Effective HP")}: ${hp} (${hd}d${s}${mod() < 0 ? "" : "+"}${mod() * hd})`,
        `${L("有效 AC", "Effective AC")}: ${ac}`,
        `${L("每轮平均伤害", "Damage / Round")}: ${dpr}`,
        (save ? L("豁免 DC: ", "Save DC: ") : L("有效攻击加值: +", "Effective Attack Bonus: +")) + attack,
        `${L("经验值", "XP")}: ${r.xp}`,
      ]
        .map(t => "<p>" + t + "</p>")
        .join("");
  }

  /** @param {Event} e */
  function changed(e) {
    const k = e.target instanceof Element ? e.target.id : "";
    if (["size", "con", "hd"].includes(k)) ctl.hp.value = String(Math.floor(n("hd") * average()));
    if (k === "hp") ctl.hd.value = String(dice());
    if (k === "saveinstead") ctl.attackbonus.value = String(n("attackbonus") + (value(k) ? 10 : -10));
    update();
  }
  const panelEl = /** @type {HTMLElement} */ (root.firstElementChild);
  panelEl.oninput = e => { if (e.target instanceof Element && e.target.matches("input:not([type=checkbox])")) changed(e); };
  panelEl.onchange = e => { if (e.target instanceof Element) changed(e); };
  $("msbcr").onclick = e => {
    const row = closestEl(e.target, "[data-index]");
    if (!(row instanceof HTMLElement) || !confirm(L("此操作将重置计算器。你确定吗？", "This will reset the calculator. Continue?"))) return;
    const r = rows[Number(row.dataset.index)];
    if (!r) return;
    for (const [k, v] of Object.entries({
      expectedcr: r._cr, ac: r.ac, hp: (r.hpMin + r.hpMax) / 2, dpr: r.dprMin,
      attackbonus: value("saveinstead") ? r.saveDc : r.attackBonus,
    })) ctl[k].value = String(v);
    ctl.hd.value = String(dice());
    update();
  };
  $("crcalc_reset").onclick = () => {
    if (confirm(L("你确定吗？", "Reset the calculator?"))) {
      history.replaceState(history.state, "", location.pathname + location.search);
      showCr(root, data, lang);
    }
  };
  update();
}
