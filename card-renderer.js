// @ts-check
// Native Hardcover Tome Card Renderers (`bk-card` spell / item / option, `bk-mon`, `card-supplement`)
// Renders directly from `5etools-uni` normalized `stats` + Rich-Text AST `text.{zh,en}` in < 2ms.

import {
  renderAstBlocks,
  renderInline,
  makeRoller,
  refHref,
  strip5etoolsTags,
  formatCjkSpacingInDom,
  attachSectionAnchor,
} from "./ast-renderer.js?v=2e41ee97c5a0";
import {mediaUrl, sampleArtAlphas, tryImageMirror} from "./card-media.js?v=2e41ee97c5a0";
import {bindCardActions} from "./card-actions.js?v=2e41ee97c5a0";
import {resolveTextSide, sourceInScope, getClassesLookupSync} from "./data-client.js?v=2e41ee97c5a0";
import {pbForCr, profDiceForCr} from "./monster-scaler.js?v=2e41ee97c5a0";
import {openImageLightbox, resizeElement} from "./kit/motion.js?v=2e41ee97c5a0";
import {el} from "./kit/uni-dom.js?v=2e41ee97c5a0";
import {icon} from "./kit/uni-icons.js?v=2e41ee97c5a0";
import {SPELL_SCHOOL_SIGILS} from "./spell-schools.js?v=2e41ee97c5a0";
import {uniStore} from "./uni-store.js?v=2e41ee97c5a0";
import {resolveSourceDisplay, setSourceAnchor} from "./uni-source.js?v=2e41ee97c5a0";
import {renderLanguageScriptSpecimen} from "./script-specimen.js?v=2e41ee97c5a0";

/** @typedef {import("../types/uni.js").ManifestData} ManifestData */
/** @typedef {import("../types/uni.js").UniLang} UniLang */
/** @typedef {import("../types/uni.js").EntityRecord} EntityRecord */
/** @typedef {import("../types/uni.js").EntityStats} EntityStats */
/** @typedef {import("../types/uni.js").AstRenderOptions} AstRenderOptions */
/** @typedef {import("../types/uni.js").LocalizedTextSide} LocalizedTextSide */
/** @typedef {import("../types/uni.js").ResolvedTextSide} ResolvedTextSide */
/** @typedef {import("../types/uni.js").ResolvedRefMeta} ResolvedRefMeta */
/** @typedef {import("../types/uni.js").VocabEntry} VocabEntry */
/** @typedef {import("../types/uni.js").VocabulariesData} VocabulariesData */
/** @typedef {import("../types/uni.js").AstBlockNode} AstBlockNode */
/** @typedef {import("../types/uni.js").AstTableNode} AstTableNode */
/** @typedef {import("../types/uni.js").InlineAst} InlineAst */
/** @typedef {import("../types/uni.js").MonsterActionEntry} MonsterActionEntry */
/** @typedef {import("../types/uni.js").CardRenderOptions} CardRenderOptions */
/** @typedef {import("../types/uni.js").CardRenderResult} CardRenderResult */
/** @typedef {import("../types/uni.js").ClassesLookup} ClassesLookup */
/** @typedef {import("../types/uni.js").UniScopeContext} UniScopeContext */
/** @typedef {import("../types/uni.js").SpellCastingTimeEntry} SpellCastingTimeEntry */
/** @typedef {import("../types/uni.js").SpellRangeSpec} SpellRangeSpec */
/** @typedef {import("../types/uni.js").SpellDurationEntry} SpellDurationEntry */
/** @typedef {import("../types/uni.js").MonsterAcEntry} MonsterAcEntry */
/** @typedef {import("../types/uni.js").SpeedSpec} SpeedSpec */
/** @typedef {import("../types/uni.js").TypedDefenseEntry} TypedDefenseEntry */
/** @typedef {import("../types/uni.js").MonsterAlignmentEntry} MonsterAlignmentEntry */
/** @typedef {import("../types/uni.js").MonsterSpellItem} MonsterSpellItem */
/** @typedef {import("../types/uni.js").PrerequisiteSpec} PrerequisiteSpec */

/** @type {Record<string, string>} */
const ITEM_ICONS = {
  sword: '<path d="M15 3h6v6L9 21l-6-6zM15 3l6 6M4 10l10 10M7 17l-4 4"/>',
  bow: '<path d="M5 3c17 0 17 18 0 18L13 12zM3 12h18M18 9l3 3-3 3"/>',
  arrow: '<path d="M4 20L16 8M3 13l4 4 4 1M6 10l4 4 4 1"/><path d="M20 4l-2 7-5-5z" fill="currentColor"/>',
  armor: '<path d="M8 3c0 4 8 4 8 0l5 4-3 5v9H6v-9L3 7zM9 12h6M9 16h6"/>',
  shield: '<path d="M12 3l8 3v6c0 4-4 7-8 9-4-2-8-5-8-9V6zM12 7v10M8 11h8"/>',
  potion: '<path d="M9 3h6M10 3v6l-5 8a3 3 0 0 0 3 4h8a3 3 0 0 0 3-4l-5-8V3M8 14h8"/><circle cx="12" cy="17" r="1"/>',
  ring: '<circle cx="12" cy="14" r="7"/><path d="M8 5l2-3h4l2 3-4 4z"/>',
  rod: '<circle cx="12" cy="6" r="3.2"/><path d="M12 9.2v11M8.5 11h7M9.5 21h5"/>',
  staff: '<path d="M11.5 22V11M11.5 11C6 10 5 6 7 3M11.5 11C17 10 18 6 16 3M11.5 2L14 5l-2.5 3L9 5z"/>',
  wand: '<path d="M4 21L16 9M12 13l3 3M18 2v4M20 7h3M12 4l2 2M19 11l2 2"/>',
  scroll: '<path d="M6 4h12a3 3 0 0 1 0 6h-2M6 4a3 3 0 0 0 0 6h2V7M8 7v12a2 2 0 0 0 4 0V7h6M10 21h8a3 3 0 0 0 3-3H12M11 11h4M11 14h4"/>',
  wondrous: '<path d="M5 4h14l3 6-10 11L2 10zM2 10h20M8 4l-2 6 6 11 6-11-2-6M6 10h12"/>',
  tool: '<path d="M4 5l5-3 6 6-4 4zM10 11L4 21h4l6-9M14 7l3-3 4 4-3 3"/>',
  instrument: '<path d="M5 3h14M7 3v12c0 5 12 7 12-12M10 5v12M13 5v13M16 5v11M5 21h14"/>',
  gear: '<rect x="5" y="6" width="14" height="16" rx="3"/><path d="M9 6V4a3 3 0 0 1 6 0v2M5 11h14M8 15h8v4H8zM3 9v8M21 9v8"/>',
  coins: '<ellipse cx="9" cy="6" rx="6" ry="3"/><path d="M3 6v8c0 4 12 4 12 0V6M3 10c0 4 12 4 12 0M15 11c8-2 9 4 3 5M21 14v5c0 3-9 4-12 1"/>',
  vehicle: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2"/><path d="M12 3v7M12 14v7M3 12h7M14 12h7M6 6l5 5M13 13l5 5M6 18l5-5M13 11l5-5"/>',
  generic: '<path d="M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z"/>',
};

/** @type {Record<string, string>} */
const RARITY_CSS_KEY = {
  common: "common",
  uncommon: "uncommon",
  rare: "rare",
  "very rare": "very",
  legendary: "legendary",
  artifact: "artifact",
};

/** @param {string} paths */
function svgIcon(paths) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
}

/** @param {EntityStats | undefined} stats */
function itemIconKey(stats) {
  const tc = String(stats?.typeCode || "").split("|")[0];
  if (tc === "R") return "bow";
  if (tc === "M" || stats?.weapon) return "sword";
  if (tc === "A" || tc === "AF") return "arrow";
  if (tc === "S" || stats?.armor?.shield) return "shield";
  if (["LA", "MA", "HA"].includes(tc) || stats?.armor) return "armor";
  if (tc === "P") return "potion";
  if (tc === "SC") return "scroll";
  if (tc === "RG") return "ring";
  if (tc === "RD") return "rod";
  if (tc === "ST") return "staff";
  if (tc === "WD") return "wand";
  if (tc === "INS") return "instrument";
  if (["AT", "T", "GS"].includes(tc)) return "tool";
  if (["$", "$A", "$C", "$G"].includes(tc)) return "coins";
  if (["MNT", "VEH", "SHP", "AIR", "SPC", "TAH"].includes(tc)) return "vehicle";
  if (stats?.wondrous || stats?.partition === "ring-wondrous") return "wondrous";
  if (tc === "G") return "gear";
  return "generic";
}

const CORNER_POINTS = /** @type {const} */ ([[0, 0], [1, 0], [0, 1], [1, 1]]);

/** @param {HTMLImageElement} img */
function artPresentation(img) {
  const alphas = sampleArtAlphas(img, CORNER_POINTS);
  return alphas && alphas.every(a => a < 10) ? "cutout" : "photo";
}

/**
 * @param {EntityRecord | null | undefined} entity
 * @returns {string[]}
 */
export function extractEntityImages(entity) {
  /** @type {string[]} */
  const paths = [];
  const seen = new Set();
  /** @param {unknown} p */
  const add = p => {
    if (p && typeof p === "string" && !seen.has(p)) {
      seen.add(p);
      paths.push(p);
    }
  };
  for (const side of /** @type {const} */ (["zh", "en"])) {
    for (const im of entity?.text?.[side]?.fluff?.images || []) {
      if (im?.path) add(im.path);
    }
  }
  const media = entity?.stats?.media;
  if (media?.token?.url) add(media.token.url);
  else if (media?.tokenUrl) add(media.tokenUrl);
  return paths;
}

/**
 * @param {EntityRecord | null | undefined} entity
 * @returns {string | null}
 */
export function extractMonsterToken(entity) {
  const media = entity?.stats?.media;
  if (media?.tokenUrl) return media.tokenUrl;
  if (media?.token?.url) return media.token.url;
  if (media?.hasToken) {
    const enName = entity?.text?.en?.name || entity?.text?.zh?.name;
    const src = entity?.meta?.source;
    if (enName && src) return `bestiary/tokens/${src}/${enName}.webp`;
  }
  return null;
}

/**
 * @param {HTMLElement} slot
 * @param {string} path
 * @param {string} kind
 * @param {string} name
 * @param {((img: HTMLImageElement) => void) | null | undefined} activate
 * @param {UniLang} [lang]
 */
function mountArt(slot, path, kind, name, activate, lang = "zh") {
  const url = mediaUrl(path);
  if (!url) return;
  const img = new Image();
  img.alt = lang === "en" ? name + " illustration" : name + " 插图";
  img.loading = "lazy";
  img.decoding = "async";
  const status = el("span", "bk-img-status");
  const spinner = el("span", "bk-img-indicator");
  const message = el("span", "bk-img-message");
  status.append(spinner, message);
  slot.append(img, status);

  function load() {
    slot.dataset.bkImg = "loading";
    slot.dataset.bkImgVisible = "";
    message.textContent = lang === "en" ? "Loading image…" : "图片加载中";
    img.hidden = false;
    img.src = url || "";
  }
  img.onload = () => {
    status.remove();
    delete slot.dataset.bkImg;
    slot.dataset.kind = kind;
    if (kind === "fluff" || kind === "token") slot.dataset.presentation = artPresentation(img);
    if (img.naturalWidth > 1.15 * img.naturalHeight && slot.dataset.frame === "portrait") {
      img.classList.add("bk-card-landscape");
    }
    if (!activate) return;
    slot.removeAttribute("aria-hidden");
    slot.tabIndex = 0;
    slot.title = lang === "en" ? "View full image" : "查看大图";
    slot.setAttribute("role", "button");
    slot.onclick = () => activate(img);
    slot.onkeydown = e => {
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        activate(img);
      }
    };
  };
  img.onerror = () => {
    if (tryImageMirror(img)) return;
    slot.dataset.bkImg = "failed";
    img.hidden = true;
    if (["fluff", "token"].includes(kind) && !slot.querySelector(".bk-mon-flower")) {
      slot.prepend(el("span", "bk-mon-flower"));
    }
    message.textContent = lang === "en" ? "Image unavailable" : "图片暂时无法加载";
    const retry = el("button", "bk-img-retry", lang === "en" ? "Retry" : "重试");
    retry.type = "button";
    retry.onclick = ev => {
      ev.stopPropagation();
      retry.remove();
      load();
    };
    status.append(retry);
  };
  load();
}

/**
 * @param {EntityRecord} entity
 * @param {ManifestData | null | undefined} manifest
 * @param {UniLang} [lang]
 */
function sourceBadge(entity, manifest, lang = "zh") {
  const canonSrc = entity?.meta?.source || "";
  const oursSrc = entity?.meta?.oursSource || null;
  const info = resolveSourceDisplay(canonSrc, {oursSrc, sourcesMap: manifest?.sources, lang});
  const abv = info?.abv || oursSrc || canonSrc;
  const cssCode = (info?.code || canonSrc || oursSrc || "").toLowerCase();
  const wrap = el("div", "stats__wrp-h-source");
  const sp = el("span", `stats__h-source-abbreviation ve-source__${cssCode}`, abv);
  setSourceAnchor(sp, info);
  sp.tabIndex = 0;
  if (info?.primaryTitle) sp.setAttribute("aria-label", info.primaryTitle);
  wrap.append(sp);
  if (entity?.meta?.page != null) {
    wrap.append(el("span", "stats__h-source-page", `p.${entity.meta.page}`));
  }
  return wrap;
}

/**
 * @param {EntityRecord} entity
 * @param {ManifestData | null | undefined} manifest
 * @param {UniLang} lang
 * @param {LocalizedTextSide | null} [activeZhSide]
 */
function formatSourceFooter(entity, manifest, lang, activeZhSide = null) {
  const canonSrc = entity?.meta?.source || "";
  const info = resolveSourceDisplay(canonSrc, {
    oursSrc: entity?.meta?.oursSource || null,
    sourcesMap: manifest?.sources,
    lang,
  });
  const title = info?.primaryTitle || canonSrc;
  const abvSuffix = info?.abv && info.abv !== title ? ` · ${info.abv}` : "";
  const pg = entity?.meta?.page != null ? (lang === "en" ? `, page ${entity.meta.page}` : `，第 ${entity.meta.page} 页`) : "";
  const trVal = (activeZhSide || entity?.text?.zh)?.translator;
  const tr = trVal && lang === "zh" ? ` · 译者：${trVal}` : "";
  return `${lang === "en" ? "Source: " : "来源："}${title}${abvSuffix}${pg}${tr}`;
}

/**
 * @param {number | null | undefined} cp
 * @param {UniLang} _lang
 */
function formatValueCp(cp, _lang) {
  if (cp == null || !Number.isFinite(cp)) return "";
  if (cp === 0) return "0 cp";
  if (cp % 100 === 0) return `${(cp / 100).toLocaleString()} gp`;
  if (cp % 10 === 0) return `${(cp / 10).toLocaleString()} sp`;
  return `${cp.toLocaleString()} cp`;
}

/**
 * @param {Record<string, VocabEntry> | null | undefined} map
 * @param {unknown} key
 * @returns {VocabEntry | null}
 */
function vocabEntry(map, key) {
  if (!map || key == null) return null;
  const raw = String(key).trim();
  if (!raw) return null;
  const low = raw.toLowerCase();
  const slug = low.replace(/\s+/g, "-");
  return map[raw] || map[low] || map[slug] || map[raw.toUpperCase()] || null;
}

/**
 * @param {Record<string, VocabEntry> | null | undefined} map
 * @param {unknown} key
 * @param {UniLang} lang
 * @param {string} [fallback]
 * @returns {string}
 */
function vocabText(map, key, lang, fallback = "") {
  const hit = vocabEntry(map, key);
  if (!hit) return fallback || (key == null ? "" : String(key));
  return lang === "en" ? hit.en || hit.zh || fallback || String(key) : hit.zh || hit.en || fallback || String(key);
}

/**
 * @param {InlineAst | null | undefined} primaryAst
 * @param {InlineAst | null | undefined} [fallbackAst]
 * @returns {InlineAst | null}
 */
function pickInlineAst(primaryAst, fallbackAst = null) {
  if (Array.isArray(primaryAst) && primaryAst.length) return primaryAst;
  if (Array.isArray(fallbackAst) && fallbackAst.length) return fallbackAst;
  return null;
}

/**
 * @param {InlineAst | null | undefined} ast
 * @param {string | null | undefined} fallbackStr
 * @param {AstRenderOptions | null} [astOpts]
 * @returns {Node | null}
 */
function renderFieldInline(ast, fallbackStr, astOpts) {
  if (Array.isArray(ast) && ast.length) return renderInline(ast, astOpts || {});
  if (fallbackStr) {
    const clean = strip5etoolsTags(fallbackStr, astOpts?.lang || "zh");
    if (clean) return document.createTextNode(clean);
  }
  return null;
}

/**
 * @param {Array<Node | string | null | undefined>} nodes
 * @param {string} sep
 * @returns {DocumentFragment | null}
 */
function joinNodes(nodes, sep) {
  const frag = document.createDocumentFragment();
  let count = 0;
  for (const n of nodes) {
    if (!n) continue;
    if (count) frag.append(sep);
    frag.append(n);
    count++;
  }
  return count ? frag : null;
}

// -------------------- 0. Shared Card Skeleton (`.bk-card`) --------------------
// Spell, item and option cards read alike: an emblem beside the name column and source badge,
// a ruled property strip, the prose body, then a hairline footer of references and the source line.

/**
 * @param {string} shape
 * @param {string} paths
 */
function cardEmblem(shape, paths) {
  const emblem = el("span", "bk-card-emblem");
  emblem.dataset.shape = shape;
  emblem.dataset.kind = "placeholder";
  emblem.setAttribute("aria-hidden", "true");
  emblem.innerHTML = svgIcon(paths);
  return emblem;
}

/**
 * Shows the entity's first image in the emblem; `frame` sizes it (`image` square, `portrait` tall).
 * @param {HTMLElement} emblem
 * @param {string[]} images
 * @param {string} name
 * @param {string} frame
 * @param {(() => void) | null | undefined} openImages
 * @param {UniLang} [lang]
 */
function mountEmblemImage(emblem, images, name, frame, openImages, lang = "zh") {
  emblem.dataset.frame = frame;
  mountArt(emblem, images[0], "image", name, img => {
    openImageLightbox(img, {alt: name, fallback: openImages});
  }, lang);
}

/**
 * @param {{type?: string; path?: string; url?: string} | null | undefined} clip
 * @param {UniLang} [lang]
 */
function createSoundClipButton(clip, lang = "zh") {
  if (!clip) return null;
  const clipUrl = mediaUrl(clip.type === "internal" ? "audio/" + clip.path : clip.url);
  if (!clipUrl) return null;
  const btn = el("button", "card-pronounce");
  btn.type = "button";
  btn.title = lang === "en" ? "Play pronunciation" : "播放读音";
  btn.setAttribute("aria-label", btn.title);
  btn.append(icon("volume", {size: 13}));
  /** @type {HTMLAudioElement | undefined} */
  let audio;
  btn.onclick = () => {
    audio ||= new Audio(clipUrl);
    audio.currentTime = 0;
    audio.play().catch(() => {});
  };
  return btn;
}

/** @param {string} text */
function cardTag(text) {
  return el("span", "bk-card-tag", text);
}

/**
 * @param {ResolvedTextSide} side
 * @param {{nameExtras?: Array<Node | string>; typeNodes?: Array<Node | string>}} [opts]
 */
function cardNameColumn(side, {nameExtras = [], typeNodes = []} = {}) {
  const col = el("div", "bk-card-name");
  const row = el("div", "bk-card-name-row");
  row.append(el("span", "ve-stats__h-name", side.primary.name || ""), ...nameExtras);
  col.append(row);
  if (side.secondary?.name && side.secondary.name !== side.primary.name) {
    col.append(el("span", "ve-stats__eh-name", side.secondary.name));
  }
  if (typeNodes.length) {
    const type = el("div", "bk-card-type");
    type.append(...typeNodes);
    col.append(type);
  }
  return col;
}

/**
 * @param {HTMLTableSectionElement} tbody
 * @param {HTMLElement} emblem
 * @param {HTMLElement} nameCol
 * @param {HTMLElement} badge
 */
function appendCardHead(tbody, emblem, nameCol, badge) {
  const th = el("th", "ve-stats__th-name");
  th.colSpan = 6;
  const head = el("div", "bk-card-head");
  head.append(emblem, nameCol, badge);
  th.append(head);
  tbody.insertRow().append(th);
}

/**
 * Width in Latin-glyph units; CJK and full-width glyphs count double.
 * @param {string} text
 */
function visualWidth(text) {
  let width = 0;
  for (const ch of text) width += (ch.codePointAt(0) ?? 0) > 0x2e7f ? 2 : 1;
  return width;
}

/**
 * Measures a property cell's visual weight on a 4-unit row (`1 | 2 | 3 | 4`),
 * scoring 15px primary values separately from 12px `.bk-card-note` sub-notes.
 * @param {Node | string} value
 * @returns {1 | 2 | 3 | 4}
 */
function measureCellWeight(value) {
  if (typeof value === "string") {
    const w = visualWidth(value);
    return w > 44 ? 4 : w > 20 ? 2 : 1;
  }
  let mainText = "";
  let maxNoteWidth = 0;
  /** @param {Node} node */
  const walk = node => {
    const isNote = /** @type {{classList?: {contains?: (c: string) => boolean}}} */ (node).classList?.contains?.("bk-card-note");
    if (isNote) {
      const nw = visualWidth(node.textContent || "");
      if (nw > maxNoteWidth) maxNoteWidth = nw;
      return;
    }
    const children = node.childNodes;
    if (children && children.length) {
      for (const child of children) walk(child);
    } else if (node.nodeType === 3 || typeof node.textContent === "string") {
      mainText += node.textContent || "";
    }
  };
  walk(value);
  const mainW = visualWidth(mainText);
  /** @type {1 | 2 | 3 | 4} */
  const mainSpan = mainW > 44 ? 4 : mainW > 20 ? 2 : 1;
  /** @type {1 | 2 | 3 | 4} */
  const noteSpan = maxNoteWidth > 112 ? 3 : maxNoteWidth > 56 ? 2 : 1;
  return mainSpan >= noteSpan ? mainSpan : noteSpan;
}

/**
 * Packs cell weights (`1..4`) into 12-track column spans (`3 | 4 | 6 | 8 | 9 | 12`).
 * Single-row strips keep exact 4-track multiples; multi-row strips fill every row to 12 tracks.
 * @param {Array<1 | 2 | 3 | 4>} weights
 * @returns {Array<3 | 4 | 6 | 8 | 9 | 12>}
 */
function packCardPropRows(weights) {
  const n = weights.length;
  if (!n) return [];
  let total = 0;
  for (const w of weights) total += w;
  if (total <= 4) {
    return weights.map(w => /** @type {3 | 4 | 6 | 8 | 9 | 12} */ (w * 3));
  }
  /** @type {number[]} */
  const dpRows = new Array(n + 1).fill(Infinity);
  /** @type {number[]} */
  const dpCost = new Array(n + 1).fill(Infinity);
  /** @type {number[]} */
  const nextBreak = new Array(n).fill(n);
  dpRows[n] = 0;
  dpCost[n] = 0;
  for (let i = n - 1; i >= 0; i--) {
    const limit = Math.min(n, i + 4);
    for (let j = limit; j >= i + 1; j--) {
      let sum = 0;
      for (let k = i; k < j; k++) sum += weights[k];
      if (sum > 4) continue;
      const singleShortPenalty = j - i === 1 && weights[i] === 1 ? 6 : 0;
      const rows = 1 + dpRows[j];
      const cost = (4 - sum) * (4 - sum) + singleShortPenalty + dpCost[j];
      if (rows < dpRows[i] || (rows === dpRows[i] && cost < dpCost[i])) {
        dpRows[i] = rows;
        dpCost[i] = cost;
        nextBreak[i] = j;
      }
    }
  }
  /** @type {Array<3 | 4 | 6 | 8 | 9 | 12>} */
  const out = [];
  for (let i = 0; i < n; i = nextBreak[i]) {
    const j = nextBreak[i];
    let sum = 0;
    for (let k = i; k < j; k++) sum += weights[k];
    const scale = 12 / sum;
    for (let k = i; k < j; k++) {
      out.push(/** @type {3 | 4 | 6 | 8 | 9 | 12} */ (weights[k] * scale));
    }
  }
  return out;
}

/**
 * Property strip on a 12-track LCM grid. Cells without an explicit `span` widen with their text,
 * and multi-row strips pack every row to full width with no orphan holes.
 * @param {HTMLTableSectionElement} tbody
 * @param {{label: string, value: Node|string, span?: 1|2|3|"full", stat?: string}[]} cells
 */
function appendCardProps(tbody, cells) {
  if (!cells.length) return;
  const tr = tbody.insertRow();
  tr.className = "bk-card-props-tr";
  const td = tr.insertCell();
  td.colSpan = 6;
  const info = el("div", "bk-card-info");
  const grid = el("div", "bk-card-cells");
  /** @type {Array<1 | 2 | 3 | 4>} */
  const weights = cells.map(({value, span}) => (span === "full" ? 4 : span ?? measureCellWeight(value)));
  const colsList = packCardPropRows(weights);
  cells.forEach(({label, value, stat}, idx) => {
    const cell = el("div", "bk-card-cell");
    const w = weights[idx];
    if (w !== 1) cell.dataset.span = w === 4 ? "full" : String(w);
    cell.dataset.cols = String(colsList[idx]);
    if (stat) cell.dataset.stat = stat;
    cell.append(el("small", "bk-card-label", label), value);
    grid.append(cell);
  });
  info.append(grid);
  td.append(info);
}

/**
 * Appends the prose row only when it carries content, so a stat-only entry leaves no blank band.
 * @param {HTMLTableSectionElement} tbody
 * @param {HTMLTableCellElement} td
 */
function appendCardBody(tbody, td) {
  if (!td.childNodes.length) return;
  td.colSpan = 6;
  tbody.insertRow().append(td);
}

/**
 * @param {string} label
 * @param {...(Node | string)} valueNodes
 */
function cardFootRow(label, ...valueNodes) {
  const row = el("div", "bk-card-foot-row");
  const value = el("span", "bk-card-foot-value");
  value.append(...valueNodes);
  row.append(el("span", "bk-card-foot-label", label), value);
  return row;
}

/**
 * @param {HTMLTableSectionElement} tbody
 * @param {HTMLElement[]} rows
 * @param {string} sourceText
 */
function appendCardFoot(tbody, rows, sourceText) {
  const td = tbody.insertRow().insertCell();
  td.colSpan = 6;
  const foot = el("div", "bk-card-foot");
  foot.append(...rows, el("div", "bk-card-source", sourceText));
  td.append(foot);
}

// -------------------- 1. Spell Card (`.bk-card.bk-spell`) --------------------
/**
 * @param {SpellCastingTimeEntry[] | undefined} times
 * @param {UniLang} lang
 * @param {VocabulariesData | null} [vocabs]
 * @param {{fields?: Array<{condition?: InlineAst; note?: InlineAst} | null> | null; fallbackFields?: Array<{condition?: InlineAst; note?: InlineAst} | null> | null; astOpts?: AstRenderOptions | null}} [opts]
 * @returns {Node | string}
 */
function formatCastingTime(times, lang, vocabs = null, {fields = null, fallbackFields = null, astOpts = null} = {}) {
  if (!Array.isArray(times) || !times.length) return "—";
  const unitMap = vocabs?.castingTimeUnits || {};
  const opts = astOpts || {lang};
  const sep = lang === "en" ? " or " : " 或 ";
  const items = times.map((t, idx) => {
    const unitRaw = String(t.unit || "");
    const uVoc = vocabEntry(unitMap, unitRaw);
    const omitNum = Boolean(uVoc?.noNumber) && (t.number == null || t.number === 0 || unitRaw.toLowerCase() === "special" || unitRaw.toLowerCase() === "none");
    let u;
    if (omitNum) {
      u = uVoc ? (lang === "en" ? uVoc.en || unitRaw : uVoc.zh || uVoc.en || unitRaw) : unitRaw;
    } else {
      const n = t.number ?? 1;
      if (lang === "en") {
        const enLbl = uVoc ? (n > 1 ? uVoc.enPlural || `${uVoc.en}s` : uVoc.en) : `${unitRaw}${n > 1 ? "s" : ""}`;
        u = `${n} ${enLbl}`;
      } else {
        u = `${n} ${uVoc?.zh || uVoc?.en || unitRaw}`;
      }
    }
    const fSlot = Array.isArray(fields) ? fields[idx] : null;
    const fbSlot = Array.isArray(fallbackFields) ? fallbackFields[idx] : null;
    const condAst = pickInlineAst(fSlot?.condition, fbSlot?.condition);
    const noteAst = pickInlineAst(fSlot?.note, fbSlot?.note);
    const condNode = renderFieldInline(condAst, t.condition, opts);
    const noteNode = renderFieldInline(noteAst, t.note, opts);
    const frag = document.createDocumentFragment();
    frag.append(u);
    if (noteNode) {
      frag.append(lang === "en" ? " (" : "（", noteNode, lang === "en" ? ")" : "）");
    }
    if (condNode) {
      if (times.length === 1) {
        const note = el("span", "bk-card-note");
        note.append(lang === "en" ? "(" : "（", condNode, lang === "en" ? ")" : "）");
        frag.append(note);
      } else {
        frag.append(lang === "en" ? " (" : "（", condNode, lang === "en" ? ")" : "）");
      }
    }
    return frag;
  });
  return joinNodes(items, sep) || "—";
}

/**
 * @param {SpellRangeSpec | null | undefined} r
 * @param {UniLang} lang
 * @param {VocabulariesData | null} [vocabs]
 * @returns {string}
 */
export function formatSpellRange(r, lang, vocabs = null) {
  if (!r || typeof r !== "object") return "—";
  const dist = r.distance || {};
  const shapeMap = vocabs?.rangeShapes || {};
  const distMap = vocabs?.rangeDistanceUnits || {};
  if (r.type === "special") return lang === "en" ? "Special" : "特殊";

  if (r.type && r.type !== "point") {
    const shVoc = vocabEntry(shapeMap, r.type);
    const shapeZh = shVoc?.zh || r.type;
    const shapeEn = shVoc?.en || r.type;
    if (dist.amount != null && dist.amount > 0) {
      const dVoc = dist.type === "self" ? vocabEntry(distMap, "feet") : vocabEntry(distMap, dist.type);
      const unitZh = dist.type === "self" ? dVoc?.zh || "尺" : dVoc?.zh || dist.type || "尺";
      const adjEn =
        dist.type === "self" || dist.type === "feet" || dist.type === "ft"
          ? "foot"
          : dVoc?.en || dist.type || "foot";
      return lang === "en" ? `Self (${dist.amount}-${adjEn} ${shapeEn})` : `自身（${dist.amount} ${unitZh}${shapeZh}）`;
    }
    return lang === "en" ? `Self (${shapeEn})` : `自身（${shapeZh}）`;
  }

  const fixedTypes = new Set(["self", "touch", "sight", "unlimited", "plane", "5 feet"]);
  if (dist.type && fixedTypes.has(dist.type)) {
    return vocabText(distMap, dist.type, lang, dist.type);
  }
  if (dist.amount != null) {
    const dVoc = vocabEntry(distMap, dist.type);
    if (lang === "en") {
      const unitEn = dVoc ? (dist.amount === 1 ? dVoc.en : dVoc.enPlural || dVoc.en) : dist.type;
      return `${dist.amount} ${unitEn}`;
    }
    return `${dist.amount} ${dVoc?.zh || dVoc?.en || dist.type}`;
  }
  return dist.type || "—";
}

/**
 * @param {SpellDurationEntry[] | undefined} durs
 * @param {boolean | undefined} conc
 * @param {UniLang} lang
 * @param {VocabulariesData | null} [vocabs]
 * @param {{fields?: Array<{condition?: InlineAst} | null> | null; fallbackFields?: Array<{condition?: InlineAst} | null> | null; astOpts?: AstRenderOptions | null}} [opts]
 * @returns {Node | string}
 */
function formatSpellDuration(durs, conc, lang, vocabs = null, {fields = null, fallbackFields = null, astOpts = null} = {}) {
  if (!Array.isArray(durs) || !durs.length) return "—";
  const unitMap = vocabs?.durationUnits || {};
  const opts = astOpts || {lang};
  const items = durs.map((d, idx) => {
    let baseText;
    if (d.type === "instant") baseText = lang === "en" ? "Instantaneous" : "立即";
    else if (d.type === "permanent") {
      const ends = Array.isArray(d.ends) ? d.ends : [];
      if (ends.includes("dispel") && ends.includes("trigger")) {
        baseText = lang === "en" ? "Until dispelled or triggered" : "直至被解除或触发";
      } else if (ends.includes("trigger")) {
        baseText = lang === "en" ? "Until triggered" : "直至触发";
      } else {
        baseText = lang === "en" ? "Until dispelled" : "直至被解除";
      }
    } else if (d.type === "special") baseText = lang === "en" ? "Special" : "特殊";
    else if (d.type === "timed" && d.duration) {
      const u = d.duration.type || "minute";
      if (u === "instant") {
        baseText = lang === "en" ? "Instantaneous" : "立即";
      } else {
        const amt = d.duration.amount ?? 1;
        const uVoc = vocabEntry(unitMap, u);
        const base =
          lang === "en"
            ? `${amt} ${uVoc ? (amt > 1 ? uVoc.enPlural || `${uVoc.en}s` : uVoc.en) : `${u}${amt > 1 ? "s" : ""}`}`
            : `${amt} ${uVoc?.zh || uVoc?.en || u}`;
        baseText = d.concentration || conc ? (lang === "en" ? `Concentration, up to ${base}` : `专注，至多 ${base}`) : base;
      }
    } else {
      baseText = d.type || "—";
    }
    const fSlot = Array.isArray(fields) ? fields[idx] : null;
    const fbSlot = Array.isArray(fallbackFields) ? fallbackFields[idx] : null;
    const condAst = pickInlineAst(fSlot?.condition, fbSlot?.condition);
    const condNode = renderFieldInline(condAst, d.condition, opts);
    if (!condNode) return document.createTextNode(baseText);
    const frag = document.createDocumentFragment();
    frag.append(baseText, lang === "en" ? " (" : "（", condNode, lang === "en" ? ")" : "）");
    return frag;
  });
  return joinNodes(items, " / ") || "—";
}

/** @type {Record<string, string>} */
const CORE_CLASS_ZH = {
  artificer: "奇械师",
  barbarian: "野蛮人",
  bard: "吟游诗人",
  cleric: "牧师",
  druid: "德鲁伊",
  fighter: "战士",
  monk: "武僧",
  paladin: "圣武士",
  ranger: "游侠",
  rogue: "游荡者",
  sorcerer: "术士",
  warlock: "魔契师",
  wizard: "法师",
};

const casterZhCollator = new Intl.Collator("zh-Hans-CN-u-co-pinyin", {numeric: true, sensitivity: "base"});
const casterEnCollator = new Intl.Collator("en", {numeric: true, sensitivity: "base"});

/** @param {string} s */
function slugifyKey(s) {
  return String(s || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/**
 * @param {string} srcCode
 * @param {string | null | undefined} oursSrc
 * @param {ManifestData | null | undefined} manifest
 */
function sourceAbvOf(srcCode, oursSrc, manifest) {
  return resolveSourceDisplay(srcCode, {oursSrc, sourcesMap: manifest?.sources})?.abv || oursSrc || srcCode;
}

/**
 * @param {EntityRecord} entity
 * @param {{manifest?: ManifestData | null; classesLookup?: ClassesLookup | null; scopeState?: UniScopeContext | null; lang?: UniLang}} [opts]
 */
export function resolveSpellCasters(entity, {manifest, classesLookup = null, scopeState = null, lang = "zh"} = {}) {
  const lookup = classesLookup || getClassesLookupSync();
  const gb = entity?.meta?.grantedBy || {};
  const sourcesMap = manifest?.sources || {};
  const edPref = scopeState?.edition || "";
  /** @param {string} a @param {string} b */
  const cmpStr = (a, b) => (lang === "en" ? casterEnCollator : casterZhCollator).compare(a, b);

  // 1. Main classes (prefer canonical `meta.refs.grantedBy.class`; `gb.class` only for uncompiled/synthetic entities)
  /** @type {Array<{id: string; cNameLow: string; cSrc: string; official: boolean; isExt: boolean; ed: string; inScope: boolean; label: string; linkable: boolean}>} */
  const rawClasses = [];
  /**
   * @param {{id: string; cNameLow: string; cSrc: string; dispName: string; oursSrc: string | null; ed?: string; linkable: boolean}} opts
   */
  const pushClass = ({id, cNameLow, cSrc, dispName, oursSrc, ed, linkable}) => {
    const cSrcLow = cSrc.toLowerCase();
    const official = !cSrc || Boolean(sourcesMap[cSrc]?.official);
    const inScope = !cSrc || !scopeState || sourceInScope(cSrc, [cSrc], "classes", scopeState, sourcesMap, oursSrc);
    const abv = cSrc ? sourceAbvOf(cSrc, oursSrc, manifest) : "";
    rawClasses.push({
      id,
      cNameLow,
      cSrc,
      official,
      isExt: !official,
      ed: ed || (cSrcLow === "xphb" || cSrcLow === "efa" ? "24" : "14"),
      inScope,
      label: abv ? `${dispName} (${abv})` : dispName,
      linkable,
    });
  };
  const gbRefCls = entity?.meta?.refs?.grantedBy?.class;
  if (Array.isArray(gbRefCls) && lookup) {
    for (const cid of gbRefCls) {
      const clsRec = typeof cid === "string" ? lookup.byClass.get(cid) : undefined;
      if (!clsRec) continue;
      const cNameLow = (clsRec.en || clsRec.slug).toLowerCase();
      pushClass({
        id: clsRec.id,
        cNameLow,
        cSrc: clsRec.s,
        dispName: lang === "en" ? clsRec.en || clsRec.zh || clsRec.slug : clsRec.zh || CORE_CLASS_ZH[cNameLow] || clsRec.en || clsRec.slug,
        oursSrc: clsRec.oursSrc || null,
        ed: clsRec.ed,
        linkable: true,
      });
    }
  } else if (Array.isArray(gbRefCls)) {
    for (const cid of gbRefCls) {
      if (typeof cid !== "string") continue;
      const parts = cid.split(":");
      if (parts.length !== 3 || parts[0] !== "class") continue;
      const cSrc = Object.keys(sourcesMap).find(k => k.toLowerCase() === parts[1]) || parts[1].toUpperCase();
      const cNameLow = parts[2].replace(/-/g, " ");
      pushClass({
        id: cid,
        cNameLow,
        cSrc,
        dispName: lang === "en" ? parts[2] : CORE_CLASS_ZH[cNameLow] || parts[2],
        oursSrc: null,
        linkable: true,
      });
    }
  } else {
    for (const [cSrc, cMap] of Object.entries(gb.class || {})) {
      if (!cMap || typeof cMap !== "object") continue;
      const cSrcLow = cSrc.toLowerCase();
      for (const cName of Object.keys(cMap)) {
        const cNameLow = cName.toLowerCase();
        const slug = slugifyKey(cName);
        const id = cSrcLow && slug ? `class:${cSrcLow}:${slug}` : "";
        pushClass({
          id,
          cNameLow,
          cSrc,
          dispName: lang === "en" ? cName : CORE_CLASS_ZH[cNameLow] || cName,
          oursSrc: null,
          linkable: Boolean(id),
        });
      }
    }
  }

  let pickedClasses = rawClasses.some(x => x.inScope) ? rawClasses.filter(x => x.inScope) : rawClasses;
  if (edPref === "24" || edPref === "14") {
    /** @type {Map<string, typeof rawClasses>} */
    const byOfficialName = new Map();
    for (const item of pickedClasses) {
      if (!item.official) continue;
      const arr = byOfficialName.get(item.cNameLow) || [];
      arr.push(item);
      byOfficialName.set(item.cNameLow, arr);
    }
    const dropIds = new Set();
    for (const group of byOfficialName.values()) {
      if (group.some(x => x.ed === edPref)) {
        for (const x of group) {
          if (x.ed !== edPref) dropIds.add(x);
        }
      }
    }
    if (dropIds.size) pickedClasses = pickedClasses.filter(x => !dropIds.has(x));
  }
  pickedClasses.sort((a, b) => Number(b.official) - Number(a.official) || cmpStr(a.label, b.label));

  // 2. Subclasses (prefer canonical `meta.refs.grantedBy.subclass`; `gb.subclass` only for uncompiled/synthetic entities)
  /** @type {Array<{id: string; clsId: string; dedupKey: string; isCoreSubSrc: boolean; clsEd: string; subEd: string; official: boolean; isExt: boolean; label: string}>} */
  const rawSubs = [];
  /**
   * @param {{id: string; clsId: string; cSrc: string; cNameLow: string; clsDisp: string; clsOursSrc: string | null; clsEd?: string; sSrc: string; sShortLow: string; subDisp: string; subOursSrc: string | null; subEd?: string; isArtificer?: boolean}} opts
   */
  const pushSub = ({id, clsId, cSrc, cNameLow, clsDisp, clsOursSrc, clsEd, sSrc, sShortLow, subDisp, subOursSrc, subEd, isArtificer = false}) => {
    const inScope =
      !scopeState ||
      (sourceInScope(cSrc, [cSrc], "classes", scopeState, sourcesMap, clsOursSrc) &&
        sourceInScope(sSrc, [sSrc], "classes", scopeState, sourcesMap, subOursSrc));
    if (!inScope) return;
    const cSrcLow = cSrc.toLowerCase();
    const sSrcLow = sSrc.toLowerCase();
    const subAbv = sourceAbvOf(sSrc, subOursSrc, manifest);
    const official = Boolean(sourcesMap[sSrc]?.official && sourcesMap[cSrc]?.official);
    const isCoreSubSrc = sSrcLow === "xphb" || sSrcLow === "phb" || (isArtificer && (sSrcLow === "tce" || sSrcLow === "efa"));
    rawSubs.push({
      id,
      clsId,
      dedupKey: `${cNameLow}|${sShortLow}|${isCoreSubSrc ? "core" : sSrcLow}`,
      isCoreSubSrc,
      clsEd: clsEd || (cSrcLow === "xphb" || cSrcLow === "efa" ? "24" : "14"),
      subEd: subEd || (sSrcLow === "xphb" || sSrcLow === "efa" ? "24" : "14"),
      official,
      isExt: !official,
      label: subAbv ? `${clsDisp} · ${subDisp} (${subAbv})` : `${clsDisp} · ${subDisp}`,
    });
  };
  const gbRefSubs = entity?.meta?.refs?.grantedBy?.subclass;
  if (Array.isArray(gbRefSubs) && lookup) {
    for (const sid of gbRefSubs) {
      const hit = typeof sid === "string" ? lookup.bySub.get(sid) : undefined;
      if (!hit) continue;
      const {cls: clsRec, sub: subRec} = hit;
      const cNameLow = (clsRec.en || clsRec.slug || "").toLowerCase();
      pushSub({
        id: subRec.id || "",
        clsId: clsRec.id || `class:${clsRec.s.toLowerCase()}:${clsRec.slug || slugifyKey(cNameLow)}`,
        cSrc: clsRec.s,
        cNameLow: cNameLow || clsRec.slug,
        clsDisp: lang === "en" ? clsRec.en || clsRec.zh || clsRec.slug : clsRec.zh || CORE_CLASS_ZH[cNameLow] || clsRec.en || clsRec.slug,
        clsOursSrc: clsRec.oursSrc || null,
        clsEd: clsRec.ed,
        sSrc: subRec.s,
        sShortLow: String(subRec.short || subRec.en || subRec.zh || "").toLowerCase(),
        subDisp: lang === "en" ? subRec.en || subRec.zh || subRec.short : subRec.zh || subRec.en || subRec.short,
        subOursSrc: subRec.oursSrc || null,
        subEd: subRec.ed,
        isArtificer: clsRec.slug === "artificer",
      });
    }
  } else if (Array.isArray(gbRefSubs)) {
    for (const sid of gbRefSubs) {
      if (typeof sid !== "string") continue;
      const parts = sid.split(":");
      if (parts.length !== 5 || parts[0] !== "subclass") continue;
      const [, sSrcSlug, cSlug, cSrcSlug, sSlug] = parts;
      const cSrc = Object.keys(sourcesMap).find(k => k.toLowerCase() === cSrcSlug) || cSrcSlug.toUpperCase();
      const sSrc = Object.keys(sourcesMap).find(k => k.toLowerCase() === sSrcSlug) || sSrcSlug.toUpperCase();
      const cNameLow = cSlug.replace(/-/g, " ");
      pushSub({
        id: sid,
        clsId: `class:${cSrcSlug}:${cSlug}`,
        cSrc,
        cNameLow,
        clsDisp: lang === "en" ? cSlug : CORE_CLASS_ZH[cNameLow] || cSlug,
        clsOursSrc: null,
        sSrc,
        sShortLow: sSlug,
        subDisp: sSlug.replace(/-/g, " "),
        subOursSrc: null,
        isArtificer: cSlug === "artificer",
      });
    }
  } else {
    for (const [cSrc, cMap] of Object.entries(gb.subclass || {})) {
      if (!cMap || typeof cMap !== "object") continue;
      for (const [cName, sMap] of Object.entries(cMap)) {
        if (!sMap || typeof sMap !== "object") continue;
        const cNameLow = cName.toLowerCase();
        for (const [sSrc, subs] of Object.entries(sMap)) {
          if (!subs || typeof subs !== "object") continue;
          for (const [sKey, sInfo] of Object.entries(subs)) {
            const sName = typeof sInfo === "object" && sInfo?.name ? sInfo.name : "";
            pushSub({
              id: "",
              clsId: `class:${cSrc.toLowerCase()}:${slugifyKey(cName)}`,
              cSrc,
              cNameLow,
              clsDisp: lang === "en" ? cName : CORE_CLASS_ZH[cNameLow] || cName,
              clsOursSrc: null,
              sSrc,
              sShortLow: sKey.toLowerCase(),
              subDisp: sName || sKey,
              subOursSrc: null,
            });
          }
        }
      }
    }
  }

  /** @type {Map<string, typeof rawSubs>} */
  const subBuckets = new Map();
  for (const item of rawSubs) {
    const arr = subBuckets.get(item.dedupKey) || [];
    arr.push(item);
    subBuckets.set(item.dedupKey, arr);
  }
  /** @type {typeof rawSubs} */
  const pickedSubs = [];
  for (const group of subBuckets.values()) {
    if (group.length === 1) {
      pickedSubs.push(group[0]);
      continue;
    }
    const isCore = group[0].isCoreSubSrc;
    if (!isCore) {
      const wantEd = edPref || "24";
      pickedSubs.push(group.find(x => x.clsEd === wantEd) || group[0]);
    } else if (edPref === "24" || edPref === "14") {
      const match = group.find(x => x.subEd === edPref) || group.find(x => x.clsEd === edPref) || group[0];
      pickedSubs.push(match);
    } else {
      const seenId = new Set();
      for (const item of group) {
        const k = item.id || item.label;
        if (seenId.has(k)) continue;
        seenId.add(k);
        pickedSubs.push(item);
      }
    }
  }
  pickedSubs.sort((a, b) => Number(b.official) - Number(a.official) || cmpStr(a.label, b.label));

  return {classes: pickedClasses, subclasses: pickedSubs};
}

/** @type {Record<string, string>} */
const PACT_LABELS_ZH = {
  blade: "刃之魔契",
  chain: "链之魔契",
  tome: "书之魔契",
  talisman: "符之魔契",
};

/** @type {Record<string, [string, string]>} */
const GRANTED_EXTRA_LABELS = {
  feat: ["专长授予", "Feats"],
  race: ["种族授予", "Species"],
  background: ["背景授予", "Backgrounds"],
  optionalfeature: ["职业选项授予", "Optional Features"],
  classVariant: ["职业变体", "Class Variants"],
  reward: ["恩惠与奖励", "Rewards"],
};

/**
 * @param {Partial<ResolvedRefMeta> | null | undefined} ref
 * @param {UniLang} lang
 * @param {ManifestData | null | undefined} manifest
 * @param {boolean} [showSource]
 * @returns {Node}
 */
function makeResolvedLink(ref, lang, manifest, showSource = false) {
  if (!ref) return document.createTextNode("");
  const name = lang === "en" ? ref.en || ref.zh || ref.raw || ref.id || "" : ref.zh || ref.en || ref.raw || ref.id || "";
  const srcAbv = showSource && ref.source ? ` (${manifest?.sources?.[ref.source]?.abv || ref.source})` : "";
  const label = `${name}${srcAbv}`;
  if (!ref.id) return document.createTextNode(label);
  const a = el("a", "", label);
  a.href = refHref(ref.domain || "variant-rules", ref.kind || "", ref.id);
  a.dataset.entityId = ref.id;
  if (ref.page) a.dataset.hoverPage = ref.page;
  return a;
}

/**
 * @param {EntityRecord} entity
 * @param {ManifestData | null | undefined} manifest
 * @param {UniLang} lang
 * @returns {HTMLElement[]}
 */
function reprintFootRows(entity, manifest, lang) {
  const rm = entity?.resolvedMeta;
  const sep = lang === "en" ? ", " : "、";
  /** @type {HTMLElement[]} */
  const rows = [];
  /** @type {Array<[ResolvedRefMeta[] | undefined, string, string]>} */
  const reprintPairs = [
    [rm?.reprints, "重印自：", "Reprints: "],
    [rm?.reprintedBy, "新版重印：", "Reprinted in: "],
  ];
  for (const [refs, zhLabel, enLabel] of reprintPairs) {
    if (!refs?.length) continue;
    /** @type {Array<Node | string>} */
    const nodes = [];
    refs.forEach((r, idx) => {
      if (idx) nodes.push(sep);
      nodes.push(makeResolvedLink(r, lang, manifest, true));
    });
    rows.push(cardFootRow(lang === "en" ? enLabel : zhLabel, ...nodes));
  }
  return rows;
}

/**
 * @param {Record<string, VocabEntry> | null | undefined} map
 * @param {unknown} rawCode
 * @returns {VocabEntry | null}
 */
function lookupVocab(map, rawCode) {
  if (!map || !rawCode) return null;
  const raw = String(rawCode).trim();
  if (!raw) return null;
  const base = raw.split("|")[0];
  return (
    map[raw] ||
    map[base] ||
    map[`${base}|XPHB`] ||
    map[`${base}|PHB`] ||
    map[raw.toLowerCase()] ||
    map[base.toLowerCase()] ||
    null
  );
}

/**
 * @param {Record<string, any> | null | undefined} rule
 * @param {VocabulariesData} vocabs
 * @param {UniLang} lang
 * @param {{variantItemRefs?: Record<string, ResolvedRefMeta> | null; manifest?: ManifestData | null}} [opts]
 * @returns {DocumentFragment | null}
 */
function formatVariantFilterEntry(rule, vocabs, lang, {variantItemRefs = null, manifest = null} = {}) {
  if (!rule || typeof rule !== "object") return null;
  /** @type {Node[]} */
  const nodes = [];
  /** @param {string | null | undefined} s */
  const pushTxt = s => {
    if (s) nodes.push(document.createTextNode(s));
  };
  if (rule.type) {
    const tc = String(rule.type).split("|")[0];
    const tv = lookupVocab(vocabs.itemTypes, rule.type);
    pushTxt(tv ? (lang === "en" ? tv.en || tv.zh : tv.zh || tv.en) : tc);
  }
  if (rule.weapon) pushTxt(lang === "en" ? "Any Weapon" : "任意武器");
  if (rule.armor) pushTxt(lang === "en" ? "Any Armor" : "任意护甲");
  if (rule.sword) pushTxt(lang === "en" ? "Sword" : "剑类武器");
  if (rule.bow) pushTxt(lang === "en" ? "Bow" : "弓类武器");
  if (rule.axe) pushTxt(lang === "en" ? "Axe" : "斧类武器");
  if (rule.crossbow) pushTxt(lang === "en" ? "Crossbow" : "弩类武器");
  if (rule.net) pushTxt(lang === "en" ? "Net" : "捕网");
  if (rule.weaponCategory) {
    const wcLbl = vocabText(vocabs.weaponCategories, rule.weaponCategory, lang, rule.weaponCategory);
    pushTxt(lang === "en" ? `${wcLbl} Weapon` : `${wcLbl}武器`);
  }
  if (rule.property) {
    const pc = String(rule.property).split("|")[0];
    const pv = lookupVocab(vocabs.itemProperties, rule.property);
    pushTxt((lang === "en" ? "Property: " : "词条：") + (pv ? (lang === "en" ? pv.en || pv.zh : pv.zh || pv.en) : pc));
  }
  if (rule.dmgType) {
    const dv = vocabs.damageTypes?.[String(rule.dmgType).toLowerCase()];
    pushTxt((lang === "en" ? "Damage: " : "伤害：") + (dv ? (lang === "en" ? dv.en : dv.zh) : rule.dmgType));
  }
  if (rule.name) {
    const nm = String(rule.name).trim();
    const rkWithSrc = rule.source ? `${nm}|${rule.source}`.toLowerCase() : "";
    const hit = (rkWithSrc && variantItemRefs?.[rkWithSrc]) || variantItemRefs?.[nm.toLowerCase()] || null;
    if (hit) nodes.push(makeResolvedLink(hit, lang, manifest, false));
    else pushTxt(nm);
  }
  /**
   * Formats nested fallback rule values without stringifying objects to `[object Object]`.
   * @param {unknown} val
   * @returns {string}
   */
  const formatFallbackValue = val => {
    if (Array.isArray(val)) {
      return val.map(item => formatFallbackValue(item)).filter(Boolean).join(", ");
    }
    if (val && typeof val === "object") {
      return Object.entries(val)
        .filter(([, pv]) => pv !== false && pv != null)
        .map(([pk, pv]) => (pv === true ? pk : `${pk}: ${formatFallbackValue(pv)}`))
        .filter(Boolean)
        .join(", ");
    }
    return String(val);
  };
  if (!nodes.length) {
    for (const [k, v] of Object.entries(rule)) {
      if (k === "source") continue;
      if (k === "customProperties" && v && typeof v === "object" && !Array.isArray(v)) {
        const formatted = formatFallbackValue(v);
        if (formatted) pushTxt(formatted);
      } else if (v === true) {
        pushTxt(k);
      } else if (v != null && v !== false) {
        const formatted = formatFallbackValue(v);
        if (formatted) pushTxt(`${k}: ${formatted}`);
      }
    }
  }
  if (!nodes.length) return null;
  const frag = document.createDocumentFragment();
  nodes.forEach((n, idx) => {
    if (idx) frag.append(" + ");
    frag.append(n);
  });
  return frag;
}

/**
 * @param {EntityRecord} entity
 * @param {CardRenderOptions} [opts]
 * @returns {CardRenderResult}
 */
export function renderSpellCard(entity, opts = {}) {
  const {manifest, preferredLang = "zh", overrideLang = null, zhVariant = null, preview = false} = opts;
  const side = resolveTextSide(entity, preferredLang, overrideLang, zhVariant);
  const lang = side.lang;
  const st = entity.stats || {};
  const vocabs = manifest?.vocabularies || {};
  const schoolCode = String(st.school || "");
  const schoolVoc = vocabs.spellSchools?.[schoolCode] || {
    zh: schoolCode,
    en: schoolCode.replace(/^./, c => c.toUpperCase()),
  };
  const schoolName = (lang === "en" ? schoolVoc.en : schoolVoc.zh) || schoolCode;
  const lvl = st.level ?? 0;

  const tbl = el("table", "bk-card bk-spell");
  const tbody = tbl.createTBody();

  // Header row
  const astOpts = {lang, preview, isSpell: true, copySectionLinks: Boolean(opts.copySectionLinks)};
  const pFields = side.primary.fields || null;
  const sFields = side.secondary?.fields || null;
  const typeText = el(
    "span",
    "",
    lang === "en"
      ? lvl === 0
        ? `${schoolName} Cantrip`
        : `Level ${lvl} ${schoolName}`
      : lvl === 0
      ? `${schoolName} 戏法`
      : `${lvl}环 ${schoolName}`
  );
  if (Array.isArray(st.subschools) && st.subschools.length) {
    const subNodes = st.subschools.map((/** @type {string} */ sub, /** @type {number} */ i) =>
      renderFieldInline(pickInlineAst(pFields?.subschools?.[i], sFields?.subschools?.[i]), sub, astOpts)
    );
    const subJoined = joinNodes(subNodes, lang === "en" ? ", " : "、");
    if (subJoined) typeText.append(lang === "en" ? " (" : "（", subJoined, lang === "en" ? ")" : "）");
  }
  /** @type {Array<Node | string>} */
  const typeNodes = [typeText];
  if (st.ritual) typeNodes.push(cardTag(lang === "en" ? "Ritual" : "仪式"));
  if (st.concentration) typeNodes.push(cardTag(lang === "en" ? "Concentration" : "专注"));
  const schoolSigils = /** @type {Record<string, string>} */ (SPELL_SCHOOL_SIGILS);
  appendCardHead(
    tbody,
    cardEmblem("round", schoolSigils[schoolCode] || ITEM_ICONS.generic),
    cardNameColumn(side, {typeNodes}),
    sourceBadge(entity, manifest, lang)
  );

  // 4-cell properties grid
  const compParts = [];
  if (st.components?.vocal) compParts.push(lang === "en" ? "V" : "言语");
  if (st.components?.somatic) compParts.push(lang === "en" ? "S" : "姿势");
  if (st.components?.material) compParts.push(lang === "en" ? "M" : "材料");
  if (st.components?.royalty) compParts.push(lang === "en" ? "R" : "皇权");
  const compNode = document.createDocumentFragment();
  compNode.append(compParts.join(lang === "en" ? ", " : "、") || "—");
  if (side.primary.materialText?.length) {
    const note = el("span", "bk-card-note");
    note.append(lang === "en" ? "(" : "（", renderInline(side.primary.materialText, {lang}), lang === "en" ? ")" : "）");
    compNode.append(note);
  }

  appendCardProps(tbody, [
    {
      label: lang === "en" ? "Casting Time" : "施法时间",
      value: formatCastingTime(st.castingTime, lang, vocabs, {
        fields: pFields?.castingTime,
        fallbackFields: sFields?.castingTime,
        astOpts,
      }),
      stat: "stats:castingTime",
    },
    {label: lang === "en" ? "Range" : "射程", value: formatSpellRange(st.range, lang, vocabs), span: 1, stat: "stats:range"},
    {label: lang === "en" ? "Components" : "法术成分", value: compNode, stat: "stats:components"},
    {
      label: lang === "en" ? "Duration" : "持续时间",
      value: formatSpellDuration(st.duration, st.concentration, lang, vocabs, {
        fields: pFields?.duration,
        fallbackFields: sFields?.duration,
        astOpts,
      }),
      span: st.duration?.some(d => Boolean(d?.condition)) ? undefined : 1,
      stat: "stats:duration",
    },
  ]);

  // Body AST
  const bodyTd = el("td");
  bodyTd.append(renderAstBlocks(side.primary.entries, astOpts));
  if (side.primary.higherLevel?.length) {
    bodyTd.append(renderAstBlocks(side.primary.higherLevel, astOpts));
  }
  appendCardBody(tbody, bodyTd);

  // GrantedBy Casters, Subclasses & Source Footer
  const {classes: casterClasses, subclasses: casterSubs} = resolveSpellCasters(entity, {
    manifest,
    classesLookup: opts.classesLookup,
    scopeState: opts.scopeState,
    lang,
  });
  const sep = lang === "en" ? ", " : "、";
  /**
   * @param {{id: string; isExt: boolean; label: string}} item
   * @param {string} kindTag
   */
  const makeLinkNode = (item, kindTag) => {
    if (!item.id) return document.createTextNode(item.label);
    const a = el("a", item.isExt ? "is-ext" : "", item.label);
    a.href = refHref("classes", kindTag, item.id);
    a.dataset.entityId = item.id;
    return a;
  };

  // Long link lists show `limit` entries; full cards expand the rest in place, previews state the total.
  /**
   * @template T
   * @param {T[]} items
   * @param {(item: T) => Node} makeNode
   * @param {number} limit
   * @param {string} previewMore
   * @param {string} expandMore
   * @returns {Array<Node | string>}
   */
  const linkList = (items, makeNode, limit, previewMore, expandMore) => {
    /** @type {Array<Node | string>} */
    const nodes = [];
    items.slice(0, limit).forEach((item, idx) => {
      if (idx) nodes.push(sep);
      nodes.push(makeNode(item));
    });
    const rest = items.slice(limit);
    if (!rest.length) return nodes;
    if (preview) {
      nodes.push(sep, el("span", "ve-muted", previewMore));
      return nodes;
    }
    const moreBtn = el("button", "bk-foot-more", expandMore);
    moreBtn.type = "button";
    moreBtn.onclick = () => {
      const frag = document.createDocumentFragment();
      rest.forEach(item => frag.append(sep, makeNode(item)));
      const first = /** @type {HTMLElement | null} */ (frag.querySelector("a"));
      const hadFocus = document.activeElement === moreBtn;
      resizeElement(/** @type {HTMLElement | null} */ (moreBtn.closest(".bk-card-foot-row")), () => moreBtn.replaceWith(frag));
      if (hadFocus) first?.focus({preventScroll: true});
    };
    nodes.push(" ", moreBtn);
    return nodes;
  };

  /** @type {HTMLElement[]} */
  const footRows = [];
  if (casterClasses.length) {
    const officialCount = casterClasses.filter(c => c.official).length;
    const clsLimit = Math.max(officialCount, preview ? 6 : 10);
    const clsRest = casterClasses.length - clsLimit;
    footRows.push(
      cardFootRow(
        lang === "en" ? "Classes:\u00a0" : "可用职业：",
        ...linkList(
          casterClasses,
          item => makeLinkNode(item, "class"),
          clsLimit,
          lang === "en" ? `+${clsRest} more` : `等共 ${casterClasses.length} 个职业`,
          lang === "en" ? `+${clsRest} more` : `＋其余 ${clsRest} 个职业`
        )
      )
    );
  }
  if (casterSubs.length) {
    const rest = casterSubs.length - (preview ? 6 : 8);
    footRows.push(
      cardFootRow(
        lang === "en" ? "Subclasses:\u00a0" : "可用子职：",
        ...linkList(
          casterSubs,
          item => makeLinkNode(item, "subclass"),
          preview ? 6 : 8,
          lang === "en" ? `+${rest} more` : `等共 ${casterSubs.length} 个子职`,
          lang === "en" ? `+${rest} more` : `＋其余 ${rest} 个子职`
        )
      )
    );
  }

  // Extra non-class spell sources (`feat`, `race`, `background`, `optionalfeature`, `classVariant`, `reward`)
  const extraGb = entity.resolvedMeta?.grantedByExtra;
  if (extraGb && typeof extraGb === "object") {
    for (const [gcat, items] of Object.entries(extraGb)) {
      if (!Array.isArray(items) || !items.length) continue;
      const lblPair = GRANTED_EXTRA_LABELS[gcat] || [gcat, gcat];
      const rest = items.length - (preview ? 4 : 6);
      footRows.push(
        cardFootRow(
          lang === "en" ? `${lblPair[1]}:\u00a0` : `${lblPair[0]}：`,
          ...linkList(
            items,
            item => makeResolvedLink(item, lang, manifest, true),
            preview ? 4 : 6,
            lang === "en" ? `+${rest} more` : `等共 ${items.length} 项`,
            lang === "en" ? `+${rest} more` : `＋其余 ${rest} 项`
          )
        )
      );
    }
  }

  footRows.push(...reprintFootRows(entity, manifest, lang));
  appendCardFoot(tbody, footRows, formatSourceFooter(entity, manifest, lang, side.lang === "zh" ? side.primary : null));

  if (!preview && opts.container) {
    bindCardActions(opts.container, tbl, entity, "spells");
  }
  formatCjkSpacingInDom(tbl, opts.cjkSpacing ?? uniStore.getState().cjkSpacing);
  return {table: tbl, side};
}

// -------------------- 2. Item Card (`.bk-card.bk-item`) --------------------
/**
 * @param {EntityRecord} entity
 * @param {CardRenderOptions} [opts]
 * @returns {CardRenderResult}
 */
export function renderItemCard(entity, opts = {}) {
  const {manifest, preferredLang = "zh", overrideLang = null, zhVariant = null, preview = false, openImages} = opts;
  const side = resolveTextSide(entity, preferredLang, overrideLang, zhVariant);
  const lang = side.lang;
  const st = entity.stats || {};
  const vocabs = manifest?.vocabularies || {};

  const rarity = String(st.rarity || "none");
  const rarCss = RARITY_CSS_KEY[rarity] || "none";
  const rarVoc = vocabs.rarities?.[rarity] || {zh: rarity, en: rarity};
  const rarLabel = (lang === "en" ? rarVoc.en : rarVoc.zh) || rarity;

  const tbl = el("table", "bk-card bk-item" + (preview ? " bk-item-preview" : ""));
  const tbody = tbl.createTBody();

  // Header
  const iconKey = itemIconKey(st);
  const emblem = cardEmblem("square", ITEM_ICONS[iconKey] || ITEM_ICONS.generic);
  emblem.dataset.icon = iconKey;
  const images = extractEntityImages(entity);
  if (images.length && !preview) mountEmblemImage(emblem, images, side.primary.name || "", "image", openImages, lang);

  const typeEntry = lookupVocab(vocabs.itemTypes, st.typeCode);
  const typeText = typeEntry
    ? lang === "en"
      ? typeEntry.en
      : typeEntry.zh
    : st.wondrous
    ? lang === "en"
      ? "Wondrous Item"
      : "奇物"
    : entity.kind === "magic-variant"
    ? lang === "en"
      ? "Generic Variant"
      : "通用魔法变体"
    : "";
  /** @type {Array<Node | string>} */
  const typeNodes = [];
  if (st.weapon?.category) typeNodes.push(cardTag(vocabText(vocabs.weaponCategories, st.weapon.category, lang, st.weapon.category)));
  if (st.weapon?.firearm) typeNodes.push(cardTag(lang === "en" ? "Firearm" : "火器"));
  if (typeText) typeNodes.push(typeText);
  if (rarCss !== "none" && rarLabel) {
    const rBadge = cardTag(rarLabel);
    rBadge.dataset.bkRarity = rarCss;
    typeNodes.push(rBadge);
  }
  if (st.tier) typeNodes.push(cardTag(vocabText(vocabs.itemTiers, st.tier, lang, st.tier)));
  const itemAstOpts = {lang, preview};
  const itemFields = side.primary.fields || null;
  const itemFallbackFields = side.secondary?.fields || null;
  if (st.reqAttune) {
    const attTag = cardTag(lang === "en" ? "Requires attunement" : "需同调");
    if (st.reqAttune.t === "by") {
      const attAst = pickInlineAst(itemFields?.reqAttune, itemFallbackFields?.reqAttune);
      const attNode = renderFieldInline(attAst, st.reqAttune.requirement, itemAstOpts);
      if (attNode) attTag.append(lang === "en" ? " " : "：", attNode);
    }
    typeNodes.push(attTag);
  }
  if (entity.resolvedMeta?.baseItem || st.baseItem) {
    const base = el("span", "bk-card-type-note", lang === "en" ? "Base:\u00a0" : "基础物品：");
    base.append(entity.resolvedMeta?.baseItem ? makeResolvedLink(entity.resolvedMeta.baseItem, lang, manifest, false) : String(st.baseItem).split("|")[0]);
    typeNodes.push(base);
  }
  appendCardHead(tbody, emblem, cardNameColumn(side, {typeNodes}), sourceBadge(entity, manifest, lang));

  // Properties cells (`价值 / 重量`, `伤害 / 护甲等级`, `物品属性`)
  /** @type {Array<{label: string; value: Node | string; span?: 1 | 2 | "full"; stat?: string}>} */
  const propCells = [];
  const valWeight = [
    formatValueCp(st.valueCp, lang),
    st.weightLb != null ? (lang === "en" ? `${st.weightLb} lb.` : `${st.weightLb} 磅`) : "",
  ].filter(Boolean);
  if (valWeight.length) {
    propCells.push({label: lang === "en" ? "Value / Weight" : "价值 / 重量", value: valWeight.join(" · "), stat: "stats:valueWeight"});
  }
  if (st.weapon?.dmg1 || st.armor?.ac != null) {
    const frag = document.createDocumentFragment();
    if (st.weapon?.dmg1) {
      const dtVoc = vocabs.damageTypes?.[String(st.weapon.dmgType || "")];
      const dtText = lang === "en" ? dtVoc?.en || st.weapon.dmgType || "" : dtVoc?.zh || st.weapon.dmgType || "";
      frag.append(makeRoller(st.weapon.dmg1, st.weapon.dmg1), dtText ? ` ${dtText}` : "");
      if (st.weapon.dmg2) {
        frag.append(" (", makeRoller(st.weapon.dmg2, st.weapon.dmg2), ")");
      }
    }
    if (st.armor?.ac != null) {
      if (st.weapon?.dmg1) frag.append(" · ");
      frag.append(`${st.armor.shield ? "+" : "AC "}${st.armor.ac}`);
    }
    const label = st.weapon?.dmg1
      ? st.armor?.ac != null
        ? lang === "en"
          ? "Damage / AC"
          : "伤害 / 护甲等级"
        : lang === "en"
        ? "Damage"
        : "伤害"
      : lang === "en"
      ? "Armor Class"
      : "护甲等级";
    propCells.push({label, value: frag, stat: st.weapon?.dmg1 ? "stats:weapon" : "stats:armor"});
  }
  /** @type {string[]} */
  const propList = [];
  for (const p of st.weapon?.properties || []) {
    const pCode = p.uid;
    const base = pCode.split("|")[0];
    const pVoc = lookupVocab(vocabs.itemProperties, pCode);
    propList.push((pVoc ? (lang === "en" ? pVoc.en || pVoc.zh : pVoc.zh || pVoc.en) : base) || base);
  }
  if (st.weapon?.range) propList.push(lang === "en" ? `Range ${st.weapon.range} ft.` : `射程 ${st.weapon.range} 尺`);
  if (st.weapon?.reload != null) propList.push(lang === "en" ? `Reload ${st.weapon.reload}` : `装填 ${st.weapon.reload}`);
  if (st.weapon?.ammunitionType) {
    const ammoRef = entity.resolvedMeta?.ammunitionType;
    const ammoLbl = ammoRef
      ? lang === "en"
        ? ammoRef.en || ammoRef.zh || String(st.weapon.ammunitionType).split("|")[0]
        : ammoRef.zh || ammoRef.en || String(st.weapon.ammunitionType).split("|")[0]
      : String(st.weapon.ammunitionType).split("|")[0];
    propList.push((lang === "en" ? "Ammo: " : "弹药：") + ammoLbl);
  }
  if (st.weapon?.age) propList.push((lang === "en" ? "Era: " : "时代：") + vocabText(vocabs.weaponAges, st.weapon.age, lang, st.weapon.age));
  for (const m of st.weapon?.mastery || []) {
    const mCode = m.uid;
    const base = mCode.split("|")[0];
    const mVoc = lookupVocab(vocabs.itemMasteries, mCode);
    propList.push((lang === "en" ? "Mastery: " : "精通：") + ((mVoc ? (lang === "en" ? mVoc.en || mVoc.zh : mVoc.zh || mVoc.en) : base) || base));
  }
  if (st.armor?.strength) propList.push(lang === "en" ? `Str ${st.armor.strength}` : `力量 ${st.armor.strength}`);
  if (st.armor?.stealthDisadvantage) propList.push(lang === "en" ? "Stealth Disadvantage" : "隐匿劣势");
  if (propList.length) {
    propCells.push({label: lang === "en" ? "Properties" : "物品属性", value: propList.join("、"), stat: st.weapon ? "stats:weapon" : "stats:armor"});
  }
  const variantItemRefs = entity.resolvedMeta?.variantItemRefs || null;
  if (entity.kind === "magic-variant" && Array.isArray(st.requires) && st.requires.length) {
    /** @type {DocumentFragment[]} */
    const reqNodes = [];
    for (const r of st.requires) {
      const node = formatVariantFilterEntry(r, vocabs, lang, {variantItemRefs, manifest});
      if (node) reqNodes.push(node);
    }
    if (reqNodes.length) {
      const reqFrag = document.createDocumentFragment();
      reqNodes.forEach((n, idx) => {
        if (idx) reqFrag.append(lang === "en" ? " or " : " 或 ");
        reqFrag.append(n);
      });
      propCells.push({label: lang === "en" ? "Applies To" : "适用底材", value: reqFrag, stat: "stats:requires"});
    }
  }
  if (entity.kind === "magic-variant" && st.excludes && typeof st.excludes === "object" && Object.keys(st.excludes).length) {
    const excNode = formatVariantFilterEntry(st.excludes, vocabs, lang, {variantItemRefs, manifest});
    if (excNode) propCells.push({label: lang === "en" ? "Excludes" : "排除底材", value: excNode, stat: "stats:excludes"});
  }

  appendCardProps(tbody, propCells);

  // Body AST
  const bTd = el("td");
  const astOpts = {lang, preview, copySectionLinks: Boolean(opts.copySectionLinks)};
  if (side.primary.entries?.length) bTd.append(renderAstBlocks(side.primary.entries, astOpts));
  if (side.primary.additionalEntries?.length) bTd.append(renderAstBlocks(side.primary.additionalEntries, astOpts));
  appendCardBody(tbody, bTd);

  // Footer
  /** @type {HTMLElement[]} */
  const footRows = [];
  if (Array.isArray(st.lootTables) && st.lootTables.length) {
    const ltRefs = entity.resolvedMeta?.lootTableRefs || {};
    /** @type {Array<Node | string>} */
    const ltNodes = [];
    st.lootTables.forEach((x, idx) => {
      if (idx) ltNodes.push(lang === "en" ? ", " : "、");
      const rawKey = String(x).trim().toLowerCase();
      const hit = ltRefs[rawKey] || null;
      if (hit && hit.domain === "tables") {
        ltNodes.push(makeResolvedLink(hit, lang, manifest, false));
      } else if (hit) {
        ltNodes.push(lang === "en" ? hit.en || hit.zh || String(x).split("|")[0] : hit.zh || hit.en || String(x).split("|")[0]);
      } else {
        const ltAst = pickInlineAst(itemFields?.lootTables?.[idx], itemFallbackFields?.lootTables?.[idx]);
        const ltNode = renderFieldInline(ltAst, String(x).split("|")[0], itemAstOpts);
        ltNodes.push(ltNode || String(x).split("|")[0]);
      }
    });
    footRows.push(cardFootRow(lang === "en" ? "Loot Tables:\u00a0" : "战利品表：", ...ltNodes));
  }
  footRows.push(...reprintFootRows(entity, manifest, lang));
  appendCardFoot(tbody, footRows, formatSourceFooter(entity, manifest, lang, side.lang === "zh" ? side.primary : null));

  if (!preview && opts.container) {
    bindCardActions(opts.container, tbl, entity, "items");
  }
  formatCjkSpacingInDom(tbl, opts.cjkSpacing ?? uniStore.getState().cjkSpacing);
  return {table: tbl, side};
}

// -------------------- 3. Monster Card (`.bk-mon`) --------------------
/**
 * @param {MonsterAcEntry[] | undefined} acList
 * @param {UniLang} lang
 * @param {{fields?: Array<{from?: Array<InlineAst | null>; condition?: InlineAst; special?: InlineAst} | null> | null; fallbackFields?: Array<{from?: Array<InlineAst | null>; condition?: InlineAst; special?: InlineAst} | null> | null; astOpts?: AstRenderOptions | null}} [opts]
 * @returns {[number | null, DocumentFragment | null]}
 */
function formatMonsterAc(acList, lang, {fields = null, fallbackFields = null, astOpts = null} = {}) {
  if (!acList?.length) return [10, null];
  const opts = astOpts || {lang};
  const first = acList[0];
  const num = first.t === "flat" ? first.ac : null;
  const nodes = acList.map((a, idx) => {
    const fSlot = Array.isArray(fields) ? fields[idx] : null;
    const fbSlot = Array.isArray(fallbackFields) ? fallbackFields[idx] : null;
    if (a.t === "special") {
      const specAst = pickInlineAst(fSlot?.special, fbSlot?.special);
      return renderFieldInline(specAst, a.special, opts);
    }
    const frag = document.createDocumentFragment();
    if (idx !== 0) frag.append(String(a.ac));
    if (a.from?.length) {
      const frmNodes = a.from.map((x, fi) =>
        renderFieldInline(pickInlineAst(fSlot?.from?.[fi], fbSlot?.from?.[fi]), x, opts)
      );
      const frmJoined = joinNodes(frmNodes, lang === "en" ? ", " : "、");
      if (frmJoined) frag.append(lang === "en" ? " (" : "（", frmJoined, lang === "en" ? ")" : "）");
    }
    const condAst = pickInlineAst(fSlot?.condition, fbSlot?.condition);
    const condNode = renderFieldInline(condAst, a.condition, opts);
    if (condNode) frag.append(" ", condNode);
    return frag.childNodes.length ? frag : null;
  });
  return [num, joinNodes(nodes, lang === "en" ? "; " : "；")];
}

/**
 * @param {SpeedSpec | null | undefined} spd
 * @param {UniLang} lang
 * @param {{fields?: Record<string, InlineAst> | null; fallbackFields?: Record<string, InlineAst> | null; astOpts?: AstRenderOptions | null}} [opts]
 * @returns {Node[]}
 */
function formatSpeed(spd, lang, {fields = null, fallbackFields = null, astOpts = null} = {}) {
  if (!spd) return [document.createTextNode(lang === "en" ? "30 ft." : "30 尺")];
  const opts = astOpts || {lang};
  if (spd.t === "special") {
    const label = spd.text === "Varies" && lang === "zh" ? "不定" : spd.text;
    return [document.createTextNode(label)];
  }
  /** @type {Array<["walk" | "burrow" | "climb" | "fly" | "swim", string, string]>} */
  const modes = [
    ["walk", "", ""],
    ["burrow", "掘穴 ", "burrow "],
    ["climb", "攀爬 ", "climb "],
    ["fly", "飞行 ", "fly "],
    ["swim", "游泳 ", "swim "],
  ];
  /** @type {Node[]} */
  const out = [];
  for (const [k, zhP, enP] of modes) {
    const v = spd[k];
    if (!v) continue;
    const frag = document.createDocumentFragment();
    if (v.t === "equal_walk") {
      frag.append(lang === "en" ? `${enP}equal to your walking speed` : `${zhP}等于步行速度`);
    } else {
      frag.append(lang === "en" ? `${enP}${v.number} ft.` : `${zhP}${v.number} 尺`);
    }
    if (v.condition) {
      const cAst = pickInlineAst(fields?.[k], fallbackFields?.[k]);
      const cNode = renderFieldInline(cAst, v.condition, opts);
      if (cNode) frag.append(" ", cNode);
    } else if (k === "fly" && spd.canHover) {
      frag.append(lang === "en" ? " (hover)" : "（悬浮）");
    }
    out.push(frag);
  }
  return out.length ? out : [document.createTextNode(lang === "en" ? "0 ft." : "0 尺")];
}

/**
 * @param {TypedDefenseEntry[] | undefined} list
 * @param {VocabulariesData} vocabs
 * @param {UniLang} lang
 * @param {{
 *   vocabKey: "damageTypes" | "conditions";
 *   sepEn: string;
 *   sepZh: string;
 *   fields?: Array<{preNote?: InlineAst; note?: InlineAst; special?: InlineAst} | null> | null;
 *   fallbackFields?: Array<{preNote?: InlineAst; note?: InlineAst; special?: InlineAst} | null> | null;
 *   astOpts?: AstRenderOptions | null;
 * }} opts
 * @returns {DocumentFragment | null}
 */
function formatTypedModifierList(
  list,
  vocabs,
  lang,
  {vocabKey, sepEn, sepZh, fields = null, fallbackFields = null, astOpts = null}
) {
  if (!list?.length) return null;
  const opts = astOpts || {lang};
  const table = vocabs[vocabKey];
  const nodes = list.map((item, idx) => {
    const fSlot = Array.isArray(fields) ? fields[idx] : null;
    const fbSlot = Array.isArray(fallbackFields) ? fallbackFields[idx] : null;
    switch (item.t) {
      case "item": {
        const entry = table?.[item.value];
        return document.createTextNode(entry ? (lang === "en" ? entry.en || item.value : entry.zh || item.value) : item.value);
      }
      case "special":
        return renderFieldInline(pickInlineAst(fSlot?.special, fbSlot?.special), item.text, opts);
      case "group": {
        const sub = formatTypedModifierList(item.items, vocabs, lang, {vocabKey, sepEn, sepZh, astOpts: opts});
        const pre = renderFieldInline(pickInlineAst(fSlot?.preNote, fbSlot?.preNote), item.preNote, opts);
        const note = renderFieldInline(pickInlineAst(fSlot?.note, fbSlot?.note), item.note, opts);
        const frag = document.createDocumentFragment();
        if (pre) frag.append(pre, " ");
        if (sub) frag.append(sub);
        if (note) frag.append(" ", note);
        return frag.childNodes.length ? frag : null;
      }
    }
  });
  return joinNodes(nodes, lang === "en" ? sepEn : sepZh);
}

/**
 * @param {TypedDefenseEntry[] | undefined} list
 * @param {VocabulariesData} vocabs
 * @param {UniLang} lang
 * @param {{fields?: Array<{preNote?: InlineAst; note?: InlineAst; special?: InlineAst} | null> | null; fallbackFields?: Array<{preNote?: InlineAst; note?: InlineAst; special?: InlineAst} | null> | null; astOpts?: AstRenderOptions | null}} [opts]
 */
const formatDamageList = (list, vocabs, lang, opts = {}) =>
  formatTypedModifierList(list, vocabs, lang, {...opts, vocabKey: "damageTypes", sepEn: "; ", sepZh: "；"});

/**
 * @param {TypedDefenseEntry[] | undefined} list
 * @param {VocabulariesData} vocabs
 * @param {UniLang} lang
 * @param {{fields?: Array<{preNote?: InlineAst; note?: InlineAst; special?: InlineAst} | null> | null; fallbackFields?: Array<{preNote?: InlineAst; note?: InlineAst; special?: InlineAst} | null> | null; astOpts?: AstRenderOptions | null}} [opts]
 */
const formatConditionImmList = (list, vocabs, lang, opts = {}) =>
  formatTypedModifierList(list, vocabs, lang, {...opts, vocabKey: "conditions", sepEn: ", ", sepZh: "、"});

/**
 * @param {MonsterAlignmentEntry[] | undefined} align
 * @param {string | null | undefined} prefix
 * @param {UniLang} lang
 * @param {VocabulariesData | null} [vocabs]
 * @param {{prefixAst?: InlineAst | null; specialAsts?: Array<InlineAst | null> | null; fallbackPrefixAst?: InlineAst | null; fallbackSpecialAsts?: Array<InlineAst | null> | null; astOpts?: AstRenderOptions | null}} [opts]
 * @returns {DocumentFragment | string}
 */
function formatAlignment(align, prefix, lang, vocabs = null, {prefixAst = null, specialAsts = null, fallbackPrefixAst = null, fallbackSpecialAsts = null, astOpts = null} = {}) {
  if (!align?.length) return "";
  const alignMap = vocabs?.alignments || {};
  const opts = astOpts || {lang};
  const frag = document.createDocumentFragment();
  const pAst = pickInlineAst(prefixAst, fallbackPrefixAst);
  const preNode = renderFieldInline(pAst, prefix, opts);
  if (preNode) {
    frag.append(preNode);
    if (lang === "en") frag.append(" ");
  }
  if (align.length === 2 && align.every(a => a.t === "code" && a.code === "N")) {
    frag.append(lang === "en" ? "True Neutral" : "绝对中立");
    return frag;
  }
  const alNodes = align.map((a, idx) => {
    switch (a.t) {
      case "code":
        return document.createTextNode(vocabText(alignMap, a.code, lang, a.code));
      case "choice": {
        const joined = a.alignment
          .map(code => vocabText(alignMap, code, lang, code))
          .join(lang === "en" ? " " : "");
        const suffix =
          a.chance != null
            ? lang === "en"
              ? ` (${a.chance}%)`
              : `（${a.chance}%）`
            : a.note
            ? lang === "en"
              ? ` (${a.note})`
              : `（${a.note}）`
            : "";
        return document.createTextNode(joined + suffix);
      }
      case "special": {
        const sAst = pickInlineAst(specialAsts?.[idx], fallbackSpecialAsts?.[idx]);
        return renderFieldInline(sAst, a.text, opts);
      }
    }
  });
  const body = joinNodes(alNodes, lang === "en" ? " " : "");
  if (body) frag.append(body);
  return frag;
}

/**
 * @param {EntityRecord} entity
 * @param {CardRenderOptions} [opts]
 * @returns {CardRenderResult}
 */
export function renderMonsterCard(entity, opts = {}) {
  const {manifest, preferredLang = "zh", overrideLang = null, zhVariant = null, preview = false, openImages, renderHooks = {}} = opts;
  const side = resolveTextSide(entity, preferredLang, overrideLang, zhVariant);
  const lang = side.lang;
  const st = entity.stats || {};
  const vocabs = manifest?.vocabularies || {};

  const crStr = st.cr?.cr ?? "Unknown";
  const pbFromNote =
    typeof st.pbNote === "string" && /^[+-]?\d+$/.test(st.pbNote.trim()) ? Number(st.pbNote.trim()) : null;
  const pb = renderHooks.profBonus ?? (pbFromNote && pbFromNote > 0 ? pbFromNote : pbForCr(crStr));
  const profDice = renderHooks.profDice ?? (pbFromNote && pbFromNote > 0 ? `1d${pb * 2}` : profDiceForCr(crStr));
  const astOpts = {
    lang,
    preview,
    copySectionLinks: Boolean(opts.copySectionLinks),
    profBonus: pb,
    profDice,
    ...renderHooks,
  };

  const delegatesPlayerPb = typeof st.pbNote === "string" && /your\s+(?:proficiency\s+)?bonus|你的熟练加值/i.test(st.pbNote);
  const tbl = el("table", "bk-mon" + (preview ? " bk-mon-preview" : ""));
  if (renderHooks.scaledPb != null) tbl.dataset.scaledPb = String(renderHooks.scaledPb);
  else if (pbFromNote && pbFromNote > 0) tbl.dataset.scaledPb = String(pbFromNote);
  else if (crStr && crStr !== "Unknown" && !delegatesPlayerPb) tbl.dataset.scaledPb = String(pb);
  if (renderHooks.scaledSpellLevel != null) tbl.dataset.scaledSpellLevel = String(renderHooks.scaledSpellLevel);
  if (renderHooks.scaledClassLevel != null) tbl.dataset.scaledClassLevel = String(renderHooks.scaledClassLevel);
  const tbody = tbl.createTBody();

  // Header row (`.bk-mon-row > th.ve-stats__th-name > .bk-mon-head`)
  const headRow = el("tr", "bk-mon-row");
  const th = el("th", "ve-stats__th-name");
  th.colSpan = 6;
  const head = el("div", "bk-mon-head mon");
  const metaBar = el("div", "bk-mon-meta");
  const srcEl = sourceBadge(entity, manifest, lang);
  srcEl.className = "bk-mon-source";
  metaBar.append(srcEl);
  if (crStr && crStr !== "Unknown") {
    metaBar.append(el("span", "bk-mon-badge", `CR ${crStr}`));
  }
  if (side.primary.legendary?.length || entity.legendaryGroup) {
    metaBar.append(el("span", "bk-mon-badge", lang === "en" ? "Legendary" : "传奇"));
  }
  if (st.familiar) {
    metaBar.append(el("span", "bk-mon-badge", lang === "en" ? "Familiar" : "魔宠"));
  }
  const monFields = side.primary.fields || null;
  const monFallbackFields = side.secondary?.fields || null;
  (st.group || []).forEach((grp, idx) => {
    if (!grp) return;
    const gAst = pickInlineAst(monFields?.groups?.[idx], monFallbackFields?.groups?.[idx]);
    const gNode = renderFieldInline(gAst, String(grp), astOpts);
    if (gNode) metaBar.append(el("span", "bk-mon-badge", gNode));
  });

  const main = el("div", "bk-mon-main");
  const nameLine = el("div", "bk-mon-name");
  nameLine.append(el("span", "ve-stats__h-name", side.primary.name || ""));
  if (side.secondary?.name && side.secondary.name !== side.primary.name) {
    nameLine.append(el("span", "ve-stats__eh-name", side.secondary.name));
  }
  if (!preview) {
    const soundBtn = createSoundClipButton(st.media?.soundClip, lang);
    if (soundBtn) nameLine.append(soundBtn);
  }

  // Size, Creature Type, Alignment
  const sizes = (st.sizes || []).map((/** @type {string} */ s) => vocabText(vocabs.sizes, s, lang, s)).join("/");
  const ctPrimary = st.creatureType?.primary || "";
  const ctLabel = vocabText(vocabs.creatureTypes, ctPrimary, lang, ctPrimary);
  const ctRawTags = (st.creatureType?.tags || []).filter(Boolean);
  const ctNode = document.createDocumentFragment();
  if (ctLabel) ctNode.append(ctLabel);
  if (ctRawTags.length) {
    const tagNodes = ctRawTags.map((t, idx) =>
      renderFieldInline(pickInlineAst(monFields?.typeTags?.[idx], monFallbackFields?.typeTags?.[idx]), t, astOpts)
    );
    const joinedTags = joinNodes(tagNodes, lang === "en" ? ", " : "、");
    if (joinedTags) ctNode.append(lang === "en" ? " (" : "（", joinedTags, lang === "en" ? ")" : "）");
  }
  const alignNode = formatAlignment(st.alignment, st.alignmentPrefix, lang, vocabs, {
    prefixAst: monFields?.alignmentPrefix,
    fallbackPrefixAst: monFallbackFields?.alignmentPrefix,
    specialAsts: monFields?.alignmentSpecials,
    fallbackSpecialAsts: monFallbackFields?.alignmentSpecials,
    astOpts,
  });
  const typeParts = [
    sizes ? document.createTextNode(sizes) : null,
    ctNode.childNodes.length ? ctNode : null,
    alignNode && (typeof alignNode === "string" ? alignNode.trim() : alignNode.childNodes?.length) ? alignNode : null,
  ];
  const typeLine = el("div", "bk-mon-type", joinNodes(typeParts, lang === "en" ? ", " : " · ") || "");

  // Vitals (`AC` + Initiative, `HP`, `Speed`)
  const vitals = el("div", "bk-mon-vitals vitals");
  const [acNum, acDetail] = formatMonsterAc(st.ac, lang, {
    fields: monFields?.ac,
    fallbackFields: monFallbackFields?.ac,
    astOpts,
  });
  const acBox = el("div", "bk-mon-vital");
  acBox.append(el("small", "", lang === "en" ? "Armor Class" : "护甲等级 AC"));
  const acVal = el("div", "bk-mon-value");
  if (acNum != null) {
    acVal.append(el("b", "bk-mon-number", String(acNum)));
    if (acDetail) acVal.append(" ", acDetail);
  } else {
    acVal.append(acDetail || "10");
  }

  // Initiative roller on AC box
  const dexEntry = st.abilities?.dex;
  const dexScore = dexEntry?.t === "score" ? dexEntry.score : 10;
  const dexMod = Math.floor((dexScore - 10) / 2);
  const initObj = st.initiative || null;
  const initBonus =
    initObj?.bonus ??
    (initObj?.proficiency != null ? dexMod + initObj.proficiency * pb : dexMod);
  const initSign = initBonus >= 0 ? `+${initBonus}` : String(initBonus);
  const initAdv = initObj?.advantageMode;
  const initFormula =
    initAdv === "adv" ? `2d20kh1${initSign}` : initAdv === "dis" ? `2d20kl1${initSign}` : `1d20${initSign}`;
  const initLabel =
    initAdv === "adv"
      ? lang === "en" ? `${initSign} (adv)` : `${initSign}（优势）`
      : initAdv === "dis"
      ? lang === "en" ? `${initSign} (dis)` : `${initSign}（劣势）`
      : initSign;
  const initSpan = el("span", "bk-mon-extra");
  initSpan.append(" · ", lang === "en" ? "Init " : "先攻 ", makeRoller(initLabel, initFormula));
  acBox.append(acVal, initSpan);

  const hpBox = el("div", "bk-mon-vital");
  hpBox.append(el("small", "", lang === "en" ? "Hit Points" : "生命值 HP"));
  const hpVal = el("div", "bk-mon-value");
  const monHp = st.hp || null;
  if (monHp?.special) {
    const cleanHpSpecial = strip5etoolsTags(monHp.special, lang);
    const hpAst = pickInlineAst(monFields?.hpSpecial, monFallbackFields?.hpSpecial);
    const hpNode = renderFieldInline(hpAst, monHp.special, astOpts);
    hpVal.append(el("b", "bk-mon-number", String(monHp.average || cleanHpSpecial.match(/^\d+/)?.[0] || "—")));
    if (!/^\d+$/.test(cleanHpSpecial) && hpNode) {
      hpVal.append(lang === "en" ? " (" : "（", hpNode, lang === "en" ? ")" : "）");
    }
  } else {
    hpVal.append(el("b", "bk-mon-number", String(monHp?.average ?? "—")));
    if (monHp?.formula) hpVal.append(" (", makeRoller(monHp.formula, monHp.formula), ")");
  }
  hpBox.append(hpVal);

  const spdBox = el("div", "bk-mon-vital bk-mon-speed");
  spdBox.append(el("small", "", lang === "en" ? "Speed" : "速度"));
  const spdVal = el("div", "bk-mon-value");
  formatSpeed(st.speed, lang, {
    fields: monFields?.speedConditions,
    fallbackFields: monFallbackFields?.speedConditions,
    astOpts,
  }).forEach((part, idx) => {
    const spEl = el("span", "bk-mon-speed-part");
    if (idx) spEl.append(lang === "en" ? ", " : "，");
    spEl.append(part);
    spdVal.append(spEl);
  });
  spdBox.append(spdVal);
  vitals.append(acBox, hpBox, spdBox);

  // 6 Ability Score mini-tables
  const abilGrid = el("div", "bk-mon-abil abil");
  for (const ab of ["str", "dex", "con", "int", "wis", "cha"]) {
    const rawScore = st.abilities?.[ab];
    const score = rawScore?.t === "score" ? rawScore.score : 10;
    const mod = Math.floor((score - 10) / 2);
    const modStr = mod >= 0 ? `+${mod}` : String(mod);
    const saveRaw = st.saves?.[ab];
    const saveNum = saveRaw != null ? parseInt(String(saveRaw), 10) : mod;
    const saveStr = saveRaw != null ? String(saveRaw) : modStr;

    const abTbl = el("table", "bk-mon-ability");
    const abBody = abTbl.createTBody();
    const lTr = el("tr", "bk-mon-ability-label");
    const lTh = el("th", "", vocabText(vocabs.abilities, ab, lang, ab.toUpperCase()));
    lTh.colSpan = 2;
    lTr.append(lTh);

    const sTr = el("tr", "bk-mon-score");
    const sTd = el("td");
    sTd.colSpan = 2;
    sTd.append(el("b", "bk-mon-number", rawScore?.t === "special" ? rawScore.text || "—" : String(score)));
    sTr.append(sTd);

    const rTr = el("tr", "bk-mon-rolls");
    const mTd = el("td");
    mTd.append(el("span", "", lang === "en" ? "mod " : "调整 "), makeRoller(modStr, `1d20${modStr}`));
    const svTd = el("td");
    svTd.append(
      el("span", "", lang === "en" ? "save " : "豁免 "),
      makeRoller(saveStr, `1d20${saveStr}`, {
        profBonus: saveRaw != null ? pb : undefined,
        profDice: saveRaw != null ? profDice : undefined,
        rawBonus: saveRaw != null && Number.isFinite(saveNum) ? saveNum : null,
      })
    );
    rTr.append(mTd, svTd);
    abBody.append(lTr, sTr, rTr);
    abilGrid.append(abTbl);
  }

  // Key-Value rows (Skills, Resistances, Immunities, Senses, Languages, CR)
  const kv = el("div", "bk-mon-kv kv");
  /**
   * @param {string} label
   * @param {string | Node | null | undefined} content
   */
  const addKv = (label, content) => {
    if (!content) return;
    const d = el("div");
    d.append(el("strong", "", label + " "));
    if (typeof content === "string") d.append(content);
    else d.append(content);
    kv.append(d);
  };

  if (st.saves?.special) {
    const svNode = renderFieldInline(pickInlineAst(monFields?.savesSpecial, monFallbackFields?.savesSpecial), st.saves.special, astOpts);
    addKv(lang === "en" ? "Saving Throws" : "特殊豁免", svNode);
  }
  if (st.skills && Object.keys(st.skills).length) {
    const frag = document.createDocumentFragment();
    let first = true;
    for (const [sk, bonus] of Object.entries(st.skills)) {
      if (sk === "other" || sk === "special") continue;
      if (!first) frag.append(lang === "en" ? ", " : "、");
      first = false;
      const skLbl = vocabText(vocabs.skills, sk, lang, sk);
      const bNum = parseInt(String(bonus), 10);
      frag.append(
        skLbl + " ",
        makeRoller(String(bonus), `1d20${bonus}`, {
          profBonus: pb,
          profDice,
          rawBonus: Number.isFinite(bNum) ? bNum : null,
        })
      );
    }
    if (st.skills.special) {
      if (!first) frag.append(lang === "en" ? ", " : "、");
      first = false;
      const skSpec = renderFieldInline(pickInlineAst(monFields?.skillsSpecial, monFallbackFields?.skillsSpecial), st.skills.special, astOpts);
      if (skSpec) frag.append(skSpec);
    }
    if (!first) addKv(lang === "en" ? "Skills" : "技能", frag);
  }
  addKv(
    lang === "en" ? "Vulnerabilities" : "伤害易伤",
    formatDamageList(st.vulnerabilities, vocabs, lang, {fields: monFields?.vulnerabilities, fallbackFields: monFallbackFields?.vulnerabilities, astOpts})
  );
  addKv(
    lang === "en" ? "Resistances" : "伤害抗性",
    formatDamageList(st.resistances, vocabs, lang, {fields: monFields?.resistances, fallbackFields: monFallbackFields?.resistances, astOpts})
  );
  addKv(
    lang === "en" ? "Immunities" : "伤害免疫",
    formatDamageList(st.immunities, vocabs, lang, {fields: monFields?.immunities, fallbackFields: monFallbackFields?.immunities, astOpts})
  );
  addKv(
    lang === "en" ? "Condition Immunities" : "状态免疫",
    formatConditionImmList(st.conditionImmunities, vocabs, lang, {
      fields: monFields?.conditionImmunities,
      fallbackFields: monFallbackFields?.conditionImmunities,
      astOpts,
    })
  );

  /** @type {Array<Node | null>} */
  const senseNodes = (st.senses || []).map((s, idx) => {
    const fSlot = Array.isArray(monFields?.senses) ? monFields.senses[idx] : null;
    const fbSlot = Array.isArray(monFallbackFields?.senses) ? monFallbackFields.senses[idx] : null;
    if (s.rangeFt) {
      const sv = vocabText(vocabs.senses, s.sense, lang, s.sense || "");
      const frag = document.createDocumentFragment();
      frag.append(`${sv} ${s.rangeFt} ${lang === "en" ? "ft." : "尺"}`);
      const nAst = pickInlineAst(fSlot?.note, fbSlot?.note);
      const nNode = renderFieldInline(nAst, s.note, astOpts);
      if (nNode) frag.append(lang === "en" ? " (" : "（", nNode, lang === "en" ? ")" : "）");
      return frag;
    }
    const rAst = pickInlineAst(fSlot?.raw, fbSlot?.raw);
    return renderFieldInline(rAst, s.note || vocabText(vocabs.senses, s.sense, lang, s.sense || ""), astOpts);
  });
  const ppText = !st.passivePerception
    ? "10"
    : st.passivePerception.t === "flat"
    ? String(st.passivePerception.value)
    : st.passivePerception.text;
  senseNodes.push(document.createTextNode((lang === "en" ? "Passive Perception " : "被动察觉 ") + ppText));
  addKv(lang === "en" ? "Senses" : "感官", joinNodes(senseNodes, lang === "en" ? ", " : "，"));

  const langsTxt = (side.primary.languagesText || []).map(x => strip5etoolsTags(x, lang)).join(lang === "en" ? ", " : "、") || "—";
  addKv(lang === "en" ? "Languages" : "语言", langsTxt);

  /** @type {Array<Partial<ResolvedRefMeta>>} */
  const gearItems =
    entity.resolvedMeta?.gear ||
    (st.gear?.length ? st.gear.map(g => ({raw: g.item, quantity: g.quantity})) : []);
  if (gearItems.length) {
    const gFrag = document.createDocumentFragment();
    gearItems.forEach((gi, idx) => {
      if (idx) gFrag.append(lang === "en" ? ", " : "、");
      if (gi.id) {
        gFrag.append(makeResolvedLink(gi, lang, manifest, false));
      } else {
        gFrag.append(String(gi.raw || "").split("|")[0]);
      }
      if (gi.quantity && gi.quantity > 1) gFrag.append(` ×${gi.quantity}`);
    });
    addKv(lang === "en" ? "Gear" : "装备", gFrag);
  }

  addKv(lang === "en" ? "CR" : "挑战等级", `${crStr}（PB +${pb}）`);

  if (Array.isArray(st.environment) && st.environment.length) {
    const envTxt = st.environment
      .map(e => {
        const hit = vocabEntry(vocabs.environments, e);
        if (hit) return lang === "en" ? hit.en || String(e) : hit.zh || hit.en || String(e);
        const low = String(e).toLowerCase();
        if (lang === "en") return low.replace(/^planar-/, "Planar (").replace(/\b\w/g, c => c.toUpperCase()) + (low.startsWith("planar-") ? ")" : "");
        return low.startsWith("planar-") ? `位面（${low.slice(7)}）` : String(e);
      })
      .join(lang === "en" ? ", " : "、");
    addKv(lang === "en" ? "Habitat" : "栖息地", envTxt);
  }

  if (Array.isArray(st.treasure) && st.treasure.length) {
    const trTxt = st.treasure
      .map(t =>
        vocabText(vocabs.treasures, t, lang, lang === "en" ? String(t).replace(/^./, c => c.toUpperCase()) : String(t))
      )
      .join(lang === "en" ? ", " : "、");
    addKv(lang === "en" ? "Treasure" : "宝藏", trTxt);
  }

  const sb = entity.resolvedMeta?.summonedBy;
  if (sb && (sb.spell || sb.class)) {
    const sbFrag = document.createDocumentFragment();
    if (sb.spell) {
      sbFrag.append(
        "id" in sb.spell && sb.spell.id
          ? makeResolvedLink(sb.spell, lang, manifest, false)
          : String(sb.spell.raw || "").split("|")[0]
      );
      if (sb.spellLevel != null) sbFrag.append(lang === "en" ? ` (Level ${sb.spellLevel}+)` : `（${sb.spellLevel} 环+）`);
    }
    if (sb.class) {
      if (sb.spell) sbFrag.append(" · ");
      sbFrag.append(
        "id" in sb.class && sb.class.id
          ? makeResolvedLink(sb.class, lang, manifest, false)
          : String(sb.class.raw || "").split("|")[0]
      );
    }
    addKv(lang === "en" ? "Summoned By" : "召唤来源", sbFrag);
  }

  main.append(nameLine, typeLine, vitals, abilGrid, kv);
  head.append(metaBar, main);

  // Portrait / Token
  if (!preview) {
    const images = extractEntityImages(entity);
    const token = extractMonsterToken(entity);
    const artPath = images[0] || token;
    if (artPath) {
      const fig = el("figure", "bk-mon-portrait");
      head.append(fig);
      mountArt(fig, artPath, images.length ? "fluff" : "token", side.primary.name || "", img => {
        if (images.length && openImages) return openImages();
        openImageLightbox(img, {alt: side.primary.name || ""});
      }, lang);
    }
  }

  th.append(head);
  headRow.append(th);
  tbody.append(headRow);

  // Helper to append a monster feature section (`trait`, `spellcasting`, `action`, `bonus`, `reaction`, `legendary`, `mythic`)
  /**
   * @param {string | null} titleText
   * @param {AstBlockNode[] | null | undefined} headerBlocks
   * @param {MonsterActionEntry[] | null | undefined} items
   */
  const addSection = (titleText, headerBlocks, items) => {
    if (!items?.length && !headerBlocks?.length) return;
    if (titleText) {
      const hTd = tbody.insertRow().insertCell();
      hTd.colSpan = 6;
      hTd.append(el("h3", "ve-stats__sect-header-inner sect", titleText));
    }
    const cTd = tbody.insertRow().insertCell();
    cTd.colSpan = 6;
    if (headerBlocks?.length) cTd.append(renderAstBlocks(headerBlocks, astOpts));
    for (const item of items || []) {
      const block = el("div", "ve-rd__b");
      const firstEntry = item.entries?.[0];
      const nameSpan = el("span", "entry-title-inner bk-mon-action");
      nameSpan.append(renderInline(item.name, astOpts));
      const nmPlain = (nameSpan.textContent || "").trim();
      if (nmPlain && !/[.。:：]$/.test(nmPlain)) nameSpan.append(lang === "en" ? ". " : "。");
      else if (lang === "en") nameSpan.append(" ");

      const p = el("p");
      const isRunIn = firstEntry?.t === "p";
      p.append(nameSpan);
      if (isRunIn) p.append(renderInline(firstEntry.c, astOpts));
      attachSectionAnchor(p, item.anchor, astOpts, {runIn: true});
      block.append(p);
      const rest = isRunIn ? item.entries.slice(1) : item.entries;
      if (rest?.length) block.append(renderAstBlocks(rest, astOpts, 1));
      cTd.append(block);
    }
  };

  addSection(null, null, side.primary.trait);

  // Spellcasting blocks (merging localized `side.primary.spellcasting` with normalized `st.spellcasting` spell lists)
  if (side.primary.spellcasting?.length) {
    const scTd = tbody.insertRow().insertCell();
    scTd.colSpan = 6;
    side.primary.spellcasting.forEach((scText, idx) => {
      const scStat = st.spellcasting?.[idx] || {};
      const block = el("div", "ve-rd__b");
      const p = el("p");
      const nm = el("span", "entry-title-inner bk-mon-action");
      nm.append(renderInline(scText.name, astOpts), lang === "en" ? ". " : "。");
      p.append(nm);
      const firstHeader = scText.headerEntries?.[0];
      const isRunIn = firstHeader?.t === "p";
      if (isRunIn) p.append(renderInline(firstHeader.c, astOpts));
      attachSectionAnchor(p, scText.anchor, astOpts, {runIn: true});
      block.append(p);
      const restHeaders = isRunIn ? scText.headerEntries?.slice(1) : scText.headerEntries;
      if (restHeaders?.length) block.append(renderAstBlocks(restHeaders, astOpts, 1));

      const spRefs = entity.resolvedMeta?.spellcastingRefs || {};
      const scFields = monFields?.spellcasting?.[idx] || null;
      const scFallbackFields = monFallbackFields?.spellcasting?.[idx] || null;
      const ul = el("ul", "ve-rd__list ve-rd__list-hang-notitle");
      /**
       * @param {string} label
       * @param {MonsterSpellItem[] | undefined} spArr
       * @param {string} bucketKey
       */
      const appendSpellRow = (label, spArr, bucketKey) => {
        if (!spArr?.length) return;
        /** @type {Array<[MonsterSpellItem, number]>} */
        const visible = [];
        spArr.forEach((sp, origIdx) => {
          if (!sp.hidden) visible.push([sp, origIdx]);
        });
        if (!visible.length) return;
        const li = el("li", "ve-rd__li");
        li.append(el("b", "", label + (lang === "en" ? ": " : "：")));
        visible.forEach(([sp, origIdx], si) => {
          if (si) li.append(lang === "en" ? ", " : "、");
          const itemAst = pickInlineAst(scFields?.[bucketKey]?.[String(origIdx)], scFallbackFields?.[bucketKey]?.[String(origIdx)]);
          if (itemAst) {
            li.append(renderInline(itemAst, astOpts));
          } else if (sp.spellId) {
            const hit = spRefs[sp.spellId];
            if (hit) {
              li.append(makeResolvedLink(hit, lang, manifest, false));
            } else {
              const cleanRaw = strip5etoolsTags(sp.raw || "", lang);
              const a = el("a", "", cleanRaw || sp.spellId);
              a.href = refHref("spells", "spell", sp.spellId);
              a.dataset.entityId = sp.spellId;
              li.append(a);
            }
          } else {
            li.append(strip5etoolsTags(sp.raw || "", lang));
          }
        });
        ul.append(li);
      };

      appendSpellRow(lang === "en" ? "Constant" : "常驻", scStat.constant, "constant");
      appendSpellRow(lang === "en" ? "At will" : "随意", scStat.will, "will");
      appendSpellRow(lang === "en" ? "Ritual" : "仪式", scStat.ritual, "ritual");
      /**
       * @param {Record<string, MonsterSpellItem[]> | undefined} mapObj
       * @param {string} prefixKey
       * @param {string} zhUnit
       * @param {string} enUnit
       */
      const appendPeriodic = (mapObj, prefixKey, zhUnit, enUnit) => {
        for (const [k, v] of Object.entries(mapObj || {})) {
          const num = k.replace("e", "");
          const each = k.endsWith("e") ? (lang === "en" ? " each" : " 每项") : "";
          appendSpellRow(lang === "en" ? `${num}/${enUnit}${each}` : `每${zhUnit} ${num} 次${each}`, v, `${prefixKey}:${k}`);
        }
      };
      appendPeriodic(scStat.daily, "daily", "日", "day");
      appendPeriodic(scStat.weekly, "weekly", "周", "week");
      appendPeriodic(scStat.monthly, "monthly", "月", "month");
      appendPeriodic(scStat.yearly, "yearly", "年", "year");
      appendPeriodic(scStat.rest, "rest", "短休", "short rest");
      appendPeriodic(scStat.restLong, "restLong", "长休", "long rest");
      const spellsByLevel = scStat.spellsByLevel || {};
      for (const [lvlKey, lvlObj] of Object.entries(spellsByLevel)) {
        const lv = Number(lvlKey);
        const lbl =
          lv === 0
            ? lang === "en"
              ? "Cantrips (at will)"
              : "戏法（随意）"
            : lang === "en"
            ? `Level ${lv} (${lvlObj.slots ?? "?"} slots)`
            : `${lv} 环（${lvlObj.slots ?? "?"} 法术位）`;
        appendSpellRow(lbl, lvlObj.spells, `level:${lvlKey}`);
      }
      if (ul.childElementCount) block.append(ul);
      if (scText.footerEntries?.length) block.append(renderAstBlocks(scText.footerEntries, astOpts, 1));
      scTd.append(block);
    });
  }

  addSection(lang === "en" ? "Actions" : "动作", side.primary.actionHeader, side.primary.action);
  addSection(lang === "en" ? "Bonus Actions" : "附赠动作", side.primary.bonusHeader, side.primary.bonus);
  addSection(lang === "en" ? "Reactions" : "反应", side.primary.reactionHeader, side.primary.reaction);
  addSection(lang === "en" ? "Legendary Actions" : "传奇动作", side.primary.legendaryHeader, side.primary.legendary);
  addSection(lang === "en" ? "Mythic Actions" : "神话动作", side.primary.mythicHeader, side.primary.mythic);

  // Legendary Group (`lairActions`, `regionalEffects`)
  if (entity.legendaryGroup && !preview) {
    const lgSide = resolveTextSide(entity.legendaryGroup, preferredLang, overrideLang, opts.zhVariant ?? null).primary;
    if (lgSide?.lairActions?.length) {
      addSection(lang === "en" ? "Lair Actions" : "巢穴动作", lgSide.lairActions, null);
    }
    if (lgSide?.regionalEffects?.length) {
      addSection(lang === "en" ? "Regional Effects" : "区域效应", lgSide.regionalEffects, null);
    }
  }

  if (!preview) {
    const monFootTd = tbody.insertRow().insertCell();
    monFootTd.colSpan = 6;
    monFootTd.className = "bk-mon-foot";
    monFootTd.append(...reprintFootRows(entity, manifest, lang));
    monFootTd.append(el("div", "", formatSourceFooter(entity, manifest, lang, side.lang === "zh" ? side.primary : null)));
  }

  if (!preview && opts.container) {
    bindCardActions(opts.container, tbl, entity, "bestiary");
  }
  formatCjkSpacingInDom(tbl, opts.cjkSpacing ?? uniStore.getState().cjkSpacing);
  return {table: tbl, side};
}

// -------------------- 4. Option & Reference Card (`.bk-card.bk-opt`) --------------------
/**
 * Formats bastion facility `stats.hirelings` entries using unified `facilitySpaces` labels.
 * @param {import("../types/uni.js").FacilityHirelingSpec[] | string | number | null | undefined} hirelings
 * @param {VocabulariesData} vocabs
 * @param {UniLang} lang
 * @returns {string | null}
 */
function formatFacilityHirelings(hirelings, vocabs, lang) {
  if (hirelings == null) return null;
  if (typeof hirelings === "number") return String(hirelings);
  if (typeof hirelings === "string") return hirelings.trim() || null;
  if (!Array.isArray(hirelings)) return null;
  const parts = hirelings
    .map(h => {
      if (!h || typeof h !== "object") return "";
      const spLbl = h.space ? vocabText(vocabs.facilitySpaces, h.space, lang, h.space) : "";
      /** @param {string} base */
      const withSpace = base => (spLbl ? (lang === "en" ? `${base} (${spLbl})` : `${base}（${spLbl}）`) : base);
      if (h.exact != null) return withSpace(String(h.exact));
      if (h.min != null && h.max != null) return withSpace(`${h.min}\u2013${h.max}`);
      if (h.min != null) {
        return lang === "en"
          ? `${h.min}+ (see below${spLbl ? `; ${spLbl}` : ""})`
          : `${h.min}+（见下文${spLbl ? `；${spLbl}` : ""}）`;
      }
      if (h.max != null) return withSpace(lang === "en" ? `up to ${h.max}` : `至多 ${h.max}`);
      return "";
    })
    .filter(Boolean);
  return parts.length ? parts.join(" / ") : null;
}

/**
 * Splits an option's facts into the header type line (its kind) and property-strip cells (its stats).
 * @param {EntityRecord} entity
 * @param {string} pageKind
 * @param {VocabulariesData} vocabs
 * @param {UniLang} lang
 * @param {{fields?: import("../types/uni.js").LocalizedEntityFields | null; fallbackFields?: import("../types/uni.js").LocalizedEntityFields | null; astOpts?: AstRenderOptions | null}} [opts]
 */
function buildOptionMeta(entity, pageKind, vocabs, lang, {fields = null, fallbackFields = null, astOpts = null} = {}) {
  const st = entity.stats || {};
  const opts = astOpts || {lang};
  /** @type {Array<Node | string>} */
  const typeNodes = [];
  /** @type {Array<{label: string; value: Node | string; span?: 1 | 2 | "full"; stat?: string}>} */
  const cells = [];
  /**
   * @param {string} label
   * @param {string | number | Node | null | undefined} val
   * @param {string} [stat]
   */
  const add = (label, val, stat) => {
    if (val == null) return;
    if (typeof val === "string") {
      if (val.trim() !== "") cells.push(stat ? {label, value: val, stat} : {label, value: val});
    } else if (typeof val === "number") {
      cells.push(stat ? {label, value: String(val), stat} : {label, value: String(val)});
    } else {
      cells.push(stat ? {label, value: val, stat} : {label, value: val});
    }
  };

  if (pageKind === "races") {
    const sizes = (st.sizes || []).map((/** @type {string} */ s) => vocabText(vocabs.sizes, s, lang, s)).join(" / ");
    add(lang === "en" ? "Size" : "体型", sizes || (lang === "en" ? "Medium" : "中型"));
    const spd = joinNodes(formatSpeed(st.speed, lang, {astOpts: opts}), lang === "en" ? ", " : "，");
    add(lang === "en" ? "Speed" : "速度", spd);
    if (Array.isArray(st.creatureTypes) && st.creatureTypes.length) {
      add(
        lang === "en" ? "Creature Type" : "生物类型",
        st.creatureTypes.map(ct => vocabText(vocabs.creatureTypes, String(ct).toLowerCase(), lang, String(ct))).join(" / ")
      );
    }
    if (st.lineage) {
      const linLbl = st.lineage === "VRGR" ? (lang === "en" ? "Lineage (VRGR)" : "血统传承（VRGR）") : st.lineage === true ? (lang === "en" ? "Custom Lineage" : "自定义血统") : String(st.lineage);
      add(lang === "en" ? "Lineage" : "血统", linLbl);
    }
    if (st.darkvision) add(lang === "en" ? "Darkvision" : "黑暗视觉", `${st.darkvision} ${lang === "en" ? "ft." : "尺"}`);
    if (st.blindsight) add(lang === "en" ? "Blindsight" : "盲视", `${st.blindsight} ${lang === "en" ? "ft." : "尺"}`);
  } else if (pageKind === "feats") {
    if (st.category) typeNodes.push(vocabText(vocabs.featCategories, st.category, lang, st.category));
    if (st.repeatable) typeNodes.push(cardTag(lang === "en" ? "Repeatable" : "可重复选择"));
  } else if (pageKind === "optionalfeatures") {
    const fts = st.featureType || [];
    if (fts.length) typeNodes.push(fts.map(ft => vocabText(vocabs.optionalFeatureTypes, ft, lang, ft)).join(" / "));
    if (st.consumes && typeof st.consumes === "object") {
      const cAst = pickInlineAst(fields?.consumesName, fallbackFields?.consumesName);
      const cNode = renderFieldInline(cAst, st.consumes.name || (lang === "en" ? "Resource" : "资源"), opts);
      const frag = document.createDocumentFragment();
      if (cNode) frag.append(cNode);
      if (st.consumes.amount != null) frag.append(` ×${st.consumes.amount}`);
      add(lang === "en" ? "Consumes" : "消耗资源", frag);
    }
  } else if (pageKind === "deities") {
    const panNode = renderFieldInline(pickInlineAst(fields?.pantheon, fallbackFields?.pantheon), st.pantheon, opts);
    if (panNode) add(lang === "en" ? "Pantheon" : "神系", panNode);
    const alNode = formatAlignment(st.alignment, null, lang, vocabs, {astOpts: opts});
    if (alNode && (typeof alNode === "string" ? alNode.trim() : alNode.childNodes?.length)) {
      add(lang === "en" ? "Alignment" : "阵营", alNode);
    }
    if (st.domains?.length) {
      const dNodes = st.domains.map((/** @type {string} */ d, /** @type {number} */ i) =>
        renderFieldInline(pickInlineAst(fields?.domains?.[i], fallbackFields?.domains?.[i]), d, opts)
      );
      add(lang === "en" ? "Domains" : "领域", joinNodes(dNodes, lang === "en" ? ", " : "、"));
    }
    if (st.symbol) {
      add(lang === "en" ? "Symbol" : "圣徽", renderFieldInline(pickInlineAst(fields?.symbol, fallbackFields?.symbol), st.symbol, opts));
    }
  } else if (pageKind === "bastions") {
    if (st.level != null) add(lang === "en" ? "Level" : "等级要求", `${st.level}`, "stats:level");
    if (st.facilityType) add(lang === "en" ? "Type" : "设施类型", vocabText(vocabs.facilityTypes, st.facilityType, lang, st.facilityType), "stats:facilityType");
    if (st.space?.length) {
      add(
        lang === "en" ? "Space" : "空间规格",
        st.space.map((/** @type {string} */ s) => vocabText(vocabs.facilitySpaces, s, lang, s)).join(" / "),
        "stats:space"
      );
    }
    if (st.hirelings != null) add(lang === "en" ? "Hirelings" : "雇工", formatFacilityHirelings(st.hirelings, vocabs, lang), "stats:hirelings");
    if (st.orders?.length) {
      add(
        lang === "en" ? "Orders" : "据点指令",
        st.orders.map((/** @type {string} */ o) => vocabText(vocabs.facilityOrders, o, lang, o)).join(" / "),
        "stats:orders"
      );
    }
  } else if (pageKind === "vehicles") {
    if (st.vehicleType) add(lang === "en" ? "Type" : "载具类型", vocabText(vocabs.vehicleTypes, st.vehicleType, lang, st.vehicleType));
    if (Array.isArray(st.sizes) && st.sizes.length) {
      add(lang === "en" ? "Size" : "体型", st.sizes.map((/** @type {string} */ s) => vocabText(vocabs.sizes, s, lang, s)).join(" / "));
    }
    if (st.ac?.length) {
      const a0 = st.ac[0];
      add(lang === "en" ? "AC" : "护甲等级", a0.t === "flat" ? String(a0.ac) : strip5etoolsTags(a0.special, lang));
    }
    if (st.hp) {
      const hpTxt =
        st.hp.average != null
          ? st.hp.dt != null
            ? `${st.hp.average} (${lang === "en" ? "DT" : "伤害阈值"} ${st.hp.dt})`
            : String(st.hp.average)
          : st.hp.special
          ? strip5etoolsTags(st.hp.special, lang)
          : null;
      if (hpTxt) add(lang === "en" ? "HP" : "生命值", hpTxt);
    }
    if (st.speed) add(lang === "en" ? "Speed" : "速度", joinNodes(formatSpeed(st.speed, lang, {astOpts: opts}), lang === "en" ? ", " : "，"));
    if (st.capCrew != null) add(lang === "en" ? "Crew" : "船员", st.capCrew);
    if (st.capPassenger != null) add(lang === "en" ? "Passengers" : "乘客", st.capPassenger);
    if (st.capCargo != null) add(lang === "en" ? "Cargo" : "载货", `${st.capCargo} t`);
  } else if (pageKind === "objects") {
    if (Array.isArray(st.sizes) && st.sizes.length) {
      add(lang === "en" ? "Size" : "体型", st.sizes.map((/** @type {string} */ s) => vocabText(vocabs.sizes, s, lang, s)).join(" / "));
    }
    if (st.objectType) {
      const otLbl =
        st.objectType === "SW"
          ? lang === "en"
            ? "Siege Weapon"
            : "攻城武器"
          : st.objectType === "GEN"
          ? lang === "en"
            ? "Generic"
            : "通用物件"
          : st.objectType;
      add(lang === "en" ? "Type" : "类别", otLbl);
    }
    if (st.ac?.length) {
      const a0 = st.ac[0];
      add(lang === "en" ? "AC" : "护甲等级", a0.t === "flat" ? String(a0.ac) : strip5etoolsTags(a0.special, lang));
    }
    if (st.hp) {
      const hpTxt =
        st.hp.average != null
          ? String(st.hp.average)
          : st.hp.special
          ? strip5etoolsTags(st.hp.special, lang)
          : null;
      if (hpTxt) add(lang === "en" ? "HP" : "生命值", hpTxt);
    }
  } else if (pageKind === "trapshazards") {
    if (st.trapHazType) add(lang === "en" ? "Trap/Hazard Type" : "类别", st.trapHazType);
    if (Array.isArray(st.rating) && st.rating.length) {
      const rTxt = st.rating
        .map(r => (r?.tier ? `${r.tier}${r.level ? ` (Lv ${r.level})` : ""}` : ""))
        .filter(Boolean)
        .join(", ");
      if (rTxt) add(lang === "en" ? "Severity" : "威胁等级", rTxt);
    }
  } else if (pageKind === "rewards" || pageKind === "cultsboons") {
    if (st.type) add(lang === "en" ? "Type" : "奖励类型", st.type);
  } else if (pageKind === "languages") {
    if (st.type) add(lang === "en" ? "Type" : "类型", vocabText(vocabs.languageTypes, st.type, lang, st.type));
    if (st.script) {
      add(lang === "en" ? "Script" : "使用文字", renderFieldInline(pickInlineAst(fields?.script, fallbackFields?.script), st.script, opts));
    }
    if (st.typicalSpeakers?.length) {
      const tsNodes = st.typicalSpeakers.map((/** @type {string} */ s, /** @type {number} */ i) =>
        renderFieldInline(pickInlineAst(fields?.typicalSpeakers?.[i], fallbackFields?.typicalSpeakers?.[i]), s, opts)
      );
      add(lang === "en" ? "Typical Speakers" : "典型使用者", joinNodes(tsNodes, lang === "en" ? ", " : "、"));
    }
  } else if (pageKind === "psionics") {
    if (st.order) add(lang === "en" ? "Order" : "派系", vocabText(vocabs.psionicOrders, st.order, lang, st.order));
    if (st.type) add(lang === "en" ? "Kind" : "类别", vocabText(vocabs.psionicTypes, st.type, lang, st.type));
  }
  return {typeNodes, cells};
}

/**
 * @param {PrerequisiteSpec[] | undefined} prereqList
 * @param {EntityRecord} entity
 * @param {VocabulariesData} vocabs
 * @param {ManifestData | null | undefined} manifest
 * @param {UniLang} lang
 * @param {{fields?: Array<Record<string, any> | null> | null; fallbackFields?: Array<Record<string, any> | null> | null; astOpts?: AstRenderOptions | null}} [opts]
 * @returns {DocumentFragment | null}
 */
function renderPrerequisiteNode(prereqList, entity, vocabs, manifest, lang, {fields = null, fallbackFields = null, astOpts = null} = {}) {
  if (!Array.isArray(prereqList) || !prereqList.length) return null;
  const prefRefs = entity?.resolvedMeta?.prerequisiteRefs || {};
  const opts = astOpts || {lang};
  /** @param {string} s */
  const stripTag = s => strip5etoolsTags(s, lang);
  const sep = lang === "en" ? "; " : "；";
  const orSep = lang === "en" ? " or " : " 或 ";
  /** @type {DocumentFragment[]} */
  const groupNodes = [];

  for (let pIdx = 0; pIdx < prereqList.length; pIdx++) {
    const p = prereqList[pIdx];
    if (!p || typeof p !== "object") continue;
    const fSlot = Array.isArray(fields) ? fields[pIdx] : null;
    const fbSlot = Array.isArray(fallbackFields) ? fallbackFields[pIdx] : null;
    /** @type {Node[]} */
    const itemFrags = [];
    /** @param {string} txt */
    const pushTxt = txt => {
      if (txt) itemFrags.push(document.createTextNode(txt));
    };
    /** @param {Node | null} node */
    const pushNode = node => {
      if (node) itemFrags.push(node);
    };

    if (p.level) {
      const lv = p.level.level;
      const cls = p.level.class;
      const sub = p.level.subclass;
      if (!cls?.name && !sub?.name) {
        pushTxt(lang === "en" ? `Level ${lv}+` : `${lv} 级或更高`);
      } else {
        const lvlFrag = document.createDocumentFragment();
        if (cls?.name) {
          const cKey = `${cls.name}|${cls.source || entity?.meta?.source || ""}`.toLowerCase();
          const cHit = prefRefs[cKey];
          lvlFrag.append(cHit ? makeResolvedLink(cHit, lang, manifest, false) : cls.name);
        }
        if (sub?.name) {
          if (cls?.name) lvlFrag.append(" · ");
          const sKey = `${sub.name}|${sub.source || entity?.meta?.source || ""}`.toLowerCase();
          const sHit = prefRefs[sKey];
          lvlFrag.append(sHit ? makeResolvedLink(sHit, lang, manifest, false) : sub.name);
        }
        if (lv != null) {
          lvlFrag.append(lang === "en" ? ` Level ${lv}+` : ` ${lv} 级+`);
        }
        itemFrags.push(lvlFrag);
      }
    }
    if (p.spellcasting || p.spellcasting2020 || p.spellcastingFeature) {
      pushTxt(lang === "en" ? "Spellcasting or Pact Magic" : "施法或契约魔法特性");
    }
    if (p.spellcastingPrepared) {
      pushTxt(lang === "en" ? "Ability to prepare spells" : "能够准备法术");
    }
    if (p.spellcastingFocus === true) {
      pushTxt(lang === "en" ? "Ability to use a Spellcasting Focus" : "可以使用施法法器");
    } else if (Array.isArray(p.spellcastingFocus) && p.spellcastingFocus.length) {
      /** @type {Record<string, [string, string]>} */
      const FOCUS_LABELS = {
        arcane: ["an Arcane Focus", "奥术法器"],
        holy: ["a Holy Symbol", "圣徽"],
        druid: ["a Druidic Focus", "德鲁伊法器"],
        artisansTool: ["Artisan's Tools", "工匠工具"],
        tool: ["a tool", "工具"],
      };
      const items = p.spellcastingFocus.map(f => {
        const hit = FOCUS_LABELS[f];
        return hit ? hit[lang === "en" ? 0 : 1] : String(f);
      });
      const joined =
        lang === "en"
          ? items.length === 1
            ? items[0]
            : items.length === 2
            ? `${items[0]} or ${items[1]}`
            : `${items.slice(0, -1).join(", ")}, or ${items[items.length - 1]}`
          : items.length === 1
          ? items[0]
          : items.length === 2
          ? `${items[0]}或${items[1]}`
          : `${items.slice(0, -1).join("、")}或${items[items.length - 1]}`;
      pushTxt(
        lang === "en"
          ? `Ability to use ${joined} as a Spellcasting Focus`
          : `可以使用${joined}作为施法法器`
      );
    }
    if (Array.isArray(p.expertise) && p.expertise.length) {
      for (const expObj of p.expertise) {
        if (!expObj || typeof expObj !== "object") continue;
        if (expObj.skill === true) {
          pushTxt(lang === "en" ? "Expertise in a skill" : "专精于一项技能");
        } else if (Array.isArray(expObj.skill) && expObj.skill.length) {
          const skTxt = expObj.skill.map(s => vocabText(vocabs.skills, s, lang, s)).join(orSep);
          pushTxt(lang === "en" ? `Expertise in ${skTxt}` : `${skTxt}专精`);
        }
      }
    }
    if (p.psionics) {
      pushTxt(lang === "en" ? "Psionics" : "灵能能力");
    }
    if (Array.isArray(p.ability) && p.ability.length) {
      const abParts = [];
      for (const abObj of p.ability) {
        for (const [k, v] of Object.entries(abObj || {})) {
          const abLbl = vocabText(vocabs.abilities, k, lang, k.toUpperCase());
          abParts.push(`${abLbl} ${v}+`);
        }
      }
      if (abParts.length) pushTxt(abParts.join(orSep));
    }
    if (Array.isArray(p.race) && p.race.length) {
      const rFrag = document.createDocumentFragment();
      p.race.forEach((r, idx) => {
        if (idx) rFrag.append(orSep);
        const hit =
          prefRefs[r.raw.trim().toLowerCase()] ||
          (r.name ? prefRefs[r.name.trim().toLowerCase()] : undefined);
        rFrag.append(hit ? makeResolvedLink(hit, lang, manifest, false) : stripTag(r.display));
      });
      itemFrags.push(rFrag);
    }
    if (typeof p.pact === "string" && p.pact.trim()) {
      const pLow = p.pact.trim().toLowerCase();
      const hit = prefRefs[`pact:${pLow}`];
      const pactFallback = lang === "en" ? `Pact of the ${p.pact}` : PACT_LABELS_ZH[pLow] || `${p.pact}魔契`;
      itemFrags.push(hit ? makeResolvedLink(hit, lang, manifest, false) : document.createTextNode(pactFallback));
    }
    if (typeof p.patron === "string" && p.patron.trim()) {
      const pFrag = document.createDocumentFragment();
      pFrag.append(lang === "en" ? "Patron: " : "宗主：");
      const hit = prefRefs[`patron:${p.patron.trim().toLowerCase()}`];
      if (hit) {
        pFrag.append(makeResolvedLink(hit, lang, manifest, false));
      } else {
        const patNode = renderFieldInline(pickInlineAst(fSlot?.patron, fbSlot?.patron), p.patron, opts);
        pFrag.append(patNode || document.createTextNode(stripTag(p.patron)));
      }
      itemFrags.push(pFrag);
    }
    /** @type {Array<["optionalfeature" | "feat" | "feature" | "spell" | "item", string, string]>} */
    const prereqListSpecs = [
      ["optionalfeature", "", ""],
      ["feat", "", ""],
      ["feature", "特性：", "Feature: "],
      ["spell", "法术：", "Spell: "],
      ["item", "物品：", "Item: "],
    ];
    for (const [listKey, prefixZh, prefixEn] of prereqListSpecs) {
      const listArr = p[listKey];
      if (Array.isArray(listArr) && listArr.length) {
        const lFrag = document.createDocumentFragment();
        if (prefixZh || prefixEn) lFrag.append(lang === "en" ? prefixEn : prefixZh);
        listArr.forEach((val, idx) => {
          if (idx) lFrag.append(orSep);
          const hit =
            prefRefs[val.raw.trim().toLowerCase()] ||
            (val.name ? prefRefs[val.name.trim().toLowerCase()] : undefined);
          if (hit) {
            lFrag.append(makeResolvedLink(hit, lang, manifest, false));
          } else {
            const fArr = fSlot?.[listKey];
            const fbArr = fbSlot?.[listKey];
            const fNode = renderFieldInline(pickInlineAst(fArr?.[idx], fbArr?.[idx]), null, opts);
            if (fNode) {
              lFrag.append(fNode);
            } else {
              const sRaw = val.display;
              lFrag.append(sRaw.includes("{@") ? stripTag(sRaw) : sRaw.split("|")[0].split("#")[0]);
            }
          }
        });
        itemFrags.push(lFrag);
      }
    }
    if (Array.isArray(p.background) && p.background.length) {
      const bFrag = document.createDocumentFragment();
      bFrag.append(lang === "en" ? "Background: " : "背景：");
      p.background.forEach((b, idx) => {
        if (idx) bFrag.append(orSep);
        const hit =
          prefRefs[b.raw.trim().toLowerCase()] ||
          (b.name ? prefRefs[b.name.trim().toLowerCase()] : undefined);
        bFrag.append(hit ? makeResolvedLink(hit, lang, manifest, false) : stripTag(b.display));
      });
      itemFrags.push(bFrag);
    }
    if (Array.isArray(p.proficiency) && p.proficiency.length) {
      /** @type {Node[]} */
      const pParts = [];
      for (let prIdx = 0; prIdx < p.proficiency.length; prIdx++) {
        const prObj = p.proficiency[prIdx];
        if (!prObj || typeof prObj !== "object") continue;
        for (const [pk, pv] of Object.entries(prObj)) {
          /** @param {unknown} val */
          const pgLabel = val => vocabText(vocabs.proficiencyGroups, val, lang, String(val));
          if (pk === "armor") {
            const pLow = String(pv).toLowerCase();
            if (pLow === "shield") pParts.push(document.createTextNode(lang === "en" ? "Shield proficiency" : "盾牌熟练"));
            else pParts.push(document.createTextNode(lang === "en" ? `${pgLabel(pv)} armor proficiency` : `${pgLabel(pv)}熟练`));
          } else if (pk === "weaponGroup") {
            pParts.push(document.createTextNode(lang === "en" ? `${pgLabel(pv)} weapon proficiency` : `${pgLabel(pv)}武器熟练`));
          } else if (pk === "weapon") {
            pParts.push(document.createTextNode(lang === "en" ? `${pgLabel(pv)} weapon proficiency` : `${pgLabel(pv)}武器熟练`));
          } else if (pk === "skill") {
            const skArr = /** @type {string[]} */ (pv);
            const skTxt = skArr.map(s => vocabText(vocabs.skills, s, lang, s)).join(orSep);
            pParts.push(document.createTextNode(lang === "en" ? `${skTxt} proficiency` : `${skTxt}熟练`));
          } else if (pk === "tool") {
            const tArr = /** @type {string[]} */ (pv);
            const fTools = fSlot?.proficiencyTools?.[prIdx];
            const fbTools = fbSlot?.proficiencyTools?.[prIdx];
            const tNodes = tArr.map((s, ti) => renderFieldInline(pickInlineAst(fTools?.[ti], fbTools?.[ti]), s, opts));
            const tJoined = joinNodes(tNodes, orSep);
            if (tJoined) {
              const tFrag = document.createDocumentFragment();
              tFrag.append(tJoined, lang === "en" ? " proficiency" : "熟练");
              pParts.push(tFrag);
            }
          } else {
            pParts.push(document.createTextNode(`${pk}: ${Array.isArray(pv) ? pv.join(", ") : pv}`));
          }
        }
      }
      const pJoined = joinNodes(pParts, orSep);
      if (pJoined) pushNode(pJoined);
    }
    if (Array.isArray(p.featCategory) && p.featCategory.length) {
      const fc = p.featCategory.map((/** @type {string} */ c) => vocabText(vocabs.featCategories, c, lang, c)).join(orSep);
      pushTxt((lang === "en" ? "Feat Category: " : "专长类别：") + fc);
    }
    if (Array.isArray(p.exclusiveFeatCategory) && p.exclusiveFeatCategory.length) {
      const efc = p.exclusiveFeatCategory.map((/** @type {string} */ c) => vocabText(vocabs.featCategories, c, lang, c)).join(orSep);
      pushTxt((lang === "en" ? "No other " : "不能拥有其他") + efc);
    }
    if (Array.isArray(p.campaign) && p.campaign.length) {
      const cNodes = p.campaign.map((c, ci) =>
        renderFieldInline(pickInlineAst(fSlot?.campaign?.[ci], fbSlot?.campaign?.[ci]), String(c), opts)
      );
      const cJoined = joinNodes(cNodes, orSep);
      if (cJoined) {
        const frag = document.createDocumentFragment();
        frag.append(lang === "en" ? "Campaign: " : "战役设定：", cJoined);
        pushNode(frag);
      }
    }
    if (Array.isArray(p.membership) && p.membership.length) {
      const mNodes = p.membership.map((m, mi) =>
        renderFieldInline(pickInlineAst(fSlot?.membership?.[mi], fbSlot?.membership?.[mi]), String(m), opts)
      );
      const mJoined = joinNodes(mNodes, orSep);
      if (mJoined) {
        const frag = document.createDocumentFragment();
        frag.append(lang === "en" ? "Membership: " : "阵营/组织成员：", mJoined);
        pushNode(frag);
      }
    }
    if (p.otherSummary && typeof p.otherSummary === "object") {
      const osNode = renderFieldInline(
        pickInlineAst(fSlot?.otherSummary, fbSlot?.otherSummary),
        p.otherSummary.entry || p.otherSummary.entrySummary || "",
        opts
      );
      if (osNode) pushNode(osNode);
    }
    if (p.other) {
      pushNode(renderFieldInline(pickInlineAst(fSlot?.other, fbSlot?.other), p.other, opts));
    }
    if (p.note) {
      pushNode(renderFieldInline(pickInlineAst(fSlot?.note, fbSlot?.note), p.note, opts));
    }

    if (itemFrags.length) {
      const gFrag = document.createDocumentFragment();
      itemFrags.forEach((f, idx) => {
        if (idx) gFrag.append(lang === "en" ? ", " : "、");
        gFrag.append(f);
      });
      groupNodes.push(gFrag);
    }
  }
  if (!groupNodes.length) return null;
  const out = document.createDocumentFragment();
  groupNodes.forEach((g, idx) => {
    if (idx) out.append(sep);
    out.append(g);
  });
  return out;
}

/**
 * @param {EntityRecord} entity
 * @param {string} pageKind
 * @param {CardRenderOptions} [opts]
 * @returns {CardRenderResult}
 */
export function renderOptionCard(entity, pageKind, opts = {}) {
  const {manifest, preferredLang = "zh", overrideLang = null, zhVariant = null, preview = false, openImages} = opts;
  const side = resolveTextSide(entity, preferredLang, overrideLang, zhVariant);
  const lang = side.lang;
  const st = entity.stats || {};
  const vocabs = manifest?.vocabularies || {};
  const astOpts = {lang, preview, copySectionLinks: Boolean(opts.copySectionLinks)};

  const tbl = el("table", "bk-card bk-opt");
  const tbody = tbl.createTBody();

  // Header
  const emblem = cardEmblem("square", ITEM_ICONS.generic);
  const images = extractEntityImages(entity);
  if (images.length && !preview) mountEmblemImage(emblem, images, side.primary.name || "", "portrait", openImages, lang);

  /** @type {Array<Node | string>} */
  const nameExtras = [];
  if (!preview) {
    const soundBtn = createSoundClipButton(st.soundClip, lang);
    if (soundBtn) nameExtras.push(soundBtn);
  }

  const optFields = side.primary.fields || null;
  const optFallbackFields = side.secondary?.fields || null;
  const {typeNodes, cells} = buildOptionMeta(entity, pageKind, vocabs, lang, {fields: optFields, fallbackFields: optFallbackFields, astOpts});
  const prereqNode = renderPrerequisiteNode(st.prerequisite, entity, vocabs, manifest, lang, {
    fields: optFields?.prerequisites,
    fallbackFields: optFallbackFields?.prerequisites,
    astOpts,
  });
  if (prereqNode) cells.push({label: lang === "en" ? "Prerequisite" : "先决条件", value: prereqNode, stat: "stats:prerequisite"});
  appendCardHead(tbody, emblem, cardNameColumn(side, {nameExtras, typeNodes}), sourceBadge(entity, manifest, lang));
  appendCardProps(tbody, cells);

  // Body AST
  const bTd = el("td");
  if (side.primary.headerEntries?.length) bTd.append(renderAstBlocks(side.primary.headerEntries, astOpts));
  if (side.primary.sizeEntry?.length) bTd.append(renderAstBlocks(side.primary.sizeEntry, astOpts));
  if (side.primary.speedEntry?.length) bTd.append(renderAstBlocks(side.primary.speedEntry, astOpts));
  if (side.primary.entries?.length) bTd.append(renderAstBlocks(side.primary.entries, astOpts));
  if (side.primary.table?.length) bTd.append(renderAstBlocks(side.primary.table, astOpts));
  if (side.primary.actionEntries?.length) {
    bTd.append(
      el("h3", "ve-rd__h ve-rd__h--2", lang === "en" ? "Actions" : "动作"),
      renderAstBlocks(side.primary.actionEntries, astOpts)
    );
  }

  // Psionic focus + modes
  if (side.primary.focus) {
    const p = el("p");
    p.append(el("b", "", lang === "en" ? "Psychic Focus. " : "灵能专注："), renderInline(side.primary.focus, astOpts));
    bTd.append(p);
  }
  for (const md of side.primary.modes || []) {
    const sec = el("div", "ve-rd__b");
    const costTxt = md.cost ? ` (${md.cost.min}${md.cost.max && md.cost.max !== md.cost.min ? `–${md.cost.max}` : ""} psi)` : "";
    const h = el("h3", "ve-rd__h ve-rd__h--2");
    h.append(el("span", "entry-title-inner", md.name + costTxt));
    attachSectionAnchor(h, md.anchor, astOpts);
    sec.append(h, renderAstBlocks(md.entries, astOpts, 1));
    bTd.append(sec);
  }

  // Name tables (`names.html`)
  const nameTables = optFields?.nameTables || optFallbackFields?.nameTables || st.tables;
  if (entity.kind === "name-table" && Array.isArray(nameTables)) {
    for (const nt of nameTables) {
      const sec = el("div", "ve-rd__b");
      if (nt.option) sec.append(el("h3", "ve-rd__h ve-rd__h--2", nt.option));
      /** @type {AstTableNode} */
      const fakeTbl = {
        t: "table",
        headers: [[`d${nt.diceType || 100}`], [lang === "en" ? "Name" : "名字"]],
        rows: (nt.table || []).map((/** @type {{min: number; max: number; result: string}} */ r) => [
          {t: "cell", roll: {min: r.min, max: r.max}, c: []},
          [String(r.result || "")],
        ]),
      };
      sec.append(renderAstBlocks([fakeTbl], astOpts));
      bTd.append(sec);
    }
  }

  // Deck cards (`decks.html`)
  if (Array.isArray(entity.deckCards) && entity.deckCards.length) {
    const deckWrap = el("div", "decks__wrp-card-rows");
    for (const card of entity.deckCards) {
      const cSide = resolveTextSide(card, preferredLang, overrideLang).primary;
      const row = el("div", "decks__wrp-row");
      row.id = card.id;
      const cImgs = extractEntityImages(card);
      if (cImgs.length) {
        const face = el("div", "decks__wrp-card-face");
        const img = new Image();
        img.className = "ve-rd__image ve-rd__img-small";
        img.loading = "lazy";
        img.src = mediaUrl(cImgs[0]) || "";
        img.alt = cSide.name || "";
        img.addEventListener("error", () => tryImageMirror(img), {once: true});
        face.append(img);
        row.append(face);
      }
      const txt = el("div", "decks__wrp-card-text");
      txt.append(el("h4", "ve-rd__h entry-title-inner", cSide.name || ""), renderAstBlocks(cSide.entries, astOpts, 1));
      row.append(txt);
      deckWrap.append(row);
    }
    bTd.append(deckWrap);
  }

  const scriptFonts = Array.isArray(st.fonts)
    ? st.fonts.filter(/** @returns {f is string} */ f => typeof f === "string" && f.length > 0)
    : [];
  if (scriptFonts.length) {
    const specimen = renderLanguageScriptSpecimen(scriptFonts, lang, {preview});
    if (specimen) bTd.append(specimen);
  }

  if (side.primary.footerEntries?.length) bTd.append(renderAstBlocks(side.primary.footerEntries, astOpts));
  appendCardBody(tbody, bTd);

  // Footer
  appendCardFoot(tbody, reprintFootRows(entity, manifest, lang), formatSourceFooter(entity, manifest, lang, side.lang === "zh" ? side.primary : null));

  if (!preview && opts.container) {
    bindCardActions(opts.container, tbl, entity, pageKind);
  }
  formatCjkSpacingInDom(tbl, opts.cjkSpacing ?? uniStore.getState().cjkSpacing);
  return {table: tbl, side};
}

// -------------------- 5. Supplement Tabs (`简介 / 图片`) & Dispatcher --------------------
/**
 * @param {EntityRecord} entity
 * @param {string} pageKind
 * @param {string} tab
 * @param {CardRenderOptions} [opts]
 * @returns {CardRenderResult}
 */
export function renderSupplementCard(entity, pageKind, tab, opts = {}) {
  const {manifest, preferredLang = "zh", overrideLang = null, zhVariant = null} = opts;
  const side = resolveTextSide(entity, preferredLang, overrideLang, zhVariant);
  const lang = side.lang;

  const tbl = el("table", "card-supplement");
  const tbody = tbl.createTBody();

  const th = el("th", "ve-stats__th-name");
  th.colSpan = 6;
  const head = el("div", "ve-split-v-end");
  const nameCol = el("div", "ve-flex-col");
  nameCol.append(el("span", "ve-stats__h-name", side.primary.name || ""));
  if (side.secondary?.name && side.secondary.name !== side.primary.name) {
    nameCol.append(el("span", "ve-stats__eh-name", side.secondary.name));
  }
  head.append(nameCol, sourceBadge(entity, manifest, lang));
  th.append(head);
  tbody.insertRow().append(th);

  const cell = tbody.insertRow().insertCell();
  cell.colSpan = 6;
  if (tab === "info") {
    const fluffEntries =
      side.primary.fluff?.entries ||
      entity.text?.zh?.fluff?.entries ||
      side.secondary?.fluff?.entries ||
      [];
    const loreRefs = Array.isArray(entity.meta?.loreRefs) ? entity.meta.loreRefs : [];
    if (fluffEntries.length) {
      cell.append(renderAstBlocks(fluffEntries, {lang, preview: Boolean(opts.preview), copySectionLinks: Boolean(opts.copySectionLinks)}));
    } else if (!loreRefs.length) {
      cell.append(el("p", "ve-muted", lang === "en" ? "No lore description available." : "暂无简介资料。"));
    }
    if (loreRefs.length) {
      const box = el("section", "uni-lore-links");
      box.append(
        el("h4", "uni-lore-links__title", lang === "en" ? "Deep Lore in Book" : "整书深度设定")
      );
      const ul = el("ul", "uni-lore-links__list");
      for (const lr of loreRefs) {
        if (!lr?.bookSlug) continue;
        const li = el("li");
        const bookLabel = lang === "en" ? lr.bookEn || lr.bookZh || lr.source : lr.bookZh || lr.bookEn || lr.source;
        const secLabel = lang === "en" ? lr.titleEn || lr.titleZh || "" : lr.titleZh || lr.titleEn || "";
        const anchorPart = lr.anchor ? `,${encodeURIComponent(lr.anchor)}` : "";
        const a = el("a", "uni-lore-link");
        a.href = `book.html#${lr.bookSlug},${lr.chapter ?? 0}${anchorPart}`;
        a.textContent =
          lang === "en"
            ? `${bookLabel}${secLabel ? ` · ${secLabel}` : ""} →`
            : `《${bookLabel}》${secLabel ? ` · ${secLabel}` : ""} →`;
        li.append(a);
        ul.append(li);
      }
      if (ul.childElementCount) {
        box.append(ul);
        cell.append(box);
      }
    }
  } else if (tab === "images") {
    const paths = extractEntityImages(entity);
    const token = extractMonsterToken(entity);
    if (token && !paths.includes(token)) paths.push(token);
    for (const p of paths) {
      const slot = el("span", "gallery-plate");
      cell.append(slot);
      mountArt(slot, p, "gallery", side.primary.name || "", img => {
        openImageLightbox(img, {alt: side.primary.name || ""});
      }, lang);
    }
  }

  if (opts.container) {
    bindCardActions(opts.container, tbl, entity, pageKind);
  }
  formatCjkSpacingInDom(tbl, opts.cjkSpacing ?? uniStore.getState().cjkSpacing);
  return {table: tbl, side};
}

/**
 * @param {EntityRecord} entity
 * @param {CardRenderOptions} [opts]
 * @returns {CardRenderResult}
 */
export function renderClassSummaryCard(entity, opts = {}) {
  const {manifest, preferredLang = "zh", overrideLang = null, zhVariant = null, preview = false, bundle = null} = opts;
  const side = resolveTextSide(entity, preferredLang, overrideLang, zhVariant);
  const lang = side.lang;
  const st = entity.stats || {};
  const vocabs = manifest?.vocabularies || {};
  const astOpts = {lang, preview, copySectionLinks: Boolean(opts.copySectionLinks)};
  const sep = lang === "en" ? ", " : "、";

  const tbl = el("table", "bk-card bk-opt bk-class-summary");
  const tbody = tbl.createTBody();

  const emblem = cardEmblem("square", ITEM_ICONS.generic);
  const isSub = entity?.kind === "subclass";
  const typeNodes = [cardTag(isSub ? (lang === "en" ? "Subclass" : "子职") : lang === "en" ? "Class" : "职业")];
  appendCardHead(tbody, emblem, cardNameColumn(side, {typeNodes}), sourceBadge(entity, manifest, lang));

  /** @type {Array<{label: string; value: Node | string; span?: 1 | 2 | "full"}>} */
  const cells = [];
  /**
   * @param {string} label
   * @param {string | Node | null | undefined} val
   */
  const add = (label, val) => {
    if (val == null) return;
    if (typeof val === "string") {
      if (val.trim()) cells.push({label, value: val});
    } else {
      cells.push({label, value: val});
    }
  };
  /** @param {unknown} code */
  const fmtAb = code => vocabText(vocabs.abilities, String(code || "").toLowerCase(), lang, String(code || "").toUpperCase());
  const fields = side.primary.fields || null;
  const fallbackFields = side.secondary?.fields || null;

  if (!isSub) {
    if (st.hd?.faces) add(lang === "en" ? "Hit Die" : "生命骰", `${st.hd.number || 1}d${st.hd.faces}`);
    if (Array.isArray(st.primaryAbility) && st.primaryAbility.length) {
      const pa = st.primaryAbility
        .map(obj =>
          Object.keys(obj || {})
            .filter(k => obj[k])
            .map(fmtAb)
            .join(lang === "en" ? " and " : "与")
        )
        .filter(Boolean)
        .join(lang === "en" ? " or " : "或");
      add(lang === "en" ? "Primary Ability" : "主属性", pa);
    }
    if (Array.isArray(st.savingThrowProficiencies) && st.savingThrowProficiencies.length) {
      add(lang === "en" ? "Saving Throws" : "豁免熟练", st.savingThrowProficiencies.map(fmtAb).join(sep));
    }
    const sp = st.startingProficiencies || {};
    const pgVoc = manifest?.vocabularies?.proficiencyGroups || {};
    /** @param {string} code */
    const pgLabel = code => {
      const hit = pgVoc[String(code || "").toLowerCase()];
      return hit ? (lang === "en" ? hit.en || hit.zh : hit.zh || hit.en) || "" : "";
    };
    /**
     * @param {Array<string | {proficiency?: string; full?: string | null}>} rawList
     * @param {Array<InlineAst | null> | undefined} primarySlots
     * @param {Array<InlineAst | null> | undefined} fbSlots
     * @param {boolean} [isWeapon]
     * @returns {DocumentFragment | null}
     */
    const renderProfNodes = (rawList, primarySlots, fbSlots, isWeapon = false) => {
      const nodes = rawList.map((entry, idx) => {
        const code = typeof entry === "string" ? entry : entry?.proficiency || "";
        const rawFull = typeof entry === "string" ? "" : entry?.full || "";
        const hasDistinctFull = Boolean(rawFull && rawFull.trim().toLowerCase() !== code.trim().toLowerCase());
        const low = String(code || "").toLowerCase();
        const hit = pgVoc[low];
        if (!hasDistinctFull && hit) {
          const std = isWeapon && (low === "simple" || low === "martial")
            ? (lang === "en" ? hit.en || hit.zh : hit.zh ? `${hit.zh}武器` : hit.en) || ""
            : pgLabel(low);
          if (std) return document.createTextNode(std);
        }
        const ast = primarySlots?.[idx] ?? fbSlots?.[idx];
        if (ast) return renderInline(ast, astOpts);
        const raw = rawFull || code;
        const txt = strip5etoolsTags(String(raw || ""), lang);
        return txt ? document.createTextNode(txt) : null;
      });
      return joinNodes(nodes, sep);
    };
    if (Array.isArray(sp.armor) && sp.armor.length) {
      add(
        lang === "en" ? "Armor" : "护甲熟练",
        renderProfNodes(sp.armor, fields?.proficiencyArmor, fallbackFields?.proficiencyArmor)
      );
    }
    if (Array.isArray(sp.weapons) && sp.weapons.length) {
      add(
        lang === "en" ? "Weapons" : "武器熟练",
        renderProfNodes(sp.weapons, fields?.proficiencyWeapons, fallbackFields?.proficiencyWeapons, true)
      );
    }
    if (Array.isArray(sp.tools) && sp.tools.length) {
      add(
        lang === "en" ? "Tools" : "工具熟练",
        renderProfNodes(sp.tools, fields?.proficiencyTools, fallbackFields?.proficiencyTools)
      );
    }
  }
  appendCardProps(tbody, cells);

  const bTd = el("td");
  const fluffEntries = side.primary.fluff?.entries || side.secondary?.fluff?.entries || [];
  if (side.primary.entries?.length) {
    bTd.append(renderAstBlocks(side.primary.entries, astOpts));
  } else if (fluffEntries.length) {
    bTd.append(renderAstBlocks(fluffEntries.slice(0, 2), astOpts));
  }

  if (bundle) {
    const srcLow = String(entity?.meta?.source || "").toLowerCase();
    if (!isSub && Array.isArray(bundle.subclasses)) {
      const subs = bundle.subclasses.filter(sc => String(sc?.meta?.source || "").toLowerCase() === srcLow);
      if (subs.length) {
        const p = el("p", "bk-class-summary__subs");
        p.append(el("b", "", lang === "en" ? "Subclasses: " : "收录子职："));
        subs.forEach((sc, idx) => {
          if (idx) p.append(sep);
          const scSide = resolveTextSide(sc, preferredLang, overrideLang);
          const a = el("a", "", scSide.primary.name || sc.id);
          a.href = refHref("classes", "subclass", sc.id);
          a.dataset.entityId = sc.id;
          p.append(a);
        });
        bTd.append(p);
      }
    } else if (isSub && Array.isArray(bundle.subclassFeatures)) {
      const targetParentId = entity?.meta?.featureParentId || entity.id;
      const feats = bundle.subclassFeatures.filter(f => f?.meta?.owner?.parentId === targetParentId);
      if (feats.length) {
        const ul = el("ul", "ve-rd__list ve-rd__list-hang-notitle");
        for (const f of feats) {
          const fSide = resolveTextSide(f, preferredLang, overrideLang);
          const lv = f?.stats?.level;
          const li = el("li", "ve-rd__li");
          if (lv != null) li.append(el("span", "ve-rd__list-item-name", lang === "en" ? `Level ${lv}. ` : `${lv} 级：`));
          li.append(fSide.primary.name || f.id);
          ul.append(li);
        }
        bTd.append(ul);
      }
    }
  }

  const openWrap = el("p", "bk-class-summary__open");
  const openLink = el("a", "bk-class-summary__link", lang === "en" ? "Open Full Class Page →" : "前往完整职业页面 →");
  openLink.href = refHref("classes", isSub ? "subclass" : "class", entity.id);
  openWrap.append(openLink);
  bTd.append(openWrap);

  appendCardBody(tbody, bTd);
  appendCardFoot(tbody, reprintFootRows(entity, manifest, lang), formatSourceFooter(entity, manifest, lang, side.lang === "zh" ? side.primary : null));
  formatCjkSpacingInDom(tbl, opts.cjkSpacing ?? uniStore.getState().cjkSpacing);
  return {table: tbl, side};
}

/**
 * @param {EntityRecord} entity
 * @param {string} pageKind
 * @param {CardRenderOptions} [opts]
 * @returns {CardRenderResult}
 */
export function renderEntityCard(entity, pageKind, opts = {}) {
  if (pageKind === "spells" || entity?.kind === "spell") return renderSpellCard(entity, opts);
  if (pageKind === "items" || ["item", "base-item", "magic-variant", "item-group"].includes(entity?.kind || "")) {
    return renderItemCard(entity, opts);
  }
  if (pageKind === "bestiary" || entity?.kind === "monster") return renderMonsterCard(entity, opts);
  if (entity?.kind === "class" || entity?.kind === "subclass") return renderClassSummaryCard(entity, opts);
  return renderOptionCard(entity, pageKind, opts);
}
