// @ts-check
// Whole-Book Search Web Worker for `5etools-uni` Prose (`[chapterIdx, anchorHash, snippet, blockIdx, lang]`)
import {fetchMaybeGzipJson} from "./worker-fetch.js?v=2e41ee97c5a0";
import {compileFulltextMatcher, extractMatchSnippet, formatPanguSpacing} from "./fulltext-matcher.js?v=2e41ee97c5a0";

/** @typedef {import("../types/uni.js").FulltextMatchRange} FulltextMatchRange */
/** @typedef {[number, string, string, number, string]} BookSearchRow */
/** @typedef {[number, string, string, number, string, FulltextMatchRange[]]} BookSearchBruteRow */

export const MAX_RESULTS = 250;
const SCAN_CHUNK_SIZE = 512;

/**
 * Find the first NFKD + lowercased match of `normQuery` inside `line`, returning exact
 * UTF-16 start/end offsets in the original `line` even when ligatures or full-width chars expand.
 * @param {string} line
 * @param {string} normQuery
 * @returns {{start: number; end: number} | null}
 */
export function findNormalizedMatch(line, normQuery) {
  if (!normQuery) return null;
  let normStr = "";
  /** @type {number[]} */
  const origStarts = [];
  /** @type {number[]} */
  const origEnds = [];
  for (let i = 0; i < line.length; ) {
    const cp = line.codePointAt(i) ?? 0;
    const step = cp > 0xffff ? 2 : 1;
    const folded = line.slice(i, i + step).normalize("NFKD").toLowerCase();
    for (let k = 0; k < folded.length; k++) {
      origStarts.push(i);
      origEnds.push(i + step);
    }
    normStr += folded;
    i += step;
  }
  const idx = normStr.indexOf(normQuery);
  if (idx < 0) return null;
  return {
    start: origStarts[idx],
    end: origEnds[idx + normQuery.length - 1],
  };
}

/**
 * Search prose rows using NFKD normalization and cap returned snippets at `MAX_RESULTS`.
 * @param {BookSearchRow[]} allLines
 * @param {string | undefined} query
 * @returns {{results: BookSearchRow[]; total: number; truncated: boolean}}
 */
export function searchBookRows(allLines, query) {
  const normQuery = String(query || "").trim().normalize("NFKD").toLowerCase();
  if (!normQuery) return {results: [], total: 0, truncated: false};

  /** @type {BookSearchRow[]} */
  const results = [];
  /** @type {Set<string>} */
  const seen = new Set();
  let totalMatches = 0;

  for (const row of allLines) {
    const [cIdx, anchor, rawLine, blockIdx, rowLang] = row;
    const line = String(rawLine || "");
    const match = findNormalizedMatch(line, normQuery);
    if (!match) continue;
    const dedupKey = `${cIdx}|${anchor}|${blockIdx}`;
    if (seen.has(dedupKey)) continue;
    seen.add(dedupKey);
    totalMatches++;
    if (results.length < MAX_RESULTS) {
      const snippet = line.slice(Math.max(0, match.start - 28), Math.min(line.length, match.end + 64));
      results.push([cIdx, anchor, snippet, blockIdx, rowLang]);
    }
  }
  return {
    results,
    total: totalMatches,
    truncated: totalMatches > MAX_RESULTS,
  };
}

/** @param {import("./fulltext-matcher.js?v=2e41ee97c5a0").FulltextMatcher} matcher */
function createBookBruteCollector(matcher) {
  /** @type {BookSearchBruteRow[]} */
  const results = [];
  /** @type {Set<string>} */
  const seen = new Set();
  let totalMatches = 0;
  return {
    /** @param {BookSearchRow} row */
    visit(row) {
      const [cIdx, anchor, rawLine, blockIdx, rowLang] = row;
      const line = formatPanguSpacing(String(rawLine || ""));
      if (!line) return;
      const first = matcher.findFirst(line);
      if (!first) return;
      const dedupKey = `${cIdx}|${anchor}|${blockIdx}`;
      if (seen.has(dedupKey)) return;
      seen.add(dedupKey);
      totalMatches++;
      if (results.length < MAX_RESULTS) {
        const {snippet, ranges} = extractMatchSnippet(line, first[0], first[1], matcher, {before: 28, after: 64, maxRanges: 6});
        results.push([cIdx, anchor, snippet, blockIdx, rowLang, ranges]);
      }
    },
    hitsSoFar: () => totalMatches,
    finish: () => ({results, total: totalMatches, truncated: totalMatches > MAX_RESULTS}),
  };
}

/**
 * Brute-force / regex whole-book search with Pangu spacing alignment and highlight ranges.
 * @param {BookSearchRow[]} allLines
 * @param {string | undefined} query
 * @param {{regex?: boolean; caseSensitive?: boolean}} [opts]
 * @returns {{results: BookSearchBruteRow[]; total: number; truncated: boolean}}
 */
export function searchBookRowsBrute(allLines, query, {regex = false, caseSensitive = false} = {}) {
  const raw = regex ? String(query ?? "") : String(query || "").trim();
  if (!raw.trim()) return {results: [], total: 0, truncated: false};
  const collector = createBookBruteCollector(compileFulltextMatcher(raw, {regex, caseSensitive}));
  for (const row of allLines) collector.visit(row);
  return collector.finish();
}

/** @type {Promise<BookSearchRow[]> | null} */
let cachedRows = null;
/** @type {string | null} */
let cachedUrl = null;
/** @type {Set<number>} */
const cancelledIds = new Set();
/** @returns {Promise<void>} */
const yieldTurn = () => new Promise(resolve => setTimeout(resolve, 0));

const WorkerScope = /** @type {{new (): unknown} | undefined} */ (
  /** @type {Record<string, unknown>} */ (globalThis).WorkerGlobalScope
);
if (typeof self !== "undefined" && typeof WorkerScope === "function" && self instanceof WorkerScope) {
  self.onmessage = async ({data}) => {
    const msg = /** @type {{id: number; cmd?: string; targetId?: number; src?: string; query?: string; brute?: boolean; regex?: boolean; caseSensitive?: boolean}} */ (data);
    if (msg.cmd === "cancel") {
      if (typeof msg.targetId === "number") cancelledIds.add(msg.targetId);
      return;
    }
    const {id, src = "", query, brute = false, regex = false, caseSensitive = false} = msg;
    try {
      const hasQuery = brute ? Boolean((regex ? String(query ?? "") : String(query || "")).trim()) : Boolean(String(query || "").trim());
      if (!hasQuery) {
        if (src && src !== cachedUrl) {
          /** @type {Promise<BookSearchRow[]>} */
          const pending = fetchMaybeGzipJson(src, () => "找不到本书搜索索引");
          cachedUrl = src;
          cachedRows = pending;
          pending.catch(() => {
            if (cachedRows === pending) cachedRows = cachedUrl = null;
          });
        }
        self.postMessage({id, results: [], total: 0, truncated: false});
        return;
      }
      if (src !== cachedUrl || !cachedRows) {
        if (brute) self.postMessage({id, progress: {phase: "fetching"}});
        cachedUrl = src;
        cachedRows = fetchMaybeGzipJson(src, () => "找不到本书搜索索引");
      }
      const allLines = await cachedRows;
      if (cancelledIds.has(id)) {
        cancelledIds.delete(id);
        return;
      }

      if (!brute) {
        const normQuery = String(query || "").trim().normalize("NFKD").toLowerCase();
        const payload = searchBookRows(allLines, normQuery);
        self.postMessage({id, ...payload});
        return;
      }

      const raw = regex ? String(query ?? "") : String(query || "").trim();
      const collector = createBookBruteCollector(compileFulltextMatcher(raw, {regex: Boolean(regex), caseSensitive: Boolean(caseSensitive)}));

      for (let i = 0; i < allLines.length; i++) {
        if (i % SCAN_CHUNK_SIZE === 0) {
          self.postMessage({id, progress: {phase: "scanning", hitsSoFar: collector.hitsSoFar()}});
          if (i > 0) {
            await yieldTurn();
            if (cancelledIds.has(id)) {
              cancelledIds.delete(id);
              return;
            }
          }
        }
        collector.visit(allLines[i]);
      }
      cancelledIds.delete(id);
      self.postMessage({id, ...collector.finish()});
    } catch (err) {
      cancelledIds.delete(id);
      if (cachedUrl === src) cachedRows = cachedUrl = null;
      self.postMessage({id, error: err instanceof Error ? err.message : String(err)});
    }
  };
}
