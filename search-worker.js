// @ts-check
// Web Worker for global search across all 62,114 `5etools-uni` entities & books.
// Matches both Chinese and English names/aliases regardless of UI language preference.
import {fetchMaybeGzipJson} from "./worker-fetch.js?v=b2006b253e6b";

/** @typedef {import("../types/uni.js").SourceBookMeta} SourceBookMeta */
/**
 * @typedef {{
 *   id: string;
 *   p: string;
 *   s: string;
 *   zh?: string | null;
 *   en?: string | null;
 *   al?: string[];
 *   kZh?: string;
 *   kEn?: string;
 *   pg?: number | null;
 *   oursSrc?: string | null;
 *   scope?: number;
 *   _outside?: boolean;
 *   _fuzzy?: boolean;
 * }} SearchIndexDoc
 */
/**
 * @typedef {{
 *   idx: number;
 *   doc: SearchIndexDoc;
 *   source: string;
 *   forms: Array<string | null | undefined> | null;
 *   names: string[];
 *   joined: string[];
 * }} SearchCorpusItem
 */
/**
 * @typedef {{
 *   mode?: string;
 *   edition?: string;
 *   currentPage?: string;
 *   sources?: Record<string, SourceBookMeta>;
 *   included?: string[];
 *   excluded?: string[];
 *   includeNone?: boolean;
 *   size?: number;
 * }} SearchRunOptions
 */

/** @type {SearchCorpusItem[] | null} */
let corpus = null;
/** @type {Promise<void> | null} */
let loading = null;
/** @type {string | null} */
let loadingUrl = null;
/** @type {string | null} */
let loadedUrl = null;
/** @type {ReturnType<typeof setTimeout> | number} */
let primer = 0;

/**
 * @param {unknown} value
 * @returns {string}
 */
const normalize = value =>
  String(value ?? "")
    .normalize("NFKD")
    .toLowerCase()
    .replace(/\p{M}/gu, "")
    .replace(/æ/g, "ae")
    .replace(/[’']/g, "")
    .replace(/[^\p{L}\p{N}:-]+/gu, " ")
    .trim();

/** @param {string} name */
const compact = name => (name.includes(" ") ? name.replaceAll(" ", "") : name);
const han = /\p{Script=Han}/u;

/**
 * @param {Array<string | null | undefined>} values
 * @returns {{names: string[]; joined: string[]}}
 */
function prepareNames(values) {
  /** @type {string[]} */
  const names = [];
  for (const v of values) {
    if (!v) continue;
    const n = normalize(v);
    if (n && !names.includes(n)) names.push(n);
  }
  return {names, joined: names.map(compact)};
}

/** @param {SearchCorpusItem} item */
function prepareItem(item) {
  if (item.forms) {
    Object.assign(item, prepareNames(item.forms));
    item.forms = null;
  }
}

/** @param {SearchCorpusItem[]} items */
function warmNames(items) {
  clearTimeout(primer);
  let cursor = 0;
  const batch = () => {
    if (corpus !== items) return;
    const end = Math.min(cursor + 1024, items.length);
    while (cursor < end) prepareItem(items[cursor++]);
    if (cursor < items.length) primer = setTimeout(batch, 0);
  };
  primer = setTimeout(batch, 0);
}

/** @param {string} indexUrl */
async function ensureLoaded(indexUrl) {
  if (loading && loadingUrl === indexUrl) return loading;
  if (corpus && loadedUrl === indexUrl) return;
  const req = (async () => {
    const data = /** @type {{rows?: SearchIndexDoc[]}} */ (
      await fetchMaybeGzipJson(indexUrl, status => "Search index HTTP " + status)
    );
    /** @type {SearchCorpusItem[]} */
    const items = (data.rows || []).map((doc, idx) => ({
      idx,
      doc,
      source: (doc.s || "").toLowerCase(),
      forms: [doc.zh, doc.en, ...(doc.al || [])],
      names: [],
      joined: [],
    }));
    corpus = items;
    loadedUrl = indexUrl;
    warmNames(corpus);
  })();
  loading = req;
  loadingUrl = indexUrl;
  try {
    await req;
  } finally {
    if (loading === req) {
      loading = null;
      loadingUrl = null;
    }
  }
}

/**
 * @param {string} raw
 */
function parseQuery(raw) {
  /** @type {{in: Array<{value: string; negate: boolean}>; source: Array<{value: string; negate: boolean}>; page: Array<{value: [number, number]; negate: boolean}>}} */
  const groups = {in: [], source: [], page: []};
  const tail = /\b(source|in|page):\s*(!)?\s*(?:"([^"]+)"|(\S+))/gi;
  const cleaned = String(raw || "").replace(tail, (m, key, neg, quoted, bare) => {
    const k = String(key).toLowerCase();
    const val = String(quoted ?? bare ?? "").trim().toLowerCase();
    if (!val) return m;
    if (k === "page") {
      const pm = /^(\d+)(?:-(\d+))?$/.exec(val);
      if (!pm) return m;
      groups.page.push({value: [+pm[1], +(pm[2] ?? pm[1])], negate: !!neg});
    } else if (k === "in" || k === "source") {
      groups[k].push({value: val, negate: !!neg});
    }
    return " ";
  });
  return {name: normalize(cleaned), groups};
}

/**
 * @param {SearchCorpusItem} item
 * @param {string} name
 * @param {string} query
 * @param {boolean} isHan
 * @param {string[]} words
 * @returns {number}
 */
function scoreItem(item, name, query, isHan, words) {
  let grade = 0;
  for (let i = 0; i < item.names.length; i++) {
    const cand = isHan ? item.joined[i] : item.names[i];
    const needle = isHan ? query : name;
    if (cand === needle || item.joined[i] === query) return 4;
    if (cand.startsWith(needle) || item.joined[i].startsWith(query)) grade = Math.max(grade, 3);
    else if (cand.includes(needle)) grade = Math.max(grade, 2);
    else if (words.length > 1 && words.every(w => item.names[i].includes(w))) grade = Math.max(grade, 1);
  }
  return grade;
}

/**
 * @param {string} a
 * @param {string} b
 * @param {number} max
 * @param {string[]} letters
 * @returns {number}
 */
function editDistance(a, b, max, letters) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let missing = 0;
  for (const ch of letters) {
    if (!b.includes(ch) && ++missing > max) return max + 1;
  }
  const cap = max + 1;
  const width = b.length + 1;
  const rows = [new Uint16Array(width), new Uint16Array(width), new Uint16Array(width)];
  for (let j = 0; j < width; j++) rows[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    const cur = rows[i % 3], prev = rows[(i + 2) % 3], older = rows[(i + 1) % 3];
    const start = Math.max(1, i - max), end = Math.min(b.length, i + max);
    cur[start - 1] = start === 1 ? i : cap;
    if (end < b.length) cur[end + 1] = cap;
    let best = cur[start - 1];
    for (let j = start; j <= end; j++) {
      let d = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + Number(a[i - 1] !== b[j - 1]));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d = Math.min(d, older[j - 2] + 1);
      cur[j] = d;
      best = Math.min(best, d);
    }
    if (best > max) return cap;
  }
  return rows[a.length % 3][b.length];
}

const MODES = ["rec", "official", "all", "brew"];
const EDITIONS = ["24", "14", ""];
const CORE_MODERN = new Set(["xphb", "xdmg", "xmm"]);
const CORE_CLASSIC = new Set(["phb", "dmg", "mm"]);

/**
 * @param {string} raw
 * @param {SearchRunOptions} [opts]
 */
function runSearch(raw, opts = {}) {
  if (!corpus) return {items: [], total: 0, outside: 0};
  const {name, groups} = parseQuery(raw);
  const query = compact(name);
  const isHan = han.test(name);
  const words = name.split(" ").filter(Boolean);
  if (!name && !groups.in.length && !groups.source.length && !groups.page.length) {
    return {items: [], total: 0, outside: 0};
  }

  const mode = opts.mode || "rec";
  const edition = opts.edition ?? "24";
  const preferredPage = opts.currentPage || "";
  const sourcesMeta = opts.sources || {};
  const included = new Set((opts.included || []).map(s => s.toLowerCase()));
  const excluded = new Set((opts.excluded || []).map(s => s.toLowerCase()));
  const modeIdx = MODES.indexOf(mode);
  const edIdx = Math.max(0, EDITIONS.indexOf(edition));
  const maskBit = modeIdx >= 0 ? 1 << (modeIdx * 3 + edIdx) : 0;

  const maxEdits = query.length >= (isHan ? 3 : 4) ? (query.length >= (isHan ? 5 : 7) ? 2 : 1) : 0;
  const requiredHan = !maxEdits && query.match(han)?.[0];
  const letters = [...new Set(query)];

  /** @type {Array<{doc: SearchIndexDoc; outside: boolean; grade: number; pref: number; idx: number; weight?: number}>} */
  const hits = [];
  /** @type {Array<{item: SearchCorpusItem; outside: boolean}>} */
  const fuzzyPool = [];

  for (const item of corpus) {
    const {doc, source} = item;
    const sm = sourcesMeta[doc.s];

    if (groups.in.length) {
      const ok = groups.in.some(({value, negate}) => {
        const match =
          doc.p.toLowerCase().includes(value) ||
          (doc.kZh || "").toLowerCase().includes(value) ||
          (doc.kEn || "").toLowerCase().includes(value);
        return match !== negate;
      });
      if (!ok) continue;
    }
    if (groups.source.length) {
      const ok = groups.source.some(({value, negate}) => {
        const abv = (sm?.abv || "").toLowerCase();
        const match = source === value || abv === value;
        return match !== negate;
      });
      if (!ok) continue;
    }
    if (groups.page.length) {
      const ok = groups.page.some(({value: [lo, hi], negate}) => {
        const match = doc.pg != null && doc.pg >= lo && doc.pg <= hi;
        return match !== negate;
      });
      if (!ok) continue;
    }

    // Out-of-scope matches stay in the results, sorted after in-scope ones and labelled as such.
    let outside = false;
    if (mode === "manual") {
      const oursLow = (doc.oursSrc || "").toLowerCase();
      const isExcl = excluded.has(source) || Boolean(oursLow && excluded.has(oursLow));
      const isInc = !included.size || included.has(source) || Boolean(oursLow && included.has(oursLow));
      outside = Boolean(opts.includeNone) || isExcl || !isInc;
    } else if (maskBit) {
      outside = !((doc.scope ?? 0) & maskBit);
    }

    // Exact ID lookup (`spell:xphb:fireball`)
    if (doc.id.toLowerCase() === name) {
      hits.push({doc: {...doc, _outside: outside}, outside, grade: 6, pref: 0, idx: item.idx, weight: 2});
      continue;
    }

    if (name && item.forms) {
      if (requiredHan && !item.forms.some(f => f && String(f).normalize("NFKD").includes(requiredHan))) {
        continue;
      }
      prepareItem(item);
    } else if (item.forms) {
      prepareItem(item);
    }

    const grade = !name ? 4 : scoreItem(item, name, query, isHan, words);
    if (!grade) {
      if (maxEdits) fuzzyPool.push({item, outside});
      continue;
    }

    let boost = grade;
    if (edition !== "14" && CORE_MODERN.has(source)) boost += 0.6;
    else if (edition === "14" && CORE_CLASSIC.has(source)) boost += 0.6;
    else if (sm?.official) boost += 0.25;
    if (doc.kEn === "Class Feature" || doc.kEn === "Subclass Feature") boost -= 0.25;

    hits.push({
      doc: {...doc, _outside: outside},
      outside,
      grade: boost,
      pref: doc.p === preferredPage ? 1 : 0,
      idx: item.idx,
    });
  }

  hits.sort((a, b) => Number(a.outside) - Number(b.outside) || b.grade - a.grade || b.pref - a.pref || a.idx - b.idx);

  /** @type {Array<{doc: SearchIndexDoc; outside: boolean; grade?: number; pref?: number; dist?: number; idx: number}>} */
  const allHits = [...hits];
  if (allHits.length < 5 && maxEdits && fuzzyPool.length) {
    /** @type {Array<{doc: SearchIndexDoc; outside: boolean; dist: number; idx: number}>} */
    const fHits = [];
    for (const {item, outside} of fuzzyPool) {
      let best = maxEdits + 1;
      for (const cand of item.joined) {
        if (han.test(cand) !== isHan) continue;
        const d = editDistance(query, cand, maxEdits, letters);
        if (d <= maxEdits && d < best) best = d;
      }
      if (best <= maxEdits) {
        fHits.push({
          doc: {...item.doc, _outside: outside, _fuzzy: true},
          outside,
          dist: best,
          idx: item.idx,
        });
      }
    }
    fHits.sort((a, b) => Number(a.outside) - Number(b.outside) || a.dist - b.dist || a.idx - b.idx);
    allHits.push(...fHits.slice(0, 20));
  }

  const total = allHits.length;
  const outsideCount = allHits.reduce((acc, h) => acc + (h.outside ? 1 : 0), 0);
  return {
    total,
    outside: outsideCount,
    items: allHits.slice(0, opts.size || 30),
  };
}

const WorkerScope = /** @type {{new (): unknown} | undefined} */ (
  /** @type {Record<string, unknown>} */ (globalThis).WorkerGlobalScope
);
if (typeof self !== "undefined" && typeof WorkerScope === "function" && self instanceof WorkerScope) {
  self.onmessage = async ({data}) => {
    const {id, cmd, indexUrl, query, options} = /** @type {{id: number; cmd: string; indexUrl: string; query?: string; options?: SearchRunOptions}} */ (data);
    try {
      await ensureLoaded(indexUrl);
      if (cmd === "warm") {
        self.postMessage({id, result: true});
      } else {
        self.postMessage({id, result: runSearch(query || "", options)});
      }
    } catch (err) {
      self.postMessage({id, error: err instanceof Error ? err.message : String(err)});
    }
  };
}
