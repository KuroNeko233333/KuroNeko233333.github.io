// @ts-check
// Unified Route Registry, Entity URL Builder & Localized Fallback Labels (`5etools-uni`)
// Single source of truth shared by `shell.js`, `router.js`, `trail.js`, `ast-renderer.js`,
// `global-search.js`, `data-client.js`, `reviews.js`, and `board.js`.

/** @typedef {import("../types/uni.js").UniLang} UniLang */
/** @typedef {import("../types/uni.js").UniEdition} UniEdition */
/** @typedef {import("../types/uni.js").UniSourceMode} UniSourceMode */
/** @typedef {import("../types/uni.js").EntityHrefInput} EntityHrefInput */
/** @typedef {import("../types/uni.js").ParsedReviewKey} ParsedReviewKey */
/** @typedef {import("../types/uni.js").ParsedEntityId} ParsedEntityId */
/** @typedef {import("../types/uni.js").ParsedFragmentUri} ParsedFragmentUri */
/** @typedef {import("../types/uni.js").ClassViewKind} ClassViewKind */
/** @typedef {import("../types/uni.js").BoardViewMode} BoardViewMode */
/** @typedef {import("../types/uni.js").DetailUrlTabIntent} DetailUrlTabIntent */
/** @typedef {import("../types/uni.js").ParsedScopeQuery} ParsedScopeQuery */
/** @typedef {import("../types/uni.js").ParsedClassRouteHash} ParsedClassRouteHash */
/** @typedef {import("../types/uni.js").ParsedBookRouteHash} ParsedBookRouteHash */
/** @typedef {import("../types/uni.js").ParsedCatalogRouteHash} ParsedCatalogRouteHash */
/** @typedef {import("../types/uni.js").ParsedEncounterParam} ParsedEncounterParam */
/** @typedef {import("../types/uni.js").ParsedDetailRouteParams} ParsedDetailRouteParams */
/** @typedef {import("../types/uni.js").ParsedRouteState} ParsedRouteState */
/** @typedef {import("../types/uni.js").BacklinkRelation} BacklinkRelation */
/** @typedef {import("../types/uni.js").BacklinksOriginFilter} BacklinksOriginFilter */
/** @typedef {import("../types/uni.js").BacklinksEditionFilter} BacklinksEditionFilter */
/** @typedef {import("../types/uni.js").BacklinksSortKey} BacklinksSortKey */
/** @typedef {import("../types/uni.js").BacklinksFilterState} BacklinksFilterState */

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
  "statgen",
  "crcalculator",
  "lootgen",
  "lifegen",
  "maps",
  "backlinks",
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
const READING_TITLES = {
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
  statgen: ["属性生成器", "Ability Generator"],
  crcalculator: ["CR 计算器", "CR Calculator"],
  lootgen: ["战利品生成器", "Loot Generator"],
  lifegen: ["身世生成器", "This Is Your Life"],
  maps: ["冒险地图集", "Map Gallery"],
  backlinks: ["反查", "Backlinks"],
};

export const REVIEW_KINDS = new Set([
  "feats",
  "spells",
  "backgrounds",
  "races",
  "optionalfeatures",
  "items",
]);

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
 * Normalize a pathname to an owned canonical SPA route kind (`"index"`, `"trapshazards"`, etc.),
 * or return `null` if the path does not correspond to an owned page.
 * @param {string} [pathname]
 * @returns {string | null}
 */
export function resolveOwnedRouteKind(pathname = "") {
  const seg = String(pathname || "").split("/").at(-1) || "";
  if (seg && !seg.endsWith(".html") && seg.includes(".")) return null;
  let key = (seg || "index.html").replace(/\.html$/, "") || "index";
  if (key === "traps" || key === "hazards") key = "trapshazards";
  return ownedPage(key) ? key : null;
}

/**
 * @param {string} [pathname]
 * @returns {string}
 */
export function parseRouteKind(pathname = "") {
  return resolveOwnedRouteKind(pathname) || "index";
}

export const DETAIL_ROUTE_PARAM_KEYS = /** @type {const} */ (["tab", "struct", "cr", "spell", "classLevel", "prof"]);

const SCOPE_QUERY_PARAM_KEYS = /** @type {const} */ (["mode", "ed", "lang", "sources", "excludeSources", "sourceScope"]);
const CATALOG_LIST_CONTEXT_PARAM_KEYS = /** @type {const} */ (["q", "filters", "encounter"]);

/** @param {URLSearchParams} params */
function queryWithoutFindRow(params) {
  const copy = new URLSearchParams(params);
  copy.delete("findrow");
  copy.sort();
  return copy.toString();
}

/**
 * Decide whether clicking a same-origin, same-page link should be handled in place
 * rather than triggering a full `followPage` reload.
 *
 * @param {URL | string} currentUrlInput
 * @param {URL | string} targetUrlInput
 * @param {string} pageKind
 * @param {{fromCatalogRow?: boolean}} [options]
 * @returns {boolean}
 */
export function isInPlaceSamePageNavigation(currentUrlInput, targetUrlInput, pageKind, {fromCatalogRow = false} = {}) {
  const cur = currentUrlInput instanceof URL ? currentUrlInput : new URL(String(currentUrlInput));
  const next = targetUrlInput instanceof URL ? targetUrlInput : new URL(String(targetUrlInput), cur);
  if (next.origin !== cur.origin || resolveOwnedRouteKind(next.pathname) !== pageKind || !next.hash) return false;
  if (!READING_PAGES.has(pageKind)) {
    if (fromCatalogRow || !next.search) return true;
    const cp = cur.searchParams;
    const np = next.searchParams;
    if (CATALOG_LIST_CONTEXT_PARAM_KEYS.some(k => (np.get(k) || "") !== (cp.get(k) || ""))) return false;
    if (DETAIL_ROUTE_PARAM_KEYS.some(k => np.get(k) !== null && np.get(k) !== cp.get(k))) return false;
    return !SCOPE_QUERY_PARAM_KEYS.some(k => cp.get(k) !== null && np.get(k) !== null && cp.get(k) !== np.get(k));
  }
  if (!next.search || next.search === cur.search) return true;
  return (
    (pageKind === "book" || pageKind === "adventure" || pageKind === "quickreference") &&
    queryWithoutFindRow(next.searchParams) === queryWithoutFindRow(cur.searchParams)
  );
}

/** @type {Set<UniSourceMode>} */
const VALID_SCOPE_MODES = new Set(["rec", "official", "all", "brew", "manual"]);
/** @type {Set<UniEdition>} */
const VALID_SCOPE_EDITIONS = new Set(["24", "14", ""]);
/** @type {Set<UniLang>} */
const VALID_SCOPE_LANGS = new Set(["zh", "en"]);

/**
 * Safely decode a URI component without throwing on malformed percent escapes.
 * @param {unknown} raw
 * @returns {string}
 */
function safeDecode(raw) {
  const s = String(raw || "");
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

/**
 * Parse a JSON-encoded string array of source codes into a lowercased `Set<string>`,
 * or return `null` when absent, malformed, or non-array.
 * @param {string | null | undefined} raw
 * @returns {Set<string> | null}
 */
export function parseSourceCodeListJson(raw) {
  if (typeof raw !== "string" || !raw.trim()) return null;
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    /** @type {Set<string>} */
    const out = new Set();
    for (const item of parsed) {
      if (typeof item === "string") {
        const trimmed = item.trim().toLowerCase();
        if (trimmed) out.add(trimmed);
      }
    }
    return out;
  } catch {
    return null;
  }
}

/**
 * @template {string} T
 * @param {URLSearchParams} p
 * @param {string} key
 * @param {Set<T>} validSet
 * @returns {T | null}
 */
function pickQueryEnum(p, key, validSet) {
  const raw = p.get(key);
  return raw !== null && validSet.has(/** @type {T} */ (raw)) ? /** @type {T} */ (raw) : null;
}

/**
 * Parse URL scope query parameters (`mode`, `ed`, `lang`, `sources`, `excludeSources`, `sourceScope`).
 * @param {URLSearchParams | string} searchOrParams
 * @returns {ParsedScopeQuery}
 */
export function parseScopeQueryParams(searchOrParams) {
  const p = searchOrParams instanceof URLSearchParams ? searchOrParams : new URLSearchParams(String(searchOrParams || ""));
  const hasManualParams = ["sources", "excludeSources", "sourceScope"].some(k => p.has(k));
  return {
    hasModeParam: p.has("mode"),
    mode: pickQueryEnum(p, "mode", VALID_SCOPE_MODES),
    hasEditionParam: p.has("ed"),
    edition: pickQueryEnum(p, "ed", VALID_SCOPE_EDITIONS),
    hasLangParam: p.has("lang"),
    lang: pickQueryEnum(p, "lang", VALID_SCOPE_LANGS),
    hasManualParams,
    manualPreset: hasManualParams ? p.get("sourceScope") : null,
    manualSources: hasManualParams ? parseSourceCodeListJson(p.get("sources")) ?? new Set() : null,
    excludedSources: hasManualParams ? parseSourceCodeListJson(p.get("excludeSources")) ?? new Set() : null,
  };
}

/**
 * @param {string} raw
 * @returns {raw is Exclude<ClassViewKind, "">}
 */
const isClassView = raw => raw === "subclasses" || raw === "isviewactivesccomp" || raw === "isviewactivebook";

/**
 * Parse a composite `classes.html` route hash (`target,sub:...,feat:...,sec:...,view:...,state:...`).
 * @param {string} [rawHash]
 * @returns {ParsedClassRouteHash}
 */
export function parseClassRouteHash(rawHash = "") {
  const clean = String(rawHash || "").replace(/^#/, "");
  if (!clean) return {target: "", subs: [], feat: "", sec: "", view: ""};
  const parts = clean.split(",");
  const rawTarget = safeDecode(parts[0]).trim();
  const target = rawTarget === "blankhash" ? "" : rawTarget;
  /** @type {string[]} */
  const subs = [];
  let feat = "";
  let sec = "";
  /** @type {ClassViewKind} */
  let view = "";
  for (const seg of parts.slice(1)) {
    if (seg.startsWith("sub:")) {
      const subId = safeDecode(seg.slice(4)).trim();
      if (subId) subs.push(subId);
    } else if (seg.startsWith("feat:")) {
      feat = safeDecode(seg.slice(5)).trim();
    } else if (seg.startsWith("sec:")) {
      sec = safeDecode(seg.slice(4)).trim();
    } else if (seg.startsWith("view:")) {
      const rawView = seg.slice(5).trim();
      if (isClassView(rawView)) view = rawView;
    } else if (seg.startsWith("state:")) {
      for (const kv of seg.slice(6).split("~")) {
        const eq = kv.indexOf("=");
        if (eq <= 0) continue;
        const k = kv.slice(0, eq);
        const v = kv.slice(eq + 1);
        if (v === "b1" && (k === "isviewactivesccomp" || k === "isviewactivebook")) {
          view = k;
        } else if (v === "b1" && k.startsWith("sub_")) {
          const decodedSub = safeDecode(k).trim();
          if (decodedSub) subs.push(decodedSub);
        } else if (k === "feature" && v) {
          feat = safeDecode(v.slice(1)).trim();
        }
      }
    }
  }
  return {target, subs, feat, sec, view};
}

/**
 * Format a canonical `classes.html` route hash (without leading `#`).
 * @param {{target: string; subs?: string[]; feat?: string; sec?: string; view?: ClassViewKind | string}} spec
 * @returns {string}
 */
export function formatClassRouteHash({target, subs = [], feat = "", sec = "", view = ""}) {
  if (!target) return "";
  const parts = [encodeURIComponent(target)];
  for (const sid of subs) {
    if (sid) parts.push(`sub:${encodeURIComponent(sid)}`);
  }
  if (feat) parts.push(`feat:${encodeURIComponent(feat)}`);
  if (sec) parts.push(`sec:${encodeURIComponent(sec)}`);
  if (isClassView(view)) parts.push(`view:${view}`);
  return parts.join(",");
}

/**
 * Parse a `book.html` / `adventure.html` / `quickreference.html` route hash (`slug,chapter,anchor`).
 * @param {string} [rawHash]
 * @returns {ParsedBookRouteHash}
 */
export function parseBookRouteHash(rawHash = "") {
  const clean = safeDecode(String(rawHash || "").replace(/^#/, "")).trim();
  if (!clean || clean === "blankhash") {
    return {slugRaw: "", slug: "", chapterRaw: "", chapter: null, legacyFullBook: false, anchor: ""};
  }
  const [slugPart = "", chapterPart = "", ...restParts] = clean.split(",");
  const slugRaw = slugPart.trim();
  const parsedSlug = parseEntityId(slugRaw);
  const slug = (parsedSlug?.kind === "prose" ? parsedSlug.targetHash : slugRaw).toLowerCase();
  const chapterRaw = chapterPart.trim();
  const legacyFullBook = chapterRaw === "-1";
  const chapter = !legacyFullBook && /^\d+$/.test(chapterRaw) ? Number(chapterRaw) : null;
  const anchor = restParts.filter(x => !/^page:/i.test(x)).join(",");
  return {slugRaw, slug, chapterRaw, chapter, legacyFullBook, anchor};
}

/**
 * Format a canonical prose reader hash (without leading `#`).
 * @param {{slug: string; chapter?: number; anchor?: string; encodeAnchor?: boolean}} spec
 * @returns {string}
 */
export function formatBookRouteHash({slug, chapter = 0, anchor = "", encodeAnchor = true}) {
  if (!slug) return "";
  return `${slug},${chapter}${anchor ? `,${encodeAnchor ? encodeURIComponent(anchor) : anchor}` : ""}`;
}

/**
 * Parse a catalog hash into its primary entity ID, optional `,sec:<anchor>`, and legacy `,encounterbuilder:true` switch.
 * @param {string} [rawHash]
 * @returns {ParsedCatalogRouteHash}
 */
export function parseCatalogRouteHash(rawHash = "") {
  const stripped = String(rawHash || "").replace(/^#/, "").trim();
  if (!stripped) return {entityId: "", sec: "", legacyEncounterOpen: false};
  let entityId = "";
  let sec = "";
  let legacyEncounterOpen = false;
  for (const part of stripped.split(",")) {
    const tok = safeDecode(part).trim();
    if (!tok || tok === "blankhash") continue;
    if (/^encounterbuilder:true$/i.test(tok)) {
      legacyEncounterOpen = true;
      continue;
    }
    if (tok.startsWith("sec:")) {
      sec = tok.slice(4).trim();
      continue;
    }
    if (!entityId) entityId = tok;
  }
  return {entityId, sec, legacyEncounterOpen};
}

/**
 * Format a canonical catalog route hash (without leading `#`).
 * @param {{entityId: string; sec?: string}} spec
 * @returns {string}
 */
export function formatCatalogRouteHash({entityId, sec = ""}) {
  if (!entityId) return "";
  return `${encodeURIComponent(entityId)}${sec ? `,sec:${encodeURIComponent(sec)}` : ""}`;
}

/**
 * Parse the `?encounter=` query parameter into open flag and optional shared encounter document.
 * @param {URLSearchParams} searchParams
 * @returns {ParsedEncounterParam}
 */
export function parseEncounterParam(searchParams) {
  if (!searchParams.has("encounter")) return {open: false, sharedDoc: null};
  const raw = searchParams.get("encounter") || "";
  /** @type {Record<string, unknown> | null} */
  let sharedDoc = null;
  if (raw.startsWith("{")) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        sharedDoc = /** @type {Record<string, unknown>} */ (parsed);
      }
    } catch {
      sharedDoc = null;
    }
  }
  return {open: true, sharedDoc};
}

/**
 * Parse detail-pane tab, structure override, and monster scaling query parameters.
 * @param {URLSearchParams} searchParams
 * @returns {ParsedDetailRouteParams}
 */
export function parseDetailRouteParams(searchParams) {
  const rawTab = searchParams.get("tab");
  /** @type {DetailUrlTabIntent} */
  const tabIntent =
    rawTab === "struct" || rawTab === "mechanics"
      ? "struct"
      : rawTab === "stats" || rawTab === "info" || rawTab === "images"
      ? rawTab
      : null;
  const rawStruct = searchParams.get("struct");
  const structOverride = rawStruct === "1" ? true : rawStruct === "0" ? false : null;
  const hasStructParam = tabIntent === "struct" || searchParams.has("struct");
  /** @type {ParsedDetailRouteParams["rawScale"]} */
  const rawScale = {
    cr: searchParams.get("cr") || null,
    spell: searchParams.get("spell") || null,
    classLevel: searchParams.get("classLevel") || null,
  };
  if (searchParams.has("prof")) {
    const rawProf = String(searchParams.get("prof") || "").trim().toLowerCase();
    if (!["", "0", "false", "no", "off"].includes(rawProf)) {
      rawScale.prof = true;
    }
  }
  return {tabIntent, structOverride, hasStructParam, rawScale};
}

/**
 * Parse a catalog or generic route hash into its primary target identifier.
 * @param {string} [hash]
 * @returns {string}
 */
export function parseRouteHash(hash = "") {
  return parseCatalogRouteHash(hash).entityId;
}

/**
 * Parse a full SPA URL into a closed 5-way discriminated `ParsedRouteState`.
 * @param {URL | string | null | undefined} [urlOrHref]
 * @param {string} [baseHref]
 * @returns {ParsedRouteState}
 */
export function parseRouteState(urlOrHref, baseHref) {
  const fallbackBase =
    baseHref || (typeof location !== "undefined" && location.href ? location.href : "http://127.0.0.1/index.html");
  const url =
    urlOrHref instanceof URL
      ? new URL(urlOrHref.href)
      : new URL(String(urlOrHref || fallbackBase), fallbackBase);
  const pageKind = parseRouteKind(url.pathname);

  if (pageKind === "classes") {
    return {kind: "classes", pageKind: "classes", url, classHash: parseClassRouteHash(url.hash)};
  }
  if (pageKind === "book" || pageKind === "adventure" || pageKind === "quickreference") {
    const bookHash = parseBookRouteHash(url.hash);
    const rawFind = url.searchParams.get("findrow");
    const findRow = rawFind !== null && /^\d+$/.test(rawFind.trim()) ? Number(rawFind.trim()) : null;
    return {
      kind: "reader",
      pageKind,
      url,
      bookHash,
      fullBook: url.searchParams.get("full") === "1" || bookHash.legacyFullBook,
      findRow,
    };
  }
  if (pageKind === "board") {
    const rawView = url.searchParams.get("view");
    /** @type {BoardViewMode} */
    const view = rawView === "official" || rawView === "scope" || rawView === "all" ? rawView : "all";
    const rawHash = safeDecode(url.hash.replace(/^#/, "")).trim();
    return {kind: "board", pageKind: "board", url, view, listId: rawHash === "blankhash" ? "" : rawHash};
  }
  if (pageKind === "backlinks") {
    return {
      kind: "backlinks",
      pageKind: "backlinks",
      url,
      targetId: parseBacklinksRouteHash(url.hash),
      filters: parseBacklinksFilterParams(url.searchParams),
    };
  }
  if (READING_PAGES.has(pageKind)) {
    const rawHash = safeDecode(url.hash.replace(/^#/, "")).trim();
    return {kind: "reading", pageKind, url, hash: rawHash === "blankhash" ? "" : rawHash};
  }
  const catHash = parseCatalogRouteHash(url.hash);
  return {
    kind: "catalog",
    pageKind,
    url,
    entityId: catHash.entityId,
    sec: catHash.sec,
    uid: url.searchParams.has("uid") ? url.searchParams.get("uid") : null,
    encounterOpen: url.searchParams.has("encounter") || catHash.legacyEncounterOpen,
  };
}

/**
 * @param {string} page
 * @param {string} part
 * @param {UniLang} [lang]
 * @returns {string}
 */
export function fallbackEntityNameFromPart(page, part, lang = "zh") {
  if (!part) return pageTitle(page, lang);
  const decoded = safeDecode(part);
  const seg = decoded.split(":").at(-1) || decoded;
  if (page === "classes") {
    const slug = seg.toLowerCase().split("_")[0];
    const hit = CLASS_SLUG_LABELS[slug];
    if (hit) return lang === "en" ? hit.en : hit.zh;
  }
  return seg;
}

/** @type {Record<string, string>} */
export const DOMAIN_TO_PAGE = {
  spells: "spells",
  items: "items",
  monsters: "bestiary",
  classes: "classes",
  feats: "feats",
  species: "races",
  backgrounds: "backgrounds",
  "optional-features": "optionalfeatures",
  conditions: "conditionsdiseases",
  actions: "actions",
  "variant-rules": "variantrules",
  deities: "deities",
  tables: "tables",
  decks: "decks",
  rewards: "rewards",
  "cults-boons": "cultsboons",
  psionics: "psionics",
  vehicles: "vehicles",
  objects: "objects",
  "traps-hazards": "trapshazards",
  bastions: "bastions",
  languages: "languages",
  recipes: "recipes",
  homecrafts: "homecrafts",
  "char-options": "charcreationoptions",
  names: "names",
  "skills-senses": "variantrules",
  books: "book",
  adventures: "adventure",
};

/** @type {Record<string, string>} */
export const REVIEW_PREFIX_TO_KIND = {
  feat: "feats",
  spell: "spells",
  background: "backgrounds",
  species: "races",
  subspecies: "races",
  "alt-subspecies": "races",
  optfeature: "optionalfeatures",
  "optional-feature": "optionalfeatures",
  item: "items",
  "base-item": "items",
  "magic-variant": "items",
  "item-group": "items",
  subclass: "subclasses",
  "alt-subclass": "subclasses",
};

/** @type {Record<string, string>} */
const COMMON_ENTITY_TO_PAGE = {
  monster: "bestiary",
  spell: "spells",
  item: "items",
  feat: "feats",
  background: "backgrounds",
  optfeature: "optionalfeatures",
  condition: "conditionsdiseases",
  disease: "conditionsdiseases",
  status: "conditionsdiseases",
  action: "actions",
  deity: "deities",
  table: "tables",
  deck: "decks",
  card: "decks",
  object: "objects",
  trap: "trapshazards",
  hazard: "trapshazards",
  vehicle: "vehicles",
  reward: "rewards",
  cult: "cultsboons",
  boon: "cultsboons",
  psionic: "psionics",
  facility: "bastions",
  language: "languages",
  recipe: "recipes",
  homecraft: "homecrafts",
  charoption: "charcreationoptions",
  book: "book",
  adventure: "adventure",
  class: "classes",
  subclass: "classes",
};

/** @type {Record<string, string>} */
export const TAG_TO_PAGE = {
  ...COMMON_ENTITY_TO_PAGE,
  creature: "bestiary",
  race: "races",
  optionalfeature: "optionalfeatures",
  variantrule: "variantrules",
  skill: "variantrules",
  sense: "variantrules",
  vehupgrade: "vehicles",
  classfeature: "classes",
  subclassfeature: "classes",
};

const SCOPE_QUERY_KEYS = ["mode", "ed", "lang", "sources", "excludeSources", "sourceScope"];
const LEGACY_REVIEW_SIMPLE_KINDS = new Set([
  "feats",
  "spells",
  "backgrounds",
  "races",
  "optionalfeatures",
  "items",
]);

/**
 * Parse a review storage key into a closed canonical or legacy descriptor.
 * @param {unknown} raw
 * @returns {ParsedReviewKey | null}
 */
export function parseReviewKey(raw) {
  if (typeof raw !== "string" || !raw || /\s/.test(raw)) return null;
  if (raw.includes("|")) {
    const parts = raw.split("|");
    if (parts.length === 2 && parts[1] && LEGACY_REVIEW_SIMPLE_KINDS.has(parts[0])) {
      return {kind: "legacy", raw, reviewKind: parts[0], segments: [parts[1]]};
    }
    if (parts.length === 3 && parts[0] === "subclasses" && parts[1] && parts[2]) {
      return {kind: "legacy", raw, reviewKind: "subclasses", segments: [parts[1], parts[2]]};
    }
    return null;
  }
  const colonIdx = raw.indexOf(":");
  if (colonIdx <= 0 || colonIdx === raw.length - 1) return null;
  const prefix = raw.slice(0, colonIdx).toLowerCase();
  if (!Object.hasOwn(REVIEW_PREFIX_TO_KIND, prefix)) return null;
  return {kind: "canonical", raw, prefix, reviewKind: REVIEW_PREFIX_TO_KIND[prefix]};
}

/**
 * Encode a prose section anchor into a lowercase RFC 3986 single-segment token
 * matching Python `builder/backlinks.py::encode_prose_anchor`.
 * @param {unknown} anchor
 * @returns {string}
 */
export function encodeProseAnchor(anchor) {
  const clean = String(anchor ?? "").trim().toLowerCase();
  if (!clean) return "";
  return encodeURIComponent(clean).replace(/[!'()*]/g, ch => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`);
}

/**
 * Format a canonical prose backlink target ID (`book:<slug>[,<ch>[,<encodedAnchor>]]`).
 * @param {"book" | "adventure"} prefix
 * @param {string} slug
 * @param {number | null} [chapter]
 * @param {string | null} [anchor]
 * @returns {string}
 */
export function formatProseTargetId(prefix, slug, chapter = null, anchor = null) {
  const cleanSlug = String(slug || "").trim().toLowerCase();
  if (!cleanSlug) return "";
  if (chapter === null || chapter === undefined || !Number.isInteger(chapter) || chapter < 0) {
    return `${prefix}:${cleanSlug}`;
  }
  const encAnchor = encodeProseAnchor(anchor);
  return encAnchor ? `${prefix}:${cleanSlug},${chapter},${encAnchor}` : `${prefix}:${cleanSlug},${chapter}`;
}

/**
 * Split the `<rest>` suffix of a `book:` / `adventure:` ID into `(slug, chapterRaw, anchorRaw)` on the first two commas.
 * @param {string} rest
 * @returns {{slug: string, chPart: string | null, ancPart: string}}
 */
function splitProseRest(rest) {
  const firstComma = rest.indexOf(",");
  if (firstComma === -1) return {slug: rest.trim().toLowerCase(), chPart: null, ancPart: ""};
  const slug = rest.slice(0, firstComma).trim().toLowerCase();
  const afterSlug = rest.slice(firstComma + 1);
  const secondComma = afterSlug.indexOf(",");
  if (secondComma === -1) return {slug, chPart: afterSlug.trim(), ancPart: ""};
  return {slug, chPart: afterSlug.slice(0, secondComma).trim(), ancPart: afterSlug.slice(secondComma + 1).trim()};
}

/**
 * Normalize a raw entity or prose target ID into its canonical backlink shard key.
 * Idempotently normalizes prose anchors containing spaces, commas, or uppercase letters.
 * @param {unknown} raw
 * @returns {string | null}
 */
export function normalizeBacklinkTargetId(raw) {
  if (typeof raw !== "string") return null;
  const s = raw.trim();
  if (!s) return null;
  const colonIdx = s.indexOf(":");
  if (colonIdx <= 0 || colonIdx === s.length - 1) return null;
  const prefix = s.slice(0, colonIdx).toLowerCase();
  const rest = s.slice(colonIdx + 1);
  if (prefix === "book" || prefix === "adventure") {
    const {slug, chPart, ancPart} = splitProseRest(rest);
    if (!slug || /\s/.test(slug)) return null;
    if (chPart === null) return `${prefix}:${slug}`;
    if (!/^\d+$/.test(chPart)) return null;
    const chapter = Number(chPart);
    return ancPart ? formatProseTargetId(prefix, slug, chapter, safeDecode(ancPart).trim()) : formatProseTargetId(prefix, slug, chapter);
  }
  if (/\s/.test(s)) return null;
  return s;
}

/**
 * Parse a `backlinks.html#<target-id>` route hash into a normalized canonical target ID.
 * @param {string} [rawHash]
 * @returns {string}
 */
export function parseBacklinksRouteHash(rawHash = "") {
  const clean = safeDecode(String(rawHash || "").replace(/^#/, "")).trim();
  if (!clean || clean === "blankhash") return "";
  return normalizeBacklinkTargetId(clean) || "";
}

/**
 * Format a canonical `backlinks.html` route hash (without leading `#`).
 * @param {string} targetId
 * @returns {string}
 */
export function formatBacklinksRouteHash(targetId) {
  const norm = normalizeBacklinkTargetId(targetId);
  return norm ? encodeURIComponent(norm) : "";
}

/** @type {readonly BacklinkRelation[]} */
export const BACKLINK_RELATIONS = /** @type {const} */ (["embed", "granted", "summoned", "reprint", "lore", "ref"]);
/** @type {Set<BacklinkRelation>} */
const VALID_BACKLINK_RELS = new Set(BACKLINK_RELATIONS);
/** @type {Set<BacklinksOriginFilter>} */
const VALID_BACKLINK_ORIGINS = new Set(["all", "official", "3p", "ours"]);
/** @type {Set<BacklinksEditionFilter>} */
const VALID_BACKLINK_EDITIONS = new Set(["", "24", "14"]);
/** @type {Set<BacklinksSortKey>} */
const VALID_BACKLINK_SORTS = new Set(["default", "mentions", "name", "source"]);

/** @returns {BacklinksFilterState} */
export function defaultBacklinksFilters() {
  return {rels: [], domains: [], origin: "all", edition: "", sort: "default", q: ""};
}

/**
 * Parse URL query parameters for `backlinks.html` page-local filters.
 * @param {URLSearchParams | string} searchOrParams
 * @returns {BacklinksFilterState}
 */
export function parseBacklinksFilterParams(searchOrParams) {
  const p = searchOrParams instanceof URLSearchParams ? searchOrParams : new URLSearchParams(String(searchOrParams || ""));
  /** @type {BacklinkRelation[]} */
  const rels = [];
  for (const tok of (p.get("rel") || "").split(",")) {
    const v = /** @type {BacklinkRelation} */ (tok.trim());
    if (VALID_BACKLINK_RELS.has(v) && !rels.includes(v)) rels.push(v);
  }
  /** @type {string[]} */
  const domains = [];
  for (const tok of (p.get("domain") || "").split(",")) {
    const v = tok.trim().toLowerCase();
    if (v && !domains.includes(v)) domains.push(v);
  }
  return {
    rels,
    domains,
    origin: pickQueryEnum(p, "origin", VALID_BACKLINK_ORIGINS) ?? "all",
    edition: pickQueryEnum(p, "edFilter", VALID_BACKLINK_EDITIONS) ?? "",
    sort: pickQueryEnum(p, "sort", VALID_BACKLINK_SORTS) ?? "default",
    q: (p.get("bq") || "").trim(),
  };
}

/**
 * Write only non-default `backlinks.html` filter parameters onto a URL.
 * @param {URL} url
 * @param {BacklinksFilterState} filters
 */
export function writeBacklinksFilterParams(url, filters) {
  const p = url.searchParams;
  /** @param {string} k @param {string} v */
  const put = (k, v) => (v ? p.set(k, v) : p.delete(k));
  put("rel", filters.rels.join(","));
  put("domain", filters.domains.join(","));
  put("origin", filters.origin !== "all" ? filters.origin : "");
  put("edFilter", filters.edition);
  put("sort", filters.sort !== "default" ? filters.sort : "");
  put("bq", filters.q.trim());
}

/**
 * Build a `backlinks.html#<target-id>` URL, optionally preserving active global scope params.
 * @param {string} targetId
 * @param {{preserveScope?: boolean; baseUrl?: string | URL | null}} [options]
 * @returns {string}
 */
export function buildBacklinksHref(targetId, {preserveScope = true, baseUrl} = {}) {
  return buildEntityHref({
    page: "backlinks",
    id: normalizeBacklinkTargetId(targetId) || undefined,
    preserveScope,
    baseUrl,
  });
}

/**
 * Parse a canonical entity ID into a closed structural descriptor.
 * @param {unknown} raw
 * @returns {ParsedEntityId | null}
 */
export function parseEntityId(raw) {
  if (typeof raw !== "string" || !raw || /\s/.test(raw)) return null;
  const colonIdx = raw.indexOf(":");
  if (colonIdx <= 0 || colonIdx === raw.length - 1) return null;
  const prefix = raw.slice(0, colonIdx).toLowerCase();
  const rest = raw.slice(colonIdx + 1);
  if (prefix === "book" || prefix === "adventure") {
    const {slug, chPart, ancPart} = splitProseRest(rest);
    const chapter = chPart !== null && /^\d+$/.test(chPart) ? Number(chPart) : null;
    return {
      kind: "prose",
      raw,
      prefix,
      slug,
      chapter,
      anchor: chapter !== null && ancPart ? safeDecode(ancPart) : "",
      targetHash: rest,
    };
  }
  const parts = raw.split(":");
  if (prefix === "subclass" && parts.length >= 5 && parts[2] && parts[4]) {
    return {
      kind: "subclass",
      raw,
      prefix: "subclass",
      source: parts[1] || "",
      classSlug: parts[2],
      classSource: parts[3] || null,
      subSlug: parts.slice(4).join(":"),
    };
  }
  if (prefix === "alt-subclass" && parts.length >= 3 && parts[1] && parts[2]) {
    return {
      kind: "alt-subclass",
      raw,
      prefix: "alt-subclass",
      source: parts[1],
      subSlug: parts.slice(2).join(":"),
    };
  }
  if (prefix === "class-feature" || prefix === "alt-class-feature") {
    return {
      kind: "class-feature",
      raw,
      prefix,
      source: parts[1] || "",
      classSlug: prefix === "class-feature" ? parts[2] || null : null,
    };
  }
  if (prefix === "subclass-feature" || prefix === "alt-subclass-feature") {
    const canon = prefix === "subclass-feature" && parts.length >= 6 && Boolean(parts[1] && parts[2] && parts[3]);
    return {
      kind: "subclass-feature",
      raw,
      prefix,
      source: parts[1] || "",
      classSlug: canon ? parts[2] : null,
      subSlug: canon ? parts[3] : null,
    };
  }
  return {kind: "generic", raw, prefix, rest};
}

/**
 * Parse a 4-class L1/L2 Fragment URI (`stats:*`, `span:*`, `ctx:*`, `ext:*`).
 * @param {unknown} raw
 * @returns {ParsedFragmentUri | null}
 */
export function parseFragmentUri(raw) {
  if (typeof raw !== "string" || !raw || /\s/.test(raw)) return null;
  const colonIdx = raw.indexOf(":");
  if (colonIdx <= 0 || colonIdx === raw.length - 1) return null;
  const prefix = raw.slice(0, colonIdx);
  const rest = raw.slice(colonIdx + 1);
  if (prefix === "stats") {
    return rest.split(".").some(s => !s) ? null : {kind: "stats", raw, fieldPath: rest};
  }
  if (prefix === "span") {
    const c2 = rest.indexOf(":");
    if (c2 <= 0 || c2 === rest.length - 1) return null;
    const lang = rest.slice(0, c2);
    if (lang !== "zh" && lang !== "en") return null;
    return {kind: "span", raw, lang, astPath: rest.slice(c2 + 1)};
  }
  if (prefix === "ctx") {
    const [ctxKind, lang, ...pathParts] = rest.split(":");
    const path = pathParts.join(":");
    if ((ctxKind !== "lead" && ctxKind !== "section" && ctxKind !== "table") || (lang !== "zh" && lang !== "en") || !path) {
      return null;
    }
    return {kind: "ctx", raw, ctxKind, lang, path};
  }
  if (prefix === "ext") {
    const hashIdx = rest.indexOf("#");
    if (hashIdx <= 0 || hashIdx === rest.length - 1) return null;
    const selector = rest.slice(hashIdx + 1);
    if (!selector || selector.includes("#")) return null;
    return {kind: "ext", raw, targetId: rest.slice(0, hashIdx), selector};
  }
  return null;
}

/**
 * @param {string} key
 * @param {{kind?: string} | null} [entry]
 * @returns {string}
 */
export function inferReviewKind(key, entry = null) {
  if (entry?.kind) return entry.kind;
  const parsed = parseReviewKey(key);
  if (parsed) return parsed.reviewKind;
  return parseEntityId(key)?.prefix || key;
}

/** @type {Record<string, string>} */
const ID_PREFIX_TO_PAGE = {
  ...COMMON_ENTITY_TO_PAGE,
  "base-item": "items",
  "item-group": "items",
  "magic-variant": "items",
  species: "races",
  subspecies: "races",
  "alt-subspecies": "races",
  "variant-rule": "variantrules",
  "table-group": "tables",
  "language-script": "languages",
  "vehicle-upgrade": "vehicles",
  bastion: "bastions",
  "char-option": "charcreationoptions",
  "name-table": "names",
  "alt-subclass": "classes",
  "class-feature": "classes",
  "alt-class-feature": "classes",
  "subclass-feature": "classes",
  "alt-subclass-feature": "classes",
};

/**
 * Check whether an entity ID belongs to the `classes` domain (class, subclass, or class/subclass feature).
 * @param {unknown} raw
 * @returns {boolean}
 */
export function isClassDomainEntityId(raw) {
  const parsed = parseEntityId(raw);
  return parsed !== null && Object.hasOwn(ID_PREFIX_TO_PAGE, parsed.prefix) && ID_PREFIX_TO_PAGE[parsed.prefix] === "classes";
}

/**
 * @param {{page?: string, domain?: string, kind?: string, tag?: string, id?: string | null}} [input]
 * @returns {string}
 */
export function resolveEntityPage({page, domain, kind, tag, id} = {}) {
  if (page) return page === "subclasses" ? "classes" : page;
  if (kind === "cult" || kind === "boon") return "cultsboons";
  if (kind === "homecraft") return "homecrafts";
  if (kind === "subclasses") return "classes";
  const parsedId = id ? parseEntityId(id) : null;
  if (parsedId && Object.hasOwn(ID_PREFIX_TO_PAGE, parsedId.prefix)) {
    return ID_PREFIX_TO_PAGE[parsedId.prefix];
  }
  if (domain && Object.hasOwn(DOMAIN_TO_PAGE, domain)) return DOMAIN_TO_PAGE[domain];
  if (tag) {
    const low = tag.toLowerCase();
    if (Object.hasOwn(TAG_TO_PAGE, low)) return TAG_TO_PAGE[low];
  }
  return "variantrules";
}

/**
 * @param {ParsedEntityId | null} parsedSub
 * @param {string | null | undefined} fallbackSource
 * @returns {string | null}
 */
function deriveClassIdFromParsedSub(parsedSub, fallbackSource) {
  if (parsedSub?.kind !== "subclass") return null;
  const clsSrc = parsedSub.classSource || (fallbackSource ? fallbackSource.toLowerCase() : "xphb");
  return `class:${clsSrc}:${parsedSub.classSlug}`;
}

/**
 * @param {EntityHrefInput} input
 * @returns {string}
 */
export function buildEntityHref({
  page,
  domain,
  kind,
  tag,
  id,
  clsId,
  subId,
  source,
  baseUrl,
  preserveScope = false,
  params,
} = {}) {
  const resolvedPage = resolveEntityPage({page, domain, kind, tag, id});
  const searchParams = new URLSearchParams();

  if (preserveScope && typeof location !== "undefined" && location.href) {
    const cur = new URL(location.href);
    for (const k of SCOPE_QUERY_KEYS) {
      const val = cur.searchParams.get(k);
      if (val !== null) searchParams.set(k, val);
    }
  }
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      if (v != null && v !== "") searchParams.set(k, String(v));
    }
  }

  let hash = "";
  if (id) {
    const parsedId = parseEntityId(id);
    const parsedSub = subId ? parseEntityId(subId) : null;
    if (resolvedPage === "book" || resolvedPage === "adventure") {
      const normProse = normalizeBacklinkTargetId(id);
      const parsedProse = normProse ? parseEntityId(normProse) : parsedId;
      hash = parsedProse?.kind === "prose" ? parsedProse.targetHash : id;
    } else if (resolvedPage === "classes") {
      if (subId && (parsedId?.kind === "subclass-feature" || kind === "subclass-feature")) {
        const cls = clsId || deriveClassIdFromParsedSub(parsedSub, source);
        hash = cls
          ? formatClassRouteHash({target: cls, subs: [subId], feat: id})
          : formatClassRouteHash({target: subId, feat: id});
      } else if (parsedId?.kind === "subclass" || parsedId?.kind === "alt-subclass") {
        const cls = clsId || deriveClassIdFromParsedSub(parsedId, source);
        hash = cls ? formatClassRouteHash({target: cls, subs: [id]}) : formatClassRouteHash({target: id});
      } else if (parsedId?.kind === "class-feature") {
        const cls =
          clsId ||
          (parsedId.prefix === "class-feature" ? `class:${parsedId.source || "xphb"}:${parsedId.classSlug || ""}` : null);
        hash = cls ? formatClassRouteHash({target: cls, feat: id}) : formatClassRouteHash({target: id});
      } else if (clsId && kind === "subclass") {
        hash = formatClassRouteHash({target: clsId, subs: [id]});
      } else if (clsId && kind === "class-feature") {
        hash = formatClassRouteHash({target: clsId, feat: id});
      } else {
        hash = formatClassRouteHash({target: id});
      }
    } else {
      hash = encodeURIComponent(id);
    }
  }

  const effectiveBase =
    baseUrl !== undefined
      ? baseUrl
      : typeof document !== "undefined" && document.baseURI
      ? document.baseURI
      : typeof location !== "undefined" && location.href
      ? location.href
      : null;

  if (!effectiveBase) {
    const query = searchParams.toString();
    return `${resolvedPage}.html${query ? `?${query}` : ""}${hash ? `#${hash}` : ""}`;
  }

  const u = new URL(`${resolvedPage}.html`, effectiveBase);
  for (const [k, v] of searchParams.entries()) u.searchParams.set(k, v);
  if (hash) u.hash = hash;
  return u.href;
}
