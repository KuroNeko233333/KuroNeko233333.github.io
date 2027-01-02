// @ts-check
// Bilingual Term Glossary Web Worker (`terms.html`) + shared corpus/filter helpers
import {fetchMaybeGzipJson} from "./worker-fetch.js?v=2e41ee97c5a0";
import {compileFulltextMatcher} from "./fulltext-matcher.js?v=2e41ee97c5a0";
import {resolveSourceDisplay} from "./uni-source.js?v=2e41ee97c5a0";

/** @typedef {import("../types/uni.js").FulltextMatchRange} FulltextMatchRange */
/** @typedef {import("../types/uni.js").SourcesMap} SourcesMap */
/** @typedef {import("../types/uni.js").VocabEntry} VocabEntry */
/**
 * @typedef {{
 *   id: string;
 *   p: string;
 *   s: string;
 *   zh?: string | null;
 *   en?: string | null;
 *   kZh?: string;
 *   kEn?: string;
 *   clsId?: string | null;
 *   subId?: string | null;
 *   oursSrc?: string | null;
 *   scope?: number;
 * }} SearchIndexTermRow
 */
/**
 * @typedef {{
 *   en: string;
 *   cn: string;
 *   category: string;
 *   categoryEn: string;
 *   source: string;
 *   rawSource?: string;
 *   oursSrc?: string | null;
 *   page?: string;
 *   id?: string;
 *   clsId?: string | null;
 *   subId?: string | null;
 *   kindEn?: string;
 *   scope?: number;
 *   href?: string | null;
 *   enRanges?: FulltextMatchRange[];
 *   cnRanges?: FulltextMatchRange[];
 * }} TermRow
 */
/**
 * @typedef {{
 *   mode?: string;
 *   edition?: string;
 *   included?: string[];
 *   excluded?: string[];
 *   includeNone?: boolean;
 * }} TermScopeQuery
 */
/**
 * @typedef {{
 *   q?: string;
 *   category?: string;
 *   source?: string;
 *   exact?: boolean;
 *   brute?: boolean;
 *   regex?: boolean;
 *   caseSensitive?: boolean;
 *   scopeOnly?: boolean;
 *   scope?: TermScopeQuery | null;
 * }} TermFilterQuery
 */

export const VOCAB_CATS = /** @type {const} */ ({
  abilities: {zh: "属性", en: "Ability"},
  skills: {zh: "技能", en: "Skill"},
  senses: {zh: "感官", en: "Sense"},
  conditions: {zh: "状态", en: "Condition"},
  damageTypes: {zh: "伤害类型", en: "Damage Type"},
  spellSchools: {zh: "法术学派", en: "Spell School"},
  creatureTypes: {zh: "生物类型", en: "Creature Type"},
  rarities: {zh: "稀有度", en: "Rarity"},
  itemProperties: {zh: "武器属性", en: "Weapon Property"},
  itemMasteries: {zh: "武器精通", en: "Weapon Mastery"},
});

const SCOPE_MODES = ["rec", "official", "all", "brew"];
const SCOPE_EDITIONS = ["24", "14", ""];

/**
 * Build deduplicated, alphabetically sorted bilingual glossary rows from controlled vocabularies
 * and `search-index.json` rows.
 * @param {Record<string, Record<string, VocabEntry> | undefined> | null | undefined} vocabs
 * @param {SearchIndexTermRow[] | null | undefined} indexRows
 * @param {SourcesMap | null | undefined} sourcesMap
 * @returns {TermRow[]}
 */
export function buildTermRows(vocabs, indexRows, sourcesMap) {
  /** @type {TermRow[]} */
  const rows = [];
  const seen = new Set();

  for (const [vk, catMeta] of Object.entries(VOCAB_CATS)) {
    const entries = vocabs?.[vk];
    if (!entries) continue;
    for (const pair of Object.values(entries)) {
      if (pair?.en && pair?.zh) {
        const key = `voc|${pair.en.toLowerCase()}|${pair.zh}`;
        if (seen.has(key)) continue;
        seen.add(key);
        rows.push({
          en: pair.en,
          cn: pair.zh,
          category: catMeta.zh,
          categoryEn: catMeta.en,
          source: "Core",
          href: null,
        });
      }
    }
  }

  for (const d of indexRows || []) {
    if (!d.en || !d.zh || d.en === d.zh) continue;
    const key = `${d.p}|${d.en.toLowerCase()}|${d.zh}|${d.s}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const srcInfo = resolveSourceDisplay(d.s, {oursSrc: d.oursSrc || null, sourcesMap});
    rows.push({
      en: d.en,
      cn: d.zh,
      category: d.kZh || d.p,
      categoryEn: d.kEn || d.p,
      source: srcInfo?.abv || d.s,
      rawSource: srcInfo?.code || d.s,
      oursSrc: d.oursSrc || null,
      page: d.p,
      id: d.id,
      clsId: d.clsId || null,
      subId: d.subId || null,
      kindEn: d.kEn || undefined,
      scope: typeof d.scope === "number" ? d.scope : undefined,
    });
  }

  rows.sort((a, b) => a.en.localeCompare(b.en, "en", {numeric: true, sensitivity: "base"}));
  return rows;
}

/**
 * Check whether a glossary term belongs to the active global scope & edition.
 * Controlled vocabulary rows (`!rawSource`) are always treated as in-scope.
 * @param {TermRow} row
 * @param {TermScopeQuery | null | undefined} scope
 * @param {SourcesMap | null | undefined} [sourcesMap]
 * @returns {boolean}
 */
export function termInScope(row, scope, sourcesMap = null) {
  if (!scope || !row.rawSource) return true;
  const mode = scope.mode || "rec";
  const edition = scope.edition ?? "24";
  if (mode === "manual") {
    const included = new Set((scope.included || []).map(s => s.toLowerCase()));
    const excluded = new Set((scope.excluded || []).map(s => s.toLowerCase()));
    const srcLow = row.rawSource.toLowerCase();
    const oursLow = (row.oursSrc || "").toLowerCase();
    if (excluded.has(srcLow) || (oursLow && excluded.has(oursLow))) return false;
    if (oursLow && included.has(oursLow)) return true;
    if (scope.includeNone) return false;
    if (!included.size) return true;
    return included.has(srcLow);
  }
  const modeIdx = SCOPE_MODES.indexOf(mode);
  const edIdx = Math.max(0, SCOPE_EDITIONS.indexOf(edition));
  const maskBit = modeIdx >= 0 ? 1 << (modeIdx * 3 + edIdx) : 0;
  if (typeof row.scope === "number" && maskBit) {
    return Boolean(row.scope & maskBit);
  }
  const sm = sourcesMap?.[row.rawSource];
  if (!sm) return mode === "all";
  const isOurs = Boolean(row.oursSrc || sm.ours);
  if (mode === "official") return Boolean(sm.official);
  if (mode === "rec") return Boolean(isOurs || sm.official || sm.good);
  if (mode === "brew") return Boolean(!sm.official && (isOurs || sm.good));
  if (mode === "all") return row.page !== "bestiary" || sm.defaultOn !== false || isOurs;
  return true;
}

/**
 * Compile a single reusable predicate matching scope, category, source, and text/regex query.
 * @param {TermFilterQuery} [query]
 * @param {SourcesMap | null | undefined} [sourcesMap]
 * @returns {(r: TermRow) => boolean}
 */
function compileTermRowPredicate(query = {}, sourcesMap = null) {
  const brute = Boolean(query.brute);
  const rawQ = brute && query.regex ? String(query.q ?? "") : String(query.q || "").trim();
  const q = rawQ.toLowerCase();
  const cat = String(query.category || "").trim().toLowerCase();
  const src = String(query.source || "").trim().toLowerCase();
  const exact = Boolean(query.exact) && !brute;
  const scopeOnly = Boolean(query.scopeOnly);
  const scope = query.scope || null;
  const matcher =
    brute && rawQ.trim()
      ? compileFulltextMatcher(rawQ, {regex: Boolean(query.regex), caseSensitive: Boolean(query.caseSensitive)})
      : null;

  return r => {
    if (scopeOnly && !termInScope(r, scope, sourcesMap)) return false;
    const catOk =
      !cat ||
      r.category.toLowerCase().includes(cat) ||
      Boolean(r.categoryEn && r.categoryEn.toLowerCase().includes(cat));
    if (!catOk) return false;
    const srcOk =
      !src ||
      r.source.toLowerCase().includes(src) ||
      Boolean(r.rawSource && r.rawSource.toLowerCase().includes(src));
    if (!srcOk) return false;
    if (!rawQ.trim()) return true;
    if (matcher) {
      return Boolean(
        matcher.findFirst(r.en) ||
          matcher.findFirst(r.cn) ||
          matcher.findFirst(`${r.en} · ${r.cn}`)
      );
    }
    const enLow = r.en.toLowerCase();
    const cnLow = r.cn.toLowerCase();
    return exact ? enLow === q || cnLow === q : enLow.includes(q) || cnLow.includes(q);
  };
}

/**
 * Filter glossary rows by term, bilingual category, source, exact/brute/regex match, and optional active scope.
 * @param {TermRow[]} rows
 * @param {TermFilterQuery} [query]
 * @param {SourcesMap | null | undefined} [sourcesMap]
 * @returns {TermRow[]}
 */
export function filterTermRows(rows, query = {}, sourcesMap = null) {
  return rows.filter(compileTermRowPredicate(query, sourcesMap));
}

/**
 * Attach safe highlight ranges onto a slice of glossary rows when brute-force mode is active.
 * @param {TermRow[]} items
 * @param {TermFilterQuery} [query]
 * @returns {TermRow[]}
 */
export function attachTermRanges(items, query = {}) {
  const brute = Boolean(query.brute);
  const rawQ = brute && query.regex ? String(query.q ?? "") : String(query.q || "").trim();
  if (!brute || !rawQ.trim()) return items;
  const matcher = compileFulltextMatcher(rawQ, {regex: Boolean(query.regex), caseSensitive: Boolean(query.caseSensitive)});
  return items.map(r => {
    const enRanges = matcher.collectInRange(r.en, 0, r.en.length, 6);
    const cnRanges = matcher.collectInRange(r.cn, 0, r.cn.length, 6);
    return enRanges.length || cnRanges.length ? {...r, enRanges, cnRanges} : r;
  });
}

const BRUTE_CHUNK_SIZE = 2048;
/** @type {Set<number>} */
const cancelledIds = new Set();
/** @returns {Promise<void>} */
const yieldTurn = () => new Promise(resolve => setTimeout(resolve, 0));

/** @type {Promise<TermRow[]> | null} */
let cachedRows = null;
/** @type {string | null} */
let cachedUrl = null;
/** @type {string | null} */
let lastQueryKey = null;
/** @type {TermRow[] | null} */
let lastHits = null;

const WorkerScope = /** @type {{new (): unknown} | undefined} */ (
  /** @type {Record<string, unknown>} */ (globalThis).WorkerGlobalScope
);
if (typeof self !== "undefined" && typeof WorkerScope === "function" && self instanceof WorkerScope) {
  self.onmessage = async ({data}) => {
    const msg = /** @type {{id: number; cmd?: string; targetId?: number; indexUrl?: string; vocabs?: Record<string, Record<string, VocabEntry> | undefined>; sources?: SourcesMap; query?: TermFilterQuery; offset?: number; limit?: number}} */ (
      data
    );
    if (msg.cmd === "cancel") {
      if (typeof msg.targetId === "number") cancelledIds.add(msg.targetId);
      return;
    }
    const {id, indexUrl = "", vocabs, sources, query, offset = 0, limit = 40} = msg;
    try {
      if (indexUrl !== cachedUrl || !cachedRows) {
        if (query?.brute) self.postMessage({id, progress: {phase: "fetching"}});
        cachedUrl = indexUrl;
        lastQueryKey = null;
        lastHits = null;
        const pending = fetchMaybeGzipJson(indexUrl, status => `HTTP ${status}`).then(doc =>
          buildTermRows(vocabs, /** @type {{rows?: SearchIndexTermRow[]}} */ (doc)?.rows || [], sources)
        );
        cachedRows = pending;
        pending.catch(() => {
          if (cachedRows === pending) cachedRows = cachedUrl = null;
        });
      }
      const rows = await cachedRows;
      if (cancelledIds.has(id)) {
        cancelledIds.delete(id);
        return;
      }
      const queryKey = JSON.stringify(query || {});
      let hits = lastQueryKey === queryKey && lastHits ? lastHits : null;
      if (!hits) {
        if (query?.brute && String(query.q || "").trim()) {
          const matches = compileTermRowPredicate(query, sources);
          /** @type {TermRow[]} */
          const collected = [];
          for (let i = 0; i < rows.length; i++) {
            if (i % BRUTE_CHUNK_SIZE === 0) {
              self.postMessage({id, progress: {phase: "scanning", hitsSoFar: collected.length}});
              if (i > 0) {
                await yieldTurn();
                if (cancelledIds.has(id)) {
                  cancelledIds.delete(id);
                  return;
                }
              }
            }
            if (matches(rows[i])) collected.push(rows[i]);
          }
          hits = collected;
        } else {
          hits = filterTermRows(rows, query, sources);
        }
        lastQueryKey = queryKey;
        lastHits = hits;
      }
      cancelledIds.delete(id);
      const start = Math.max(0, Number(offset) || 0);
      const size = Math.max(1, Number(limit) || 40);
      const pageItems = attachTermRanges(hits.slice(start, start + size), query);
      self.postMessage({
        id,
        total: hits.length,
        offset: start,
        items: pageItems,
      });
    } catch (err) {
      cancelledIds.delete(id);
      if (cachedUrl === indexUrl) {
        cachedRows = cachedUrl = null;
        lastQueryKey = lastHits = null;
      }
      self.postMessage({id, error: err instanceof Error ? err.message : String(err)});
    }
  };
}
