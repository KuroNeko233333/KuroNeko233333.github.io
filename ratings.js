// @ts-check
// Read-only Subclass Strength Ratings (`curation/ratings.json`)
// Boundary-parsed once lazily and rendered with pure DOM nodes (no raw `innerHTML`).

import {el} from "./kit/uni-dom.js?v=2e41ee97c5a0";

/** @typedef {import("../types/uni.js").RatingTierCode} RatingTierCode */
/** @typedef {import("../types/uni.js").SubclassRatingEntry} SubclassRatingEntry */
/** @typedef {import("../types/uni.js").SubclassRatingList} SubclassRatingList */
/** @typedef {import("../types/uni.js").RatingsDataset} RatingsDataset */

/** @type {readonly RatingTierCode[]} */
export const RATING_TIER_NAMES = ["T0", "T1", "T2", "T3", "T4"];

/** @type {Readonly<Record<RatingTierCode, number>>} */
const TIER_INDEX = {T0: 0, T1: 1, T2: 2, T3: 3, T4: 4};

const STAGE_NAMES = ["一阶", "二阶", "三阶", "四阶"];

const TABLE_SEP_RE = /^\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?$/;
const LIST_ITEM_RE = /^( *)([-*]|\d+\.)\s+(.*)$/;
const BOLD_SPAN_RE = /\*\*([^*]+(?:\*(?!\*)[^*]*)*)\*\*/g;

/**
 * @param {unknown} v
 * @returns {v is Record<string, unknown>}
 */
const isObj = v => Boolean(v && typeof v === "object" && !Array.isArray(v));

/**
 * @param {unknown} v
 * @returns {v is RatingTierCode}
 */
const isTierCode = v => typeof v === "string" && Object.hasOwn(TIER_INDEX, v);

/**
 * @param {unknown} v
 * @returns {v is [number, number, number, number]}
 */
function isQuadNumbers(v) {
  return Array.isArray(v) && v.length === 4 && v.every(n => typeof n === "number" && Number.isFinite(n));
}

/**
 * @param {unknown} v
 * @returns {string}
 */
const str = v => (typeof v === "string" ? v : "");

/**
 * @param {unknown} v
 * @returns {number}
 */
const num = v => (typeof v === "number" && Number.isFinite(v) ? v : 0);

/**
 * Format a numeric rating score or delta without misleading trailing zeros.
 * @param {number} value
 * @returns {string}
 */
export function formatRatingNum(value) {
  return String(Number(value.toFixed(2)));
}

/**
 * Format a signed bonus value (e.g. `0.3` -> `"+0.3"`, `-0.2` -> `"-0.2"`).
 * @param {number} bonus
 * @returns {string}
 */
export function formatRatingBonus(bonus) {
  const formatted = formatRatingNum(bonus);
  return bonus >= 0 ? `+${formatted}` : formatted;
}

/**
 * Build the stage label solely from `list.weights` percentages (no fabricated level ranges).
 * @param {number} index
 * @param {number} weight
 * @returns {string}
 */
export function formatWindowLabel(index, weight) {
  const name = STAGE_NAMES[index] || `阶段 ${index + 1}`;
  return `${name} (${Math.round(weight * 100)}%)`;
}

/**
 * Normalize raw `curation/ratings.json` at the fetch boundary.
 * @param {unknown} raw
 * @returns {RatingsDataset | null}
 */
export function parseRatingsDataset(raw) {
  if (!isObj(raw) || !Array.isArray(raw.subclassLists)) return null;

  /** @type {SubclassRatingList[]} */
  const subclassLists = [];
  /** @type {Map<string, SubclassRatingList>} */
  const listByClass = new Map();
  /** @type {Map<string, SubclassRatingList>} */
  const listByClassId = new Map();
  /** @type {Map<string, SubclassRatingList>} */
  const listByClassSlug = new Map();
  /** @type {Map<string, SubclassRatingEntry>} */
  const entryByEntityId = new Map();

  for (const rawList of raw.subclassLists) {
    if (!isObj(rawList) || !isQuadNumbers(rawList.weights) || !Array.isArray(rawList.entries)) continue;
    const classId = str(rawList.classId);
    const className = str(rawList.class);
    if (!classId || !className) continue;
    const classSlug = classId.split(":")[2] || "";

    /** @type {SubclassRatingEntry[]} */
    const entries = [];
    for (const rawEntry of rawList.entries) {
      if (!isObj(rawEntry) || !isTierCode(rawEntry.tier) || !isQuadNumbers(rawEntry.windows)) continue;
      if (!Array.isArray(rawEntry.entityIds)) continue;
      const entityIds = rawEntry.entityIds.filter(/** @returns {id is string} */ id => typeof id === "string" && id.length > 0);
      if (!entityIds.length) continue;

      const primaryEntityId = entityIds.find(id => id.includes(":xphb:")) || entityIds[0];
      const sourceCode = primaryEntityId.split(":")[1] || "";

      /** @type {SubclassRatingEntry} */
      const entry = {
        rank: typeof rawEntry.rank === "number" && Number.isInteger(rawEntry.rank) ? rawEntry.rank : entries.length + 1,
        zh: str(rawEntry.zh),
        en: str(rawEntry.en),
        from: str(rawEntry.from),
        evidence: str(rawEntry.evidence),
        windows: /** @type {[number, number, number, number]} */ ([
          rawEntry.windows[0],
          rawEntry.windows[1],
          rawEntry.windows[2],
          rawEntry.windows[3],
        ]),
        bonus: num(rawEntry.bonus),
        base: num(rawEntry.base),
        score: num(rawEntry.score),
        tier: rawEntry.tier,
        tierIndex: TIER_INDEX[rawEntry.tier],
        combo: str(rawEntry.combo),
        ref: str(rawEntry.ref),
        detail: str(rawEntry.detail),
        entityIds,
        primaryEntityId,
        sourceCode,
      };
      entries.push(entry);
      for (const eid of entityIds) entryByEntityId.set(eid, entry);
    }

    entries.sort((a, b) => a.rank - b.rank);
    /** @type {SubclassRatingList} */
    const list = {
      id: str(rawList.id),
      classId,
      classSlug,
      class: className,
      classEn: str(rawList.classEn),
      title: str(rawList.title),
      weights: /** @type {[number, number, number, number]} */ ([
        rawList.weights[0],
        rawList.weights[1],
        rawList.weights[2],
        rawList.weights[3],
      ]),
      summary: str(rawList.summary),
      nicheTitle: str(rawList.niche_title),
      niche: str(rawList.niche),
      entries,
    };
    subclassLists.push(list);
    listByClass.set(list.class, list);
    listByClassId.set(list.classId, list);
    if (classSlug) listByClassSlug.set(classSlug.toLowerCase(), list);
  }

  return {
    subclassLists,
    listByClass,
    listByClassId,
    listByClassSlug,
    entryByEntityId,
  };
}

/**
 * Look up a subclass rating list by canonical `classId` or fallback `classSlug`.
 * @param {RatingsDataset | null | undefined} dataset
 * @param {string | null | undefined} classId
 * @param {string | null | undefined} [classSlug]
 * @returns {SubclassRatingList | null}
 */
export function findRatingList(dataset, classId, classSlug = "") {
  if (!dataset) return null;
  if (classId) {
    const direct = dataset.listByClassId.get(classId);
    if (direct) return direct;
  }
  if (classSlug) {
    const bySlug = dataset.listByClassSlug.get(classSlug.toLowerCase());
    if (bySlug) return bySlug;
  }
  return null;
}

/**
 * @param {string} url
 * @returns {Promise<unknown>}
 */
async function readJson(url) {
  try {
    const res = await fetch(url, {cache: "no-cache"});
    if (res.ok) return await res.json();
  } catch {}
  return null;
}

/** @type {Promise<RatingsDataset | null> | null} */
let loadPromise = null;

/**
 * Lazily fetch and boundary-parse `./curation/ratings.json` once per page session.
 * @returns {Promise<RatingsDataset | null>}
 */
export function loadRatings() {
  if (loadPromise) return loadPromise;
  loadPromise = (async () => {
    if (typeof document === "undefined") return null;
    const url = new URL("./curation/ratings.json", import.meta.url);
    const webMeta = /** @type {HTMLMetaElement | null} */ (document.querySelector('meta[name="catalog-web"]'))?.content || "";
    url.searchParams.set("v", webMeta && webMeta !== "1" ? webMeta : String(Math.floor(Date.now() / 60000)));
    return parseRatingsDataset(await readJson(url.href));
  })();
  return loadPromise;
}

/**
 * Append plain text and inline `**bold**` spans using DOM text nodes only (XSS-safe).
 * @param {HTMLElement} parent
 * @param {string} text
 */
function appendInlineBold(parent, text) {
  BOLD_SPAN_RE.lastIndex = 0;
  let last = 0;
  /** @type {RegExpExecArray | null} */
  let match;
  while ((match = BOLD_SPAN_RE.exec(text)) !== null) {
    if (match.index > last) parent.append(document.createTextNode(text.slice(last, match.index)));
    const strong = document.createElement("strong");
    strong.append(document.createTextNode(match[1]));
    parent.append(strong);
    last = match.index + match[0].length;
  }
  if (last < text.length) parent.append(document.createTextNode(text.slice(last)));
}

/**
 * @param {string} line
 * @returns {string[]}
 */
function splitTableRow(line) {
  let trimmed = line.trim();
  if (trimmed.startsWith("|")) trimmed = trimmed.slice(1);
  if (trimmed.endsWith("|")) trimmed = trimmed.slice(0, -1);
  return trimmed.split("|").map(cell => cell.trim());
}

/**
 * Render the exact markdown subset used in `ratings.json` (`summary`, `niche`, `detail`)
 * using safe DOM nodes only: pipe tables, nested `ul`/`ol` lists, paragraphs, and inline `**bold**`.
 * @param {string} mdText
 * @returns {HTMLDivElement}
 */
export function renderRatingMarkdown(mdText) {
  const container = el("div", "zp-md");
  const lines = String(mdText || "").replace(/\r\n?/g, "\n").split("\n");
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }

    // Pipe table block
    if (line.trim().startsWith("|") && i + 1 < lines.length && TABLE_SEP_RE.test(lines[i + 1].trim())) {
      const wrap = el("div", "zp-md-table-wrap");
      const table = el("table", "zp-md-table");
      const thead = document.createElement("thead");
      const headRow = document.createElement("tr");
      for (const cell of splitTableRow(line)) {
        const th = document.createElement("th");
        appendInlineBold(th, cell);
        headRow.append(th);
      }
      thead.append(headRow);
      table.append(thead);

      const tbody = document.createElement("tbody");
      i += 2;
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        const tr = document.createElement("tr");
        for (const cell of splitTableRow(lines[i])) {
          const td = document.createElement("td");
          appendInlineBold(td, cell);
          tr.append(td);
        }
        tbody.append(tr);
        i++;
      }
      table.append(tbody);
      wrap.append(table);
      container.append(wrap);
      continue;
    }

    // Nested unordered / ordered list block
    if (LIST_ITEM_RE.test(line)) {
      /** @type {Array<{indent: number; tag: "ul" | "ol"; listEl: HTMLElement; lastLi: HTMLLIElement | null}>} */
      const stack = [];
      while (i < lines.length) {
        const cur = lines[i];
        if (!cur.trim()) {
          i++;
          break;
        }
        const m = LIST_ITEM_RE.exec(cur);
        if (!m) break;
        const indent = m[1].length;
        /** @type {"ul" | "ol"} */
        const tag = m[2] === "-" || m[2] === "*" ? "ul" : "ol";
        const content = m[3];

        while (stack.length > 1 && indent < stack[stack.length - 1].indent) stack.pop();
        const top = stack[stack.length - 1];
        if (!top) {
          const listEl = document.createElement(tag);
          container.append(listEl);
          stack.push({indent, tag, listEl, lastLi: null});
        } else if (indent > top.indent) {
          const listEl = document.createElement(tag);
          (top.lastLi || top.listEl).append(listEl);
          stack.push({indent, tag, listEl, lastLi: null});
        } else if (tag !== top.tag) {
          stack.pop();
          const parent = stack[stack.length - 1];
          const listEl = document.createElement(tag);
          (parent ? parent.lastLi || parent.listEl : container).append(listEl);
          stack.push({indent, tag, listEl, lastLi: null});
        }

        const active = stack[stack.length - 1];
        const li = document.createElement("li");
        appendInlineBold(li, content);
        active.listEl.append(li);
        active.lastLi = li;
        i++;
      }
      continue;
    }

    // Paragraph block
    /** @type {string[]} */
    const paraLines = [];
    while (i < lines.length) {
      const cur = lines[i];
      if (!cur.trim()) break;
      if (LIST_ITEM_RE.test(cur)) break;
      if (cur.trim().startsWith("|") && i + 1 < lines.length && TABLE_SEP_RE.test(lines[i + 1].trim())) break;
      paraLines.push(cur.trim());
      i++;
    }
    const p = document.createElement("p");
    paraLines.forEach((text, idx) => {
      if (idx > 0) p.append(document.createElement("br"));
      appendInlineBold(p, text);
    });
    container.append(p);
  }

  return container;
}

/**
 * Render the 4-stage score pills labeled strictly by `weights` percentages.
 * @param {readonly [number, number, number, number]} windows
 * @param {readonly [number, number, number, number]} weights
 * @returns {HTMLDivElement}
 */
export function renderWindowPills(windows, weights) {
  const row = el("div", "zp-rating-windows");
  for (let i = 0; i < 4; i++) {
    const pill = el("span", "zp-rating-win");
    pill.append(
      el("span", "zp-rating-win__lbl", formatWindowLabel(i, weights[i] ?? 0)),
      el("b", "zp-rating-win__val", String(windows[i]))
    );
    row.append(pill);
  }
  return row;
}
