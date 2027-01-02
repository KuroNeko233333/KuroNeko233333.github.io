// @ts-check
// On-demand fantasy script font loader & interactive specimen table (`5etools-uni`).
// Deduplicates weight/style faces to one upright primary face per script variant and
// avoids downloading any font bytes on hover previews or non-language pages.

import {SITE_ROOT_URL} from "./data-client.js?v=2e41ee97c5a0";
import {el} from "./kit/uni-dom.js?v=2e41ee97c5a0";

/** @typedef {import("../types/uni.js").UniLang} UniLang */

/**
 * @typedef {{
 *   rawPath: string;
 *   href: string;
 *   label: string;
 *   weight: 400 | 700;
 *   style: "normal" | "italic";
 *   ext: string;
 *   formatRank: number;
 *   isExternal: boolean;
 * }} ParsedScriptFontFace
 */

/**
 * @typedef {{
 *   key: string;
 *   label: string;
 *   href: string;
 *   cssFamily: string;
 *   ext: string;
 *   isExternal: boolean;
 *   weight: 400 | 700;
 *   style: "normal" | "italic";
 *   faces: ParsedScriptFontFace[];
 * }} ScriptFontVariant
 */

export const DEFAULT_SCRIPT_SAMPLE_TEXT = "The quick brown fox jumps over the lazy dog";
const MAX_SAMPLE_LENGTH = 120;
const CIPHER_LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
const CIPHER_DIGITS = "0123456789".split("");

/** @type {Record<string, number>} */
const FORMAT_RANK = {
  woff2: 4,
  otf: 3,
  woff: 2,
  ttf: 1,
};

/** @type {Map<string, Promise<string | null>>} */
const fontLoadCache = new Map();
let inputSeq = 0;

/**
 * Deterministic short base36 FNV-1a hash for collision-free `FontFace` family identifiers.
 * @param {string} text
 * @returns {string}
 */
function hashFontKey(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
  }
  return h.toString(36);
}

/**
 * Build a stable CSS font-family identifier for a resolved font URL.
 * @param {string} label
 * @param {string} href
 * @returns {string}
 */
function makeCssFamilyName(label, href) {
  const slug = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32) || "script";
  return `uni-script-${slug}-${hashFontKey(href)}`;
}

/**
 * Resolve a raw `stats.fonts` entry into a concrete URL.
 * Local `fonts/...` paths map beneath `assets/` relative to `SITE_ROOT_URL` so root and
 * subpath deployments both work; `http(s)://` URLs are preserved; other inputs return `null`.
 * @param {unknown} rawPath
 * @returns {{href: string; isExternal: boolean} | null}
 */
export function resolveScriptFontUrl(rawPath) {
  if (typeof rawPath !== "string") return null;
  const trimmed = rawPath.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith("fonts/")) {
    if (/[?#]|(?:^|\/)\.\.(?:\/|$)/.test(trimmed)) return null;
    try {
      return {href: new URL("assets/" + trimmed, SITE_ROOT_URL).href, isExternal: false};
    } catch {
      return null;
    }
  }

  if (/^https?:\/\//i.test(trimmed)) {
    try {
      return {href: new URL(trimmed).href, isExternal: true};
    } catch {
      return null;
    }
  }

  return null;
}

/**
 * Parse a single font path into base variant label, weight, style, and format rank.
 * Preserves the source filename stem truthfully without inventing lore names.
 * @param {string} rawPath
 * @returns {ParsedScriptFontFace | null}
 */
function parseScriptFontFace(rawPath) {
  const resolved = resolveScriptFontUrl(rawPath);
  if (!resolved) return null;

  let pathname = "";
  try {
    pathname = new URL(resolved.href).pathname;
  } catch {
    return null;
  }
  const rawBase = pathname.slice(pathname.lastIndexOf("/") + 1);
  if (!rawBase) return null;

  let filename = rawBase;
  try {
    filename = decodeURIComponent(rawBase);
  } catch {
    filename = rawBase;
  }

  const extMatch = /\.([a-z0-9]+)$/i.exec(filename);
  const ext = extMatch ? extMatch[1].toLowerCase() : "";
  const stem = (extMatch ? filename.slice(0, extMatch.index) : filename).trim();
  if (!stem) return null;

  /** @type {400 | 700} */
  let weight = 400;
  /** @type {"normal" | "italic"} */
  let style = "normal";
  let label = stem;

  const biMatch = /[\s_-]+(?:bold[\s_-]+italic|bolditalic|italic[\s_-]+bold)$/i.exec(stem);
  const boldMatch = biMatch ? null : /[\s_-]+bold$/i.exec(stem);
  const italicMatch = biMatch || boldMatch ? null : /[\s_-]+(?:italic|oblique)$/i.exec(stem);
  const regularMatch = biMatch || boldMatch || italicMatch ? null : /[\s_-]+(?:regular|normal)$/i.exec(stem);

  if (biMatch) {
    weight = 700;
    style = "italic";
    label = stem.slice(0, biMatch.index).trim() || stem;
  } else if (boldMatch) {
    weight = 700;
    style = "normal";
    label = stem.slice(0, boldMatch.index).trim() || stem;
  } else if (italicMatch) {
    weight = 400;
    style = "italic";
    label = stem.slice(0, italicMatch.index).trim() || stem;
  } else if (regularMatch) {
    weight = 400;
    style = "normal";
    label = stem.slice(0, regularMatch.index).trim() || stem;
  }

  return {
    rawPath: rawPath.trim(),
    href: resolved.href,
    label,
    weight,
    style,
    ext,
    formatRank: FORMAT_RANK[ext] ?? 0,
    isExternal: resolved.isExternal,
  };
}

/**
 * Pick the preferred primary face for a grouped script variant:
 * upright regular (`400 normal`) first, preferring `.woff2` > `.otf` > `.woff` > `.ttf`.
 * @param {ParsedScriptFontFace[]} faces
 * @returns {ParsedScriptFontFace}
 */
function pickPrimaryFace(faces) {
  let best = faces[0];
  for (let i = 1; i < faces.length; i++) {
    const cand = faces[i];
    const candRegular = cand.weight === 400 && cand.style === "normal";
    const bestRegular = best.weight === 400 && best.style === "normal";
    if (candRegular !== bestRegular) {
      if (candRegular) best = cand;
      continue;
    }
    if (cand.style !== best.style) {
      if (cand.style === "normal") best = cand;
      continue;
    }
    if (cand.weight !== best.weight) {
      if (cand.weight === 400) best = cand;
      continue;
    }
    if (cand.formatRank > best.formatRank) {
      best = cand;
    }
  }
  return best;
}

/**
 * Parse and deduplicate raw `stats.fonts` paths into one primary face per distinct script variant.
 * @param {readonly string[]} rawFonts
 * @returns {ScriptFontVariant[]}
 */
export function groupScriptFontVariants(rawFonts) {
  if (!Array.isArray(rawFonts) || !rawFonts.length) return [];
  /** @type {Map<string, ParsedScriptFontFace[]>} */
  const groups = new Map();
  for (const raw of rawFonts) {
    if (typeof raw !== "string") continue;
    const face = parseScriptFontFace(raw);
    if (!face) continue;
    const key = face.label.toLowerCase();
    const bucket = groups.get(key);
    if (bucket) bucket.push(face);
    else groups.set(key, [face]);
  }

  /** @type {ScriptFontVariant[]} */
  const variants = [];
  for (const [key, faces] of groups) {
    const primary = pickPrimaryFace(faces);
    variants.push({
      key,
      label: primary.label,
      href: primary.href,
      cssFamily: makeCssFamilyName(primary.label, primary.href),
      ext: primary.ext,
      isExternal: primary.isExternal,
      weight: primary.weight,
      style: primary.style,
      faces,
    });
  }
  return variants;
}

/**
 * Lazily load a script font face via the `FontFace` API and cache the promise by resolved URL.
 * Resolves to the registered CSS font-family name on success, or `null` on failure / unsupported host.
 * @param {string} href
 * @param {string} [cssFamily]
 * @returns {Promise<string | null>}
 */
export function loadScriptFont(href, cssFamily = makeCssFamilyName("script", href)) {
  const existing = fontLoadCache.get(href);
  if (existing) return existing;

  const task = (async () => {
    if (
      typeof FontFace !== "function" ||
      typeof document === "undefined" ||
      !document.fonts ||
      typeof document.fonts.add !== "function"
    ) {
      return null;
    }
    try {
      const face = new FontFace(cssFamily, `url("${href}")`);
      const loaded = await face.load();
      document.fonts.add(loaded);
      return cssFamily;
    } catch {
      return null;
    }
  })();

  fontLoadCache.set(href, task);
  return task;
}

/**
 * @param {string[]} chars
 * @param {HTMLElement[]} glyphOut
 * @param {string} groupLabel
 * @returns {HTMLElement}
 */
function buildCipherStrip(chars, glyphOut, groupLabel) {
  const grid = el("div", "uni-script-specimen__cipher");
  grid.setAttribute("role", "group");
  grid.setAttribute("aria-label", groupLabel);
  for (const ch of chars) {
    const cell = el("div", "uni-script-specimen__cell");
    const glyph = el("span", "uni-script-specimen__glyph", ch);
    glyph.setAttribute("aria-hidden", "true");
    const key = el("span", "uni-script-specimen__key", ch);
    glyphOut.push(glyph);
    cell.append(glyph, key);
    grid.append(cell);
  }
  return grid;
}

/**
 * Render either a zero-download hover preview pill (`preview: true`) or the full
 * interactive script specimen section (`preview: false`) for an entity's `stats.fonts`.
 * @param {readonly string[]} rawFonts
 * @param {UniLang} lang
 * @param {{preview?: boolean}} [options]
 * @returns {HTMLElement | null}
 */
export function renderLanguageScriptSpecimen(rawFonts, lang, {preview = false} = {}) {
  const variants = groupScriptFontVariants(rawFonts);
  if (!variants.length) return null;

  const isEn = lang === "en";

  if (preview) {
    const first = variants[0].label;
    const count = variants.length;
    const hintText = isEn
      ? count > 1
        ? `Script specimen (open card to view: ${first} + ${count - 1} more)`
        : `Script specimen (open card to view: ${first})`
      : count > 1
      ? `奇幻文字样张（打开条目查看：${first} 等 ${count} 套字形）`
      : `奇幻文字样张（打开条目查看：${first}）`;
    const pill = el("div", "uni-script-specimen uni-script-specimen--preview", hintText);
    pill.dataset.noAutospace = "";
    pill.dataset.preview = "1";
    return pill;
  }

  const section = el("section", "uni-script-specimen");
  section.dataset.noAutospace = "";
  const titleText = isEn ? "Script Specimens" : "奇幻文字样张";
  section.setAttribute("aria-label", titleText);

  const head = el("div", "uni-script-specimen__head");
  const title = el("h3", "uni-script-specimen__title", titleText);

  const inputWrap = el("div", "uni-script-specimen__controls");
  const inputId = `uni-script-sample-${++inputSeq}`;
  const inputLabelText = isEn ? "Sample text" : "样张文本";
  const inputLabel = el("label", "uni-script-specimen__label", inputLabelText);
  inputLabel.htmlFor = inputId;

  const input = el("input", "uni-script-specimen__input");
  input.type = "text";
  input.id = inputId;
  input.value = DEFAULT_SCRIPT_SAMPLE_TEXT;
  input.maxLength = MAX_SAMPLE_LENGTH;
  input.setAttribute("maxlength", String(MAX_SAMPLE_LENGTH));
  input.setAttribute("aria-label", inputLabelText);
  input.autocomplete = "off";
  input.spellcheck = false;
  input.placeholder = DEFAULT_SCRIPT_SAMPLE_TEXT;

  inputWrap.append(inputLabel, input);
  head.append(title, inputWrap);
  section.append(head);

  /** @type {HTMLElement[]} */
  const liveLines = [];

  for (const variant of variants) {
    const card = el("div", "uni-script-specimen__variant");
    card.dataset.fontState = "loading";
    card.dataset.fontLabel = variant.label;

    const vHead = el("div", "uni-script-specimen__variant-head");
    vHead.append(el("span", "uni-script-specimen__variant-name", variant.label));
    if (variant.ext) {
      vHead.append(el("span", "uni-script-specimen__tag", variant.ext.toUpperCase()));
    }
    if (variant.isExternal) {
      vHead.append(el("span", "uni-script-specimen__tag uni-script-specimen__tag--ext", isEn ? "External" : "外部"));
    }
    const statusBadge = el("span", "uni-script-specimen__status", isEn ? "Loading…" : "加载中…");
    vHead.append(statusBadge);

    const sampleLine = el("p", "uni-script-specimen__sample", DEFAULT_SCRIPT_SAMPLE_TEXT);
    liveLines.push(sampleLine);

    /** @type {HTMLElement[]} */
    const glyphs = [];
    const cipherWrap = el("div", "uni-script-specimen__cipher-groups");
    cipherWrap.append(
      buildCipherStrip(CIPHER_LETTERS, glyphs, isEn ? `${variant.label} letters A to Z` : `${variant.label} 字母对照 A-Z`),
      buildCipherStrip(CIPHER_DIGITS, glyphs, isEn ? `${variant.label} digits 0 to 9` : `${variant.label} 数字对照 0-9`)
    );

    card.append(vHead, sampleLine, cipherWrap);
    section.append(card);

    void loadScriptFont(variant.href, variant.cssFamily).then(loadedFamily => {
      if (loadedFamily) {
        const fontStack = `"${loadedFamily}", monospace`;
        sampleLine.style.fontFamily = fontStack;
        for (const glyph of glyphs) glyph.style.fontFamily = fontStack;
        card.dataset.fontState = "ready";
        statusBadge.textContent = isEn ? "Ready" : "已就绪";
      } else {
        card.dataset.fontState = "failed";
        statusBadge.textContent = isEn ? "Script font unavailable" : "字库未能加载";
      }
    });
  }

  input.addEventListener("input", () => {
    const value = input.value;
    for (const line of liveLines) {
      line.textContent = value;
    }
  });

  return section;
}
