// @ts-check
// Shared Pangu-aware plain-text and regular-expression matcher (`5etools-uni`).
// Used by `fulltext-worker.js`, `book-search-worker.js`, `terms-worker.js`, and `brute-search.js`.

/** @typedef {import("../types/uni.js").FulltextMatchRange} FulltextMatchRange */
/**
 * @typedef {{
 *   findFirst: (text: string) => FulltextMatchRange | null;
 *   collectInRange: (text: string, rangeStart: number, rangeEnd: number, limit: number) => FulltextMatchRange[];
 *   countMatches: (text: string, cap: number) => number;
 *   hasTitleHit: (doc: {zh?: string | null; en?: string | null; title?: string | null}) => boolean;
 * }} FulltextMatcher
 */

const RE_HAS_CJK = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/;
const RE_ADD_CJK_ASCII = /([\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff])([A-Za-z0-9]|[+＋-]\d)/g;
const RE_ADD_ASCII_CJK = /([A-Za-z0-9%]|\d[+＋-])([\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff])/g;

const DEFAULT_SNIPPET_BEFORE = 36;
const DEFAULT_SNIPPET_AFTER = 72;
const DEFAULT_MAX_RANGES = 6;

/**
 * Apply the same Pangu CJK↔ASCII boundary spacing used in `builder/fulltext.py` and `site/ast-renderer.js`.
 * @param {string} text
 * @returns {string}
 */
export function formatPanguSpacing(text) {
  const collapsed = String(text ?? "").replace(/[ \t\f\v]+/g, " ").trim();
  if (!collapsed || !RE_HAS_CJK.test(collapsed)) return collapsed;
  return collapsed.replace(RE_ADD_CJK_ASCII, "$1 $2").replace(RE_ADD_ASCII_CJK, "$1 $2");
}

/**
 * Advance `index` in `text` by at least one full Unicode code point.
 * @param {string} text
 * @param {number} index
 * @returns {number}
 */
function advanceCodePoint(text, index) {
  if (index >= text.length) return text.length + 1;
  const cp = text.codePointAt(index) ?? 0;
  return index + (cp > 0xffff ? 2 : 1);
}

/**
 * Find all non-overlapping matches of `needleLower` inside `text` when `toLowerCase()` alters UTF-16 length.
 * @param {string} text
 * @param {string} needleLower
 * @param {number} rangeStart
 * @param {number} rangeEnd
 * @param {number} limit
 * @returns {FulltextMatchRange[]}
 */
function findLowercaseMapped(text, needleLower, rangeStart, rangeEnd, limit) {
  const slice = text.slice(rangeStart, rangeEnd);
  let folded = "";
  /** @type {number[]} */
  const origStarts = [];
  /** @type {number[]} */
  const origEnds = [];
  for (let i = 0; i < slice.length; ) {
    const step = (slice.codePointAt(i) ?? 0) > 0xffff ? 2 : 1;
    const low = slice.slice(i, i + step).toLowerCase();
    for (let k = 0; k < low.length; k++) {
      origStarts.push(rangeStart + i);
      origEnds.push(rangeStart + i + step);
    }
    folded += low;
    i += step;
  }
  /** @type {FulltextMatchRange[]} */
  const out = [];
  let pos = 0;
  while (out.length < limit) {
    const hit = folded.indexOf(needleLower, pos);
    if (hit < 0) break;
    out.push([origStarts[hit], origEnds[hit + needleLower.length - 1]]);
    pos = hit + needleLower.length;
  }
  return out;
}

/** @param {(text: string) => FulltextMatchRange | null} findFirst */
const makeTitleHit =
  findFirst => (/** @type {{zh?: string | null; en?: string | null; title?: string | null}} */ doc) =>
    Boolean((doc.zh && findFirst(doc.zh)) || (doc.en && findFirst(doc.en)) || (doc.title && findFirst(doc.title)));

/**
 * Compile a plain-text or regex full-text matcher with zero-length match safety.
 * Throws `SyntaxError` immediately when `regex: true` receives an invalid pattern.
 * @param {string} rawQuery
 * @param {{regex?: boolean; caseSensitive?: boolean}} [options]
 * @returns {FulltextMatcher}
 */
export function compileFulltextMatcher(rawQuery, {regex = false, caseSensitive = false} = {}) {
  if (regex) {
    const pattern = String(rawQuery ?? "");
    if (!pattern) throw new SyntaxError("Empty regex pattern");
    const flags = caseSensitive ? "gu" : "giu";
    const re = new RegExp(pattern, flags);

    /**
     * @param {string} text
     * @returns {FulltextMatchRange | null}
     */
    const findFirst = text => {
      re.lastIndex = 0;
      const m = re.exec(text);
      if (!m) return null;
      return [m.index, m.index + m[0].length];
    };

    /**
     * @param {string} text
     * @param {number} rangeStart
     * @param {number} rangeEnd
     * @param {number} limit
     * @returns {FulltextMatchRange[]}
     */
    const collectInRange = (text, rangeStart, rangeEnd, limit) => {
      const sub = text.slice(rangeStart, rangeEnd);
      /** @type {FulltextMatchRange[]} */
      const out = [];
      re.lastIndex = 0;
      while (out.length < limit) {
        const m = re.exec(sub);
        if (!m) break;
        const len = m[0].length;
        if (len === 0) {
          re.lastIndex = advanceCodePoint(sub, m.index);
          if (re.lastIndex > sub.length) break;
          continue;
        }
        out.push([rangeStart + m.index, rangeStart + m.index + len]);
      }
      return out;
    };

    /**
     * @param {string} text
     * @param {number} cap
     */
    const countMatches = (text, cap) => {
      let count = 0;
      re.lastIndex = 0;
      while (count < cap) {
        const m = re.exec(text);
        if (!m) break;
        count++;
        if (m[0].length === 0) {
          re.lastIndex = advanceCodePoint(text, m.index);
          if (re.lastIndex > text.length) break;
        }
      }
      return count;
    };

    return {findFirst, collectInRange, countMatches, hasTitleHit: makeTitleHit(findFirst)};
  }

  const normalized = formatPanguSpacing(rawQuery);
  if (!normalized) {
    return {
      findFirst: () => null,
      collectInRange: () => [],
      countMatches: () => 0,
      hasTitleHit: () => false,
    };
  }
  const needle = caseSensitive ? normalized : normalized.toLowerCase();

  /**
   * @param {string} text
   * @param {number} rangeStart
   * @param {number} rangeEnd
   * @param {number} limit
   * @returns {FulltextMatchRange[]}
   */
  const collectInRange = (text, rangeStart, rangeEnd, limit) => {
    const sub = rangeStart === 0 && rangeEnd === text.length ? text : text.slice(rangeStart, rangeEnd);
    const hay = caseSensitive ? sub : sub.toLowerCase();
    if (!caseSensitive && hay.length !== sub.length) {
      return findLowercaseMapped(text, needle, rangeStart, rangeEnd, limit);
    }
    /** @type {FulltextMatchRange[]} */
    const out = [];
    let pos = 0;
    while (out.length < limit) {
      const idx = hay.indexOf(needle, pos);
      if (idx < 0) break;
      out.push([rangeStart + idx, rangeStart + idx + needle.length]);
      pos = idx + needle.length;
    }
    return out;
  };

  /** @param {string} text @returns {FulltextMatchRange | null} */
  const findFirst = text => collectInRange(text, 0, text.length, 1)[0] || null;
  /** @param {string} text @param {number} cap */
  const countMatches = (text, cap) => collectInRange(text, 0, text.length, cap).length;

  return {findFirst, collectInRange, countMatches, hasTitleHit: makeTitleHit(findFirst)};
}

/**
 * Extract a whitespace-collapsed context snippet around `[firstStart, firstEnd]`
 * with exact non-overlapping UTF-16 highlight ranges inside the returned snippet.
 * @param {string} text
 * @param {number} firstStart
 * @param {number} firstEnd
 * @param {FulltextMatcher} matcher
 * @param {{before?: number; after?: number; maxRanges?: number}} [opts]
 * @returns {{snippet: string; ranges: FulltextMatchRange[]}}
 */
export function extractMatchSnippet(text, firstStart, firstEnd, matcher, opts = {}) {
  const before = opts.before ?? DEFAULT_SNIPPET_BEFORE;
  const after = opts.after ?? DEFAULT_SNIPPET_AFTER;
  const maxRanges = opts.maxRanges ?? DEFAULT_MAX_RANGES;
  const winStart = Math.max(0, firstStart - before);
  const winEnd = Math.min(text.length, firstEnd + after);
  const rawRanges = matcher.collectInRange(text, winStart, winEnd, maxRanges);

  const prefix = winStart > 0 ? "…" : "";
  const suffix = winEnd < text.length ? "…" : "";
  const rawWin = text.slice(winStart, winEnd);

  /** @type {number[]} */
  const mapToOut = new Array(rawWin.length + 1);
  let collapsed = prefix;
  let lastWasSpace = true; // trim leading whitespace
  for (let i = 0; i < rawWin.length; i++) {
    const ch = rawWin[i];
    if (ch === "\n" || ch === "\r" || ch === "\t" || ch === " ") {
      mapToOut[i] = collapsed.length;
      if (!lastWasSpace) {
        collapsed += " ";
        lastWasSpace = true;
      }
    } else {
      mapToOut[i] = collapsed.length;
      collapsed += ch;
      lastWasSpace = false;
    }
  }
  const trimmedEnd = collapsed.length > prefix.length && lastWasSpace ? collapsed.length - 1 : collapsed.length;
  mapToOut[rawWin.length] = trimmedEnd;
  const snippet = collapsed.slice(0, trimmedEnd) + suffix;

  /** @type {FulltextMatchRange[]} */
  const ranges = [];
  for (const [rs, re] of rawRanges) {
    if (re <= rs) continue;
    const ls = Math.max(0, Math.min(rawWin.length, rs - winStart));
    const le = Math.max(0, Math.min(rawWin.length, re - winStart));
    const ms = Math.max(prefix.length, Math.min(trimmedEnd, mapToOut[ls]));
    const me = Math.max(prefix.length, Math.min(trimmedEnd, mapToOut[le]));
    if (me <= ms) continue;
    const prev = ranges[ranges.length - 1];
    if (prev && ms < prev[1]) {
      if (me > prev[1]) prev[1] = me;
    } else {
      ranges.push([ms, me]);
    }
  }
  return {snippet, ranges};
}
