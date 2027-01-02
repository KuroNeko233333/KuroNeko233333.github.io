// @ts-check
// Brute-Force & Regex Full-Text Web Worker (`5etools-uni`).
// Streams shard fetch/scan heartbeats so the main thread can keep the UI responsive
// and terminate pathological backtracking regexes without losing cached shard bytes.
import {fetchMaybeGzipJson} from "./worker-fetch.js?v=2e41ee97c5a0";
import {compileFulltextMatcher, extractMatchSnippet, formatPanguSpacing} from "./fulltext-matcher.js?v=2e41ee97c5a0";

export {compileFulltextMatcher, extractMatchSnippet, formatPanguSpacing};

/** @typedef {import("../types/uni.js").FulltextShardId} FulltextShardId */
/** @typedef {import("../types/uni.js").FulltextIndexDoc} FulltextIndexDoc */
/** @typedef {import("../types/uni.js").FulltextMatchRange} FulltextMatchRange */
/** @typedef {import("../types/uni.js").FulltextSearchHit} FulltextSearchHit */
/** @typedef {import("../types/uni.js").FulltextSearchResult} FulltextSearchResult */
/** @typedef {import("../types/uni.js").PageFulltextHit} PageFulltextHit */
/** @typedef {import("../types/uni.js").PageFulltextResult} PageFulltextResult */
/** @typedef {import("../types/uni.js").InlineBruteEntry} InlineBruteEntry */
/** @typedef {import("../types/uni.js").InlineBruteHit} InlineBruteHit */
/** @typedef {import("../types/uni.js").InlineBruteResult} InlineBruteResult */
/** @typedef {import("../types/uni.js").SourceBookMeta} SourceBookMeta */
/** @typedef {import("../types/uni.js").UniLang} UniLang */
/** @typedef {import("./fulltext-matcher.js?v=2e41ee97c5a0").FulltextMatcher} FulltextMatcher */
/**
 * @typedef {{
 *   mode?: string;
 *   edition?: string;
 *   currentPage?: string;
 *   sources?: Record<string, SourceBookMeta>;
 *   included?: string[];
 *   excluded?: string[];
 *   includeNone?: boolean;
 *   regex?: boolean;
 *   caseSensitive?: boolean;
 *   size?: number;
 * }} FulltextSearchOptions
 */
/**
 * @typedef {{
 *   regex?: boolean;
 *   caseSensitive?: boolean;
 *   preferredLang?: UniLang;
 *   includeZhAlts?: boolean;
 *   dedupByEntity?: boolean;
 * }} PageSearchOptions
 */

const MODES = ["rec", "official", "all", "brew"];
const EDITIONS = ["24", "14", ""];
const SCAN_CHUNK_SIZE = 512;
const MAX_DOC_MATCH_CAP = 50;

/**
 * Evaluate whether a full-text document lies outside the active global scope/edition.
 * Mirrors `site/search-worker.js` scope bitmask semantics.
 * @param {FulltextIndexDoc} doc
 * @param {FulltextSearchOptions} [opts]
 * @returns {boolean}
 */
export function isDocOutsideScope(doc, opts = {}) {
  const mode = opts.mode || "rec";
  const edition = opts.edition ?? "24";
  const source = (doc.s || "").toLowerCase();
  if (mode === "manual") {
    const included = new Set((opts.included || []).map(s => s.toLowerCase()));
    const excluded = new Set((opts.excluded || []).map(s => s.toLowerCase()));
    const oursLow = (doc.oursSrc || "").toLowerCase();
    const isExcl = excluded.has(source) || Boolean(oursLow && excluded.has(oursLow));
    const isInc = !included.size || included.has(source) || Boolean(oursLow && included.has(oursLow));
    return Boolean(opts.includeNone) || isExcl || !isInc;
  }
  const modeIdx = MODES.indexOf(mode);
  const edIdx = Math.max(0, EDITIONS.indexOf(edition));
  const maskBit = modeIdx >= 0 ? 1 << (modeIdx * 3 + edIdx) : 0;
  if (!maskBit) return false;
  return !((doc.scope ?? 0) & maskBit);
}

/**
 * @param {FulltextIndexDoc} doc
 * @param {boolean} titleHit
 * @param {number} count
 * @param {UniLang} preferredLang
 * @returns {number}
 */
function pageHitRank(doc, titleHit, count, preferredLang) {
  return (
    (doc.lang === preferredLang ? 1_000_000 : 0) +
    (!doc.zhVar ? 100_000 : 0) +
    (titleHit ? 10_000 : 0) +
    Math.min(count, MAX_DOC_MATCH_CAP)
  );
}

/**
 * @param {FulltextMatcher} matcher
 * @param {FulltextSearchOptions} [opts]
 */
function createGlobalCollector(matcher, opts = {}) {
  const preferredPage = opts.currentPage || "";
  /** @type {Array<{hit: FulltextSearchHit; pref: number; order: number}>} */
  const ranked = [];
  /** @type {Set<string>} */
  const seen = new Set();
  /** @type {Partial<Record<FulltextShardId, number>>} */
  const shardCounts = {};
  let order = 0;

  return {
    /**
     * @param {FulltextIndexDoc} doc
     * @param {FulltextShardId} shardId
     */
    visit(doc, shardId) {
      const first = matcher.findFirst(doc.t);
      if (!first) return;
      const {snippet, ranges} = extractMatchSnippet(doc.t, first[0], first[1], matcher);
      const dedupKey = `${doc.id}|${doc.zhVar || ""}|${snippet}`;
      if (seen.has(dedupKey)) return;
      seen.add(dedupKey);
      const outside = isDocOutsideScope(doc, opts);
      const count = Math.max(1, matcher.countMatches(doc.t, MAX_DOC_MATCH_CAP));
      const titleHit = matcher.hasTitleHit(doc);
      ranked.push({
        hit: {
          doc: {...doc, _outside: outside},
          shardId,
          snippet,
          ranges,
          count,
          titleHit,
          outside,
        },
        pref: doc.p === preferredPage ? 1 : 0,
        order: order++,
      });
      shardCounts[shardId] = (shardCounts[shardId] || 0) + 1;
    },
    hitsSoFar: () => ranked.length,
    /** @returns {FulltextSearchResult} */
    finish() {
      ranked.sort(
        (a, b) =>
          Number(a.hit.outside) - Number(b.hit.outside) ||
          Number(b.hit.titleHit) - Number(a.hit.titleHit) ||
          b.pref - a.pref ||
          b.hit.count - a.hit.count ||
          a.order - b.order
      );
      const outside = ranked.reduce((acc, item) => acc + (item.hit.outside ? 1 : 0), 0);
      return {
        total: ranked.length,
        outside,
        shardCounts,
        items: ranked.slice(0, opts.size || 30).map(item => item.hit),
      };
    },
  };
}

/**
 * @param {FulltextMatcher} matcher
 * @param {PageSearchOptions} [opts]
 */
function createPageCollector(matcher, opts = {}) {
  const preferredLang = opts.preferredLang === "en" ? "en" : "zh";
  const includeZhAlts = opts.includeZhAlts !== false;
  const dedupByEntity = opts.dedupByEntity !== false;
  /** @type {Map<string, {hit: PageFulltextHit; rank: number}>} */
  const byEntity = new Map();
  /** @type {PageFulltextHit[]} */
  const sectionHits = [];

  return {
    /** @param {FulltextIndexDoc} doc */
    visit(doc) {
      if (!includeZhAlts && doc.zhVar) return;
      const first = matcher.findFirst(doc.t);
      if (!first) return;
      const {snippet, ranges} = extractMatchSnippet(doc.t, first[0], first[1], matcher);
      const count = Math.max(1, matcher.countMatches(doc.t, MAX_DOC_MATCH_CAP));
      const titleHit = matcher.hasTitleHit(doc);
      /** @type {PageFulltextHit} */
      const hit = {id: doc.id, s: doc.s, snippet, ranges, count, titleHit};
      if (doc.clsId) hit.clsId = doc.clsId;
      if (doc.subId) hit.subId = doc.subId;
      if (doc.kEn) hit.kEn = doc.kEn;
      if (doc.sub) hit.sub = doc.sub;
      if (doc.zhVar) hit.zhVar = doc.zhVar;

      if (!dedupByEntity) {
        sectionHits.push(hit);
        return;
      }
      const rank = pageHitRank(doc, titleHit, count, preferredLang);
      const prev = byEntity.get(doc.id);
      if (!prev) {
        byEntity.set(doc.id, {hit, rank});
      } else if (rank > prev.rank) {
        hit.count = Math.max(hit.count, prev.hit.count);
        byEntity.set(doc.id, {hit, rank});
      } else if (count > prev.hit.count) {
        prev.hit.count = count;
      }
    },
    hitsSoFar: () => (dedupByEntity ? byEntity.size : sectionHits.length),
    /** @returns {PageFulltextResult} */
    finish() {
      const items = dedupByEntity ? [...byEntity.values()].map(entry => entry.hit) : sectionHits;
      return {total: items.length, items};
    },
  };
}

/** @param {FulltextMatcher} matcher */
function createInlineCollector(matcher) {
  /** @type {InlineBruteHit[]} */
  const items = [];
  return {
    /** @param {InlineBruteEntry} entry */
    visit(entry) {
      const text = String(entry.text || "");
      const first = matcher.findFirst(text);
      if (!first) return;
      const {snippet, ranges} = extractMatchSnippet(text, first[0], first[1], matcher);
      const count = Math.max(1, matcher.countMatches(text, MAX_DOC_MATCH_CAP));
      const titleHit = Boolean(entry.title && matcher.findFirst(entry.title));
      items.push({key: entry.key, snippet, ranges, count, titleHit});
    },
    hitsSoFar: () => items.length,
    /** @returns {InlineBruteResult} */
    finish: () => ({total: items.length, items}),
  };
}

/**
 * Synchronous helper to scan an array of full-text documents (used directly in unit tests).
 * @param {FulltextIndexDoc[]} docs
 * @param {FulltextMatcher} matcher
 * @param {FulltextShardId} shardId
 * @param {FulltextSearchOptions} [opts]
 * @returns {FulltextSearchResult}
 */
export function searchFulltextDocs(docs, matcher, shardId, opts = {}) {
  const collector = createGlobalCollector(matcher, opts);
  for (const doc of docs) collector.visit(doc, shardId);
  return collector.finish();
}

/**
 * Synchronous helper for untruncated per-page / prose full-text scans (also used directly in unit tests).
 * @param {FulltextIndexDoc[]} docs
 * @param {FulltextMatcher} matcher
 * @param {PageSearchOptions} [opts]
 * @returns {PageFulltextResult}
 */
export function searchPageFulltextDocs(docs, matcher, opts = {}) {
  const collector = createPageCollector(matcher, opts);
  for (const doc of docs) collector.visit(doc);
  return collector.finish();
}

/**
 * Synchronous helper for in-memory brute-force scans (`class-matrix`, `backlinks`, `library`, `maps`).
 * @param {InlineBruteEntry[]} entries
 * @param {FulltextMatcher} matcher
 * @returns {InlineBruteResult}
 */
export function searchInlineEntries(entries, matcher) {
  const collector = createInlineCollector(matcher);
  for (const entry of entries) collector.visit(entry);
  return collector.finish();
}

/** @type {Map<string, Promise<FulltextIndexDoc[]>>} */
const shardCache = new Map();
/** @type {Set<number>} */
const cancelledIds = new Set();

/**
 * @param {string} url
 * @returns {Promise<FulltextIndexDoc[]>}
 */
function loadShard(url) {
  let pending = shardCache.get(url);
  if (!pending) {
    pending = fetchMaybeGzipJson(url, status => `Full-text shard HTTP ${status}`).then(data =>
      Array.isArray(data) ? data : []
    );
    pending.catch(() => {
      if (shardCache.get(url) === pending) shardCache.delete(url);
    });
    shardCache.set(url, pending);
  }
  return pending;
}

/** @returns {Promise<void>} */
const yieldTurn = () => new Promise(resolve => setTimeout(resolve, 0));

/**
 * @template T
 * @param {T[]} items
 * @param {number} id
 * @param {() => Record<string, unknown>} makeProgress
 * @param {(item: T) => void} visit
 * @returns {Promise<boolean>}
 */
async function scanChunked(items, id, makeProgress, visit) {
  for (let i = 0; i < items.length; i++) {
    if (i % SCAN_CHUNK_SIZE === 0) {
      self.postMessage({id, progress: makeProgress()});
      if (i > 0) {
        await yieldTurn();
        if (cancelledIds.has(id)) {
          cancelledIds.delete(id);
          return false;
        }
      }
    }
    visit(items[i]);
  }
  return true;
}

const WorkerScope = /** @type {{new (): unknown} | undefined} */ (
  /** @type {Record<string, unknown>} */ (globalThis).WorkerGlobalScope
);
if (typeof self !== "undefined" && typeof WorkerScope === "function" && self instanceof WorkerScope) {
  self.onmessage = async ({data}) => {
    const msg = /** @type {{
      id: number;
      cmd: string;
      targetId?: number;
      shards?: Array<{id: string; url: string}>;
      entries?: InlineBruteEntry[];
      query?: string;
      options?: FulltextSearchOptions & PageSearchOptions;
    }} */ (data);
    if (msg.cmd === "cancel") {
      if (typeof msg.targetId === "number") cancelledIds.add(msg.targetId);
      return;
    }
    const {id, shards = [], entries = [], query = "", options = {}} = msg;
    try {
      const matcher = compileFulltextMatcher(query, {
        regex: Boolean(options.regex),
        caseSensitive: Boolean(options.caseSensitive),
      });

      if (msg.cmd === "inlineSearch") {
        const collector = createInlineCollector(matcher);
        const ok = await scanChunked(
          entries,
          id,
          () => ({phase: "scanning", shardId: "inline", doneShards: 0, totalShards: 1, hitsSoFar: collector.hitsSoFar()}),
          entry => collector.visit(entry)
        );
        if (!ok) return;
        cancelledIds.delete(id);
        self.postMessage({id, result: collector.finish()});
        return;
      }

      const collector = msg.cmd === "pageSearch" ? createPageCollector(matcher, options) : createGlobalCollector(matcher, options);
      for (let si = 0; si < shards.length; si++) {
        if (cancelledIds.has(id)) {
          cancelledIds.delete(id);
          return;
        }
        const shard = shards[si];
        self.postMessage({
          id,
          progress: {
            phase: "fetching",
            shardId: shard.id,
            doneShards: si,
            totalShards: shards.length,
            hitsSoFar: collector.hitsSoFar(),
          },
        });
        const docs = await loadShard(shard.url);
        if (cancelledIds.has(id)) {
          cancelledIds.delete(id);
          return;
        }
        const shardId = /** @type {FulltextShardId} */ (shard.id);
        const ok = await scanChunked(
          docs,
          id,
          () => ({phase: "scanning", shardId: shard.id, doneShards: si, totalShards: shards.length, hitsSoFar: collector.hitsSoFar()}),
          doc => collector.visit(doc, shardId)
        );
        if (!ok) return;
      }
      cancelledIds.delete(id);
      self.postMessage({id, result: collector.finish()});
    } catch (err) {
      cancelledIds.delete(id);
      self.postMessage({id, error: err instanceof Error ? err.message : String(err)});
    }
  };
}
