// @ts-check
// Loot Generator (`lootgen.html`) — 2024 XDMG & 2014 DMG Individual, Hoard, Gems, Art & Magic Item Tables
// Renders all rolled items via compiled L1 bilingual Rich-Text AST (`text.<lang>.fields.table`) without slug guessing.
import {evaluateRoll} from "./item-interactions.js?v=b2006b253e6b";
import {resolveTextSide} from "./data-client.js?v=b2006b253e6b";
import {renderInline} from "./ast-renderer.js?v=b2006b253e6b";
import {foldElement} from "./kit/motion.js?v=b2006b253e6b";
import {createSegmented} from "./kit/uni-ui.js?v=b2006b253e6b";

/** @typedef {import("../types/uni.js").EntityRecord} EntityRecord */
/** @typedef {import("../types/uni.js").InlineAst} InlineAst */
/** @typedef {import("../types/uni.js").LootMagicFieldRow} LootMagicFieldRow */
/** @typedef {import("../types/uni.js").LootStatsTableRow} LootStatsTableRow */
/** @typedef {import("../types/uni.js").UniLang} UniLang */

/** @type {Array<[string, string, string]>} */
const XDMG_THEMES = [
  ["arcana", "奥秘", "Arcana"],
  ["armaments", "武备", "Armaments"],
  ["implements", "器具", "Implements"],
  ["relics", "圣物", "Relics"],
];

/** @type {Record<string, [string, string]>} */
const RARITY_LABELS = {
  common: ["普通", "Common"],
  uncommon: ["非普通", "Uncommon"],
  rare: ["珍稀", "Rare"],
  "very rare": ["极珍稀", "Very Rare"],
  legendary: ["传说", "Legendary"],
};

/** @type {Record<number, string>} */
const BY_LEVEL_KEY_BY_CR_MIN = {
  0: "byLevel.1-4",
  5: "byLevel.5-10",
  11: "byLevel.11-16",
  17: "byLevel.17-20",
};

/**
 * @param {string | number | null | undefined} expr
 * @returns {number}
 */
function rollExpr(expr) {
  if (!expr) return 0;
  if (typeof expr === "number") return expr;
  return Math.max(0, evaluateRoll(String(expr)).total);
}

/** @returns {number} */
function d100() {
  return 1 + Math.floor(Math.random() * 100);
}

/**
 * @param {string | LootStatsTableRow | null | undefined} row
 * @returns {LootStatsTableRow | null}
 */
function asLootRow(row) {
  return row && typeof row === "object" ? row : null;
}

/**
 * @param {Array<string | LootStatsTableRow> | null | undefined} rows
 * @param {number} roll
 * @returns {number}
 */
function rollTableRowIndex(rows, roll) {
  if (!Array.isArray(rows) || !rows.length) return -1;
  const idx = rows.findIndex(entry => {
    const x = asLootRow(entry);
    if (!x) return false;
    const lo = x.min ?? 1;
    const hi = x.max ?? 100;
    return roll >= lo && roll <= hi;
  });
  return idx >= 0 ? idx : 0;
}

/**
 * @param {InlineAst | LootMagicFieldRow | null | undefined} slot
 * @returns {InlineAst | null}
 */
function asInlineAst(slot) {
  return Array.isArray(slot) ? slot : null;
}

/**
 * @param {InlineAst | LootMagicFieldRow | null | undefined} slot
 * @returns {LootMagicFieldRow | null}
 */
function asMagicFieldRow(slot) {
  return slot && !Array.isArray(slot) && typeof slot === "object" ? slot : null;
}

/**
 * @param {EntityRecord | null | undefined} rec
 * @param {number} idx
 * @param {UniLang} lang
 * @param {string} [fallbackLabel]
 * @returns {Node}
 */
export function renderListEntry(rec, idx, lang, fallbackLabel = "—") {
  const side = resolveTextSide(rec, lang);
  const ast = asInlineAst(side.primary.fields?.table?.[idx]) ?? asInlineAst(side.secondary?.fields?.table?.[idx]);
  if (ast) return renderInline(ast, {lang});
  const raw = rec?.stats?.table?.[idx];
  return document.createTextNode(typeof raw === "string" && raw ? raw : fallbackLabel);
}

/**
 * @param {EntityRecord | null | undefined} rec
 * @param {number} rowIdx
 * @param {UniLang} lang
 * @returns {Node}
 */
export function renderMagicTableRow(rec, rowIdx, lang) {
  const side = resolveTextSide(rec, lang);
  const statsRow = asLootRow(rec?.stats?.table?.[rowIdx]);
  const pSlot = asMagicFieldRow(side.primary.fields?.table?.[rowIdx]);
  const fSlot = asMagicFieldRow(side.secondary?.fields?.table?.[rowIdx]);

  // Nested sub-table (e.g., Figurines of Wondrous Power, specific magical armor sets)
  if (Array.isArray(statsRow?.table) && statsRow.table.length) {
    const subIdx = Math.floor(Math.random() * statsRow.table.length);
    const subAst = pSlot?.table?.[subIdx]?.item ?? fSlot?.table?.[subIdx]?.item ?? (Array.isArray(pSlot?.table?.[subIdx]) ? pSlot?.table?.[subIdx] : null) ?? (Array.isArray(fSlot?.table?.[subIdx]) ? fSlot?.table?.[subIdx] : null);
    if (subAst) return renderInline(subAst, {lang});
    const rawSub = statsRow.table[subIdx]?.item;
    return document.createTextNode(rawSub ? String(rawSub) : "—");
  }

  const itemAst = pSlot?.item ?? fSlot?.item;
  if (itemAst) return renderInline(itemAst, {lang});
  if (statsRow?.item) return document.createTextNode(String(statsRow.item));
  return document.createTextNode("—");
}

/**
 * @param {EntityRecord | null | undefined} rec
 * @param {UniLang} lang
 * @returns {Node}
 */
export function renderDragonMundane(rec, lang) {
  const side = resolveTextSide(rec, lang);
  const ast = side.primary.fields?.item ?? side.secondary?.fields?.item;
  if (ast) return renderInline(ast, {lang});
  const raw = rec?.stats?.item;
  return document.createTextNode(raw ? String(raw) : side.primary.name || "—");
}

/**
 * @param {HTMLElement} root
 * @param {EntityRecord[] | null | undefined} records
 * @param {UniLang} [lang]
 * @param {{edition?: string}} [options]
 */
export function showLootgen(root, records, lang = "zh", {edition = "24"} = {}) {
  /**
   * @param {string} zh
   * @param {string} en
   * @returns {string}
   */
  const L = (zh, en) => (lang === "en" ? en : zh);
  const all = records || [];
  let activeRule = edition === "14" ? "DMG" : "XDMG";
  if (!all.some(r => r.meta?.source === activeRule)) {
    activeRule = all.some(r => r.meta?.source === "XDMG") ? "XDMG" : "DMG";
  }

  const wrap = document.createElement("section");
  wrap.className = "bk5";
  wrap.innerHTML = `
    <div class="bk5-head">
      <h1 class="bk5-title">${L("战利品生成器", "Loot Generator")}</h1>
      <span class="bk5-n" id="loot-subtitle"></span>
    </div>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:18px;margin-top:20px">
      <div style="padding:18px;background:var(--v3-card);border-radius:4px;box-shadow:inset 0 0 0 1px var(--v3-rule)">
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:14px">
          <span style="font-weight:600">${L("规则版本：", "Ruleset: ")}</span>
          <div id="loot-ruleset" style="display:flex;gap:8px;flex-wrap:wrap"></div>
        </div>
        <h3 style="margin:0 0 12px;color:var(--v3-red)">${L("按挑战等级生成财宝", "Roll by Challenge Rating")}</h3>
        <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:12px">
          <label>${L("挑战等级分段：", "CR Tier: ")}
            <select id="loot-cr" class="chip">
              <option value="0">CR 0–4</option>
              <option value="5">CR 5–10</option>
              <option value="11">CR 11–16</option>
              <option value="17">CR 17+</option>
            </select>
          </label>
          <label id="loot-theme-wrap">${L("魔法物品主题：", "Theme: ")}
            <select id="loot-theme" class="chip">
              <option value="random">${L("随机主题", "Random Theme")}</option>
              ${XDMG_THEMES.map(([k, zh, en]) => `<option value="${k}">${L(zh, en)}</option>`).join("")}
            </select>
          </label>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:12px">
          <button type="button" id="roll-indiv" class="chip">${L("掷个体财宝", "Roll Individual")}</button>
          <button type="button" id="roll-hoard" class="chip on">${L("掷宝库财宝 (Hoard)", "Roll Treasure Hoard")}</button>
        </div>
        <h3 style="margin:18px 0 10px;color:var(--v3-red)">${L("单独抽取子表", "Roll Specific Table")}</h3>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
          <select id="loot-sub" class="chip" style="max-width:260px"></select>
          <button type="button" id="roll-sub" class="chip">${L("抽取一次", "Roll Once")}</button>
          <button type="button" id="loot-clear" class="chip">${L("清空记录", "Clear")}</button>
        </div>
      </div>
      <div id="loot-log" class="loot-log" style="padding:18px;background:var(--v3-card);border-radius:4px;box-shadow:inset 0 0 0 1px var(--v3-rule);min-height:240px;max-height:70vh;overflow-y:auto">
        <p class="ve-muted" id="loot-placeholder">${L("点击左侧按钮掷骰生成战利品…", "Click a button on the left to generate treasure…")}</p>
      </div>
    </div>
  `;
  root.replaceChildren(wrap);

  const subtitleRaw = /** @type {HTMLElement | null} */ (wrap.querySelector("#loot-subtitle"));
  const themeWrapRaw = /** @type {HTMLElement | null} */ (wrap.querySelector("#loot-theme-wrap"));
  const themeSelRaw = /** @type {HTMLSelectElement | null} */ (wrap.querySelector("#loot-theme"));
  const crSelRaw = /** @type {HTMLSelectElement | null} */ (wrap.querySelector("#loot-cr"));
  const subSelectRaw = /** @type {HTMLSelectElement | null} */ (wrap.querySelector("#loot-sub"));
  const logBoxRaw = /** @type {HTMLElement | null} */ (wrap.querySelector("#loot-log"));
  if (!subtitleRaw || !themeWrapRaw || !themeSelRaw || !crSelRaw || !subSelectRaw || !logBoxRaw) return;
  const subtitleEl = subtitleRaw;
  const themeWrap = themeWrapRaw;
  const themeSel = themeSelRaw;
  const crSel = crSelRaw;
  const subSelect = subSelectRaw;
  const logBox = logBoxRaw;

  /**
   * @param {string} src
   */
  const byRule = src => {
    /** @param {string} k */
    const ofKind = k => all.filter(r => r.kind === k && r.meta?.source === src);
    /** @param {string} k */
    const byCr = k => ofKind(k).sort((a, b) => Number(a.stats?.crMin || 0) - Number(b.stats?.crMin || 0));
    return {
      indiv: byCr("individual-treasure"),
      hoards: byCr("hoard-treasure"),
      gemsByVal: new Map(ofKind("gems").map(r => [Number(r.stats?.type), r])),
      artByVal: new Map(ofKind("art-objects").map(r => [Number(r.stats?.type), r])),
      magicByType: new Map(ofKind("magic-item-table").map(r => [String(r.stats?.type), r])),
    };
  };

  function syncRulesetUi(animate = false) {
    const is2024 = activeRule === "XDMG";
    foldElement(themeWrap, is2024, {animate});
    subtitleEl.textContent = is2024
      ? L(
          "基于《地下城主指南（2024）》个体财宝、宝库、宝石、艺术品与四大主题魔法物品表（奥秘 / 武备 / 器具 / 圣物）",
          "2024 DMG Individual, Hoard, Gems, Art & Theme Magic Item Tables (Arcana / Armaments / Implements / Relics)"
        )
      : L(
          "基于《地下城主指南（2014）》个体财宝、宝库、宝石、艺术品与魔法物品表 A–I",
          "2014 DMG Individual, Hoard, Gems, Art & Magic Item Tables A–I"
        );
    subSelect.replaceChildren();
    const allowedSrcs = is2024 ? new Set(["XDMG"]) : new Set(["DMG", "FTD"]);
    const dragonMundaneRows = all.filter(
      r => r.kind === "dragon-mundane-items" && r.meta?.source && allowedSrcs.has(r.meta.source)
    );
    const subRows = all.filter(r => {
      if (!r.meta?.source || !allowedSrcs.has(r.meta.source)) return false;
      if (r.kind === "magic-item-table" && String(r.stats?.type || "").startsWith("byLevel.")) return false;
      return ["gems", "art-objects", "magic-item-table"].includes(r.kind || "");
    });
    for (const r of subRows) {
      const nm = resolveTextSide(r, lang).primary.name || r.id;
      subSelect.add(new Option(`${nm} (${r.meta?.source})`, r.id));
    }
    if (dragonMundaneRows.length) {
      const srcTag = dragonMundaneRows[0].meta?.source || "FTD";
      subSelect.add(
        new Option(
          L(`巨龙宝库凡品物件 (${srcTag})`, `Dragon Mundane Items (${srcTag})`),
          "__dragon_mundane__"
        )
      );
    }
  }

  createSegmented({
    mount: wrap.querySelector("#loot-ruleset"),
    buttonCls: "chip",
    valueAttr: "lootSrc",
    ariaLabel: L("规则版本", "Ruleset"),
    value: activeRule,
    options: [
      {value: "XDMG", label: L("2024 版 (XDMG)", "2024 (XDMG)")},
      {value: "DMG", label: L("2014 版 (DMG)", "2014 (DMG)")},
    ],
    onChange: src => {
      activeRule = src;
      syncRulesetUi(true);
    },
  });
  syncRulesetUi();

  /**
   * @param {string} title
   * @param {Array<string | Node>} lines
   */
  const addResultCard = (title, lines) => {
    wrap.querySelector("#loot-placeholder")?.remove();
    const card = document.createElement("div");
    card.style.cssText =
      "padding:10px 12px;margin-bottom:10px;border-left:3px solid var(--v3-gold);background:var(--v3-paper);color:var(--v3-ink);border-radius:3px";
    const h = document.createElement("div");
    h.style.fontWeight = "700";
    h.style.marginBottom = "6px";
    h.textContent = title;
    const ul = document.createElement("ul");
    ul.style.cssText = "margin:0;padding-left:20px;line-height:1.65";
    for (const ln of lines) {
      const li = document.createElement("li");
      if (typeof ln === "string") li.textContent = ln;
      else li.append(ln);
      ul.append(li);
    }
    card.append(h, ul);
    logBox.prepend(card);
  };

  const rollIndivBtn = /** @type {HTMLButtonElement | null} */ (wrap.querySelector("#roll-indiv"));
  if (rollIndivBtn) {
    rollIndivBtn.onclick = () => {
      const {indiv} = byRule(activeRule);
      const crMin = Number(crSel.value);
      const tbl = indiv.find(x => Number(x.stats?.crMin ?? 0) === crMin) || indiv[0];
      if (!tbl) return;
      const roll = d100();
      const rows = tbl.stats?.table;
      const rowIdx = rollTableRowIndex(rows, roll);
      const row = asLootRow(rows?.[rowIdx]);
      const coins = Object.entries(row?.coins || {}).map(
        ([coin, expr]) => `${rollExpr(expr).toLocaleString()} ${coin}`
      );
      const titleSuffix = activeRule === "XDMG" ? "2024" : `2014, d100 = ${roll}`;
      addResultCard(`${resolveTextSide(tbl, lang).primary.name || tbl.id} (${titleSuffix})`, coins.length ? coins : ["—"]);
    };
  }

  const rollHoardBtn = /** @type {HTMLButtonElement | null} */ (wrap.querySelector("#roll-hoard"));
  if (rollHoardBtn) {
    rollHoardBtn.onclick = () => {
      const {hoards, gemsByVal, artByVal, magicByType} = byRule(activeRule);
      const crMin = Number(crSel.value);
      const tbl = hoards.find(x => Number(x.stats?.crMin ?? 0) === crMin) || hoards[0];
      if (!tbl) return;
      /** @type {Array<string | Node>} */
      const lines = [];
      const baseCoins = Object.entries(tbl.stats?.coins || {}).map(
        ([coin, expr]) => `${rollExpr(expr).toLocaleString()} ${coin}`
      );
      if (baseCoins.length) lines.push(`${L("钱币：", "Coins: ")}${baseCoins.join(lang === "en" ? ", " : "，")}`);

      const roll = d100();
      const rows = tbl.stats?.table;
      const row = asLootRow(rows?.[rollTableRowIndex(rows, roll)]);
      /**
       * @param {string} prefix
       * @param {Node} node
       */
      const pushFrag = (prefix, node) => {
        const frag = document.createDocumentFragment();
        frag.append(prefix, node);
        lines.push(frag);
      };
      /**
       * @param {{amount?: string | number; type?: string | number} | null | undefined} spec
       * @param {Map<number, EntityRecord>} byVal
       * @param {string} zhLbl
       * @param {string} enLbl
       * @param {string} fbKind
       */
      const rollValuables = (spec, byVal, zhLbl, enLbl, fbKind) => {
        if (!spec) return;
        const cnt = rollExpr(spec.amount || 1);
        const vTbl = byVal.get(Number(spec.type));
        const vLen = vTbl?.stats?.table?.length || 0;
        for (let i = 0; i < cnt; i++) {
          const idx = vLen ? Math.floor(Math.random() * vLen) : -1;
          pushFrag(`[${spec.type} gp ${L(zhLbl, enLbl)}] `, renderListEntry(vTbl, idx, lang, `${spec.type} gp ${fbKind}`));
        }
      };
      rollValuables(row?.gems, gemsByVal, "宝石", "Gem", "gem");
      rollValuables(row?.artObjects, artByVal, "艺术品", "Art", "art");

      for (const mi of row?.magicItems || []) {
        const cnt = rollExpr(mi.amount || 1);
        const is24 = mi.type === "randomByLevel";
        const lvTbl = is24 ? magicByType.get(BY_LEVEL_KEY_BY_CR_MIN[crMin] || "byLevel.1-4") : null;
        for (let i = 0; i < cnt; i++) {
          let mTbl;
          let prefix;
          if (is24) {
            const lvRows = lvTbl?.stats?.table;
            const rIdx = rollTableRowIndex(lvRows, d100());
            const rarity = String(asLootRow(lvRows?.[rIdx])?.choose?.fromMatching?.rarity || "common");
            const pickedThemeKey =
              themeSel.value === "random" ? XDMG_THEMES[Math.floor(Math.random() * XDMG_THEMES.length)][0] : themeSel.value;
            const themeInfo = XDMG_THEMES.find(t => t[0] === pickedThemeKey) || XDMG_THEMES[0];
            mTbl = magicByType.get(`${pickedThemeKey}.${rarity}`);
            const rarInfo = RARITY_LABELS[rarity] || [rarity, rarity];
            prefix = `${L(themeInfo[1], themeInfo[2])} · ${L(rarInfo[0], rarInfo[1])}`;
          } else {
            mTbl = magicByType.get(String(mi.type));
            prefix = `${L("魔法物品表", "Table")} ${mi.type}`;
          }
          if (!mTbl) continue;
          const mr = d100();
          pushFrag(`[${prefix}, d100=${mr}] `, renderMagicTableRow(mTbl, rollTableRowIndex(mTbl.stats?.table, mr), lang));
        }
      }
      const titleSuffix = activeRule === "XDMG" ? "2024" : `2014, d100 = ${roll}`;
      addResultCard(
        `${resolveTextSide(tbl, lang).primary.name || tbl.id} (${titleSuffix})`,
        lines.length ? lines : [L("无额外宝物", "No additional items")]
      );
    };
  }

  const rollSubBtn = /** @type {HTMLButtonElement | null} */ (wrap.querySelector("#roll-sub"));
  if (rollSubBtn) {
    rollSubBtn.onclick = () => {
      if (subSelect.value === "__dragon_mundane__") {
        const is2024 = activeRule === "XDMG";
        const allowedSrcs = is2024 ? new Set(["XDMG"]) : new Set(["DMG", "FTD"]);
        const rows = all.filter(
          r => r.kind === "dragon-mundane-items" && r.meta?.source && allowedSrcs.has(r.meta.source)
        );
        if (!rows.length) return;
        const mr = d100();
        const hit =
          rows.find(r => {
            const min = Number(r.stats?.min);
            const max = Number(r.stats?.max ?? r.stats?.min);
            return Number.isFinite(min) && Number.isFinite(max) && mr >= min && mr <= max;
          }) || rows[Math.floor(Math.random() * rows.length)];
        addResultCard(
          `${L("巨龙宝库凡品物件", "Dragon Mundane Items")} (d100 = ${mr})`,
          [renderDragonMundane(hit, lang)]
        );
        return;
      }
      const rec = all.find(r => r.id === subSelect.value);
      if (!rec) return;
      const nm = resolveTextSide(rec, lang).primary.name || rec.id;
      if (rec.kind === "dragon-mundane-items") {
        addResultCard(nm, [renderDragonMundane(rec, lang)]);
        return;
      }
      const list = rec.stats?.table || [];
      if (!list.length) return;
      if (rec.kind === "magic-item-table") {
        const mr = d100();
        const idx = rollTableRowIndex(list, mr);
        addResultCard(`${nm} (d100 = ${mr})`, [renderMagicTableRow(rec, idx, lang)]);
      } else {
        const idx = Math.floor(Math.random() * list.length);
        addResultCard(`${nm} (#${idx + 1})`, [renderListEntry(rec, idx, lang)]);
      }
    };
  }

  const clearBtn = /** @type {HTMLButtonElement | null} */ (wrap.querySelector("#loot-clear"));
  if (clearBtn) {
    clearBtn.onclick = () => {
      logBox.replaceChildren();
    };
  }
}
