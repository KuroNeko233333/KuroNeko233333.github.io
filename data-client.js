// @ts-check
// Shared singleton client for `5etools-uni` runtime data, sharded entity lookup,
// scope/edition filtering, and language selection ("language is an option, not a filter").

import {buildEntityHref, normalizeBacklinkTargetId} from "./uni-routes.js?v=2e41ee97c5a0";
import {decodeMaybeGzipJson} from "./worker-fetch.js?v=2e41ee97c5a0";

/** @typedef {import("../types/uni.js").UniLang} UniLang */
/** @typedef {import("../types/uni.js").ManifestData} ManifestData */
/** @typedef {import("../types/uni.js").SourcesMap} SourcesMap */
/** @typedef {import("../types/uni.js").UniScopeContext} UniScopeContext */
/** @typedef {import("../types/uni.js").EntityRecord} EntityRecord */
/** @typedef {import("../types/uni.js").LocalizedTextSide} LocalizedTextSide */
/** @typedef {import("../types/uni.js").ResolvedTextSide} ResolvedTextSide */
/** @typedef {import("../types/uni.js").DisplayNamesResult} DisplayNamesResult */
/** @typedef {import("../types/uni.js").LocatedEntity} LocatedEntity */
/** @typedef {import("../types/uni.js").LoadedEntityResult} LoadedEntityResult */
/** @typedef {import("../types/uni.js").ClassIndexDoc} ClassIndexDoc */
/** @typedef {import("../types/uni.js").ClassesLookup} ClassesLookup */
/** @typedef {import("../types/uni.js").BacklinkTargetRecord} BacklinkTargetRecord */
/** @typedef {import("../types/uni.js").LoadedBacklinkBundle} LoadedBacklinkBundle */

/** @type {Promise<ManifestData> | null} */
let manifestPromise = null;
/** @type {ManifestData | null} */
let manifestData = null;
/** @type {Promise<ClassIndexDoc | null> | null} */
let classesIndexPromise = null;
/** @type {ClassIndexDoc | null} */
let classesIndexData = null;
/** @type {Promise<ClassesLookup> | null} */
let classesLookupPromise = null;
/** @type {ClassesLookup | null} */
let classesLookupData = null;
/** @type {Map<string, Promise<any>>} */
const shardCache = new Map();
const MAX_SHARDS = 32;
/** @type {Map<string, Promise<any>>} */
const locatorShardCache = new Map();
const MAX_LOCATOR_SHARDS = 64;
/** @type {Map<string, Promise<any>>} */
const searchIndexCache = new Map();
const MAX_SEARCH_INDEX_SHARDS = 1;
/** @type {Map<string, Promise<any>>} */
const backlinkShardCache = new Map();
const MAX_BACKLINK_SHARDS = 32;

export const SITE_ROOT_URL = new URL("./", import.meta.url);
export const WEB_BUILD_ID =
  typeof document !== "undefined"
    ? /** @type {HTMLMetaElement | null} */ (document.querySelector('meta[name="catalog-web"]'))?.content || ""
    : "";

/**
 * @param {string} relPath
 * @param {{useGzip?: boolean | null}} [options]
 * @returns {string}
 */
export function siteDataUrl(relPath, {useGzip = null} = {}) {
  const gz = useGzip ?? (manifestData?.objectEncoding === "gzip" && relPath !== "manifest.json");
  const u = new URL("data/" + relPath + (gz ? ".gz" : ""), SITE_ROOT_URL);
  if (WEB_BUILD_ID && WEB_BUILD_ID !== "1") u.searchParams.set("v", WEB_BUILD_ID);
  return u.href;
}

/**
 * @param {unknown} text
 * @returns {number}
 */
export function fnv1a64(text) {
  let h = 0x811c9dc5;
  for (const b of new TextEncoder().encode(String(text))) {
    h = Math.imul(h ^ b, 0x01000193) >>> 0;
  }
  return h & 63;
}

/**
 * @param {string} relPath
 * @param {{useGzip?: boolean | null}} [options]
 * @returns {Promise<any>}
 */
export async function fetchDataJson(relPath, {useGzip = null} = {}) {
  const manifest = relPath === "manifest.json" ? null : await getManifest();
  const gz = useGzip ?? (manifest?.objectEncoding === "gzip" && relPath !== "manifest.json");
  const url = siteDataUrl(relPath, {useGzip: gz});
  const resp = await fetch(url);
  if (!resp.ok) throw new Error(`找不到资料 ${relPath}（HTTP ${resp.status}）`);
  if (!gz) return resp.json();
  return decodeMaybeGzipJson(resp);
}

/**
 * @returns {Promise<ManifestData>}
 */
export function getManifest() {
  if (!manifestPromise) {
    manifestPromise = fetchDataJson("manifest.json", {useGzip: false})
      .then(doc => {
        manifestData = doc;
        if (typeof document !== "undefined" && typeof document.dispatchEvent === "function") {
          document.dispatchEvent(new CustomEvent("catalog-manifest", {detail: doc}));
        }
        return doc;
      })
      .catch(err => {
        manifestPromise = null;
        throw err;
      });
  }
  return manifestPromise;
}

/**
 * @returns {ManifestData | null}
 */
export function getManifestSync() {
  return manifestData;
}

/**
 * @param {import("../types/uni.js").ClassIndexDoc | null | undefined} cidx
 * @returns {ClassesLookup}
 */
export function buildClassesLookup(cidx) {
  /** @type {Map<string, import("../types/uni.js").ClassIndexEntry>} */
  const byClass = new Map();
  /** @type {Map<string, {cls: import("../types/uni.js").ClassIndexEntry; sub: import("../types/uni.js").ClassSubclassIndexEntry}>} */
  const bySub = new Map();
  for (const c of cidx?.classes || []) {
    if (c.id) byClass.set(c.id, c);
    for (const sc of c.subs || []) {
      if (sc.id && !sc.id.endsWith(":efa-bridge")) bySub.set(sc.id, {cls: c, sub: sc});
    }
  }
  return {byClass, bySub};
}

/**
 * @returns {ClassesLookup | null}
 */
export function getClassesLookupSync() {
  return classesLookupData;
}

/**
 * @returns {Promise<ClassIndexDoc | null>}
 */
export function loadClassesIndex() {
  if (classesIndexData) return Promise.resolve(classesIndexData);
  if (!classesIndexPromise) {
    classesIndexPromise = getManifest()
      .then(m => (typeof m?.classes === "string" ? fetchDataJson(m.classes) : null))
      .then(doc => {
        const typed = /** @type {ClassIndexDoc | null} */ (doc || null);
        classesIndexData = typed;
        return typed;
      })
      .catch(err => {
        classesIndexPromise = null;
        throw err;
      });
  }
  return classesIndexPromise;
}

/**
 * @returns {Promise<ClassesLookup>}
 */
export function ensureClassesLookup() {
  if (classesLookupData) return Promise.resolve(classesLookupData);
  if (!classesLookupPromise) {
    classesLookupPromise = loadClassesIndex()
      .then(doc => {
        classesLookupData = buildClassesLookup(doc);
        return classesLookupData;
      })
      .catch(err => {
        classesLookupPromise = null;
        throw err;
      });
  }
  return classesLookupPromise;
}

/**
 * @param {Map<string, Promise<any>>} cache
 * @param {string | null | undefined} relPath
 * @param {number} maxEntries
 * @returns {Promise<any>}
 */
function loadCachedShard(cache, relPath, maxEntries) {
  if (!relPath) return Promise.resolve(null);
  let pending = cache.get(relPath);
  if (!pending) {
    pending = fetchDataJson(relPath).catch(err => {
      if (cache.get(relPath) === pending) cache.delete(relPath);
      throw err;
    });
  }
  cache.delete(relPath);
  cache.set(relPath, pending);
  while (cache.size > maxEntries) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  return pending;
}

/**
 * @param {string | null | undefined} relPath
 * @param {number} [maxEntries]
 * @returns {Promise<any>}
 */
export function loadShard(relPath, maxEntries = MAX_SHARDS) {
  if (!relPath) return Promise.resolve(null);
  if (relPath.startsWith("locator/")) {
    return loadCachedShard(locatorShardCache, relPath, MAX_LOCATOR_SHARDS);
  }
  if (relPath === "search-index.json" || (manifestData?.search && relPath === manifestData.search)) {
    return loadCachedShard(searchIndexCache, relPath, MAX_SEARCH_INDEX_SHARDS);
  }
  return loadCachedShard(shardCache, relPath, Math.max(MAX_SHARDS, maxEntries || 0));
}

/**
 * Batch-load backlink target records into the dedicated backlink LRU cache,
 * deduplicating bucket fetches when multiple targets hash to the same shard.
 * @param {Iterable<string | null | undefined>} rawIds
 * @param {ManifestData | null} [manifestOverride]
 * @returns {Promise<Map<string, BacklinkTargetRecord | null>>}
 */
export async function loadBacklinkRecords(rawIds, manifestOverride = null) {
  /** @type {Map<string, BacklinkTargetRecord | null>} */
  const out = new Map();
  for (const raw of rawIds) {
    const tid = normalizeBacklinkTargetId(raw);
    if (tid && !out.has(tid)) out.set(tid, null);
  }
  if (!out.size) return out;
  const bl = (manifestOverride || (await getManifest()))?.backlinks;
  if (!bl) return out;

  /** @type {Map<string, {relPath: string; isHot: boolean}>} */
  const plan = new Map();
  /** @type {Map<string, Promise<any>>} */
  const shardPromises = new Map();
  for (const tid of out.keys()) {
    const hotPath = bl.hot && Object.hasOwn(bl.hot, tid) ? bl.hot[tid] : "";
    const relPath = hotPath || bl.buckets?.[fnv1a64(tid)] || "";
    if (!relPath) continue;
    plan.set(tid, {relPath, isHot: Boolean(hotPath)});
    if (!shardPromises.has(relPath)) {
      shardPromises.set(relPath, loadCachedShard(backlinkShardCache, relPath, MAX_BACKLINK_SHARDS));
    }
  }
  const entries = await Promise.all([...shardPromises.entries()].map(async ([p, pr]) => /** @type {const} */ ([p, await pr])));
  const loaded = new Map(entries);
  for (const [tid, {relPath, isHot}] of plan) {
    const data = loaded.get(relPath);
    if (data) out.set(tid, /** @type {BacklinkTargetRecord | null} */ ((isHot ? data : Object.hasOwn(data, tid) ? data[tid] : null) || null));
  }
  return out;
}

/**
 * @param {string | null | undefined} rawId
 * @param {ManifestData | null} [manifestOverride]
 * @returns {Promise<BacklinkTargetRecord | null>}
 */
export async function loadBacklinkRecord(rawId, manifestOverride = null) {
  const tid = normalizeBacklinkTargetId(rawId);
  return tid ? (await loadBacklinkRecords([tid], manifestOverride)).get(tid) ?? null : null;
}

/**
 * Load a target's backlink record and, when `fuzzy` is enabled, its reprint equivalence closure.
 * @param {string | null | undefined} rawId
 * @param {{fuzzy?: boolean; manifest?: ManifestData | null}} [options]
 * @returns {Promise<LoadedBacklinkBundle | null>}
 */
export async function loadBacklinkBundle(rawId, {fuzzy = false, manifest = null} = {}) {
  const targetId = normalizeBacklinkTargetId(rawId);
  if (!targetId) return null;
  const record = await loadBacklinkRecord(targetId, manifest);
  const reprintIds = record?.reprints ? [...record.reprints] : [];
  const reprintRecords = fuzzy && reprintIds.length ? await loadBacklinkRecords(reprintIds, manifest) : new Map();
  return {targetId, record, reprintIds, reprintRecords};
}

/**
 * @param {string | null | undefined} idOrLegacy
 * @param {string} [pageHint]
 * @returns {Promise<LocatedEntity | null>}
 */
export async function locateEntity(idOrLegacy, pageHint = "") {
  if (!idOrLegacy) return null;
  const key = String(idOrLegacy).trim();
  if (!key) return null;

  // Direct canonical ID (`domain:source:slug`)
  const bucketIdx = fnv1a64(key);
  const bucket = await loadShard(`locator/bucket-${bucketIdx.toString(16).padStart(2, "0")}.json`, 64);
  if (bucket?.byId?.[key]) {
    const [page, pack] = bucket.byId[key];
    return {id: key, page, pack};
  }

  // Legacy hash with page prefix (`spells|%e7%81%ab%e7%90%83%e6%9c%af_xphb`) or bare hash.
  // `parseRouteHash` decodes percent-encoded UTF-8 hashes (`诱捕打击_xphb`), so probe both raw and encoded forms.
  const candidates = [];
  const low = key.toLowerCase();
  const encoded = encodeURIComponent(low).toLowerCase();
  const forms = encoded !== low ? [low, encoded] : [low];
  for (const form of forms) {
    if (pageHint) candidates.push(`${pageHint}|${form}`);
    candidates.push(form);
  }

  for (const cand of candidates) {
    const bIdx = fnv1a64(cand);
    const b = bIdx === bucketIdx ? bucket : await loadShard(`locator/bucket-${bIdx.toString(16).padStart(2, "0")}.json`, 64);
    const resolvedId = b?.byLegacy?.[cand];
    if (resolvedId) {
      const idBucket = await loadShard(`locator/bucket-${fnv1a64(resolvedId).toString(16).padStart(2, "0")}.json`, 64);
      const hit = idBucket?.byId?.[resolvedId];
      if (hit) return {id: resolvedId, page: hit[0], pack: hit[1]};
    }
  }
  return null;
}

/**
 * @param {string | null | undefined} idOrLegacy
 * @param {string} [pageHint]
 * @returns {Promise<LoadedEntityResult | null>}
 */
export async function loadEntityById(idOrLegacy, pageHint = "") {
  const loc = await locateEntity(idOrLegacy, pageHint);
  if (!loc) return null;
  const pack = await loadShard(loc.pack);
  if (!pack) return null;
  if (loc.page === "classes" && pack.classes) {
    const all = [
      ...(pack.classes || []),
      ...(pack.subclasses || []),
      ...(pack.classFeatures || []),
      ...(pack.subclassFeatures || []),
    ];
    const entity = all.find(x => x.id === loc.id);
    return entity ? {entity, page: "classes", bundle: pack, id: loc.id} : null;
  }
  if (loc.page === "book" || loc.page === "adventure") {
    return {entity: pack, page: loc.page, id: loc.id};
  }
  const entity = pack[loc.id];
  return entity ? {entity, page: loc.page, id: loc.id} : null;
}

/**
 * Pick localized text side (`zh` or `en`) from an entity or row.
 * Language is an option, never a filter: single-language entries return their available side.
 * Optional `zhVariant` selects a specific Chinese translation from `text.zhAlts` by `rawSource` or 1-based index.
 * @param {EntityRecord | null | undefined} entity
 * @param {string} [preferredLang]
 * @param {string | null | undefined} [overrideLang]
 * @param {string | number | null} [zhVariant]
 * @returns {ResolvedTextSide}
 */
export function resolveTextSide(entity, preferredLang = "zh", overrideLang = null, zhVariant = null) {
  const want = overrideLang || preferredLang || "zh";
  const text = entity?.text || {};
  const hasZh = !!text.zh;
  const hasEn = !!text.en;
  const bilingual = hasZh && hasEn;
  /** @type {UniLang} */
  const activeLang = want === "en" ? (hasEn ? "en" : "zh") : hasZh ? "zh" : "en";
  /** @type {LocalizedTextSide | null | undefined} */
  let zhResolved = text.zh;
  if (hasZh && text.zh && zhVariant && zhVariant !== "default" && Array.isArray(text.zhAlts) && text.zhAlts.length) {
    /** @type {LocalizedTextSide | null} */
    let picked = null;
    if (typeof zhVariant === "number") {
      if (zhVariant > 0) picked = text.zhAlts[zhVariant - 1] || null;
    } else if (typeof zhVariant === "string") {
      const low = zhVariant.trim().toLowerCase();
      const primarySrc = String(text.zh.rawSource || "").trim().toLowerCase();
      const primaryTr = String(text.zh.translator || "").trim().toLowerCase();
      if (low && low !== primarySrc && low !== primaryTr) {
        picked =
          text.zhAlts.find(a => String(a?.rawSource || "").trim().toLowerCase() === low) ||
          text.zhAlts.find(a => String(a?.translator || "").trim().toLowerCase() === low) ||
          (low.startsWith("chm")
            ? text.zhAlts.find(a => String(a?.rawSource || "").trim().toLowerCase().startsWith("chm")) || null
            : null) ||
          (/^\d+$/.test(low) && Number(low) > 0 ? text.zhAlts[Number(low) - 1] || null : null);
      }
    }
    if (picked) {
      const baseFluff = text.zh.fluff;
      const mergedFluff = picked.fluff
        ? baseFluff?.images && !picked.fluff.images
          ? {...picked.fluff, images: baseFluff.images}
          : picked.fluff
        : baseFluff;
      zhResolved = mergedFluff ? {...picked, fluff: mergedFluff} : picked;
    }
  }
  const primary = (activeLang === "zh" ? zhResolved : text.en) || zhResolved || text.en || {name: ""};
  const secondary = activeLang === "zh" ? text.en : zhResolved;
  return {
    lang: activeLang,
    bilingual,
    singleOnly: !bilingual ? (hasEn ? "en" : "zh") : null,
    primary,
    secondary,
  };
}

/**
 * @param {{zh?: string | null; en?: string | null} | null | undefined} rowOrText
 * @param {string} [preferredLang]
 * @returns {DisplayNamesResult}
 */
export function displayNames(rowOrText, preferredLang = "zh") {
  const zh = rowOrText?.zh || "";
  const en = rowOrText?.en || "";
  if (preferredLang === "en") {
    const primary = en || zh;
    const secondary = en && zh && en !== zh ? zh : "";
    return {primary, secondary, singleOnly: !en && zh ? "zh" : null};
  }
  const primary = zh || en;
  const secondary = zh && en && zh !== en ? en : "";
  return {primary, secondary, singleOnly: !zh && en ? "en" : null};
}

/**
 * @param {string | null | undefined} srcCode
 * @param {string[] | null | undefined} reqSources
 * @param {string} page
 * @param {UniScopeContext | null | undefined} scopeState
 * @param {SourcesMap | null | undefined} sourcesMap
 * @param {string | null | undefined} [oursSrc]
 * @returns {boolean}
 */
export function sourceInScope(srcCode, reqSources, page, scopeState, sourcesMap, oursSrc = null) {
  if (!scopeState) return true;
  if (!srcCode && !oursSrc) return true;
  const matchedKey =
    srcCode && sourcesMap
      ? sourcesMap[srcCode]
        ? srcCode
        : Object.keys(sourcesMap).find(k => k.toLowerCase() === srcCode.toLowerCase())
      : undefined;
  const sm = /** @type {Record<string, any>} */ ((matchedKey && sourcesMap?.[matchedKey]) || {});
  const {mode, manualSources, excludedSources, strictManual} = scopeState;
  const lowSrc = (srcCode || "").toLowerCase();
  const isOursEntry = !!oursSrc;

  if (mode === "manual") {
    if (oursSrc && oursInScope(scopeState, sourcesMap, oursSrc)) {
      if (excludedSources?.has(lowSrc)) return false;
      return true;
    }
    if (excludedSources?.has(lowSrc)) return false;
    if (reqSources?.some(r => excludedSources?.has(String(r).toLowerCase()))) return false;
    if (!strictManual && !manualSources?.size) return true;
    return !!manualSources?.has(lowSrc);
  }
  if (mode === "official") {
    if (!sm.official) return false;
    return !(reqSources || []).some(r => {
      const rsm = sourcesMap?.[r];
      return rsm && !rsm.official;
    });
  }
  if (mode === "rec") {
    if (isOursEntry) return true;
    if (!(sm.official || sm.good)) return false;
    return !(reqSources || []).some(r => {
      const rsm = sourcesMap?.[r];
      return rsm && !(rsm.official || rsm.good);
    });
  }
  if (mode === "brew") {
    return !sm.official && (!!sm.good || isOursEntry);
  }
  if (mode === "all") {
    return page !== "bestiary" || sm.defaultOn !== false || isOursEntry;
  }
  return true;
}

/**
 * @param {UniScopeContext | null | undefined} scopeState
 * @param {SourcesMap | null | undefined} sourcesMap
 * @param {string | null | undefined} oursSourceCode
 * @returns {boolean}
 */
export function oursInScope(scopeState, sourcesMap, oursSourceCode) {
  if (!scopeState || !oursSourceCode) return false;
  const {mode, manualSources, excludedSources, strictManual} = scopeState;
  if (mode === "official") return false;
  if (mode === "manual") {
    const low = oursSourceCode.toLowerCase();
    const canon =
      Object.values(sourcesMap || {})
        .find(s => Array.isArray(s.aliasedFrom) && s.aliasedFrom.some(a => String(a).toLowerCase() === low))
        ?.code?.toLowerCase() || low;
    if (excludedSources?.has(low) || excludedSources?.has(canon)) return false;
    if (!strictManual && !manualSources?.size) return true;
    return !!(manualSources?.has(low) || manualSources?.has(canon));
  }
  return true; // rec, brew, all include `ours`
}

/**
 * @param {string} page
 * @param {string | null | undefined} id
 * @param {Record<string, string | number | null | undefined>} [params]
 * @returns {string}
 */
export function entityUrl(page, id, params = {}) {
  return buildEntityHref({page, id, baseUrl: SITE_ROOT_URL, preserveScope: true, params});
}
