// @ts-check
// Unified Route Registry & Localized Fallback Labels (`5etools-uni`)
// Single source of truth shared by `shell.js`, `router.js`, and `trail.js`.

/** @typedef {import("../types/uni.js").UniLang} UniLang */

/** @type {Array<[string, string, string]>} */
export const NAV_TABS = [
  ["index", "大厅", "Hall"],
  ["races", "种族", "Species"],
  ["classes", "职业", "Classes"],
  ["spells", "法术", "Spells"],
  ["feats", "专长", "Feats"],
  ["backgrounds", "背景", "Backgrounds"],
  ["optionalfeatures", "职业选项", "Options"],
  ["items", "物品", "Items"],
  ["bestiary", "怪物", "Bestiary"],
  ["books", "书库", "Books"],
  ["board", "榜单", "Tiers"],
];

export const READING_PAGES = new Set([
  "index",
  "classes",
  "books",
  "book",
  "adventures",
  "adventure",
  "quickreference",
  "library",
  "terms",
  "board",
  "dmscreen",
  "statgen",
  "crcalculator",
  "lootgen",
  "lifegen",
  "maps",
  "search",
]);

/** @type {Record<string, [string, string]>} */
export const REFERENCE_PAGES = {
  conditionsdiseases: ["状态与疾病", "Conditions & Diseases"],
  variantrules: ["规则术语", "Rules Glossary"],
  actions: ["动作", "Actions"],
  tables: ["表格", "Tables"],
  languages: ["语言", "Languages"],
  deities: ["神祇", "Deities"],
  objects: ["物件", "Objects"],
  trapshazards: ["陷阱与危害", "Traps & Hazards"],
  vehicles: ["载具", "Vehicles"],
  rewards: ["其他奖励", "Rewards"],
  cultsboons: ["异教与超自然赠礼", "Cults & Boons"],
  bastions: ["据点", "Bastions"],
  psionics: ["灵能", "Psionics"],
  recipes: ["食谱", "Recipes"],
  homecrafts: ["手工艺品", "Homecrafts"],
  decks: ["牌组", "Decks"],
  charcreationoptions: ["其他角色创建选项", "Character Options"],
  names: ["命名表", "Names"],
};

/** @type {Record<string, [string, string]>} */
export const CATALOG_TITLES = {
  ...REFERENCE_PAGES,
  spells: ["法术", "Spells"],
  bestiary: ["怪物", "Bestiary"],
  items: ["物品", "Items"],
  races: ["种族", "Species"],
  feats: ["专长", "Feats"],
  backgrounds: ["背景", "Backgrounds"],
  optionalfeatures: ["职业选项", "Optional Features"],
};

/** @type {Record<string, [string, string]>} */
export const READING_TITLES = {
  index: ["大厅", "Hall"],
  classes: ["职业", "Classes"],
  books: ["书库", "Books"],
  book: ["读书", "Book Reader"],
  adventures: ["冒险模组", "Adventures"],
  adventure: ["模组阅读", "Adventure Reader"],
  quickreference: ["快速参考", "Quick Reference"],
  library: ["全部书目", "Source Library"],
  terms: ["译名术语库", "Term Glossary"],
  board: ["榜单", "Tier Board"],
  dmscreen: ["DM 帷幕", "DM Screen"],
  statgen: ["属性生成器", "Ability Generator"],
  crcalculator: ["CR 计算器", "CR Calculator"],
  lootgen: ["战利品生成器", "Loot Generator"],
  lifegen: ["身世生成器", "This Is Your Life"],
  maps: ["冒险地图集", "Map Gallery"],
  search: ["全站搜索", "Global Search"],
};

export const REVIEW_KINDS = new Set([
  "feats",
  "spells",
  "backgrounds",
  "races",
  "optionalfeatures",
  "items",
]);

export const LIST_TRAIL_PAGES = new Set(["classes", ...Object.keys(CATALOG_TITLES)]);
export const BOOK_TRAIL_PAGES = new Set(["book", "adventure", "quickreference"]);

/** @type {Record<string, string>} */
export const TRAIL_LABELS = Object.fromEntries([
  ...Object.entries(READING_TITLES).map(([k, [zh]]) => [k, zh]),
  ...Object.entries(CATALOG_TITLES).map(([k, [zh]]) => [k, zh]),
]);

/** @type {Record<string, {zh: string, en: string}>} */
export const CLASS_SLUG_LABELS = {
  artificer: {zh: "奇械师", en: "Artificer"},
  barbarian: {zh: "野蛮人", en: "Barbarian"},
  bard: {zh: "吟游诗人", en: "Bard"},
  cleric: {zh: "牧师", en: "Cleric"},
  druid: {zh: "德鲁伊", en: "Druid"},
  fighter: {zh: "战士", en: "Fighter"},
  monk: {zh: "武僧", en: "Monk"},
  paladin: {zh: "圣武士", en: "Paladin"},
  ranger: {zh: "游侠", en: "Ranger"},
  rogue: {zh: "游荡者", en: "Rogue"},
  sorcerer: {zh: "术士", en: "Sorcerer"},
  warlock: {zh: "魔契师", en: "Warlock"},
  wizard: {zh: "法师", en: "Wizard"},
};

/**
 * @param {string} page
 * @returns {boolean}
 */
export function ownedPage(page) {
  return READING_PAGES.has(page) || Object.hasOwn(CATALOG_TITLES, page);
}

/**
 * @param {string} page
 * @param {UniLang} [lang]
 * @returns {string}
 */
export function pageTitle(page, lang = "zh") {
  const pair = READING_TITLES[page] || CATALOG_TITLES[page] || [page, page];
  return lang === "en" ? pair[1] : pair[0];
}

/**
 * @param {string} [pathname]
 * @returns {string}
 */
export function parseRouteKind(pathname = "") {
  let key = (String(pathname || "").split("/").at(-1) || "index.html").replace(/\.html$/, "") || "index";
  if (key === "traps" || key === "hazards") key = "trapshazards";
  return ownedPage(key) ? key : "index";
}

/**
 * @param {string} [hash]
 * @returns {string}
 */
export function parseRouteHash(hash = "") {
  let raw = String(hash || "").replace(/^#/, "");
  try {
    raw = decodeURIComponent(raw);
  } catch {}
  raw = raw.trim();
  if (!raw || raw === "blankhash") return "";
  return raw.split(",")[0];
}

/**
 * @param {string} page
 * @param {string} part
 * @param {UniLang} [lang]
 * @returns {string}
 */
export function fallbackEntityNameFromPart(page, part, lang = "zh") {
  if (!part) return pageTitle(page, lang);
  let decoded = String(part);
  try {
    decoded = decodeURIComponent(decoded);
  } catch {}
  const seg = decoded.split(":").at(-1) || decoded;
  if (page === "classes") {
    const slug = seg.toLowerCase().split("_")[0];
    const hit = CLASS_SLUG_LABELS[slug];
    if (hit) return lang === "en" ? hit.en : hit.zh;
  }
  return seg;
}
