// @ts-check
// Source, language and tier tags: what a rulebook code means, and the badges drawn from it.
// Zero-build native ESM; safe to import in headless Node environments.

import {el} from "./kit/uni-dom.js?v=b2006b253e6b";

/** @typedef {import("../types/uni.js").SourceBookMeta} SourceBookMeta */
/** @typedef {import("../types/uni.js").SourceKind} SourceKind */
/** @typedef {import("../types/uni.js").SourcesMap} SourcesMap */
/** @typedef {import("../types/uni.js").SourceDisplayInfo} SourceDisplayInfo */
/** @typedef {import("../types/uni.js").ResolveSourceDisplayOptions} ResolveSourceDisplayOptions */
/** @typedef {import("../types/uni.js").SourceAnchorRef} SourceAnchorRef */
/** @typedef {import("../types/uni.js").UniLang} UniLang */
/** @typedef {import("../types/uni.js").SourceTagOptions} SourceTagOptions */
/** @typedef {import("../types/uni.js").LangBadgeOptions} LangBadgeOptions */
/** @typedef {import("../types/uni.js").TierTagOptions} TierTagOptions */

// -------------------- Domain Tag Renderers & Source Contract --------------------

/**
 * @typedef {{
 *   code: string;
 *   meta: SourceBookMeta;
 *   matchedBy: "direct" | "lower" | "alias";
 * }} SourceLookupHit
 */

/** @type {WeakMap<SourcesMap, {byLower: Map<string, {code: string; meta: SourceBookMeta}>; byAlias: Map<string, {code: string; meta: SourceBookMeta}>}>} */
const sourceIndexCache = new WeakMap();

/**
 * @param {SourcesMap} sourcesMap
 */
function getSourceIndex(sourcesMap) {
  let idx = sourceIndexCache.get(sourcesMap);
  if (idx) return idx;
  /** @type {Map<string, {code: string; meta: SourceBookMeta}>} */
  const byLower = new Map();
  /** @type {Map<string, {code: string; meta: SourceBookMeta}>} */
  const byAlias = new Map();
  for (const [key, meta] of Object.entries(sourcesMap)) {
    if (!meta || typeof meta !== "object") continue;
    const code = String(meta.code || key);
    const entry = {code, meta};
    byLower.set(key.toLowerCase(), entry);
    byLower.set(code.toLowerCase(), entry);
    if (Array.isArray(meta.aliasedFrom)) {
      for (const alias of meta.aliasedFrom) {
        const aLow = String(alias || "").trim().toLowerCase();
        if (aLow && !byAlias.has(aLow)) byAlias.set(aLow, entry);
      }
    }
  }
  idx = {byLower, byAlias};
  sourceIndexCache.set(sourcesMap, idx);
  return idx;
}

/**
 * @param {string} rawCode
 * @param {SourcesMap | null | undefined} sourcesMap
 * @returns {SourceLookupHit | null}
 */
function lookupSourceEntry(rawCode, sourcesMap) {
  const raw = String(rawCode || "").trim();
  if (!raw || !sourcesMap) return null;
  if (Object.hasOwn(sourcesMap, raw) && sourcesMap[raw]) {
    const meta = sourcesMap[raw];
    return {code: String(meta.code || raw), meta, matchedBy: "direct"};
  }
  const idx = getSourceIndex(sourcesMap);
  const low = raw.toLowerCase();
  const byLow = idx.byLower.get(low);
  if (byLow) return {code: byLow.code, meta: byLow.meta, matchedBy: "lower"};
  const byAlias = idx.byAlias.get(low);
  if (byAlias) return {code: byAlias.code, meta: byAlias.meta, matchedBy: "alias"};
  return null;
}

/**
 * @param {unknown} rawEd
 * @param {string} code
 * @returns {string}
 */
function normalizeSourceEdition(rawEd, code) {
  const ed = String(rawEd || "").trim();
  if (ed === "24" || ed === "2024") return "2024";
  if (ed === "14" || ed === "2014") return "2014";
  if (["XPHB", "XDMG", "XMM"].includes(code)) return "2024";
  return ed;
}

/**
 * @param {string | null} tier
 * @param {UniLang} lang
 * @returns {string}
 */
function formatSourceTierLabel(tier, lang) {
  const t = String(tier || "").toUpperCase();
  if (t === "A") return lang === "en" ? "Tier A" : "甲档";
  if (t === "B") return lang === "en" ? "Tier B" : "乙档";
  if (t === "C") return lang === "en" ? "Tier C" : "丙档";
  return "";
}

/**
 * @param {SourceBookMeta | null} meta
 * @param {string} edition
 * @param {string | null} tier
 * @param {boolean} hasOurs
 * @param {UniLang} lang
 * @returns {string}
 */
function formatSourceKindLabel(meta, edition, tier, hasOurs, lang) {
  if (!meta) return hasOurs ? (lang === "en" ? "Custom Expansion" : "我们的扩充") : "";
  if (meta.ours) return lang === "en" ? "Custom Expansion" : "我们的扩充";
  if (meta.ua) return lang === "en" ? "Unearthed Arcana" : "UA 测试";
  if (meta.official) {
    const edLbl = edition === "2024" ? "2024" : edition === "2014" ? "2014" : "";
    if (lang === "en") return edLbl ? `Official · ${edLbl}` : "Official";
    return edLbl ? `官方 · ${edLbl}` : "官方";
  }
  const tierLbl = formatSourceTierLabel(tier, lang);
  if (meta.partnered) {
    if (lang === "en") return tierLbl ? `Partnered · ${tierLbl}` : "Partnered";
    return tierLbl ? `合作 · ${tierLbl}` : "合作";
  }
  if (lang === "en") return tierLbl ? `Third-Party · ${tierLbl}` : "Third-Party";
  return tierLbl ? `第三方 · ${tierLbl}` : "第三方";
}

/**
 * @param {SourceBookMeta | null} meta
 * @param {string} edition
 * @param {boolean} hasOurs
 * @param {boolean} hasSourcesMap
 * @returns {SourceKind}
 */
function classifyMetaKind(meta, edition, hasOurs, hasSourcesMap) {
  if (hasOurs || meta?.ours) return "ours";
  if (meta?.ua) return "ua";
  if (hasSourcesMap && !meta?.official) return "3p";
  if (edition === "2024") return "off24";
  return "off14";
}

/**
 * @param {string} srcCode
 * @param {string | null} [oursSrc]
 * @param {SourcesMap | null} [sourcesMap]
 * @param {string} [editionHint]
 * @returns {SourceKind}
 */
export function classifySourceKind(srcCode, oursSrc = null, sourcesMap = null, editionHint = "") {
  const hit = lookupSourceEntry(srcCode, sourcesMap);
  const meta = hit?.meta || null;
  const code = hit?.code || String(srcCode || "").trim();
  const edition = normalizeSourceEdition(editionHint || meta?.edition || "", code);
  return classifyMetaKind(meta, edition, Boolean(oursSrc), Boolean(sourcesMap));
}

/**
 * Resolve a source code (and optional partial-translation `oursSrc`) into a single
 * canonical display contract backed by `manifest.sources`.
 *
 * @param {string | null | undefined} srcCode
 * @param {ResolveSourceDisplayOptions} [options]
 * @returns {SourceDisplayInfo | null}
 */
export function resolveSourceDisplay(
  srcCode,
  {oursSrc = null, sourcesMap = null, editionHint = "", lang = "zh"} = {}
) {
  const rawSrc = String(srcCode ?? "").trim();
  const rawOurs = String(oursSrc ?? "").trim();
  if (!rawSrc && !rawOurs) return null;

  const baseHit = rawSrc ? lookupSourceEntry(rawSrc, sourcesMap) : null;
  const oursHit = rawOurs ? lookupSourceEntry(rawOurs, sourcesMap) : null;
  const distinctOursBook =
    Boolean(oursHit) &&
    oursHit?.matchedBy !== "alias" &&
    (!baseHit || oursHit?.code.toLowerCase() !== baseHit.code.toLowerCase());

  const primaryHit = baseHit || oursHit;
  const meta = primaryHit?.meta || null;
  const code = primaryHit?.code || rawSrc || rawOurs;
  const abv =
    (distinctOursBook && oursHit?.meta.abv) ||
    meta?.abv ||
    (distinctOursBook ? oursHit?.code : "") ||
    code;

  const zhTitle = String(meta?.zh || meta?.name || "").trim();
  const enTitle = String(meta?.en || meta?.english || "").trim();
  const primaryTitle = lang === "en" ? enTitle || zhTitle : zhTitle || enTitle;
  const secondaryCandidate = lang === "en" ? zhTitle : enTitle;
  const secondaryTitle = secondaryCandidate && secondaryCandidate !== primaryTitle ? secondaryCandidate : null;

  const edition = normalizeSourceEdition(editionHint || meta?.edition || "", code);
  const rawYear =
    meta?.year != null && String(meta.year).trim()
      ? String(meta.year).trim()
      : typeof meta?.published === "string" && meta.published.trim().length >= 4
      ? meta.published.trim().slice(0, 4)
      : null;
  const tier = meta?.tier ? String(meta.tier) : null;
  const kind = classifyMetaKind(meta, edition, Boolean(rawOurs), Boolean(sourcesMap));

  const oursSource = rawOurs && rawOurs.toLowerCase() !== code.toLowerCase() ? rawOurs : null;
  const oursNote =
    oursSource && !meta?.ours
      ? lang === "en"
        ? `Custom ZH / Expansion (${oursSource})`
        : `含自家汉化 / 扩充 (${oursSource})`
      : null;

  return {
    code,
    abv,
    primaryTitle,
    secondaryTitle,
    kind,
    kindLabel: formatSourceKindLabel(meta, edition, tier, Boolean(rawOurs), lang),
    year: rawYear,
    oursSource,
    oursNote,
    known: Boolean(meta),
  };
}

/**
 * Stamp canonical source anchor attributes (`data-source-code`, optional `data-ours-source`)
 * onto a DOM element from a resolved `SourceDisplayInfo` or `{code, oursSource}` ref.
 *
 * @param {HTMLElement | null | undefined} node
 * @param {SourceAnchorRef | null | undefined} ref
 */
export function setSourceAnchor(node, ref) {
  if (!node) return;
  const code = String(ref?.code ?? "").trim();
  if (!code) {
    delete node.dataset.sourceCode;
    delete node.dataset.oursSource;
    return;
  }
  node.dataset.sourceCode = code;
  const oursSource = String(ref?.oursSource ?? "").trim();
  if (oursSource && oursSource.toLowerCase() !== code.toLowerCase()) node.dataset.oursSource = oursSource;
  else delete node.dataset.oursSource;
}

/**
 * @param {SourceTagOptions} [options]
 * @returns {HTMLSpanElement}
 */
export function renderSourceTag({
  srcCode = "",
  oursSrc = null,
  sourcesMap = null,
  editionHint = "",
  abv = "",
  variant = "nt",
} = {}) {
  const info = resolveSourceDisplay(srcCode, {oursSrc, sourcesMap, editionHint});
  const kind = info?.kind || classifySourceKind(srcCode, oursSrc, sourcesMap, editionHint);
  const label = abv || info?.abv || oursSrc || srcCode || "";

  if (variant === "list") {
    const span = el("span", "", label);
    span.style.setProperty("--tag", `var(--v3-k-${kind})`);
    setSourceAnchor(span, info);
    return span;
  }

  const styleKey = kind === "off24" ? "24" : kind === "off14" ? "14" : kind;
  const tag = el("span", `nt-tag nt-tag--${styleKey}`, label);
  tag.style.setProperty("--src", `var(--v3-k-${kind})`);
  setSourceAnchor(tag, info);
  return tag;
}

/**
 * @param {string | null | undefined} singleOnly
 * @param {LangBadgeOptions} [options]
 * @returns {HTMLElement | null}
 */
export function renderLangBadge(singleOnly, {lang = "zh", compact = false, fullText = false} = {}) {
  if (singleOnly !== "en" && singleOnly !== "zh") return null;
  const cls = compact ? "uni-row-lang" : "uni-lang-badge";
  let text;
  if (singleOnly === "en") {
    text = lang === "en" ? (compact ? "EN" : fullText ? "English Only" : "EN Only") : fullText ? "仅英文收录" : "仅英文";
  } else {
    text = lang === "en" ? (compact ? "ZH" : fullText ? "Chinese Only" : "ZH Only") : fullText ? "仅中文收录" : "仅中文";
  }
  return el(compact ? "small" : "span", cls, text);
}

/**
 * @param {number | "none" | null | undefined} tierIndex
 * @param {string[]} [tierNames]
 * @param {TierTagOptions} [options]
 * @returns {HTMLSpanElement | null}
 */
export function renderTierTag(tierIndex, tierNames = [], {noneLabel = ""} = {}) {
  if (tierIndex === "none") {
    const tag = el("span", "zp-tier-tag", noneLabel || "未评");
    tag.dataset.none = "";
    return tag;
  }
  if (typeof tierIndex !== "number" || !Number.isInteger(tierIndex) || !tierNames?.[tierIndex]) return null;
  const tag = el("span", "zp-tier-tag", tierNames[tierIndex]);
  tag.dataset.t = String(tierIndex);
  return tag;
}
