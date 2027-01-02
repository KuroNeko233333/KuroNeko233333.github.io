// @ts-check
// Pure Backlinks Graph Merging, Scope/Facet Filtering & Sorting Engine (`5etools-uni`)
// Zero DOM dependencies; shared by `backlinks.js` (Stage 3) and hover prefetch counts (Stage 4).

import {sourceInScope} from "./data-client.js?v=2e41ee97c5a0";
import {BACKLINK_RELATIONS, parseEntityId} from "./uni-routes.js?v=2e41ee97c5a0";

/** @typedef {import("../types/uni.js").UniLang} UniLang */
/** @typedef {import("../types/uni.js").UniEdition} UniEdition */
/** @typedef {import("../types/uni.js").UniScopeContext} UniScopeContext */
/** @typedef {import("../types/uni.js").SourceBookMeta} SourceBookMeta */
/** @typedef {import("../types/uni.js").SourcesMap} SourcesMap */
/** @typedef {import("../types/uni.js").BacklinkRelation} BacklinkRelation */
/** @typedef {import("../types/uni.js").BacklinkEdge} BacklinkEdge */
/** @typedef {import("../types/uni.js").BacklinkViaInfo} BacklinkViaInfo */
/** @typedef {import("../types/uni.js").MergedBacklinkEdge} MergedBacklinkEdge */
/** @typedef {import("../types/uni.js").LoadedBacklinkBundle} LoadedBacklinkBundle */
/** @typedef {import("../types/uni.js").BacklinksFilterState} BacklinksFilterState */
/** @typedef {import("../types/uni.js").BacklinksFacetCounts} BacklinksFacetCounts */
/** @typedef {import("../types/uni.js").BacklinksFilterResult} BacklinksFilterResult */

/** @type {Record<BacklinkRelation, number>} */
export const BACKLINK_REL_RANK = /** @type {Record<BacklinkRelation, number>} */ (
  Object.fromEntries(BACKLINK_RELATIONS.map((rel, idx) => [rel, idx]))
);

/** @type {Record<BacklinkRelation, {zh: string; en: string}>} */
export const BACKLINK_REL_LABELS = {
  embed: {zh: "嵌入", en: "Embed"},
  granted: {zh: "授予", en: "Granted"},
  summoned: {zh: "召唤", en: "Summoned"},
  lore: {zh: "背景书目", en: "Lore"},
  ref: {zh: "正文引用", en: "Reference"},
  reprint: {zh: "重印关联", en: "Reprint"},
};

const zhCollator = new Intl.Collator("zh-Hans-CN-u-co-pinyin", {numeric: true, sensitivity: "base"});
const enCollator = new Intl.Collator("en", {numeric: true, sensitivity: "base"});
/** @type {WeakMap<SourcesMap, Map<string, SourceBookMeta>>} */
const sourceLowerCache = new WeakMap();

/**
 * O(1) case-insensitive source metadata lookup cached per `SourcesMap`.
 * @param {string | null | undefined} code
 * @param {SourcesMap | null | undefined} sourcesMap
 * @returns {SourceBookMeta | null}
 */
function lookupSourceMeta(code, sourcesMap) {
  if (!code || !sourcesMap) return null;
  if (Object.hasOwn(sourcesMap, code)) return sourcesMap[code];
  let idx = sourceLowerCache.get(sourcesMap);
  if (!idx) {
    idx = new Map();
    for (const [k, v] of Object.entries(sourcesMap)) {
      if (!v) continue;
      idx.set(k.toLowerCase(), v);
      if (v.code) idx.set(v.code.toLowerCase(), v);
    }
    sourceLowerCache.set(sourcesMap, idx);
  }
  return idx.get(code.toLowerCase()) || null;
}

/**
 * Resolve lightweight display metadata (`s`, `ed`, `zh`, `en`) for every reprint sibling ID
 * using already-loaded edges first (zero extra fetches), falling back to canonical ID parsing.
 * @param {LoadedBacklinkBundle} bundle
 * @param {SourcesMap | null | undefined} sourcesMap
 * @returns {Map<string, BacklinkViaInfo>}
 */
export function resolveReprintSiblingsMeta(bundle, sourcesMap) {
  /** @type {Map<string, BacklinkViaInfo>} */
  const out = new Map();
  const siblingSet = new Set(bundle.reprintIds);
  if (!siblingSet.size) return out;

  /** @param {BacklinkEdge} e */
  const harvest = e => {
    if (siblingSet.has(e.id) && !out.has(e.id)) {
      out.set(e.id, {id: e.id, s: e.s, ed: e.ed, ...(e.zh ? {zh: e.zh} : {}), ...(e.en ? {en: e.en} : {})});
    }
  };
  for (const e of bundle.record?.edges || []) harvest(e);
  for (const rec of bundle.reprintRecords.values()) for (const e of rec?.edges || []) harvest(e);

  for (const sibId of bundle.reprintIds) {
    if (out.has(sibId)) continue;
    const rawSrc = sibId.split(":")[1] || "";
    const sm = lookupSourceMeta(rawSrc, sourcesMap);
    const code = sm?.code || rawSrc.toUpperCase() || sibId;
    const ed = sm?.edition === "2024" || sm?.edition === "24" || /^(xphb|xdmg|xmm)$/i.test(code) ? "24" : "14";
    out.set(sibId, {id: sibId, s: code, ed});
  }
  return out;
}

/**
 * Merge direct edges and (when `fuzzy` is enabled) reprint-sibling edges into a deduplicated list.
 * Excludes self-edges and collapses pure-`reprint` sibling rows when `fuzzy` is enabled.
 * @param {LoadedBacklinkBundle} bundle
 * @param {{fuzzy: boolean; sourcesMap?: SourcesMap | null; siblingMeta?: Map<string, BacklinkViaInfo>}} options
 * @returns {MergedBacklinkEdge[]}
 */
export function mergeBacklinkBundle(bundle, {fuzzy, sourcesMap = null, siblingMeta} = {fuzzy: false}) {
  const {targetId, reprintIds} = bundle;
  const reprintSet = new Set(reprintIds);
  const metaMap = siblingMeta || resolveReprintSiblingsMeta(bundle, sourcesMap);
  /** @type {Map<string, {edge: BacklinkEdge; rels: Set<BacklinkRelation>; n: number; direct: boolean; via: Map<string, BacklinkViaInfo>}>} */
  const bySource = new Map();

  /** @param {BacklinkEdge} e @param {boolean} direct @param {BacklinkViaInfo | null} viaInfo */
  const add = (e, direct, viaInfo) => {
    if (!e.id || e.id === targetId) return;
    const prev = bySource.get(e.id);
    if (!prev) {
      bySource.set(e.id, {
        edge: e,
        rels: new Set(e.rels),
        n: Math.max(1, e.n || 1),
        direct,
        via: new Map(!direct && viaInfo ? [[viaInfo.id, viaInfo]] : []),
      });
      return;
    }
    for (const r of e.rels) prev.rels.add(r);
    prev.n += Math.max(1, e.n || 1);
    if (direct) {
      prev.direct = true;
      prev.via.clear();
    } else if (!prev.direct && viaInfo && !prev.via.has(viaInfo.id)) {
      prev.via.set(viaInfo.id, viaInfo);
    }
  };

  for (const e of bundle.record?.edges || []) add(e, true, null);
  if (fuzzy) {
    for (const sibId of reprintIds) {
      const viaInfo = metaMap.get(sibId) || {id: sibId, s: sibId, ed: "14"};
      for (const e of bundle.reprintRecords.get(sibId)?.edges || []) {
        if (reprintSet.has(e.id) && e.rels.length === 1 && e.rels[0] === "reprint") continue;
        add(e, false, viaInfo);
      }
    }
  }

  /** @type {MergedBacklinkEdge[]} */
  const out = [];
  for (const acc of bySource.values()) {
    if (fuzzy && reprintSet.has(acc.edge.id) && acc.rels.size === 1 && acc.rels.has("reprint")) continue;
    out.push({
      ...acc.edge,
      rels: [...acc.rels].sort((a, b) => BACKLINK_REL_RANK[a] - BACKLINK_REL_RANK[b]),
      n: acc.n,
      direct: acc.direct,
      via: [...acc.via.values()].sort((a, b) => a.s.localeCompare(b.s) || a.id.localeCompare(b.id)),
    });
  }
  return out;
}

/** @param {BacklinkEdge} e @param {UniLang} lang */
function edgeTitle(e, lang) {
  const pick = (/** @type {string | undefined} */ zh, /** @type {string | undefined} */ en) => (lang === "en" ? en || zh : zh || en);
  const base = pick(e.zh, e.en) || e.id;
  return e.p === "book" || e.p === "adventure" ? [base, pick(e.chZh, e.chEn), pick(e.secZh, e.secEn)].filter(Boolean).join(" ") : base;
}

/**
 * Filter merged backlinks by global scope + page-local filters, compute cross-facet counts,
 * and sort with global edition priority boost (never hard-dropping the other edition).
 * @param {MergedBacklinkEdge[]} edges
 * @param {BacklinksFilterState} filters
 * @param {UniScopeContext | null | undefined} scopeCtx
 * @param {SourcesMap | null | undefined} sourcesMap
 * @param {{lang?: UniLang; edition?: UniEdition; bruteMatchIds?: ReadonlySet<string> | null}} [options]
 * @returns {BacklinksFilterResult}
 */
export function filterAndSortBacklinks(edges, filters, scopeCtx, sourcesMap, {lang = "zh", edition = "", bruteMatchIds = null} = {}) {
  const inScope = edges.filter(e => sourceInScope(e.s, e.req, e.p, scopeCtx, sourcesMap, e.oursSrc || null));
  const relSet = new Set(filters.rels);
  const domSet = new Set(filters.domains);
  const terms = bruteMatchIds ? [] : filters.q.trim().toLowerCase().split(/\s+/).filter(Boolean);

  /** @type {BacklinksFacetCounts} */
  const facets = {
    relsAll: 0,
    rels: {embed: 0, granted: 0, summoned: 0, reprint: 0, lore: 0, ref: 0},
    domains: {},
    origin: {all: 0, official: 0, "3p": 0, ours: 0},
    edition: {"": 0, "24": 0, "14": 0},
  };

  /** @type {MergedBacklinkEdge[]} */
  const matched = [];
  for (const e of inScope) {
    const sm = lookupSourceMeta(e.s, sourcesMap);
    if (bruteMatchIds) {
      if (!bruteMatchIds.has(e.id)) continue;
    } else if (terms.length) {
      const hay = [e.zh, e.en, e.chZh, e.chEn, e.secZh, e.secEn, e.s, sm?.abv, sm?.zh, sm?.en, e.id]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!terms.every(t => hay.includes(t))) continue;
    }

    const orig = e.oursSrc || sm?.ours ? "ours" : sm?.official ? "official" : "3p";
    const okRel = !relSet.size || e.rels.some(r => relSet.has(r));
    const okDom = !domSet.size || domSet.has(e.p);
    const okOrg = filters.origin === "all" || orig === filters.origin;
    const okEd = !filters.edition || e.ed === filters.edition;

    if (okDom && okOrg && okEd) {
      facets.relsAll++;
      for (const r of e.rels) facets.rels[r] = (facets.rels[r] || 0) + 1;
    }
    if (okRel && okOrg && okEd) facets.domains[e.p] = (facets.domains[e.p] || 0) + 1;
    if (okRel && okDom && okEd) {
      facets.origin.all++;
      facets.origin[orig]++;
    }
    if (okRel && okDom && okOrg) {
      facets.edition[""]++;
      facets.edition[e.ed]++;
    }
    if (okRel && okDom && okOrg && okEd) matched.push(e);
  }

  const coll = lang === "en" ? enCollator : zhCollator;
  /** @param {MergedBacklinkEdge} e */
  const edRank = e => (!edition ? 0 : e.ed === edition ? 0 : 1);
  /** @param {MergedBacklinkEdge} a @param {MergedBacklinkEdge} b */
  const cmpName = (a, b) => coll.compare(edgeTitle(a, lang), edgeTitle(b, lang));
  /** @param {MergedBacklinkEdge} a @param {MergedBacklinkEdge} b */
  const cmpSrc = (a, b) => enCollator.compare(lookupSourceMeta(a.s, sourcesMap)?.abv || a.s, lookupSourceMeta(b.s, sourcesMap)?.abv || b.s);

  matched.sort((a, b) => {
    const edDiff = edRank(a) - edRank(b);
    if (filters.sort === "mentions") return b.n - a.n || edDiff || BACKLINK_REL_RANK[a.rels[0]] - BACKLINK_REL_RANK[b.rels[0]] || cmpName(a, b) || a.id.localeCompare(b.id);
    if (filters.sort === "name") return cmpName(a, b) || edDiff || a.id.localeCompare(b.id);
    if (filters.sort === "source") return cmpSrc(a, b) || edDiff || cmpName(a, b) || a.id.localeCompare(b.id);
    return BACKLINK_REL_RANK[a.rels[0]] - BACKLINK_REL_RANK[b.rels[0]] || edDiff || Number(!a.direct) - Number(!b.direct) || b.n - a.n || cmpName(a, b) || a.id.localeCompare(b.id);
  });

  return {allCount: edges.length, inScopeCount: inScope.length, outsideScopeCount: edges.length - inScope.length, edges: matched, facets};
}

/**
 * Format a compact display label for a reprint chip / `via` badge.
 * Appends edition year only when the source abbreviation does not already carry one (`PHB'14`, `MM'25`).
 * @param {BacklinkViaInfo} info
 * @param {SourcesMap | null | undefined} sourcesMap
 * @param {UniLang} lang
 * @param {{primaryZh?: string; primaryEn?: string}} [primaryNames]
 * @returns {string}
 */
export function formatViaLabel(info, sourcesMap, lang, primaryNames = {}) {
  const abv = lookupSourceMeta(info.s, sourcesMap)?.abv || info.s;
  const sibName = lang === "en" ? info.en || info.zh || "" : info.zh || info.en || "";
  const primaryName =
    lang === "en" ? primaryNames.primaryEn || primaryNames.primaryZh || "" : primaryNames.primaryZh || primaryNames.primaryEn || "";
  const renamed = Boolean(sibName && primaryName && sibName.trim().toLowerCase() !== primaryName.trim().toLowerCase());
  const srcPart = !/('|20)(14|24|25)/.test(abv) && parseEntityId(info.id)?.kind !== "prose" ? `${abv} ${info.ed === "24" ? "2024" : "2014"}` : abv;
  return renamed ? `${sibName} · ${srcPart}` : srcPart;
}
