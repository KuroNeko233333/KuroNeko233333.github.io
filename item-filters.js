// @ts-check
// Unified Catalog Filtering, Quick Filter Chips, Sorting, and Species Family Grouping
// Operates synchronously on `5etools-uni` normalized catalog rows (`catalogs/<page>.json`).

import {sourceInScope, getManifestSync} from "./data-client.js?v=2e41ee97c5a0";
import {bindDisclosure, captureButtonFocus, fillStrip} from "./kit/uni-controls.js?v=2e41ee97c5a0";
import {createChevron, openMultiSelectMenu} from "./kit/uni-select.js?v=2e41ee97c5a0";
import {byId, el as node, captureScroll} from "./kit/uni-dom.js?v=2e41ee97c5a0";
import {icon} from "./kit/uni-icons.js?v=2e41ee97c5a0";
import {SPELL_SCHOOL_SIGILS} from "./spell-schools.js?v=2e41ee97c5a0";
import {CLASS_SLUG_LABELS} from "./uni-routes.js?v=2e41ee97c5a0";
import {
  READINESS_LABELS,
  ACTIVATION_LABELS,
  RESET_LABELS,
  CARRIER_LABELS,
  HOOK_EVENT_LABELS,
  OP_LABELS,
  ABILITY_LABELS,
  DAMAGE_LABELS as MECH_DAMAGE_LABELS,
  mechPairLabel,
} from "./uni-mechanics-vocab.js?v=2e41ee97c5a0";
import {renderTierTag} from "./uni-source.js?v=2e41ee97c5a0";

/** @typedef {import("../types/uni.js").CatalogRow} CatalogRow */
/** @typedef {import("../types/uni.js").CatalogData} CatalogData */
/** @typedef {import("../types/uni.js").CatalogFilterState} CatalogFilterState */
/** @typedef {import("../types/uni.js").CatalogFilterRule} CatalogFilterRule */
/** @typedef {import("../types/uni.js").CatalogFiltersLike} CatalogFiltersLike */
/** @typedef {import("../types/uni.js").CatalogFamilyRole} CatalogFamilyRole */
/** @typedef {import("../types/uni.js").SourcesMap} SourcesMap */
/** @typedef {import("../types/uni.js").UniLang} UniLang */
/** @typedef {import("../types/uni.js").UniScopeContext} UniScopeContext */
/** @typedef {import("../types/uni.js").VocabEntry} VocabEntry */
/**
 * @typedef {{
 *   key: string;
 *   label: string;
 *   numeric?: boolean;
 *   min?: number;
 *   max?: number;
 *   options?: Array<{value: string; label: string; group?: string; searchText?: string}>;
 *   extract: (row: CatalogRow) => unknown;
 * }} ModalFieldDef
 */

const collator = new Intl.Collator("zh-Hans-CN-u-co-pinyin", {numeric: true, sensitivity: "base"});
const enCollator = new Intl.Collator("en", {numeric: true, sensitivity: "base"});
const FEAT_GROUP_RANK = new Map([
  ["起源", 0],
  ["Origin", 0],
  ["通用", 1],
  ["General", 1],
  ["战斗风格", 2],
  ["Fighting Style", 2],
  ["传奇恩惠", 3],
  ["Epic Boon", 3],
  ["龙纹", 4],
  ["Dragonmark", 4],
  ["其他", 5],
  ["Other", 5],
]);
const BG_GROUP_RANK = new Map([
  ["2024 背景", 0],
  ["2024 Backgrounds", 0],
  ["2014 背景", 1],
  ["2014 Backgrounds", 1],
]);
const ABILITY_CODES = /** @type {const} */ (["str", "dex", "con", "int", "wis", "cha"]);
/** @type {Array<[string, string, number, number | null]>} */
const REQ_LEVEL_BANDS = [
  ["1级可用", "Lv 1 / None", 0, 1],
  ["2–4级", "Lv 2–4", 2, 4],
  ["5–18级", "Lv 5–18", 5, 18],
  ["19级+", "Lv 19+", 19, null],
];

/**
 * @param {unknown} a
 * @param {unknown} b
 * @param {UniLang} [lang]
 */
function compareStrings(a, b, lang = "zh") {
  return (lang === "en" ? enCollator : collator).compare(String(a), String(b));
}

/**
 * @param {CatalogRow} ra
 * @param {CatalogRow} rb
 * @param {UniLang} [lang]
 */
function compareNames(ra, rb, lang = "zh") {
  const na = lang === "en" ? ra.en || ra.zh || "" : ra.zh || ra.en || "";
  const nb = lang === "en" ? rb.en || rb.zh || "" : rb.zh || rb.en || "";
  return compareStrings(na, nb, lang);
}

/** @param {CatalogRow} r */
function isUnlistedCr(r) {
  return r.crNum == null || r.crNum >= 900 || !r.cr || r.cr === "None" || r.cr === "Unknown";
}

/** @type {Array<[string, string, string]>} */
const DEFAULT_RARITIES = [
  ["common", "普通", "Common"],
  ["uncommon", "非普通", "Uncommon"],
  ["rare", "珍稀", "Rare"],
  ["very-rare", "极珍稀", "Very Rare"],
  ["legendary", "传说", "Legendary"],
  ["artifact", "神器", "Artifact"],
  ["unique", "独特", "Unique"],
  ["varies", "多种稀有度", "Varies"],
  ["unknown", "未知", "Unknown"],
  ["none", "无", "None"],
];
const RARITY_RANK = new Map(DEFAULT_RARITIES.map(([k], i) => [k, i]));
/** @type {Record<string, string>} */
const RARITY_ALIASES = {
  "very rare": "very-rare",
  "常见": "common",
  "普通": "common",
  "不常见": "uncommon",
  "非普通": "uncommon",
  "珍稀": "rare",
  "极珍稀": "very-rare",
  "传说": "legendary",
  "神器": "artifact",
  "独特": "unique",
  "不定": "varies",
  "多种稀有度": "varies",
  "未知": "unknown",
  "无": "none",
};

/**
 * Resolve canonical rarity tuples from `manifest.vocabularies.rarities`, falling back to canonical defaults.
 * @param {Record<string, VocabEntry> | null | undefined} [vocab]
 * @returns {Array<[string, string, string]>}
 */
export function getRarityEntries(vocab = null) {
  const src = vocab || getManifestSync()?.vocabularies?.rarities || null;
  if (!src) return DEFAULT_RARITIES;
  return DEFAULT_RARITIES.map(([code, defZh, defEn]) => {
    const entry = src[code];
    return [code, entry?.zh || defZh, entry?.en || defEn];
  });
}

/** @type {Record<string, [string, string]>} */
const SIZE_LABELS = {
  tiny: ["微型", "Tiny"],
  small: ["小型", "Small"],
  medium: ["中型", "Medium"],
  large: ["大型", "Large"],
  huge: ["巨型", "Huge"],
  gargantuan: ["超巨型", "Gargantuan"],
  varies: ["不定", "Varies"],
};
/** @type {Record<string, string>} */
const SIZE_ALIASES = {
  t: "tiny",
  s: "small",
  m: "medium",
  l: "large",
  h: "huge",
  g: "gargantuan",
  v: "varies",
};

/** @type {Array<[string, string, string]>} */
const CREATURE_TYPES = [
  ["aberration", "异怪", "Aberration"],
  ["beast", "野兽", "Beast"],
  ["celestial", "天族", "Celestial"],
  ["construct", "构装", "Construct"],
  ["dragon", "龙类", "Dragon"],
  ["elemental", "元素", "Elemental"],
  ["fey", "妖精", "Fey"],
  ["fiend", "邪魔", "Fiend"],
  ["giant", "巨人", "Giant"],
  ["humanoid", "类人", "Humanoid"],
  ["monstrosity", "怪兽", "Monstrosity"],
  ["ooze", "泥怪", "Ooze"],
  ["plant", "植物", "Plant"],
  ["undead", "不死生物", "Undead"],
];

/** @type {Array<[string, string, string]>} */
const ITEM_PARTITIONS = [
  ["weapon", "武器", "Weapons"],
  ["armor", "护甲与盾牌", "Armor & Shields"],
  ["consumable", "药水 / 卷轴 / 消耗品", "Potions, Scrolls & Consumables"],
  ["wand-rod-staff", "魔杖 / 权杖 / 法杖", "Wands, Rods & Staffs"],
  ["ring-wondrous", "戒指与奇物", "Rings & Wondrous"],
  ["gear-tool", "冒险装备与工具", "Gear & Tools"],
  ["ammunition", "弹药", "Ammunition"],
  ["mount-vehicle", "坐骑与载具", "Mounts & Vehicles"],
  ["treasure", "财宝与艺术品", "Treasure"],
  ["magic-variants", "魔法变体", "Magic Variants"],
  ["item-groups", "物品组", "Item Groups"],
];
/** @type {Record<string, string>} */
const ITEM_PARTITION_ALIASES = {
  "armor-shield": "armor",
  "potion-scroll-wand": "consumable",
};

/** @type {Array<[string, string, string, string]>} */
const SPELL_SCHOOLS = [
  ["abjuration", "防护", "Abjuration", SPELL_SCHOOL_SIGILS.abjuration],
  ["conjuration", "咒法", "Conjuration", SPELL_SCHOOL_SIGILS.conjuration],
  ["divination", "预言", "Divination", SPELL_SCHOOL_SIGILS.divination],
  ["enchantment", "惑控", "Enchantment", SPELL_SCHOOL_SIGILS.enchantment],
  ["evocation", "塑能", "Evocation", SPELL_SCHOOL_SIGILS.evocation],
  ["illusion", "幻术", "Illusion", SPELL_SCHOOL_SIGILS.illusion],
  ["necromancy", "死灵", "Necromancy", SPELL_SCHOOL_SIGILS.necromancy],
  ["transmutation", "变化", "Transmutation", SPELL_SCHOOL_SIGILS.transmutation],
];

/** @type {Array<[string, string, string]>} */
const SPELL_CASTERS = ["artificer", "bard", "cleric", "druid", "paladin", "ranger", "sorcerer", "warlock", "wizard"].map(
  k => [k, CLASS_SLUG_LABELS[k].zh, CLASS_SLUG_LABELS[k].en]
);
/** @type {Record<string, string>} */
const CORE_CASTER_ZH_TO_SLUG = Object.fromEntries(SPELL_CASTERS.map(([k, zh]) => [zh, k]));

/**
 * Normalize a raw `caster` filter rule token (core English/Chinese name or canonical `class:<src>:<slug>` ID).
 * @param {string} raw
 * @returns {string}
 */
export function normalizeCasterFilterKey(raw) {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  const low = trimmed.toLowerCase();
  if (low.startsWith("class:")) return low;
  return CORE_CASTER_ZH_TO_SLUG[low] || low;
}

/** @type {Array<[string, string, string]>} */
const SPELL_GRANT_TYPES = [
  ["subclass", "子职法术", "Subclass"],
  ["classVariant", "可选职业扩展表", "Optional Class List"],
  ["feat", "专长授予", "Feat"],
  ["race", "物种 / 种族授予", "Species"],
  ["background", "背景授予", "Background"],
  ["optionalfeature", "职业选项与祈唤", "Optional Feature"],
  ["reward", "恩惠与奖励", "Reward"],
];

/**
 * Collect canonical spellcaster keys (including `variantCasters`) and subclass indices appearing within `scopeCtx`.
 * @param {CatalogData | null | undefined} catalog
 * @param {UniScopeContext | null} scopeCtx
 * @param {SourcesMap} sourcesMap
 * @returns {{casterKeys: Set<string>; subIndices: Set<number>}}
 */
function collectScopedSpellFacets(catalog, scopeCtx, sourcesMap) {
  /** @type {Set<string>} */
  const casterKeys = new Set();
  /** @type {Set<number>} */
  const subIndices = new Set();
  for (const r of catalog?.rows || []) {
    if (scopeCtx && !sourceInScope(r.s, r.req, "spells", scopeCtx, sourcesMap, r.oursSrc)) continue;
    for (const ck of r.casters || []) {
      if (typeof ck === "string" && ck) casterKeys.add(ck);
    }
    for (const ck of r.variantCasters || []) {
      if (typeof ck === "string" && ck) casterKeys.add(ck);
    }
    for (const si of r.subs || []) {
      if (typeof si === "number") subIndices.add(si);
    }
  }
  return {casterKeys, subIndices};
}

/**
 * Compute grouped, scope-aware spell-granting subclass filter options.
 * Core parent classes each form their own group; expansion-class subclasses share one group.
 * @param {CatalogData | null | undefined} catalog
 * @param {SourcesMap} sourcesMap
 * @param {UniLang} lang
 * @param {{
 *   scopeCtx?: UniScopeContext | null;
 *   selectedKeys?: Set<string>;
 *   presentIndices?: Set<number> | null;
 * }} [opts]
 * @returns {Array<{value: string; label: string; group: string; searchText: string}>}
 */
export function resolveScopedSpellSubclassOptions(
  catalog,
  sourcesMap,
  lang,
  {scopeCtx = null, selectedKeys = new Set(), presentIndices = null} = {}
) {
  /** @param {string} zh @param {string} en */
  const L = (zh, en) => (lang === "en" ? en : zh);
  const indicesInScope = presentIndices || collectScopedSpellFacets(catalog, scopeCtx, sourcesMap).subIndices;
  const allSubs = Array.isArray(catalog?.spellSubclasses) ? catalog.spellSubclasses : [];
  /** @type {Array<{clsCore: boolean; clsRank: number; value: string; label: string; group: string; searchText: string}>} */
  const collected = [];
  for (let idx = 0; idx < allSubs.length; idx++) {
    const sc = allSubs[idx];
    const isSelected = selectedKeys.has(sc.key);
    const inScope =
      !scopeCtx ||
      (sourceInScope(sc.cs, [sc.cs], "classes", scopeCtx, sourcesMap, sc.clsOursSrc) &&
        sourceInScope(sc.s, [sc.s], "classes", scopeCtx, sourcesMap, sc.oursSrc) &&
        indicesInScope.has(idx));
    if (!inScope && !isSelected) continue;
    const clsName = lang === "en" ? sc.clsEn || sc.clsZh || sc.clsKey : sc.clsZh || sc.clsEn || sc.clsKey;
    const subName = lang === "en" ? sc.en || sc.zh || sc.key : sc.zh || sc.en || sc.key;
    const label = !sc.core && sc.abv ? `${clsName} · ${subName} (${sc.abv})` : `${clsName} · ${subName}`;
    const group = sc.clsCore ? clsName : L("扩充职业子职", "Expansion Class Subclasses");
    const searchText = [
      sc.clsZh,
      sc.clsEn,
      sc.zh,
      sc.en,
      ...(sc.al || []),
      sc.abv,
      sc.s,
      sc.cs,
      sc.oursSrc,
      sc.clsOursSrc,
    ]
      .filter(Boolean)
      .join(" ");
    collected.push({clsCore: sc.clsCore, clsRank: sc.clsRank, value: sc.key, label, group, searchText});
  }
  collected.sort(
    (a, b) =>
      Number(b.clsCore) - Number(a.clsCore) ||
      a.clsRank - b.clsRank ||
      compareStrings(a.group, b.group, lang) ||
      compareStrings(a.label, b.label, lang)
  );
  return collected.map(({value, label, group, searchText}) => ({value, label, group, searchText}));
}

/**
 * Compute grouped, scope-aware spellcaster filter options (9 core classes + in-scope expansion classes).
 * Retains any currently selected expansion key even when it falls outside the active scope so filters stay visible.
 * @param {CatalogData | null | undefined} catalog
 * @param {SourcesMap} sourcesMap
 * @param {UniLang} lang
 * @param {{
 *   scopeCtx?: UniScopeContext | null;
 *   selectedKeys?: Set<string>;
 *   presentKeys?: Set<string> | null;
 * }} [opts]
 * @returns {Array<{value: string; label: string; group?: string; searchText: string}>}
 */
export function resolveScopedSpellCasterOptions(
  catalog,
  sourcesMap,
  lang,
  {scopeCtx = null, selectedKeys = new Set(), presentKeys = null} = {}
) {
  /** @param {string} zh @param {string} en */
  const L = (zh, en) => (lang === "en" ? en : zh);
  const keysInScope = presentKeys || collectScopedSpellFacets(catalog, scopeCtx, sourcesMap).casterKeys;

  const allCasters = Array.isArray(catalog?.spellCasters) ? catalog.spellCasters : [];
  const coreManifest = allCasters.filter(c => c.core);
  /** @type {Array<{value: string; label: string; group?: string; searchText: string}>} */
  const coreItems = (coreManifest.length ? coreManifest : SPELL_CASTERS.map(([key, zh, en]) => ({key, zh, en}))).map(c => {
    const zh = c.zh || c.en || c.key;
    const en = c.en || c.zh || c.key;
    return {
      value: c.key,
      label: L(zh, en),
      searchText: `${zh} ${en} ${c.key}`,
    };
  });

  /** @type {Array<{value: string; label: string; group?: string; searchText: string}>} */
  const expansionItems = [];
  for (const c of allCasters) {
    if (c.core) continue;
    const isSelected = selectedKeys.has(c.key);
    const inScope =
      !scopeCtx ||
      (sourceInScope(c.s, [c.s], "classes", scopeCtx, sourcesMap, c.oursSrc) && keysInScope.has(c.key));
    if (!inScope && !isSelected) continue;
    const baseName = lang === "en" ? c.en || c.zh || c.slug : c.zh || c.en || c.slug;
    const label = c.abv ? `${baseName} (${c.abv})` : baseName;
    const searchText = [c.zh, c.en, ...(c.al || []), c.abv, c.s, c.oursSrc].filter(Boolean).join(" ");
    expansionItems.push({value: c.key, label, searchText});
  }
  expansionItems.sort((a, b) => compareStrings(a.label, b.label, lang));

  if (!expansionItems.length) return coreItems;
  const coreGroup = L("核心职业", "Core Classes");
  const expGroup = L("扩充职业", "Expansion Classes");
  return [
    ...coreItems.map(it => ({...it, group: coreGroup})),
    ...expansionItems.map(it => ({...it, group: expGroup})),
  ];
}

/**
 * @param {string | null | undefined} code
 * @param {UniLang} [lang]
 * @param {Record<string, VocabEntry> | null | undefined} [vocab]
 * @returns {string}
 */
export function rarityName(code, lang = "zh", vocab = null) {
  if (!code) return "—";
  const canonical = parseRarityToken(code, vocab);
  const hit = canonical ? getRarityEntries(vocab).find(([k]) => k === canonical) : null;
  if (!hit) return code;
  return lang === "en" ? hit[2] : hit[1];
}

/**
 * Parse a raw rarity filter token (canonical code, English name, canonical Chinese,
 * or legacy Chinese prose filter token) into a canonical L1 rarity code.
 * @param {unknown} raw
 * @param {Record<string, VocabEntry> | null | undefined} [vocab]
 * @returns {string | null}
 */
export function parseRarityToken(raw, vocab = null) {
  if (typeof raw !== "string") return null;
  const key = raw.trim().toLowerCase();
  if (!key) return null;
  if (RARITY_RANK.has(key)) return key;
  const alias = RARITY_ALIASES[key];
  if (alias && RARITY_RANK.has(alias)) return alias;
  for (const [code, zh, en] of getRarityEntries(vocab)) {
    if (zh.trim().toLowerCase() === key || en.trim().toLowerCase() === key) return code;
  }
  return null;
}

/**
 * Parse a raw size filter token (including legacy single-letter codes `T..V`) into a canonical L1 size key.
 * @param {unknown} raw
 * @returns {string | null}
 */
function normalizeSizeFilterCode(raw) {
  if (typeof raw !== "string") return null;
  const key = raw.trim().toLowerCase();
  if (!key) return null;
  const canonical = SIZE_ALIASES[key] || key;
  return Object.hasOwn(SIZE_LABELS, canonical) ? canonical : null;
}

/**
 * Normalize legacy item partition aliases (`armor-shield` / `potion-scroll-wand`) into canonical L1 partitions.
 * @param {string} raw
 * @returns {string}
 */
function normalizePartitionFilterCode(raw) {
  const key = raw.trim();
  return ITEM_PARTITION_ALIASES[key] || key;
}

/** @returns {CatalogFilterState} */
export const defaultFilters = () => ({
  type: "",
  rarity: [],
  attuned: false,
  casterVariant: false,
  cr: null,
  size: [],
  rules: [],
  sort: "catalog",
  desc: false,
});

/**
 * Parse serialized URL `?filters=...` JSON or a loose state object into a canonical `CatalogFilterState`.
 * @param {unknown} raw
 * @returns {CatalogFilterState}
 */
export function parseCatalogFilterState(raw) {
  const out = defaultFilters();
  if (raw == null || raw === "") return out;
  /** @type {unknown} */
  let parsed = raw;
  if (typeof raw === "string") {
    try {
      parsed = JSON.parse(raw);
    } catch {
      return out;
    }
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return out;
  const obj = /** @type {Record<string, unknown>} */ (parsed);
  if (typeof obj.type === "string") out.type = normalizePartitionFilterCode(obj.type);
  if (typeof obj.sort === "string" && obj.sort) out.sort = obj.sort;
  if (typeof obj.desc === "boolean") out.desc = obj.desc;
  if (typeof obj.attuned === "boolean") out.attuned = obj.attuned;
  if (typeof obj.casterVariant === "boolean") out.casterVariant = obj.casterVariant;
  const rawRarity = Array.isArray(obj.rarity) ? obj.rarity : typeof obj.rarity === "string" ? [obj.rarity] : [];
  /** @type {string[]} */
  const rarities = [];
  for (const r of rawRarity) {
    const code = parseRarityToken(r);
    if (code && !rarities.includes(code)) rarities.push(code);
  }
  out.rarity = rarities;
  if (Array.isArray(obj.size)) {
    /** @type {string[]} */
    const sizes = [];
    for (const s of obj.size) {
      const code = normalizeSizeFilterCode(s);
      if (code && !sizes.includes(code)) sizes.push(code);
    }
    out.size = sizes;
  }
  if (Array.isArray(obj.cr) && obj.cr.length === 2 && typeof obj.cr[0] === "number" && Number.isFinite(obj.cr[0])) {
    const maxCr = obj.cr[1] == null ? null : typeof obj.cr[1] === "number" && Number.isFinite(obj.cr[1]) ? obj.cr[1] : null;
    out.cr = [obj.cr[0], maxCr];
  }
  if (Array.isArray(obj.tiers)) {
    out.tiers = obj.tiers.filter(
      /** @returns {t is number | "none"} */ t => t === "none" || (typeof t === "number" && Number.isFinite(t))
    );
  }
  if (Array.isArray(obj.rules)) {
    /** @type {CatalogFilterRule[]} */
    const normalizedRules = [];
    for (const r of obj.rules) {
      if (!r || typeof r !== "object" || typeof /** @type {Record<string, unknown>} */ (r).key !== "string") continue;
      const rule = {.../** @type {CatalogFilterRule} */ (/** @type {unknown} */ (r))};
      if (rule.key === "caster" && typeof rule.value === "string") {
        rule.value = normalizeCasterFilterKey(rule.value);
      } else if (rule.key === "size" && typeof rule.value === "string") {
        const sz = normalizeSizeFilterCode(rule.value);
        if (!sz) continue;
        rule.value = sz;
      } else if (rule.key === "partition" && typeof rule.value === "string") {
        rule.value = normalizePartitionFilterCode(rule.value);
      }
      normalizedRules.push(rule);
    }
    out.rules = normalizedRules;
  }
  return out;
}

/**
 * @param {unknown} a
 * @param {unknown} b
 * @param {UniLang} [lang]
 */
function compareValues(a, b, lang = "zh") {
  if (a == null) return b == null ? 0 : 1;
  if (b == null) return -1;
  if (typeof a === "number" && typeof b === "number") return a - b;
  return compareStrings(a, b, lang);
}

/**
 * @param {string} pageKind
 * @param {UniLang} [lang]
 * @param {CatalogData | null} [catalog]
 * @returns {Record<string, string>}
 */
function sortDefsForPage(pageKind, lang = "zh", catalog = null) {
  /** @param {string} zh @param {string} en */
  const L = (zh, en) => (lang === "en" ? en : zh);
  if (pageKind === "bestiary") {
    return {
      catalog: L("按挑战等级", "By CR"),
      name: L("按名称", "By Name"),
      type: L("按生物类型", "By Type"),
      ac: L("按 AC", "By AC"),
      hp: L("按 HP", "By HP"),
      source: L("按来源", "By Source"),
    };
  }
  if (pageKind === "items") {
    return {
      catalog: L("默认分组", "Default"),
      name: L("按名称", "By Name"),
      rarity: L("按稀有度", "By Rarity"),
      type: L("按类别", "By Category"),
      attunement: L("按同调", "By Attunement"),
      cost: L("按价值", "By Value"),
      weight: L("按重量", "By Weight"),
      source: L("按来源", "By Source"),
    };
  }
  if (pageKind === "spells") {
    return {
      catalog: L("按环阶", "By Level"),
      name: L("按名称", "By Name"),
      school: L("按学派", "By School"),
      source: L("按来源", "By Source"),
    };
  }
  if (pageKind === "races") {
    return {
      catalog: L("书目", "Default"),
      name: L("名称", "Name"),
      ability: L("属性", "Ability"),
      size: L("体型", "Size"),
      source: L("来源", "Source"),
    };
  }
  if (pageKind === "feats" || pageKind === "optionalfeatures") {
    return {
      catalog: L("按分类", "By Category"),
      name: L("按名称", "By Name"),
      reqLv: L("按需求等级", "By Level"),
      source: L("按来源", "By Source"),
    };
  }
  if (pageKind === "backgrounds") {
    return {
      catalog: L("按分类", "By Category"),
      name: L("按名称", "By Name"),
      source: L("按来源", "By Source"),
    };
  }
  const kinds = new Set(
    (catalog?.rows || []).map(r => (lang === "en" ? r.metaEn || r.metaZh : r.metaZh || r.metaEn)).filter(Boolean)
  );
  if (kinds.size >= 2) {
    return {catalog: L("按名称", "By Name"), group: L("按类型", "By Kind"), source: L("按来源", "By Source")};
  }
  return {catalog: L("按名称", "By Name"), source: L("按来源", "By Source")};
}

/**
 * @param {string} pageKind
 * @param {CatalogData} catalog
 * @param {SourcesMap} sourcesMap
 * @param {UniLang} [lang]
 * @param {{
 *   showMechanics?: boolean;
 *   scopeCtx?: UniScopeContext | null;
 *   selectedCasterKeys?: Set<string>;
 *   presentCasterKeys?: Set<string> | null;
 *   selectedSubclassKeys?: Set<string>;
 *   presentSubclassIndices?: Set<number> | null;
 *   rarities?: Record<string, VocabEntry> | null;
 * }} [opts]
 * @returns {ModalFieldDef[]}
 */
function buildModalFieldDefs(
  pageKind,
  catalog,
  sourcesMap,
  lang = "zh",
  {
    showMechanics = false,
    scopeCtx = null,
    selectedCasterKeys = new Set(),
    presentCasterKeys = null,
    selectedSubclassKeys = new Set(),
    presentSubclassIndices = null,
    rarities = null,
  } = {}
) {
  /** @param {string} zh @param {string} en */
  const L = (zh, en) => (lang === "en" ? en : zh);
  const rows = catalog?.rows || [];
  /** @type {ModalFieldDef[]} */
  const fields = [];

  /**
   * @param {(row: CatalogRow) => unknown} extractor
   * @param {(v: string) => string} [labelFn]
   */
  const distinctOptions = (extractor, labelFn = v => v) => {
    /** @type {Map<string, number>} */
    const counts = new Map();
    for (const r of rows) {
      const vals = extractor(r);
      for (const v of Array.isArray(vals) ? vals : vals != null && vals !== "" ? [vals] : []) {
        counts.set(String(v), (counts.get(String(v)) || 0) + 1);
      }
    }
    return [...counts.keys()]
      .sort((a, b) => collator.compare(String(labelFn(a)), String(labelFn(b))))
      .map(v => ({value: v, label: `${labelFn(v)} (${counts.get(v)})`}));
  };

  /** @type {Record<string, string>} */
  const DAMAGE_LABELS = Object.fromEntries(
    Object.entries(MECH_DAMAGE_LABELS).map(([k, [zh, en]]) => [k, L(zh, en)])
  );
  /** @type {Record<string, string>} */
  const SAVE_LABELS = Object.fromEntries(
    Object.entries(ABILITY_LABELS).map(([k, [zh, en]]) => [k, L(zh, en)])
  );
  /** @type {Record<string, string>} */
  const COND_LABELS = {
    blinded: L("目盲", "Blinded"),
    charmed: L("魅惑", "Charmed"),
    deafened: L("耳聋", "Deafened"),
    exhaustion: L("力竭", "Exhaustion"),
    frightened: L("恐慌", "Frightened"),
    grappled: L("受擒", "Grappled"),
    incapacitated: L("失能", "Incapacitated"),
    invisible: L("隐形", "Invisible"),
    paralyzed: L("麻痹", "Paralyzed"),
    petrified: L("石化", "Petrified"),
    poisoned: L("中毒", "Poisoned"),
    prone: L("倒地", "Prone"),
    restrained: L("束缚", "Restrained"),
    stunned: L("震慑", "Stunned"),
    unconscious: L("昏迷", "Unconscious"),
  };
  /** @type {Record<string, string>} */
  const SPELL_ATK_LABELS = {
    M: L("近战法术攻击", "Melee Spell Attack"),
    R: L("远程法术攻击", "Ranged Spell Attack"),
  };
  /** @type {Record<string, string>} */
  const CAST_TIME_LABELS = {
    action: L("动作", "Action"),
    bonus: L("附赠动作", "Bonus Action"),
    reaction: L("反应", "Reaction"),
    round: L("轮", "Round(s)"),
    minute: L("分钟级", "Minute(s)"),
    hour: L("小时级", "Hour(s)"),
    "free-action": L("自由动作", "Free Action"),
    special: L("特殊", "Special"),
    none: L("无", "None"),
  };
  /** @type {Record<string, string>} */
  const ITEM_PROP_LABELS = {
    "+1": L("+1 加值", "+1 Bonus"),
    "+2": L("+2 加值", "+2 Bonus"),
    "+3": L("+3 加值", "+3 Bonus"),
    bonusWeapon: L("武器攻击/伤害加值", "Weapon Attack/Damage Bonus"),
    bonusAc: L("护甲 AC 加值", "AC Bonus"),
    bonusSpell: L("法术攻击/豁免 DC 加值", "Spell Attack / Save DC Bonus"),
    bonusSave: L("豁免检定加值", "Saving Throw Bonus"),
    charges: L("含充能", "Has Charges"),
    spells: L("附带法术", "Attached Spells"),
    cursed: L("诅咒物品", "Cursed"),
  };

  const pushAbilityField = () => {
    if (!rows.some(r => r.ab?.length)) return;
    /** @type {Map<string, number>} */
    const counts = new Map();
    let noneCount = 0;
    for (const r of rows) {
      if (r.ab?.length) {
        for (const k of r.ab) counts.set(k, (counts.get(k) || 0) + 1);
      } else {
        noneCount++;
      }
    }
    /** @type {Array<{value: string; label: string}>} */
    const abOpts = ABILITY_CODES.filter(k => counts.has(k)).map(k => ({
      value: k,
      label: `${L(ABILITY_LABELS[k][0], ABILITY_LABELS[k][1])} (${counts.get(k)})`,
    }));
    if (noneCount > 0) {
      abOpts.push({value: "none", label: `${L("无属性加值", "No Ability Bonus")} (${noneCount})`});
    }
    fields.push({
      key: "ab",
      label: L("属性加值", "Ability Bonus"),
      options: abOpts,
      extract: r => (r.ab?.length ? r.ab : ["none"]),
    });
  };
  const pushReqLevelField = () => {
    if (!rows.some(r => r.reqLv != null)) return;
    fields.push({
      key: "reqLv",
      label: L("需求等级", "Required Level"),
      numeric: true,
      min: 0,
      max: 20,
      extract: r => r.reqLv ?? 0,
    });
  };

  if (pageKind === "spells") {
    fields.push({
      key: "level",
      label: L("环阶", "Spell Level"),
      options: Array.from({length: 10}, (_, lv) => ({
        value: String(lv),
        label: lv === 0 ? L("戏法 (0环)", "Cantrip (0)") : L(`${lv} 环`, `Level ${lv}`),
      })),
      extract: r => String(r.level ?? 0),
    });
    fields.push({
      key: "school",
      label: L("法术学派", "School"),
      options: SPELL_SCHOOLS.map(([k, zh, en]) => ({value: k, label: L(zh, en)})),
      extract: r => r.school,
    });
    fields.push({
      key: "caster",
      label: L("可用职业", "Class"),
      options: resolveScopedSpellCasterOptions(catalog, sourcesMap, lang, {
        scopeCtx,
        selectedKeys: selectedCasterKeys,
        presentKeys: presentCasterKeys,
      }).map(({value, label, group, searchText}) =>
        group ? {value, label, group, searchText} : {value, label, searchText}
      ),
      extract: r => r.casters || [],
    });
    const subTable = catalog?.spellSubclasses || [];
    const subOpts = resolveScopedSpellSubclassOptions(catalog, sourcesMap, lang, {
      scopeCtx,
      selectedKeys: selectedSubclassKeys,
      presentIndices: presentSubclassIndices,
    });
    if (subOpts.length) {
      fields.push({
        key: "subclass",
        label: L("可用子职", "Subclass"),
        options: subOpts,
        extract: r => (r.subs || []).map(idx => subTable[idx]?.key).filter(Boolean),
      });
    }
    const grantCounts = new Map();
    for (const r of rows) {
      for (const g of r.grants || []) {
        grantCounts.set(g, (grantCounts.get(g) || 0) + 1);
      }
    }
    const grantOpts = SPELL_GRANT_TYPES.filter(([k]) => grantCounts.has(k)).map(([k, zh, en]) => ({
      value: k,
      label: `${L(zh, en)} (${grantCounts.get(k)})`,
    }));
    if (grantOpts.length) {
      fields.push({
        key: "grant",
        label: L("获取途径", "Granted By"),
        options: grantOpts,
        extract: r => r.grants || [],
      });
    }
    fields.push({
      key: "prop",
      label: L("施法特性", "Tags"),
      options: [
        {value: "conc", label: L("专注", "Concentration")},
        {value: "ritual", label: L("仪式", "Ritual")},
      ],
      extract: r => [...(r.conc ? ["conc"] : []), ...(r.ritual ? ["ritual"] : [])],
    });
    const castTimeOpts = distinctOptions(r => r.castTime || [], v => CAST_TIME_LABELS[v] || v);
    if (castTimeOpts.length) {
      fields.push({key: "castTime", label: L("施法时间", "Casting Time"), options: castTimeOpts, extract: r => r.castTime || []});
    }
    const dmgOpts = distinctOptions(r => r.dmg, v => DAMAGE_LABELS[v] || v);
    if (dmgOpts.length) fields.push({key: "dmg", label: L("伤害类型", "Damage Type"), options: dmgOpts, extract: r => r.dmg || []});
    const saveOpts = distinctOptions(r => r.save, v => SAVE_LABELS[v] || v.toUpperCase());
    if (saveOpts.length) fields.push({key: "save", label: L("豁免属性", "Saving Throw"), options: saveOpts, extract: r => r.save || []});
    const atkOpts = distinctOptions(r => r.atk, v => SPELL_ATK_LABELS[v] || v);
    if (atkOpts.length) fields.push({key: "atk", label: L("法术攻击", "Spell Attack"), options: atkOpts, extract: r => r.atk || []});
    const condOpts = distinctOptions(r => r.cond, v => COND_LABELS[v] || v);
    if (condOpts.length) fields.push({key: "cond", label: L("施加状态", "Condition Inflicted"), options: condOpts, extract: r => r.cond || []});
  } else if (pageKind === "bestiary") {
    fields.push({
      key: "crNum",
      label: L("挑战等级 (数值)", "CR (Numeric)"),
      numeric: true,
      min: 0,
      max: 30,
      extract: r => (r.crNum != null && r.crNum < 100 ? r.crNum : null),
    });
    fields.push({
      key: "type",
      label: L("生物类型", "Creature Type"),
      options: CREATURE_TYPES.map(([k, zh, en]) => ({value: k, label: L(zh, en)})),
      extract: r => r.type,
    });
    fields.push({
      key: "size",
      label: L("体型", "Size"),
      options: Object.entries(SIZE_LABELS).map(([k, [zh, en]]) => ({value: k, label: L(zh, en)})),
      extract: r => r.sizes || [],
    });
    const envOpts = distinctOptions(r => r.env);
    if (envOpts.length) fields.push({key: "env", label: L("栖息环境", "Environment"), options: envOpts, extract: r => r.env || []});
    fields.push({key: "ac", label: L("护甲等级 AC", "Armor Class"), numeric: true, min: 0, max: 30, extract: r => r.ac});
    fields.push({key: "hp", label: L("生命值 HP", "Hit Points"), numeric: true, min: 1, max: 1000, extract: r => r.hp});
    fields.push({
      key: "misc",
      label: L("特殊属性", "Traits"),
      options: [
        {value: "leg", label: L("传奇生物 / 巢穴", "Legendary")},
        {value: "npc", label: L("具名 / 冒险 NPC", "Named NPC")},
      ],
      extract: r => [...(r.leg ? ["leg"] : []), ...(r.npc ? ["npc"] : [])],
    });
    const mDmgOpts = distinctOptions(r => r.dmg, v => DAMAGE_LABELS[v] || v);
    if (mDmgOpts.length) fields.push({key: "dmg", label: L("造成伤害类型", "Damage Dealt"), options: mDmgOpts, extract: r => r.dmg || []});
    const mSaveOpts = distinctOptions(r => r.save, v => SAVE_LABELS[v] || v.toUpperCase());
    if (mSaveOpts.length) fields.push({key: "save", label: L("强迫豁免属性", "Saving Throw Forced"), options: mSaveOpts, extract: r => r.save || []});
    const mCondOpts = distinctOptions(r => r.cond, v => COND_LABELS[v] || v);
    if (mCondOpts.length) fields.push({key: "cond", label: L("施加状态", "Condition Inflicted"), options: mCondOpts, extract: r => r.cond || []});
  } else if (pageKind === "items") {
    fields.push({
      key: "rarity",
      label: L("稀有度", "Rarity"),
      options: getRarityEntries(rarities).map(([k, zh, en]) => ({value: k, label: L(zh, en)})),
      extract: r => r.rarity || "none",
    });
    fields.push({
      key: "partition",
      label: L("大类分区", "Partition"),
      options: ITEM_PARTITIONS.map(([k, zh, en]) => ({value: k, label: L(zh, en)})),
      extract: r => r.partition,
    });
    fields.push({
      key: "attune",
      label: L("同调需求", "Attunement"),
      options: [
        {value: "yes", label: L("需要同调", "Requires Attunement")},
        {value: "no", label: L("无需同调", "No Attunement")},
      ],
      extract: r => (r.attune ? "yes" : "no"),
    });
    fields.push({
      key: "magic",
      label: L("魔法 / 普通", "Magic / Mundane"),
      options: [
        {value: "magic", label: L("魔法物品", "Magic Item")},
        {value: "mundane", label: L("普通物品", "Mundane Item")},
      ],
      extract: r => (r.m ? "mundane" : "magic"),
    });
    const itemPropOpts = distinctOptions(r => r.props, v => ITEM_PROP_LABELS[v] || v);
    if (itemPropOpts.length) fields.push({key: "props", label: L("魔法属性", "Magic Properties"), options: itemPropOpts, extract: r => r.props || []});
    fields.push({key: "costGp", label: L("价值 (gp)", "Cost (gp)"), numeric: true, min: 0, extract: r => (r.cost != null ? r.cost / 100 : null)});
    fields.push({key: "weight", label: L("重量 (磅)", "Weight (lb.)"), numeric: true, min: 0, extract: r => r.weight});
  } else if (pageKind === "feats") {
    const catOpts = distinctOptions(r => (lang === "en" ? r.gEn || r.g : r.g));
    if (catOpts.length) fields.push({key: "cat", label: L("专长类别", "Category"), options: catOpts, extract: r => [r.g, r.gEn].filter(Boolean)});
    pushAbilityField();
    pushReqLevelField();
  } else if (pageKind === "backgrounds") {
    pushAbilityField();
  } else if (pageKind === "optionalfeatures") {
    const ftOpts = distinctOptions(r => (lang === "en" ? r.gEn || r.g : r.g));
    if (ftOpts.length) {
      fields.push({
        key: "ft",
        label: L("选项类别", "Feature Type"),
        options: ftOpts,
        extract: r => [
          r.g,
          r.gEn,
          ...(r.ft || []).map(x => String(x).toUpperCase()),
          ...(r.ft || []).map(x => String(x).toLowerCase()),
        ].filter(Boolean),
      });
    }
    pushReqLevelField();
  } else if (pageKind === "races") {
    fields.push({
      key: "size",
      label: L("体型", "Size"),
      options: Object.entries(SIZE_LABELS).map(([k, [zh, en]]) => ({value: k, label: L(zh, en)})),
      extract: r => r.sizes || [],
    });
    fields.push({
      key: "sub",
      label: L("种族层级", "Rank"),
      options: [
        {value: "species", label: L("基础种族", "Base Species")},
        {value: "subspecies", label: L("亚种 / 支系", "Subspecies")},
      ],
      extract: r => (r.sub ? "subspecies" : "species"),
    });
    pushAbilityField();
  } else {
    const metaOpts = distinctOptions(r => (lang === "en" ? r.metaEn || r.metaZh : r.metaZh || r.metaEn));
    if (metaOpts.length > 1) {
      fields.push({
        key: "subkind",
        label: L("子类别", "Category"),
        options: metaOpts,
        extract: r => (lang === "en" ? r.metaEn || r.metaZh : r.metaZh || r.metaEn),
      });
    }
  }

  // Universal fields across all 25 catalog pages
  fields.push({
    key: "edition",
    label: L("规则版本", "Edition"),
    options: [
      {value: "24", label: "2024 (5.5e)"},
      {value: "14", label: "2014 (5e)"},
    ],
    extract: r => r.ed,
  });
  fields.push({
    key: "langCov",
    label: L("语种收录", "Language Availability"),
    options: [
      {value: "has-zh", label: L("含中文（双语 + 仅中文）", "Has Chinese")},
      {value: "bi", label: L("中英双语", "Bilingual (ZH + EN)")},
      {value: "zh-only", label: L("仅中文", "Chinese Only")},
      {value: "en-only", label: L("仅英文", "English Only")},
    ],
    extract: r => {
      const st = (r.langs?.length || 0) >= 2 ? "bi" : r.langs?.[0] === "zh" ? "zh-only" : "en-only";
      return r.langs?.includes("zh") ? [st, "has-zh"] : [st];
    },
  });
  if (showMechanics) {
    if (rows.some(r => r.mech)) {
      fields.push({
        key: "mechanics",
        label: L("规则拆解", "Structured Rules"),
        options: [
          {value: "has", label: L("已拆解规则结构", "Has Structured Rules")},
          {value: "full_auto", label: L(READINESS_LABELS.full_auto.zh, READINESS_LABELS.full_auto.en)},
          {value: "auto_with_prompts", label: L(READINESS_LABELS.auto_with_prompts.zh, READINESS_LABELS.auto_with_prompts.en)},
          {value: "partial_manual", label: L(READINESS_LABELS.partial_manual.zh, READINESS_LABELS.partial_manual.en)},
          {value: "none", label: L("仅原文（未拆解）", "Text Only (Unstructured)")},
        ],
        extract: r => (r.mech ? ["has", r.mech] : ["none"]),
      });
    }
    const mechActOpts = distinctOptions(r => r.mechAct || [], v => mechPairLabel(ACTIVATION_LABELS, v, lang));
    if (mechActOpts.length) {
      fields.push({key: "mechAct", label: L("动作类型", "Action Economy"), options: mechActOpts, extract: r => r.mechAct || []});
    }
    if (rows.some(r => typeof r.mechConc === "boolean")) {
      fields.push({
        key: "mechConc",
        label: L("专注占用", "Concentration"),
        options: [
          {value: "yes", label: L("需要专注", "Requires Concentration")},
          {value: "no", label: L("无需专注", "No Concentration")},
        ],
        extract: r => (r.mechConc === true ? "yes" : r.mechConc === false ? "no" : null),
      });
    }
    const mechHookOpts = distinctOptions(r => r.mechHook || [], v => mechPairLabel(HOOK_EVENT_LABELS, v, lang));
    if (mechHookOpts.length) {
      fields.push({key: "mechHook", label: L("触发时机", "Trigger Timing"), options: mechHookOpts, extract: r => r.mechHook || []});
    }
    const mechOpOpts = distinctOptions(r => r.mechOp || [], v => mechPairLabel(OP_LABELS, v, lang));
    if (mechOpOpts.length) {
      fields.push({key: "mechOp", label: L("效果类型", "Effect Type"), options: mechOpOpts, extract: r => r.mechOp || []});
    }
    const mechCarrierOpts = distinctOptions(r => r.mechCarrier || [], v => mechPairLabel(CARRIER_LABELS, v, lang));
    if (mechCarrierOpts.length) {
      fields.push({key: "mechCarrier", label: L("持续作用对象", "Affected Target / Area"), options: mechCarrierOpts, extract: r => r.mechCarrier || []});
    }
    const mechResetOpts = distinctOptions(r => r.mechReset || [], v => mechPairLabel(RESET_LABELS, v, lang));
    if (mechResetOpts.length) {
      fields.push({key: "mechReset", label: L("恢复周期", "Recovery Period"), options: mechResetOpts, extract: r => r.mechReset || []});
    }
  }
  const srcOpts = distinctOptions(
    r => r.s,
    s => {
      const sm = sourcesMap?.[s];
      return sm ? `${sm.abv} · ${lang === "en" ? sm.en : sm.zh}` : s;
    }
  );
  if (srcOpts.length > 1) {
    fields.push({
      key: "source",
      label: L("来源书目", "Source"),
      options: srcOpts,
      extract: r => r.s,
    });
  }
  return fields;
}

export class CatalogFilters {
  /** @param {() => void} onChange */
  constructor(onChange) {
    this.state = defaultFilters();
    this.onChange = onChange;
    this.pageKind = "items";
    /** @type {CatalogData | null} */
    this.catalog = null;
    /** @type {SourcesMap} */
    this.sourcesMap = {};
    /** @type {UniLang} */
    this.lang = "zh";
    this.tierSort = false;
    /** @type {(() => ((row: CatalogRow) => number | "none" | null | undefined) | null) | null} */
    this.tierOf = null;
    this.showMechanics = false;
    /** @type {UniScopeContext | null} */
    this.scopeCtx = null;
    /** @type {Set<string> | null} */
    this.presentCasterKeys = null;
    /** @type {Set<number> | null} */
    this.presentSubclassIndices = null;
    /** @type {Record<string, VocabEntry> | null} */
    this.rarityVocab = null;
    /** @type {ModalFieldDef[]} */
    this.fields = [];
    /** @type {Record<string, string>} */
    this.sortNames = {};
    /** @type {Map<string, number>} */
    this.groupRank = new Map();
    /** @type {Array<{value: string; label: string}>} */
    this.typeOptions = [];
    this.bind();
  }

  bind() {
    const orderEl = /** @type {HTMLSelectElement | null} */ (byId("order-field"));
    if (orderEl) orderEl.onchange = () => this.sortBy(orderEl.value, false);
    const revEl = byId("reverse");
    if (revEl) revEl.onclick = () => this.sortBy(this.state.sort, !this.state.desc);
    const quickSortEl = /** @type {HTMLSelectElement | null} */ (byId("quick-sort"));
    if (quickSortEl) quickSortEl.onchange = () => this.sortBy(quickSortEl.value, false);
    const quickDirEl = byId("quick-dir");
    if (quickDirEl) quickDirEl.onclick = () => this.sortBy(this.state.sort, !this.state.desc);
    const fieldEl = /** @type {HTMLSelectElement | null} */ (byId("field"));
    if (fieldEl) fieldEl.onchange = () => this.fieldChanged();
    const addFilterEl = byId("add-filter");
    if (addFilterEl) {
      addFilterEl.onclick = () => {
        const curField = /** @type {HTMLSelectElement | null} */ (byId("field"));
        const f = this.fields.find(x => x.key === curField?.value);
        if (!f) return;
        /** @type {CatalogFilterRule} */
        const rule = {key: f.key};
        if (f.numeric) {
          const minEl = /** @type {HTMLInputElement | null} */ (byId("minimum"));
          const maxEl = /** @type {HTMLInputElement | null} */ (byId("maximum"));
          const minRaw = minEl?.value || "";
          const maxRaw = maxEl?.value || "";
          if (minRaw === "" && maxRaw === "") return;
          if (minRaw !== "" && maxRaw !== "" && +minRaw > +maxRaw) return;
          if (minRaw !== "") rule.min = +minRaw;
          if (maxRaw !== "") rule.max = +maxRaw;
        } else {
          const valEl = /** @type {HTMLSelectElement | null} */ (byId("filter-value"));
          const opEl = /** @type {HTMLSelectElement | null} */ (byId("operator"));
          rule.value = valEl?.value || "";
          if (!rule.value) return;
          rule.exclude = opEl?.value === "exclude";
        }
        const encoded = JSON.stringify(rule);
        if (!this.state.rules.some(v => JSON.stringify(v) === encoded)) {
          this.state.rules.push(rule);
        }
        this.onChange();
      };
    }
    const resetEl = byId("reset");
    if (resetEl) {
      resetEl.onclick = () => {
        this.state = defaultFilters();
        this.onChange();
      };
    }
    const variantToggleEl = byId("caster-variant-toggle");
    if (variantToggleEl) {
      variantToggleEl.onclick = () => {
        this.state.casterVariant = !this.state.casterVariant;
        this.onChange();
      };
    }
    const filterBtnEl = byId("filter-button");
    if (filterBtnEl) {
      filterBtnEl.onclick = () => {
        this.paintFields();
        const dlg = /** @type {HTMLDialogElement | null} */ (byId("filters"));
        dlg?.showModal();
      };
    }
  }

  /**
   * @param {string} pageKind
   * @param {CatalogData | null} catalog
   * @param {SourcesMap | undefined} sourcesMap
   * @param {UniLang} [lang]
   * @param {{
   *   showMechanics?: boolean;
   *   scopeCtx?: UniScopeContext | null;
   *   rarities?: Record<string, VocabEntry> | null;
   * }} [opts]
   */
  configure(
    pageKind,
    catalog,
    sourcesMap,
    lang = "zh",
    {showMechanics = this.showMechanics, scopeCtx = this.scopeCtx, rarities = this.rarityVocab} = {}
  ) {
    this.pageKind = pageKind;
    this.catalog = catalog;
    this.sourcesMap = sourcesMap || {};
    this.lang = lang;
    this.showMechanics = Boolean(showMechanics);
    this.scopeCtx = scopeCtx ?? null;
    this.rarityVocab = rarities ?? null;
    if (catalog && pageKind === "spells") {
      const facets = collectScopedSpellFacets(catalog, this.scopeCtx, this.sourcesMap);
      this.presentCasterKeys = facets.casterKeys;
      this.presentSubclassIndices = facets.subIndices;
    } else {
      this.presentCasterKeys = null;
      this.presentSubclassIndices = null;
    }
    this.sortNames = sortDefsForPage(pageKind, lang, catalog);
    if (this.tierSort) {
      this.sortNames = {...this.sortNames, tier: lang === "en" ? "By Tier" : "按站长评"};
    }
    if (
      (pageKind === "spells" && this.state.sort === "level") ||
      (pageKind === "bestiary" && this.state.sort === "cr") ||
      (["feats", "backgrounds", "optionalfeatures"].includes(pageKind) && this.state.sort === "group")
    ) {
      this.state.sort = "catalog";
    }
    if (!Object.hasOwn(this.sortNames, this.state.sort)) {
      this.state.sort = "catalog";
      this.state.desc = false;
    }

    this.groupRank = new Map();
    const rows = catalog?.rows || [];
    for (let i = 0; i < rows.length; i++) {
      const title = (lang === "en" ? rows[i].gEn || rows[i].g : rows[i].g) || "";
      if (title && !this.groupRank.has(title)) this.groupRank.set(title, i);
    }

    if (typeof document !== "undefined") {
      const columns = document.querySelector(".columns");
      if (columns) {
        columns.replaceChildren(
          ...Object.entries(this.sortNames).map(([k, lbl]) => {
            const b = node("button", "", lbl);
            b.type = "button";
            b.dataset.sort = k;
            b.onclick = () => this.sortBy(k, this.state.sort === k && !this.state.desc);
            return b;
          })
        );
      }
      const orderField = byId("order-field");
      if (orderField) {
        orderField.replaceChildren(...Object.entries(this.sortNames).map(([k, v]) => new Option(v, k)));
      }
      const quickSort = byId("quick-sort");
      if (quickSort) {
        quickSort.replaceChildren(...Object.entries(this.sortNames).map(([k, v]) => new Option(v, k)));
        quickSort.setAttribute("aria-label", lang === "en" ? "Sort list" : "列表排序");
      }

      // Build type/category options in memory for dynamic `<select class="chip type">`
      if (catalog && pageKind === "bestiary") {
        const present = new Set(catalog.rows.map(r => r.type).filter(Boolean));
        this.typeOptions = [
          {value: "", label: lang === "en" ? "All Types" : "全部类型"},
          ...CREATURE_TYPES.filter(([k]) => present.has(k)).map(([k, zh, en]) => ({value: k, label: lang === "en" ? en : zh})),
        ];
      } else if (catalog && pageKind === "items") {
        const present = new Set(catalog.rows.map(r => r.partition).filter(Boolean));
        this.typeOptions = [
          {value: "", label: lang === "en" ? "All Categories" : "全部类别"},
          ...ITEM_PARTITIONS.filter(([k]) => present.has(k)).map(([k, zh, en]) => ({value: k, label: lang === "en" ? en : zh})),
        ];
      } else {
        this.typeOptions = [];
      }
    }

    this._rebuildFields();
  }

  _rebuildFields() {
    if (this.catalog) {
      const selectedCasterKeys = new Set(
        this.state.rules.filter(r => r.key === "caster" && r.value != null).map(r => String(r.value))
      );
      const selectedSubclassKeys = new Set(
        this.state.rules.filter(r => r.key === "subclass" && r.value != null).map(r => String(r.value))
      );
      this.fields = buildModalFieldDefs(this.pageKind, this.catalog, this.sourcesMap, this.lang, {
        showMechanics: this.showMechanics,
        scopeCtx: this.scopeCtx,
        selectedCasterKeys,
        presentCasterKeys: this.presentCasterKeys,
        selectedSubclassKeys,
        presentSubclassIndices: this.presentSubclassIndices,
        rarities: this.rarityVocab,
      });
    } else {
      this.fields = [];
    }
    const dlg = /** @type {HTMLDialogElement | null} */ (byId("filters"));
    if (dlg?.open) this.paintFields();
    this.sync();
  }

  /** @param {boolean} on */
  setShowMechanics(on) {
    const next = Boolean(on);
    if (this.showMechanics === next) return;
    this.showMechanics = next;
    if (this.catalog) this._rebuildFields();
  }

  /** @param {boolean} on */
  setTierSort(on) {
    if (!!this.tierSort === on) return;
    this.tierSort = on;
    this.configure(this.pageKind, this.catalog, this.sourcesMap, this.lang);
  }

  /**
   * @param {string} key
   * @param {boolean} desc
   */
  sortBy(key, desc) {
    this.state.sort = key;
    this.state.desc = desc;
    this.onChange();
  }

  paintFields() {
    const select = /** @type {HTMLSelectElement | null} */ (byId("field"));
    if (!select) return;
    const old = select.value;
    select.replaceChildren(...this.fields.map(f => new Option(f.label, f.key)));
    if (this.fields.some(f => f.key === old)) select.value = old;
    this.fieldChanged();
  }

  fieldChanged() {
    const fieldEl = /** @type {HTMLSelectElement | null} */ (byId("field"));
    const minEl = /** @type {HTMLInputElement | null} */ (byId("minimum"));
    const maxEl = /** @type {HTMLInputElement | null} */ (byId("maximum"));
    const valEl = /** @type {HTMLSelectElement | null} */ (byId("filter-value"));
    const f = this.fields.find(x => x.key === fieldEl?.value);
    const numeric = !!f?.numeric;
    for (const id of ["filter-kind", "filter-value-label"]) {
      const el = byId(id);
      if (el) el.hidden = numeric;
    }
    for (const id of ["minimum-label", "maximum-label"]) {
      const el = byId(id);
      if (el) el.hidden = !numeric;
    }
    if (minEl) {
      minEl.value = "";
      minEl.hidden = !numeric;
      if (numeric) minEl.placeholder = f?.min != null ? String(f.min) : "";
    }
    if (maxEl) {
      maxEl.value = "";
      maxEl.hidden = !numeric;
      if (numeric) maxEl.placeholder = f?.max != null ? String(f.max) : "";
    }
    if (!numeric && valEl) {
      /** @type {Array<HTMLOptGroupElement | HTMLOptionElement>} */
      const children = [];
      let lastGrp = "";
      /** @type {HTMLOptGroupElement | null} */
      let grpEl = null;
      for (const o of f?.options || []) {
        const grp = o.group || "";
        const opt = new Option(o.label, o.value);
        if (o.searchText) opt.dataset.search = o.searchText;
        if (!grp) {
          lastGrp = "";
          grpEl = null;
          children.push(opt);
          continue;
        }
        if (grp !== lastGrp || !grpEl) {
          grpEl = node("optgroup");
          grpEl.label = grp;
          children.push(grpEl);
          lastGrp = grp;
        }
        grpEl.append(opt);
      }
      valEl.replaceChildren(...children);
    }
  }

  sync() {
    if (typeof document === "undefined") return;
    const s = this.state;
    /** @param {string} zh @param {string} en */
    const L = (zh, en) => (this.lang === "en" ? en : zh);
    const orderEl = /** @type {HTMLSelectElement | null} */ (byId("order-field"));
    if (orderEl) orderEl.value = s.sort;
    const dirTip = s.desc
      ? L("当前降序，点击改为升序", "Descending (click for ascending)")
      : L("当前升序，点击改为降序", "Ascending (click for descending)");
    const revEl = byId("reverse");
    if (revEl) {
      revEl.replaceChildren(icon(s.desc ? "arrowDown" : "arrowUp", {size: 14}));
      revEl.title = dirTip;
      revEl.setAttribute("aria-label", dirTip);
    }
    const quickSort = /** @type {HTMLSelectElement | null} */ (byId("quick-sort"));
    if (quickSort && Object.hasOwn(this.sortNames, s.sort)) quickSort.value = s.sort;
    const quickDir = byId("quick-dir");
    if (quickDir) {
      quickDir.replaceChildren(icon(s.desc ? "arrowDown" : "arrowUp", {size: 13}));
      quickDir.title = dirTip;
      quickDir.setAttribute("aria-label", dirTip);
    }
    const listSort = byId("list-sort");
    if (listSort) {
      if (s.sort !== "catalog" || s.desc) listSort.dataset.active = "1";
      else delete listSort.dataset.active;
    }

    for (const b of document.querySelectorAll("[data-sort]")) {
      if (!(b instanceof HTMLElement)) continue;
      const sortKey = b.dataset.sort || "";
      const on = sortKey === s.sort;
      b.setAttribute("aria-pressed", String(on));
      const baseLbl = this.sortNames[sortKey] || (b.textContent || "").replace(/\s*[↑↓]$/, "");
      const arrow = on && !(b.closest("#family-sort") && sortKey === "catalog") ? (s.desc ? " ↓" : " ↑") : "";
      b.textContent = baseLbl + arrow;
    }

    const visibleRules = s.rules.filter(r => this.showMechanics || !isMechanicsFilterKey(r.key));
    const nonQuickRules = visibleRules.filter(r => !r.quick);
    const filterTitleEl = byId("filter-title");
    if (filterTitleEl) filterTitleEl.textContent = L("筛选", "Filters");
    const spellOpts = byId("spell-filter-opts");
    if (spellOpts) spellOpts.hidden = this.pageKind !== "spells";
    const variantToggle = byId("caster-variant-toggle");
    if (variantToggle) {
      variantToggle.textContent = L("含可选扩展法术", "Incl. Optional Class Lists");
      variantToggle.title = L("同时匹配 TCE 等可选职业扩展法术表", "Also match optional class spell lists such as TCE");
      variantToggle.setAttribute("aria-pressed", String(Boolean(s.casterVariant)));
    }
    const filterBtn = byId("filter-button");
    if (filterBtn) {
      const baseTip = L("高级筛选与排序", "Advanced filters & sorting");
      const fullTip = nonQuickRules.length ? `${baseTip} (${nonQuickRules.length})` : baseTip;
      filterBtn.title = fullTip;
      filterBtn.setAttribute("aria-label", fullTip);
      if (nonQuickRules.length) filterBtn.dataset.count = String(nonQuickRules.length);
      else delete filterBtn.dataset.count;
    }
    const chips = byId("chips");
    for (const host of [chips, byId("conditions")]) {
      if (!host) continue;
      const ruleSource = host === chips ? nonQuickRules : visibleRules;
      fillStrip(
        host,
        ruleSource.map(rule => {
          const f = this.fields.find(fd => fd.key === rule.key);
          const optLbl =
            f?.options?.find(o => String(o.value) === String(rule.value))?.label?.replace(/\s*\(\d+\)$/, "") || rule.value;
          const text =
            rule.value != null
              ? `${rule.exclude ? L("排除 ", "Not ") : ""}${optLbl}`
              : `${rule.min ?? L("不限", "Any")} – ${rule.max ?? L("不限", "Any")}`;
          const b = node("button", "");
          b.type = "button";
          b.append(`${f?.label || rule.key} · ${text}`, icon("close", {size: 11}));
          b.title = L("移除条件", "Remove filter");
          b.setAttribute("aria-label", `${L("移除条件", "Remove filter")}: ${f?.label || rule.key} · ${text}`);
          b.onclick = () => {
            const idx = s.rules.indexOf(rule);
            if (idx >= 0) s.rules.splice(idx, 1);
            this.onChange();
          };
          return b;
        })
      );
    }
  }

  /** @returns {(row: CatalogRow) => boolean} */
  predicate() {
    const s = this.state;
    const fieldMap = new Map(this.fields.map(f => [f.key, f]));
    /** @type {Map<string, CatalogFilterRule[]>} */
    const ruleGroups = new Map();
    for (const r of s.rules) {
      let arr = ruleGroups.get(r.key);
      if (!arr) {
        arr = [];
        ruleGroups.set(r.key, arr);
      }
      arr.push(r);
    }
    const tierFn = s.tiers?.length ? this.tierOf?.() : null;
    const selectedRarities = s.rarity || [];
    const hasExplicitPartition = !!(s.type || ruleGroups.has("partition"));
    const hasExplicitMisc = ruleGroups.has("misc");

    return row => {
      if (tierFn && s.tiers && !s.tiers.includes(tierFn(row) ?? "none")) return false;

      if (this.pageKind === "bestiary") {
        if (s.type && row.type !== s.type) return false;
        if (s.size?.length && !(row.sizes || []).some(sz => s.size?.includes(sz))) return false;
        if (s.cr) {
          const [minCr, maxCr] = s.cr;
          if (row.crNum == null || row.crNum > 100 || row.crNum < minCr || (maxCr != null && row.crNum > maxCr)) {
            return false;
          }
        }
      } else if (this.pageKind === "items") {
        if (row.hidden && !hasExplicitPartition && s.type !== "treasure") return false;
        if (s.type && row.partition !== s.type) return false;
        if (selectedRarities.length && !selectedRarities.includes(row.rarity || "")) return false;
        if (s.attuned && !row.attune) return false;
      } else if (this.pageKind === "races") {
        if (row.npc && !hasExplicitMisc) return false;
      }

      for (const [key, rules] of ruleGroups) {
        const f = fieldMap.get(key);
        if (!f) continue;
        const extracted =
          key === "caster" && s.casterVariant
            ? [...(row.casters || []), ...(row.variantCasters || [])]
            : f.extract(row);
        const vals = Array.isArray(extracted) ? extracted.map(String) : extracted != null ? [String(extracted)] : [];

        if (f.numeric) {
          const num = typeof extracted === "number" ? extracted : Number(extracted);
          if (!Number.isFinite(num)) return false;
          for (const rule of rules) {
            if (rule.min != null && num < rule.min) return false;
            if (rule.max != null && num > rule.max) return false;
          }
        } else {
          const inc = rules.filter(r => !r.exclude);
          const exc = rules.filter(r => r.exclude);
          if (exc.some(r => vals.includes(String(r.value)))) return false;
          if (inc.length && !inc.some(r => vals.includes(String(r.value)))) return false;
        }
      }
      return true;
    };
  }

  /**
   * @param {number[]} indices
   * @returns {number[]}
   */
  sort(indices) {
    const {sort, desc} = this.state;
    const rows = this.catalog?.rows || [];
    const tierFn = sort === "tier" ? this.tierOf?.() : null;
    const lang = this.lang;
    const dir = desc ? -1 : 1;

    if (sort === "catalog") {
      if (this.pageKind === "races") {
        return desc ? indices.slice().reverse() : indices;
      }
      if (this.pageKind === "spells") {
        return indices.slice().sort((a, b) => {
          const ra = rows[a];
          const rb = rows[b];
          const lvDiff = (ra.level ?? 0) - (rb.level ?? 0);
          if (lvDiff !== 0) return lvDiff * dir;
          return compareNames(ra, rb, lang) || a - b;
        });
      }
      if (this.pageKind === "bestiary") {
        return indices.slice().sort((a, b) => {
          const ra = rows[a];
          const rb = rows[b];
          const ua = isUnlistedCr(ra);
          const ub = isUnlistedCr(rb);
          if (ua !== ub) return ua ? 1 : -1;
          if (!ua && ra.crNum !== rb.crNum) return ((ra.crNum ?? 0) - (rb.crNum ?? 0)) * dir;
          return compareNames(ra, rb, lang) || a - b;
        });
      }
      if (this.pageKind === "feats") {
        return indices.slice().sort((a, b) => {
          const ra = rows[a];
          const rb = rows[b];
          const ga = (lang === "en" ? ra.gEn || ra.g : ra.g) || "";
          const gb = (lang === "en" ? rb.gEn || rb.g : rb.g) || "";
          const gc = (FEAT_GROUP_RANK.get(ga) ?? 5) - (FEAT_GROUP_RANK.get(gb) ?? 5) || compareStrings(ga, gb, lang);
          if (gc !== 0) return gc * dir;
          return compareNames(ra, rb, lang) || a - b;
        });
      }
      if (this.pageKind === "backgrounds") {
        return indices.slice().sort((a, b) => {
          const ra = rows[a];
          const rb = rows[b];
          const ga = (lang === "en" ? ra.gEn || ra.g : ra.g) || "";
          const gb = (lang === "en" ? rb.gEn || rb.g : rb.g) || "";
          const gc = (BG_GROUP_RANK.get(ga) ?? 2) - (BG_GROUP_RANK.get(gb) ?? 2) || compareStrings(ga, gb, lang);
          if (gc !== 0) return gc * dir;
          return compareNames(ra, rb, lang) || a - b;
        });
      }
      if (this.pageKind === "optionalfeatures") {
        return indices.slice().sort((a, b) => {
          const ra = rows[a];
          const rb = rows[b];
          const ga = (lang === "en" ? ra.gEn || ra.g : ra.g) || "";
          const gb = (lang === "en" ? rb.gEn || rb.g : rb.g) || "";
          const gc = (this.groupRank.get(ga) ?? 999999) - (this.groupRank.get(gb) ?? 999999) || compareStrings(ga, gb, lang);
          if (gc !== 0) return gc * dir;
          return compareNames(ra, rb, lang) || a - b;
        });
      }
      return indices.slice().sort((a, b) => compareNames(rows[a], rows[b], lang) * dir || a - b);
    }

    if (sort === "name") {
      return indices.slice().sort((a, b) => compareNames(rows[a], rows[b], lang) * dir || a - b);
    }

    /** @param {number} i */
    const keyOf = i => {
      const r = rows[i];
      switch (sort) {
        case "source":
          return `${this.sourcesMap?.[r.s]?.abv || r.s} ${String(r.page ?? 9999).padStart(4, "0")}`;
        case "cr":
          return isUnlistedCr(r) ? 999 : r.crNum;
        case "type":
          return this.pageKind === "items" ? r.partition : lang === "en" ? r.typeEn : r.typeZh;
        case "ac":
          return r.ac ?? -1;
        case "hp":
          return r.hp ?? -1;
        case "rarity":
          return RARITY_RANK.get(r.rarity || "") ?? 99;
        case "attunement":
          return r.attune ? 0 : 1;
        case "cost":
          return r.cost ?? -1;
        case "weight":
          return r.weight ?? -1;
        case "level":
          return r.level ?? 0;
        case "school":
          return lang === "en" ? r.schoolEn || r.school : r.schoolZh || r.school;
        case "ability":
          return (lang === "en" ? r.abilityEn : r.abilityZh) || "zzz";
        case "reqLv":
          return r.reqLv ?? 0;
        case "size":
          return (r.sizes || [])[0] || "M";
        case "group":
          return (lang === "en" ? r.gEn || r.metaEn : r.g || r.metaZh) || "";
        case "tier": {
          const t = tierFn ? tierFn(r) : null;
          return t == null || t === "none" ? 999 : t;
        }
        default:
          return i;
      }
    };

    return indices.slice().sort((a, b) => {
      const cmp = compareValues(keyOf(a), keyOf(b), lang);
      if (cmp !== 0) return cmp * dir;
      return compareNames(rows[a], rows[b], lang) || a - b;
    });
  }
}

// -------------------- Quick Filter Bars (`#quick-first`, `#quick-second`, `#quick-third`, `#quick-summary`) --------------------
const QUICK_COLLAPSE_KEY = "5etools-uni.quickCollapsed";
/** @type {CanvasRenderingContext2D | null} */
let measureCtx = null;

/** @param {HTMLSelectElement | string | null | undefined} selectEl */
export function measureSelectChipWidth(selectEl) {
  const text =
    typeof selectEl === "string"
      ? selectEl
      : selectEl?.selectedOptions?.[0]?.text || selectEl?.options?.[selectEl.selectedIndex]?.text || "";
  let textW = 0;
  if (typeof document !== "undefined" && typeof document.createElement === "function") {
    try {
      if (!measureCtx) measureCtx = document.createElement("canvas")?.getContext?.("2d") || null;
      if (measureCtx) {
        const font =
          selectEl && typeof selectEl !== "string" && typeof getComputedStyle === "function"
            ? getComputedStyle(selectEl).font
            : "";
        measureCtx.font = font || '13px "Book UI", sans-serif';
        textW = measureCtx.measureText(text).width;
      }
    } catch {}
  }
  if (!textW && text) {
    for (const ch of text) textW += ch.charCodeAt(0) < 256 ? 7.2 : 13;
  }
  return `${Math.max(52, Math.ceil(textW) + 30)}px`;
}

/** @type {import("../types/uni.js").Disclosure | null} */
let quickToggle = null;

/** @param {UniLang} [lang] */
export function syncQuickToggle(lang = "zh") {
  const btn = byId("toggle-quick");
  const quick = byId("quick");
  const quickBody = byId("quick-body");
  if (!btn || !quick) return;
  const labels = lang === "en" ? {open: "Collapse quick filters", closed: "Expand quick filters"} : {open: "收起快筛", closed: "展开快筛"};
  if (!quickToggle && quickBody) {
    let open = true;
    try {
      const saved = sessionStorage.getItem(QUICK_COLLAPSE_KEY);
      open = saved == null ? typeof window === "undefined" || window.innerWidth > 820 : saved !== "1";
    } catch {}
    quickToggle = bindDisclosure(btn, quickBody, {
      open,
      labels,
      onToggle: next => {
        try {
          sessionStorage.setItem(QUICK_COLLAPSE_KEY, next ? "0" : "1");
        } catch {}
      },
    });
  }
  quickToggle?.setLabels(labels);
  const hasRows = ["quick-first", "quick-second", "quick-third", "quick-tier"].some(id => {
    const row = byId(id);
    return row && !row.hidden && row.childElementCount > 0;
  });
  btn.hidden = !hasRows;
  const label = node("span", "", lang === "en" ? "Filters" : "快筛");
  btn.replaceChildren(label, createChevron());
}

/**
 * @param {string} pageKind
 * @param {CatalogData} catalog
 * @param {CatalogFiltersLike} filters
 * @param {UniLang} lang
 * @param {() => void} onChange
 */
export function paintQuickFilters(pageKind, catalog, filters, lang, onChange) {
  const first = byId("quick-first");
  const second = byId("quick-second");
  const third = byId("quick-third");
  const summary = byId("quick-summary");
  if (!first || !second || !summary) return;

  const quick = /** @type {HTMLElement} */ (byId("quick"));
  const scrollSnap = captureScroll(quick);
  const restoreFocus = captureButtonFocus(quick);
  first.replaceChildren();
  second.replaceChildren();
  third?.replaceChildren();
  const s = filters.state;
  /** @param {string} zh @param {string} en */
  const L = (zh, en) => (lang === "en" ? en : zh);
  /** @type {string[]} */
  const chosenLabels = [];

  /** @param {string} labelText */
  const buildTypeSelect = labelText => {
    const sel = document.createElement("select");
    sel.className = "chip type";
    sel.setAttribute("aria-label", labelText);
    const opts = filters.typeOptions || [];
    sel.replaceChildren(...opts.map(o => new Option(o.label, o.value)));
    sel.value = s.type || "";
    sel.toggleAttribute("data-picked", !!s.type);
    sel.style.width = measureSelectChipWidth(sel);
    sel.onchange = () => {
      s.type = sel.value;
      onChange();
    };
    return sel;
  };

  /**
   * @param {HTMLElement} host
   * @param {string} labelText
   * @param {string} [extraCls]
   */
  const fillRow = (host, labelText, extraCls = "") => {
    host.append(node("span", "quick-label", labelText));
    const box = node("div", extraCls ? `quick-items ${extraCls}` : "quick-items");
    host.append(box);
    return box;
  };

  /**
   * @param {string} text
   * @param {boolean | undefined} pressed
   * @param {(ev: MouseEvent) => void} handler
   * @param {string | null} [iconPaths]
   */
  const mkChip = (text, pressed, handler, iconPaths = null) => {
    const b = node("button", "chip", text);
    b.type = "button";
    b.setAttribute("aria-pressed", String(!!pressed));
    if (iconPaths) {
      const icon = node("span", "option-icon");
      icon.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconPaths}</svg>`;
      b.prepend(icon);
    }
    b.onclick = handler;
    return b;
  };

  /**
   * @param {string} key
   * @param {string | number} val
   */
  const hasQuickRule = (key, val) =>
    s.rules.some(r => r.key === key && !r.exclude && String(r.value) === String(val));

  /**
   * @param {string} key
   * @param {string | number} val
   * @param {boolean} [single]
   */
  const toggleQuickRule = (key, val, single = false) => {
    const was = hasQuickRule(key, val);
    s.rules = s.rules.filter(r => !(r.key === key && !r.exclude && (single || String(r.value) === String(val))));
    if (!was) s.rules.push({key, value: String(val), quick: true});
    onChange();
  };

  /** @type {HTMLElement | null} */
  let firstBox = null;
  /** @type {HTMLElement | null} */
  let secondBox = null;
  /** @type {HTMLElement | null} */
  let thirdBox = null;

  /** @param {HTMLElement} hostEl */
  const appendAbilityChips = hostEl => {
    /** @type {Set<string>} */
    const presentAb = new Set();
    for (const r of catalog.rows) for (const k of r.ab || []) presentAb.add(k);
    if (!presentAb.size) return null;
    const box = fillRow(hostEl, L("属性", "Ability"));
    for (const k of ABILITY_CODES) {
      if (!presentAb.has(k)) continue;
      const lbl = lang === "en" ? k.toUpperCase() : ABILITY_LABELS[k][0];
      const on = hasQuickRule("ab", k);
      if (on) chosenLabels.push(lbl);
      box.append(mkChip(lbl, on, () => toggleQuickRule("ab", k)));
    }
    return box;
  };

  /** @param {HTMLElement} hostEl */
  const appendReqLevelChips = hostEl => {
    if (!catalog.rows.some(r => r.reqLv != null)) return null;
    const presentBands = REQ_LEVEL_BANDS.filter(([, , min, max]) =>
      catalog.rows.some(r => {
        const lv = r.reqLv ?? 0;
        return lv >= min && (max == null || lv <= max);
      })
    );
    if (!presentBands.length) return null;
    const box = fillRow(hostEl, L("等级", "Level"));
    for (const [zhLbl, enLbl, min, max] of presentBands) {
      const lbl = L(zhLbl, enLbl);
      const on = s.rules.some(
        r => r.key === "reqLv" && r.quick && r.min === min && (max == null ? r.max == null : r.max === max)
      );
      if (on) chosenLabels.push(lbl);
      box.append(
        mkChip(lbl, on, () => {
          s.rules = s.rules.filter(r => !(r.key === "reqLv" && r.quick));
          if (!on) s.rules.push({key: "reqLv", min, ...(max != null ? {max} : {}), quick: true});
          onChange();
        })
      );
    }
    return box;
  };

  if (pageKind === "bestiary") {
    firstBox = fillRow(first, L("挑战等级", "CR"));
    /** @type {Array<[string, number, number | null]>} */
    const crBands = [
      ["0–4", 0, 4],
      ["5–10", 5, 10],
      ["11–16", 11, 16],
      ["17+", 17, null],
    ];
    for (const [lbl, min, max] of crBands) {
      const on = s.cr?.[0] === min;
      if (on) chosenLabels.push(`CR ${lbl}`);
      firstBox.append(
        mkChip(lbl, on, () => {
          s.cr = on ? null : [min, max];
          onChange();
        })
      );
    }
    const legOn = hasQuickRule("misc", "leg");
    if (legOn) chosenLabels.push(L("传奇", "Legendary"));
    firstBox.append(mkChip(L("传奇", "Legendary"), legOn, () => toggleQuickRule("misc", "leg")));

    const tLblText = L("生物类型", "Type");
    secondBox = fillRow(second, tLblText);
    const typeSelect = buildTypeSelect(tLblText);
    if (s.type) chosenLabels.push(typeSelect.selectedOptions[0]?.text || s.type);
    secondBox.append(typeSelect, node("span", "quick-label", L("体型", "Size")));

    const presentSizes = new Set();
    for (const r of catalog.rows) for (const sz of r.sizes || []) presentSizes.add(sz);
    for (const [sz, [zh, en]] of Object.entries(SIZE_LABELS)) {
      if (!presentSizes.has(sz)) continue;
      const on = s.size?.includes(sz);
      const txt = L(zh, en);
      if (on) chosenLabels.push(txt);
      secondBox.append(
        mkChip(txt, on, () => {
          s.size = on ? (s.size || []).filter(v => v !== sz) : [...(s.size || []), sz];
          onChange();
        })
      );
    }
  } else if (pageKind === "items") {
    firstBox = fillRow(first, L("稀有度", "Rarity"));
    const selected = s.rarity || [];
    const rarityVocab = /** @type {CatalogFiltersLike & {rarityVocab?: Record<string, VocabEntry> | null}} */ (filters).rarityVocab || null;
    for (const [key, zh, en] of getRarityEntries(rarityVocab).slice(0, 6)) {
      const on = selected.includes(key);
      const txt = L(zh, en);
      if (on) chosenLabels.push(txt);
      const b = mkChip(txt, on, () => {
        s.rarity = on ? selected.filter(k => k !== key) : [...selected, key];
        onChange();
      });
      b.dataset.rarity = key;
      firstBox.append(b);
    }
    const tLblText = L("类别", "Category");
    secondBox = fillRow(second, tLblText);
    const typeSelect = buildTypeSelect(tLblText);
    if (s.type) chosenLabels.push(typeSelect.selectedOptions[0]?.text || s.type);
    if (s.attuned) chosenLabels.push(L("需同调", "Attuned"));
    secondBox.append(
      typeSelect,
      mkChip(L("需同调", "Attuned"), s.attuned, () => {
        s.attuned = !s.attuned;
        onChange();
      })
    );
  } else if (pageKind === "spells") {
    firstBox = fillRow(first, L("环阶", "Level"), "quick-levels");
    for (let lv = 0; lv <= 9; lv++) {
      const lbl = lv === 0 ? L("戏法", "0") : L(`${lv}环`, `${lv}`);
      const on = hasQuickRule("level", lv);
      if (on) chosenLabels.push(lbl);
      firstBox.append(mkChip(lbl, on, () => toggleQuickRule("level", lv)));
    }
    secondBox = fillRow(second, L("学派", "School"));
    for (const [k, zh, en, svg] of SPELL_SCHOOLS) {
      const on = hasQuickRule("school", k);
      const lbl = L(zh, en);
      if (on) chosenLabels.push(lbl);
      secondBox.append(mkChip(lbl, on, () => toggleQuickRule("school", k), svg));
    }
    thirdBox = third ? fillRow(third, L("条件", "Filter")) : secondBox;
    for (const [k, zh, en] of [
      ["conc", "专注", "Conc."],
      ["ritual", "仪式", "Ritual"],
    ]) {
      const on = hasQuickRule("prop", k);
      if (on) chosenLabels.push(L(zh, en));
      thirdBox.append(mkChip(L(zh, en), on, () => toggleQuickRule("prop", k)));
    }
    // Caster multi-select popover menu (grouped + searchable + scope-aware)
    const selectedCasterKeys = new Set(
      s.rules.filter(r => r.key === "caster" && !r.exclude && r.value != null).map(r => String(r.value))
    );
    const casterOptions = resolveScopedSpellCasterOptions(catalog, filters.sourcesMap || {}, lang, {
      scopeCtx: filters.scopeCtx || null,
      selectedKeys: selectedCasterKeys,
      presentKeys: filters.presentCasterKeys || null,
    });
    const activeCasters = casterOptions.filter(o => hasQuickRule("caster", o.value));
    const matchedKeys = new Set(activeCasters.map(o => o.value));
    const activeNames = [
      ...activeCasters.map(o => o.label),
      ...[...selectedCasterKeys].filter(k => !matchedKeys.has(k)),
    ];
    activeNames.forEach(nm => chosenLabels.push(nm));
    const variantOn = Boolean(s.casterVariant);
    if (variantOn) chosenLabels.push(L("含可选扩展法术", "Incl. Optional Lists"));
    thirdBox.append(node("span", "quick-label", L("职业", "Class")));
    const baseDropLabel =
      activeNames.length === 0
        ? L("全部", "All")
        : activeNames.length <= 2
        ? activeNames.join(L("、", ", "))
        : L(`${activeNames[0]} 等 ${activeNames.length} 项`, `${activeNames[0]} +${activeNames.length - 1}`);
    const dropLabelText = variantOn ? `${baseDropLabel}${L(" (+扩展)", " (+Opt)")}` : baseDropLabel;
    const dropBtn = node("button", "chip option-drop");
    dropBtn.type = "button";
    dropBtn.setAttribute("aria-haspopup", "dialog");
    dropBtn.setAttribute("aria-pressed", String(selectedCasterKeys.size > 0 || variantOn));
    dropBtn.setAttribute("aria-expanded", "false");
    if (activeNames.length) dropBtn.title = activeNames.join(L("、", ", "));
    dropBtn.append(node("span", "", dropLabelText), createChevron());

    dropBtn.onclick = () => {
      openMultiSelectMenu(dropBtn, {
        label: L("按施法职业筛选", "Filter by spellcasting class"),
        allLabel: L("全部职业", "All Classes"),
        extraToggles: [
          {
            key: "casterVariant",
            label: L("含可选扩展法术", "Incl. Optional Lists"),
            title: L("同时匹配 TCE 等可选职业扩展法术表", "Also match optional class spell lists such as TCE"),
            checked: Boolean(s.casterVariant),
            onToggle: next => {
              s.casterVariant = next;
              onChange();
            },
          },
        ],
        searchable: casterOptions.length > 12,
        searchPlaceholder: L("检索职业或来源简写…", "Search class or source…"),
        emptyLabel: L("无匹配职业", "No matching classes"),
        minWidth: 220,
        resolveAnchor: () => /** @type {HTMLElement | null} */ (byId("quick-third")?.querySelector(".option-drop") || null),
        items: casterOptions.map(o => ({
          value: o.value,
          label: o.label,
          group: o.group,
          searchText: o.searchText,
          checked: hasQuickRule("caster", o.value),
        })),
        onClear: () => {
          s.rules = s.rules.filter(r => !(r.key === "caster" && !r.exclude));
          onChange();
        },
        onToggle: ck => {
          toggleQuickRule("caster", ck);
        },
      });
    };
    thirdBox.append(dropBtn);
  } else if (pageKind === "feats") {
    firstBox = fillRow(first, L("类别", "Category"));
    const cats = [...new Set(catalog.rows.map(r => (lang === "en" ? r.gEn || r.g : r.g) || "").filter(Boolean))];
    for (const c of cats) {
      const on = hasQuickRule("cat", c);
      if (on) chosenLabels.push(c);
      firstBox.append(mkChip(c, on, () => toggleQuickRule("cat", c)));
    }
    secondBox = appendAbilityChips(second);
    thirdBox = third ? appendReqLevelChips(third) : null;
  } else if (pageKind === "backgrounds") {
    firstBox = appendAbilityChips(first);
  } else if (pageKind === "optionalfeatures") {
    firstBox = fillRow(first, L("类型", "Type"));
    const fts = [...new Set(catalog.rows.map(r => (lang === "en" ? r.gEn || r.g : r.g) || "").filter(Boolean))];
    for (const ft of fts.slice(0, 8)) {
      const on = hasQuickRule("ft", ft);
      if (on) chosenLabels.push(ft);
      firstBox.append(mkChip(ft, on, () => toggleQuickRule("ft", ft)));
    }
    secondBox = appendReqLevelChips(second);
  } else if (pageKind === "races") {
    firstBox = fillRow(first, L("体型", "Size"));
    for (const sz of ["small", "medium", "large"]) {
      const [zh, en] = SIZE_LABELS[sz];
      const on = hasQuickRule("size", sz);
      if (on) chosenLabels.push(L(zh, en));
      firstBox.append(mkChip(L(zh, en), on, () => toggleQuickRule("size", sz)));
    }
    secondBox = appendAbilityChips(second);
  } else {
    // Reference pages with 2..8 distinct subkinds get instant chips
    const vals = [
      ...new Set(catalog.rows.map(r => (lang === "en" ? r.metaEn || r.metaZh : r.metaZh || r.metaEn) || "").filter(Boolean)),
    ];
    if (vals.length >= 2 && vals.length <= 8) {
      firstBox = fillRow(first, L("分类", "Kind"));
      for (const v of vals) {
        const on = hasQuickRule("subkind", v);
        if (on) chosenLabels.push(v);
        firstBox.append(mkChip(v, on, () => toggleQuickRule("subkind", v)));
      }
    }
  }

  if (catalog?.rows?.some(r => Array.isArray(r.langs) && !r.langs.includes("zh"))) {
    const host = thirdBox || secondBox || firstBox || fillRow(first, L("语种", "Lang"));
    const zhOn = hasQuickRule("langCov", "has-zh");
    const zhLbl = L("仅看中文", "Has Chinese");
    if (zhOn) chosenLabels.push(zhLbl);
    const b = mkChip(zhLbl, zhOn, () => toggleQuickRule("langCov", "has-zh", true));
    b.dataset.langFilter = "has-zh";
    b.title = L("只看已含中文的条目（可随时再点取消）", "Show entries with Chinese text (click again to show all)");
    host.append(b);
  }
  if (filters?.showMechanics && catalog?.rows?.some(r => r.mech)) {
    const host = thirdBox || secondBox || firstBox || fillRow(first, L("筛选", "Filter"));
    const mechOn = hasQuickRule("mechanics", "has");
    const mechLbl = L("已结构化", "Structured");
    if (mechOn) chosenLabels.push(mechLbl);
    const b = mkChip(mechLbl, mechOn, () => toggleQuickRule("mechanics", "has", true));
    b.dataset.mechFilter = "has";
    b.title = L("只看已整理规则结构拆解的条目（再点取消）", "Show entries with structured rule breakdowns (click again to clear)");
    host.append(b);
  }

  first.hidden = !first.childElementCount;
  second.hidden = !second.childElementCount;
  if (third) third.hidden = !third.childElementCount;
  if (chosenLabels.length) {
    const clear = node("button", "", L("清除", "Clear"));
    clear.type = "button";
    clear.onclick = () => {
      Object.assign(s, {type: "", size: [], cr: null, rarity: [], attuned: false, casterVariant: false});
      s.rules = s.rules.filter(r => !r.quick);
      onChange();
    };
    fillStrip(summary, [L("正在看：", "Active: "), node("b", "", chosenLabels.join(" · ")), clear]);
  } else fillStrip(summary, []);
  syncQuickToggle(lang);
  restoreFocus();
  scrollSnap.restore();
}

/**
 * @param {{show?: boolean, filters: CatalogFilters, tierNames?: string[], lang?: UniLang, onChange: () => void}} opts
 */
export function paintTierFilter({show = false, filters, tierNames = [], lang = "zh", onChange}) {
  const scrollSnap = captureScroll(byId("quick"));
  let bar = byId("quick-tier");
  filters.setTierSort(show);
  if (!show) {
    bar?.remove();
    syncQuickToggle(lang);
    scrollSnap.restore();
    return;
  }
  if (!bar) {
    bar = document.createElement("div");
    bar.id = "quick-tier";
    bar.className = "zp-filter";
    (byId("quick-third") || byId("quick-second"))?.after(bar);
  }
  const picked = filters.state.tiers || [];
  bar.classList.toggle("zp-filter--on", picked.length > 0);
  const lbl = node("span", "quick-label", lang === "en" ? "Tiers" : "站长评");
  /** @type {Array<[number | "none", string]>} */
  const tierItems = [
    ...tierNames.map((nm, t) => /** @type {[number | "none", string]} */ ([t, nm])),
    ["none", lang === "en" ? "Unrated" : "未评"],
  ];
  const chips = tierItems.map(([tier, name]) => {
    const b = document.createElement("button");
    b.type = "button";
    b.setAttribute("aria-pressed", String(picked.includes(tier)));
    const tag = renderTierTag(tier, tierNames, {noneLabel: name});
    if (tag) b.append(tag);
    b.onclick = () => {
      const next = picked.includes(tier) ? picked.filter(t => t !== tier) : [...picked, tier];
      if (next.length) filters.state.tiers = next;
      else delete filters.state.tiers;
      onChange?.();
    };
    return b;
  });
  const wrap = node("div", "quick-items");
  wrap.append(...chips);
  bar.replaceChildren(lbl, wrap);
  syncQuickToggle(lang);
  scrollSnap.restore();
}

// -------------------- Species Family Grouping (`races.html`) --------------------
/** @type {Set<string>} */
let openFamilies;
try {
  openFamilies = new Set(JSON.parse(sessionStorage.getItem("5etools-uni.speciesFamiliesOpen") || "[]"));
} catch {
  openFamilies = new Set();
}
/** @type {Set<string>} */
const searchFolded = new Set();
let lastSearchQuery = "";

/**
 * @param {CatalogData} catalog
 * @param {number[]} visibleIndices
 * @param {string} query
 * @param {string | null} [revealId]
 * @returns {{entries: number[]; roles: Map<number, CatalogFamilyRole>}}
 */
export function familyRows(catalog, visibleIndices, query, revealId) {
  if (query !== lastSearchQuery) {
    searchFolded.clear();
    lastSearchQuery = query;
  }
  /** @type {Map<string, {rep: number; items: number[]}>} */
  const groups = new Map();
  /** @type {Map<number, CatalogFamilyRole>} */
  const roles = new Map();
  /** @type {number[]} */
  const entries = [];

  for (const i of visibleIndices) {
    const r = catalog.rows[i];
    const fam = r.family || r.zh || r.en || r.id;
    let g = groups.get(fam);
    if (!g) {
      g = {rep: i, items: []};
      groups.set(fam, g);
    }
    g.items.push(i);
    if (r.rep && !catalog.rows[g.rep].rep) g.rep = i;
  }

  for (const i of visibleIndices) {
    const r = catalog.rows[i];
    const fam = r.family || r.zh || r.en || r.id;
    const g = groups.get(fam);
    if (!g || i !== g.rep) continue;
    if (revealId && g.items.some(n => n !== i && catalog.rows[n].id === revealId)) {
      openFamilies.add(fam);
      searchFolded.delete(fam);
    }
    const expanded = query ? !searchFolded.has(fam) : openFamilies.has(fam);
    roles.set(i, {
      head: true,
      family: fam,
      label: g.items.length > 1 || r.rep ? fam : r.zh || r.en || fam,
      count: g.items.length,
      expanded,
    });
    entries.push(i);
    if (expanded) {
      for (const j of g.items) {
        if (j !== i) {
          entries.push(j);
          roles.set(j, {head: false, family: fam});
        }
      }
    }
  }
  return {entries, roles};
}

/**
 * @param {string} family
 * @param {boolean} expanded
 * @param {string} query
 */
export function toggleFamily(family, expanded, query) {
  if (query) {
    if (expanded) searchFolded.delete(family);
    else searchFolded.add(family);
  } else {
    if (expanded) openFamilies.add(family);
    else openFamilies.delete(family);
    try {
      sessionStorage.setItem("5etools-uni.speciesFamiliesOpen", JSON.stringify([...openFamilies]));
    } catch {}
  }
}

const MECHANICS_FILTER_KEYS = new Set([
  "mechanics",
  "mechAct",
  "mechConc",
  "mechHook",
  "mechOp",
  "mechCarrier",
  "mechReset",
]);

/** @param {string} key */
export function isMechanicsFilterKey(key) {
  return MECHANICS_FILTER_KEYS.has(key);
}

export {SPELL_SCHOOLS};
