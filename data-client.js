// Shared singleton client for `5etools-uni` runtime data, sharded entity lookup,
// scope/edition filtering, and language selection ("language is an option, not a filter").

let manifestPromise = null;
let manifestData = null;
let classesLookupPromise = null;
let classesLookupData = null;
const shardCache = new Map();
const MAX_SHARDS = 28;

export const SITE_ROOT_URL = new URL("./", import.meta.url);
export const WEB_BUILD_ID =
  typeof document !== "undefined" ? document.querySelector('meta[name="catalog-web"]')?.content || "" : "";

export function siteDataUrl(relPath, {useGzip = null} = {}) {
  const gz = useGzip ?? (manifestData?.objectEncoding === "gzip" && relPath !== "manifest.json");
  const u = new URL("data/" + relPath + (gz ? ".gz" : ""), SITE_ROOT_URL);
  if (WEB_BUILD_ID && WEB_BUILD_ID !== "1") u.searchParams.set("v", WEB_BUILD_ID);
  return u.href;
}

export function fnv1a64(text) {
  let h = 0x811c9dc5;
  for (const b of new TextEncoder().encode(String(text))) {
    h = Math.imul(h ^ b, 0x01000193) >>> 0;
  }
  return h & 63;
}

export async function fetchDataJson(relPath, {useGzip = null} = {}) {
  const manifest = relPath === "manifest.json" ? null : await getManifest();
  const gz = useGzip ?? (manifest?.objectEncoding === "gzip" && relPath !== "manifest.json");
  const url = siteDataUrl(relPath, {useGzip: gz});
  const resp = await fetch(url);
  if (!resp.ok) throw new Error(`找不到资料 ${relPath}（HTTP ${resp.status}）`);
  if (!gz) return resp.json();
  const bytes = new Uint8Array(await resp.arrayBuffer());
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) {
    return JSON.parse(new TextDecoder().decode(bytes));
  }
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Response(stream).json();
}

export function getManifest() {
  if (!manifestPromise) {
    manifestPromise = fetchDataJson("manifest.json", {useGzip: false})
      .then(doc => {
        manifestData = doc;
        document.dispatchEvent(new CustomEvent("catalog-manifest", {detail: doc}));
        return doc;
      })
      .catch(err => {
        manifestPromise = null;
        throw err;
      });
  }
  return manifestPromise;
}

export function getManifestSync() {
  return manifestData;
}

export function buildClassesLookup(cidx) {
  const byClass = new Map();
  const bySub = new Map();
  for (const c of cidx?.classes || []) {
    const cSrcLow = String(c.s || "").toLowerCase();
    const cEnLow = String(c.en || "").toLowerCase();
    if (c.id) byClass.set(c.id, c);
    if (cSrcLow && cEnLow) byClass.set(`${cSrcLow}|${cEnLow}`, c);
    for (const sc of c.subs || []) {
      const sSrcLow = String(sc.s || "").toLowerCase();
      const parts = String(sc.id || "").split(":");
      const subSlug = parts.length >= 5 ? parts[parts.length - 1].toLowerCase() : "";
      const cands = new Set([String(sc.en || "").toLowerCase(), String(sc.short || "").toLowerCase(), subSlug]);
      for (const cand of cands) {
        if (cand) bySub.set(`${cSrcLow}|${cEnLow}|${sSrcLow}|${cand}`, {cls: c, sub: sc});
      }
    }
  }
  return {byClass, bySub};
}

export function getClassesLookupSync() {
  return classesLookupData;
}

export function ensureClassesLookup() {
  if (classesLookupData) return Promise.resolve(classesLookupData);
  if (!classesLookupPromise) {
    classesLookupPromise = getManifest()
      .then(m => (m?.classes ? loadShard(m.classes, 32) : null))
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

export function loadShard(relPath, maxEntries = MAX_SHARDS) {
  if (!relPath) return Promise.resolve(null);
  let pending = shardCache.get(relPath);
  if (!pending) {
    pending = fetchDataJson(relPath).catch(err => {
      if (shardCache.get(relPath) === pending) shardCache.delete(relPath);
      throw err;
    });
  }
  shardCache.delete(relPath);
  shardCache.set(relPath, pending);
  while (shardCache.size > maxEntries) {
    shardCache.delete(shardCache.keys().next().value);
  }
  return pending;
}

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

  // Legacy hash with page prefix (`spells|%e7%81%ab%e7%90%83%e6%9c%af_xphb`) or bare hash
  const candidates = [];
  const low = key.toLowerCase();
  if (pageHint) candidates.push(`${pageHint}|${low}`);
  candidates.push(low);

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
 * @param {any} entity
 * @param {string} [preferredLang]
 * @param {string | null} [overrideLang]
 * @param {string | number | null} [zhVariant]
 */
export function resolveTextSide(entity, preferredLang = "zh", overrideLang = null, zhVariant = null) {
  const want = overrideLang || preferredLang || "zh";
  const text = entity?.text || {};
  const hasZh = !!text.zh;
  const hasEn = !!text.en;
  const bilingual = hasZh && hasEn;
  const activeLang = want === "en" ? (hasEn ? "en" : "zh") : (hasZh ? "zh" : "en");
  let zhResolved = text.zh;
  if (hasZh && zhVariant && zhVariant !== "default" && Array.isArray(text.zhAlts) && text.zhAlts.length) {
    let picked = null;
    if (typeof zhVariant === "number") {
      if (zhVariant > 0) picked = text.zhAlts[zhVariant - 1] || null;
    } else if (typeof zhVariant === "string") {
      const low = zhVariant.trim().toLowerCase();
      const primarySrc = String(text.zh.rawSource || "").trim().toLowerCase();
      if (low && low !== primarySrc) {
        picked =
          text.zhAlts.find(a => String(a?.rawSource || "").trim().toLowerCase() === low) ||
          (/^\d+$/.test(low) && Number(low) > 0 ? text.zhAlts[Number(low) - 1] || null : null);
      }
    }
    if (picked) {
      const baseFluff = text.zh?.fluff;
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

export function sourceInScope(srcCode, reqSources, page, scopeState, sourcesMap, oursSrc = null) {
  if (!srcCode && !oursSrc) return true;
  const sm =
    (srcCode &&
      (sourcesMap?.[srcCode] ||
        sourcesMap?.[Object.keys(sourcesMap || {}).find(k => k.toLowerCase() === srcCode.toLowerCase())])) ||
    {};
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

export function oursInScope(scopeState, sourcesMap, oursSourceCode) {
  if (!oursSourceCode) return false;
  const {mode, manualSources, excludedSources, strictManual} = scopeState;
  if (mode === "official") return false;
  if (mode === "manual") {
    const low = oursSourceCode.toLowerCase();
    const canon = Object.values(sourcesMap || {}).find(s => (s.aliasedFrom || []).some(a => a.toLowerCase() === low))?.code?.toLowerCase() || low;
    if (excludedSources?.has(low) || excludedSources?.has(canon)) return false;
    if (!strictManual && !manualSources?.size) return true;
    return !!(manualSources?.has(low) || manualSources?.has(canon));
  }
  return true; // rec, brew, all include `ours`
}

export function entityUrl(page, id, params = {}) {
  const u = new URL(page + ".html", SITE_ROOT_URL);
  const cur = new URL(location.href);
  for (const k of ["mode", "ed", "lang", "sources", "excludeSources", "sourceScope"]) {
    if (cur.searchParams.has(k)) u.searchParams.set(k, cur.searchParams.get(k));
  }
  for (const [k, v] of Object.entries(params)) {
    if (v != null && v !== "") u.searchParams.set(k, v);
  }
  if (id) u.hash = encodeURIComponent(id);
  return u.href;
}
