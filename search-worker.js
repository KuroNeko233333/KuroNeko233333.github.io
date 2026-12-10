"use strict";

// Web Worker for global search across all 62,114 `5etools-uni` entities & books.
// Matches both Chinese and English names/aliases regardless of UI language preference.

let corpus = null;
let loading = null;
let loadedUrl = null;
let primer = 0;

const normalize = value =>
  String(value ?? "")
    .normalize("NFKD")
    .toLowerCase()
    .replace(/\p{M}/gu, "")
    .replace(/æ/g, "ae")
    .replace(/[’']/g, "")
    .replace(/[^\p{L}\p{N}:-]+/gu, " ")
    .trim();

const compact = name => (name.includes(" ") ? name.replaceAll(" ", "") : name);
const han = /\p{Script=Han}/u;

function prepareNames(values) {
  const names = [];
  for (const v of values) {
    if (!v) continue;
    const n = normalize(v);
    if (n && !names.includes(n)) names.push(n);
  }
  return {names, joined: names.map(compact)};
}

function prepareItem(item) {
  if (item.forms) {
    Object.assign(item, prepareNames(item.forms));
    item.forms = null;
  }
}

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

async function ensureLoaded(indexUrl) {
  if (loading) return loading;
  if (corpus && loadedUrl === indexUrl) return;
  loading = (async () => {
    const resp = await fetch(indexUrl);
    if (!resp.ok) throw new Error("Search index HTTP " + resp.status);
    const bytes = new Uint8Array(await resp.arrayBuffer());
    const data =
      bytes[0] === 0x1f && bytes[1] === 0x8b
        ? await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).json()
        : JSON.parse(new TextDecoder().decode(bytes));
    const items = (data.rows || []).map((doc, idx) => ({
      idx,
      doc,
      source: (doc.s || "").toLowerCase(),
      forms: [doc.zh, doc.en, ...(doc.al || [])],
    }));
    corpus = items;
    loadedUrl = indexUrl;
    warmNames(corpus);
  })();
  try {
    await loading;
  } finally {
    loading = null;
  }
}

function parseQuery(raw) {
  const groups = {in: [], source: [], page: []};
  const tail = /\b(source|in|page):\s*(!)?\s*(?:"([^"]+)"|(\S+))/gi;
  const cleaned = String(raw || "").replace(tail, (m, key, neg, quoted, bare) => {
    const k = key.toLowerCase();
    const val = (quoted ?? bare ?? "").trim().toLowerCase();
    if (!val) return m;
    if (k === "page") {
      const pm = /^(\d+)(?:-(\d+))?$/.exec(val);
      if (!pm) return m;
      groups.page.push({value: [+pm[1], +(pm[2] ?? pm[1])], negate: !!neg});
    } else {
      groups[k].push({value: val, negate: !!neg});
    }
    return " ";
  });
  return {name: normalize(cleaned), groups};
}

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
  const relaxed = !!opts.relaxed;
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

  const hits = [];
  const fuzzyPool = [];

  for (const item of corpus) {
    const {doc, source} = item;
    const sm = sourcesMeta[doc.s] || {};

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
        const abv = (sm.abv || "").toLowerCase();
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

    let outside = false;
    if (!relaxed) {
      if (mode === "manual") {
        const oursLow = (doc.oursSrc || "").toLowerCase();
        const isExcl = excluded.has(source) || (oursLow && excluded.has(oursLow));
        const isInc = !included.size || included.has(source) || (oursLow && included.has(oursLow));
        outside = !!opts.includeNone || isExcl || !isInc;
      } else if (maskBit) {
        outside = !(doc.scope & maskBit);
      }
    }

    // Exact ID lookup (`spell:xphb:fireball`)
    if (doc.id.toLowerCase() === name) {
      hits.push({doc: {...doc, _outside: outside}, outside, grade: 6, weight: 2});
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
    else if (sm.official) boost += 0.25;
    if (doc.kEn === "Class Feature" || doc.kEn === "Subclass Feature") boost -= 0.25;

    hits.push({
      doc: {...doc, _outside: outside},
      outside,
      grade: boost,
      pref: doc.p === preferredPage ? 1 : 0,
      idx: item.idx,
    });
  }

  hits.sort((a, b) => a.outside - b.outside || b.grade - a.grade || b.pref - a.pref || a.idx - b.idx);

  if (hits.length < 5 && maxEdits && fuzzyPool.length) {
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
    fHits.sort((a, b) => a.outside - b.outside || a.dist - b.dist || a.idx - b.idx);
    hits.push(...fHits.slice(0, 20));
  }

  const total = hits.length;
  const outsideCount = hits.reduce((acc, h) => acc + (h.outside ? 1 : 0), 0);
  const offset = opts.offset || 0;
  const size = opts.size || 30;
  return {
    total,
    outside: outsideCount,
    items: hits.slice(offset, offset + size),
  };
}

if (typeof self !== "undefined" && typeof WorkerGlobalScope !== "undefined" && self instanceof WorkerGlobalScope) {
  self.onmessage = async ({data: {id, cmd, indexUrl, query, options}}) => {
    try {
      await ensureLoaded(indexUrl);
      if (cmd === "warm") {
        self.postMessage({id, result: true});
      } else {
        self.postMessage({id, result: runSearch(query, options)});
      }
    } catch (err) {
      self.postMessage({id, error: err?.message || String(err)});
    }
  };
}
