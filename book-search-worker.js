// @ts-check
// Whole-Book Search Web Worker for `5etools-uni` Prose (`[chapterIdx, anchorHash, snippet, blockIdx, lang]`)
import {fetchMaybeGzipJson} from "./worker-fetch.js?v=b2006b253e6b";

/** @typedef {[number, string, string, number, string]} BookSearchRow */

/** @type {Promise<BookSearchRow[]> | null} */
let cachedRows = null;
/** @type {string | null} */
let cachedUrl = null;

self.onmessage = async ({data}) => {
  const {id, src, query} = /** @type {{id: number; src: string; query?: string}} */ (data);
  try {
    const q = String(query || "").trim().toLowerCase();
    if (!q) {
      if (src && src !== cachedUrl) {
        /** @type {Promise<BookSearchRow[]>} */
        const pending = fetchMaybeGzipJson(src, () => "找不到本书搜索索引");
        cachedUrl = src;
        cachedRows = pending;
        pending.catch(() => {
          if (cachedRows === pending) cachedRows = cachedUrl = null;
        });
      }
      self.postMessage({id, results: []});
      return;
    }
    if (src !== cachedUrl || !cachedRows) {
      cachedUrl = src;
      cachedRows = fetchMaybeGzipJson(src, () => "找不到本书搜索索引");
    }
    const pending = cachedRows;
    const allLines = await pending;
    /** @type {BookSearchRow[]} */
    const results = [];
    /** @type {Set<string>} */
    const seen = new Set();
    for (const row of allLines) {
      const [cIdx, anchor, line, blockIdx, rowLang] = row;
      const low = String(line || "").toLowerCase();
      const pos = low.indexOf(q);
      if (pos < 0) continue;
      const dedupKey = `${cIdx}|${anchor}|${blockIdx}`;
      if (seen.has(dedupKey)) continue;
      seen.add(dedupKey);
      const snippet = line.slice(Math.max(0, pos - 28), pos + q.length + 64);
      results.push([cIdx, anchor, snippet, blockIdx, rowLang]);
    }
    self.postMessage({id, results});
  } catch (err) {
    if (cachedUrl === src) cachedRows = cachedUrl = null;
    self.postMessage({id, error: err instanceof Error ? err.message : String(err)});
  }
};
