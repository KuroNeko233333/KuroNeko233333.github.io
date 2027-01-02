// @ts-check
// This Is Your Life Generator (`lifegen.html`) — Bilingual L1 AST Background, Class & Trinket Prompts
import {resolveTextSide} from "./data-client.js?v=2e41ee97c5a0";
import {renderInline} from "./ast-renderer.js?v=2e41ee97c5a0";
import {iconSvg} from "./kit/uni-icons.js?v=2e41ee97c5a0";

/** @typedef {import("../types/uni.js").EntityRecord} EntityRecord */
/** @typedef {import("../types/uni.js").InlineAst} InlineAst */
/** @typedef {import("../types/uni.js").UniLang} UniLang */
/** @typedef {{ast: InlineAst} | {none: true} | {raw: string}} LifePromptSlot */

/** @type {Record<string, string>} */
export const LIFE_OTHER_ZH = {
  // Barbarian
  "Personal Totems": "个人图腾",
  "Tattoo": "纹身",
  "Superstitions": "迷信",
  // Bard
  "Defining Work": "代表作",
  "Instrument": "乐器",
  "Embarrassment": "窘事",
  // Cleric
  "Temple": "神殿",
  "Keepsake": "信物",
  "Secret": "秘密",
  // Druid
  "Treasured Item": "珍视之物",
  "Guiding Aspect": "指引之相",
  "Mentor": "导师",
  // Fighter
  "Heraldic Sign": "纹章标志",
  "Instructor": "教官",
  "Signature Style": "招牌风格",
  // Monk
  "Monastery": "修道院",
  "Monastic Icon": "修行圣物",
  "Master": "师父",
  // Paladin
  "Personal Goal": "个人目标",
  "Symbol": "徽记",
  "Nemesis": "宿敌",
  "Temptation": "诱惑",
  // Ranger
  "World View": "世界观",
  "Homeland": "故土",
  "Sworn Enemy": "血海仇敌",
  // Rogue
  "Guilty Pleasure": "隐秘嗜好",
  "Adversaries": "死对头",
  "Benefactor": "资助人",
  // Sorcerer
  "Arcane Origin": "奥术起源",
  "Reaction": "觉醒反应",
  "Supernatural Mark": "超自然印记",
  "Sign of Sorcery": "术法征兆",
  // Warlock
  "Patron Attitude": "宗主态度",
  "Special Terms": "特殊条款",
  "Binding Mark": "契约印记",
  // Wizard
  "Spellbook": "法术书",
  "Ambition": "野心",
  "Eccentricity": "怪癖",
};

/**
 * @param {number} len
 * @returns {number}
 */
function pickIndex(len) {
  return len > 0 ? Math.floor(Math.random() * len) : -1;
}

/**
 * @param {Array<InlineAst | null> | null | undefined} primaryArr
 * @param {Array<InlineAst | null> | null | undefined} fallbackArr
 * @param {unknown[] | null | undefined} rawArr
 * @param {number} idx
 * @returns {LifePromptSlot | null}
 */
export function pickLocalizedSlot(primaryArr, fallbackArr, rawArr, idx) {
  if (idx < 0) return null;
  if (Array.isArray(primaryArr) && primaryArr[idx] != null) return {ast: primaryArr[idx]};
  if (Array.isArray(rawArr) && typeof rawArr[idx] === "string" && rawArr[idx].trim().toLowerCase() === "none") {
    return {none: true};
  }
  if (Array.isArray(fallbackArr) && fallbackArr[idx] != null) return {ast: fallbackArr[idx]};
  if (Array.isArray(rawArr) && rawArr[idx] != null) return {raw: String(rawArr[idx])};
  return null;
}

/**
 * @param {HTMLElement} root
 * @param {EntityRecord[] | null | undefined} records
 * @param {UniLang} [lang]
 */
export function showLifegen(root, records, lang = "zh") {
  /**
   * @param {string} zh
   * @param {string} en
   * @returns {string}
   */
  const L = (zh, en) => (lang === "en" ? en : zh);
  const bgs = (records || []).filter(r => r.kind === "life-background");
  const classes = (records || []).filter(r => r.kind === "life-class");
  const trinkets = (records || []).filter(r => r.kind === "life-trinket");

  const wrap = document.createElement("section");
  wrap.className = "bk5";
  wrap.innerHTML = `
    <div class="bk5-head">
      <h1 class="bk5-title">${L("这是你的人生（身世生成器）", "This Is Your Life")}</h1>
      <span class="bk5-n">${L("基于《珊娜萨的万事指南》背景动机、职业契机与特色饰品随机表", "XGE Background, Class & Trinket Prompts")}</span>
    </div>
    <div style="display:flex;gap:12px;flex-wrap:wrap;align-items:center;margin:20px 0;padding:16px;background:var(--v3-card);border-radius:4px;box-shadow:inset 0 0 0 1px var(--v3-rule)">
      <label style="display:inline-flex;align-items:center;gap:6px;max-width:100%">${L("背景：", "Background: ")} <select id="life-bg" class="chip" style="max-width:min(240px,100%);overflow:hidden;text-overflow:ellipsis"></select></label>
      <label style="display:inline-flex;align-items:center;gap:6px;max-width:100%">${L("职业：", "Class: ")} <select id="life-cls" class="chip" style="max-width:min(240px,100%);overflow:hidden;text-overflow:ellipsis"></select></label>
      <label style="display:inline-flex;align-items:center;gap:6px;max-width:100%">${L("特色饰品：", "Trinket: ")} <select id="life-trk" class="chip" style="max-width:min(240px,100%);overflow:hidden;text-overflow:ellipsis"></select></label>
      <button type="button" id="life-roll" class="chip on">${iconSvg("dice", {size: 14})} ${L("生成角色过往", "Roll Backstory")}</button>
      <button type="button" id="life-rand" class="chip">${L("全部随机抽取", "Randomize All")}</button>
      <button type="button" id="life-clear" class="chip">${L("清空", "Clear")}</button>
    </div>
    <div id="life-out" style="display:grid;grid-template-columns:minmax(0,1fr);gap:12px"></div>
  `;
  root.replaceChildren(wrap);

  const bgSelRaw = /** @type {HTMLSelectElement | null} */ (wrap.querySelector("#life-bg"));
  const clsSelRaw = /** @type {HTMLSelectElement | null} */ (wrap.querySelector("#life-cls"));
  const trkSelRaw = /** @type {HTMLSelectElement | null} */ (wrap.querySelector("#life-trk"));
  const outRaw = /** @type {HTMLElement | null} */ (wrap.querySelector("#life-out"));
  if (!bgSelRaw || !clsSelRaw || !trkSelRaw || !outRaw) return;
  const bgSel = bgSelRaw;
  const clsSel = clsSelRaw;
  const trkSel = trkSelRaw;
  const out = outRaw;
  wrap.querySelector("#life-clear")?.addEventListener("click", () => out.replaceChildren());

  for (const r of bgs) bgSel.add(new Option(resolveTextSide(r, lang).primary.name || r.id, r.id));
  for (const r of classes) clsSel.add(new Option(resolveTextSide(r, lang).primary.name || r.id, r.id));
  trkSel.add(new Option(L("不抽取", "None"), ""));
  for (const r of trinkets) trkSel.add(new Option(resolveTextSide(r, lang).primary.name || r.id, r.id));

  /**
   * @param {LifePromptSlot | null} slot
   * @returns {Node | null}
   */
  function renderSlot(slot) {
    if (!slot) return null;
    if ("none" in slot) return document.createTextNode(L("无", "None"));
    if ("ast" in slot) return renderInline(slot.ast, {lang});
    return document.createTextNode(slot.raw || "");
  }

  function generate() {
    const bgRec = bgs.find(r => r.id === bgSel.value) || bgs[0];
    const clsRec = classes.find(r => r.id === clsSel.value) || classes[0];
    const trkRec = trinkets.find(r => r.id === trkSel.value);

    const card = document.createElement("article");
    card.style.cssText =
      "padding:18px 20px;background:var(--v3-card);border-radius:4px;box-shadow:inset 0 0 0 1px var(--v3-rule);line-height:1.7";

    /**
     * @param {string} heading
     * @param {LifePromptSlot | null} slot
     */
    const addLine = (heading, slot) => {
      const content = renderSlot(slot);
      if (!content) return;
      const p = document.createElement("p");
      p.style.margin = "6px 0";
      const b = document.createElement("b");
      b.style.color = "var(--v3-red)";
      b.textContent = heading + (lang === "en" ? ": " : "：");
      p.append(b, content);
      card.append(p);
    };

    /**
     * @param {Array<InlineAst | null> | null | undefined} pArr
     * @param {Array<InlineAst | null> | null | undefined} fArr
     * @param {unknown[] | null | undefined} rawArr
     * @returns {LifePromptSlot | null}
     */
    const rollField = (pArr, fArr, rawArr) => {
      const len = Math.max(pArr?.length || 0, fArr?.length || 0, rawArr?.length || 0);
      return len > 0 ? pickLocalizedSlot(pArr, fArr, rawArr, pickIndex(len)) : null;
    };

    if (bgRec) {
      const side = resolveTextSide(bgRec, lang);
      addLine(
        `${L("背景动机", "Background")}（${side.primary.name || ""}）`,
        rollField(side.primary.fields?.reasons, side.secondary?.fields?.reasons, bgRec.stats?.reasons)
      );
    }
    if (clsRec) {
      const side = resolveTextSide(clsRec, lang);
      addLine(
        `${L("踏上职业之路", "Class Origin")}（${side.primary.name || ""}）`,
        rollField(side.primary.fields?.reasons, side.secondary?.fields?.reasons, clsRec.stats?.reasons)
      );
      const pOther = side.primary.fields?.other || {};
      const fOther = side.secondary?.fields?.other || {};
      const rawOther = clsRec.stats?.other || {};
      for (const k of new Set([...Object.keys(rawOther), ...Object.keys(pOther), ...Object.keys(fOther)])) {
        addLine(lang === "en" ? k : LIFE_OTHER_ZH[k] || k, rollField(pOther[k], fOther[k], rawOther[k]));
      }
    }
    if (trkRec) {
      const side = resolveTextSide(trkRec, lang);
      addLine(
        `${L("随身信物", "Trinket")}（${side.primary.name || ""}）`,
        rollField(side.primary.fields?.items, side.secondary?.fields?.items, trkRec.stats?.items)
      );
    }
    out.prepend(card);
  }

  const rollBtn = /** @type {HTMLButtonElement | null} */ (wrap.querySelector("#life-roll"));
  const randBtn = /** @type {HTMLButtonElement | null} */ (wrap.querySelector("#life-rand"));
  if (rollBtn) rollBtn.onclick = generate;
  if (randBtn) {
    randBtn.onclick = () => {
      if (bgs.length) bgSel.selectedIndex = Math.floor(Math.random() * bgs.length);
      if (classes.length) clsSel.selectedIndex = Math.floor(Math.random() * classes.length);
      if (trinkets.length) trkSel.selectedIndex = 1 + Math.floor(Math.random() * trinkets.length);
      generate();
    };
  }
  generate();
}
