// @ts-check
// Centralized Global Reactive State Store (`5etools-uni`)
// Single source of truth for scope, edition, language, theme, motion, plain mode, and owner reviews toggle.
// Zero-build native ESM; safe to import and instantiate in headless Node tests.

import {bookInPreset, presetModes} from "./manual-sources.js?v=9704384460ab";

/** @typedef {import("../types/uni.js").UniLang} UniLang */
/** @typedef {import("../types/uni.js").UniEdition} UniEdition */
/** @typedef {import("../types/uni.js").UniSourceMode} UniSourceMode */
/** @typedef {import("../types/uni.js").UniTheme} UniTheme */
/** @typedef {import("../types/uni.js").SourceBookMeta} SourceBookMeta */
/** @typedef {import("../types/uni.js").StorageLike} StorageLike */
/** @typedef {import("../types/uni.js").UniState} UniState */
/** @typedef {import("../types/uni.js").UniScopeContext} UniScopeContext */
/** @typedef {import("../types/uni.js").UniSearchScopeSettings} UniSearchScopeSettings */
/** @typedef {import("../types/uni.js").UniStoreMeta} UniStoreMeta */
/** @typedef {import("../types/uni.js").UniStoreListener} UniStoreListener */
/** @typedef {import("../types/uni.js").UniMutationOptions} UniMutationOptions */
/** @typedef {import("../types/uni.js").UniModeMutationOptions} UniModeMutationOptions */
/** @typedef {import("../types/uni.js").UniHydrateOptions} UniHydrateOptions */
/** @typedef {import("../types/uni.js").UniManualUpdate} UniManualUpdate */
/** @typedef {import("../types/uni.js").UniStoreOptions} UniStoreOptions */
/** @typedef {import("../types/uni.js").UniStore} UniStore */

/** @type {Array<{value: UniSourceMode, label: string}>} */
export const MODE_OPTIONS = [
  {value: "rec", label: "推荐"},
  {value: "official", label: "常规"},
  {value: "all", label: "全部"},
  {value: "brew", label: "只看第三方"},
  {value: "manual", label: "手动"},
];

/** @type {Array<{value: UniEdition, label: string}>} */
export const EDITION_OPTIONS = [
  {value: "24", label: "5.5e"},
  {value: "14", label: "5e"},
  {value: "", label: "两版"},
];

/** @type {Array<{value: UniLang, label: string}>} */
export const LANG_OPTIONS = [
  {value: "zh", label: "中文"},
  {value: "en", label: "English"},
];

/** @type {Set<UniSourceMode>} */
const VALID_MODES = new Set(MODE_OPTIONS.map(o => o.value));
/** @type {Set<UniEdition>} */
const VALID_EDITIONS = new Set(EDITION_OPTIONS.map(o => o.value));
/** @type {Set<UniLang>} */
const VALID_LANGS = new Set(LANG_OPTIONS.map(o => o.value));

export const STORAGE_KEYS = /** @type {const} */ ({
  mode: "5etools-uni.sourceMode",
  manualPreset: "5etools-uni.manualSourcePreset",
  manualSources: "5etools-uni.manualSources",
  excludedSources: "5etools-uni.manualSourcesExcluded",
  edition: "5etools-uni.edition",
  lang: "5etools-uni.lang",
  theme: "5etools-uni.theme",
  motion: "5etools-uni.motion",
  plain: "5etools-uni.plain",
  reviews: "5etools-uni.reviews",
  zhAlts: "5etools-uni.zhAlts",
});

/**
 * @param {unknown} vals
 * @returns {Set<string>}
 */
const normalizeSet = vals => new Set((Array.isArray(vals) ? vals : []).map(v => String(v).toLowerCase()));

/**
 * @param {string | null | undefined} k
 * @returns {k is string}
 */
const validPreset = k => typeof k === "string" && (presetModes.has(k) || ["custom-short", "custom-full"].includes(k));

/**
 * @returns {StorageLike | null}
 */
function defaultStorage() {
  try {
    return typeof localStorage !== "undefined" ? localStorage : null;
  } catch {
    return null;
  }
}

/**
 * @param {UniStoreOptions} [options]
 * @returns {UniStore}
 */
export function createUniStore({storage = defaultStorage(), doc = typeof document !== "undefined" ? document : null} = {}) {
  /** @param {string} key */
  const read = key => {
    try {
      return storage?.getItem?.(key) ?? null;
    } catch {
      return null;
    }
  };
  /**
   * @param {string} key
   * @param {string} val
   */
  const write = (key, val) => {
    try {
      storage?.setItem?.(key, String(val));
    } catch {}
  };

  /**
   * @template {string} T
   * @param {string | null | undefined} val
   * @param {Set<T>} validSet
   * @param {T} fallback
   * @returns {T}
   */
  const pickValid = (val, validSet, fallback) =>
    val != null && validSet.has(/** @type {T} */ (val)) ? /** @type {T} */ (val) : fallback;

  const initialMode = pickValid(read(STORAGE_KEYS.mode), VALID_MODES, "rec");
  /** @type {UniTheme} */
  const initialTheme =
    doc?.documentElement?.dataset?.uniTheme === "night" || read(STORAGE_KEYS.theme) === "night" ? "night" : "day";
  const initialPlain =
    doc?.documentElement?.dataset?.uniPlain === "1" || read(STORAGE_KEYS.plain) === "1";

  /** @type {UniState} */
  const state = {
    mode: initialMode,
    appliedMode: initialMode,
    manualPreset: null,
    manualSources: undefined,
    excludedSources: new Set(),
    seededManual: false,
    edition: pickValid(read(STORAGE_KEYS.edition), VALID_EDITIONS, "24"),
    lang: pickValid(read(STORAGE_KEYS.lang), VALID_LANGS, "zh"),
    theme: initialTheme,
    motion: read(STORAGE_KEYS.motion) !== "0",
    plain: initialPlain,
    reviewsOn: read(STORAGE_KEYS.reviews) !== "0",
    zhAltsOn: read(STORAGE_KEYS.zhAlts) !== "0",
  };
  if (doc?.documentElement) {
    doc.documentElement.dataset.uniZhAlts = state.zhAltsOn ? "1" : "0";
  }

  const storedPreset = read(STORAGE_KEYS.manualPreset);
  if (validPreset(storedPreset)) state.manualPreset = storedPreset;
  try {
    const rawInc = read(STORAGE_KEYS.manualSources);
    const parsedInc = rawInc ? JSON.parse(rawInc) : null;
    if (Array.isArray(parsedInc)) state.manualSources = normalizeSet(parsedInc);
  } catch {}
  try {
    const rawExc = read(STORAGE_KEYS.excludedSources);
    const parsedExc = rawExc ? JSON.parse(rawExc) : null;
    if (Array.isArray(parsedExc)) state.excludedSources = normalizeSet(parsedExc);
  } catch {}

  /** @type {Set<{keys: Set<string> | null, fn: UniStoreListener}>} */
  const listeners = new Set();

  /**
   * @param {string | string[]} changedKeys
   * @param {UniStoreMeta} [meta]
   */
  function notify(changedKeys, meta = {}) {
    const keys = Array.isArray(changedKeys) ? changedKeys : [changedKeys];
    const snap = getState();
    for (const entry of [...listeners]) {
      if (!entry.keys || keys.some(k => entry.keys?.has(k))) {
        entry.fn(snap, keys, meta);
      }
    }
  }

  /** @returns {UniState} */
  function getState() {
    return {...state};
  }

  /**
   * @param {string | string[] | UniStoreListener} keysOrFn
   * @param {UniStoreListener} [maybeFn]
   * @returns {() => void}
   */
  function subscribe(keysOrFn, maybeFn) {
    const fn = typeof keysOrFn === "function" ? keysOrFn : maybeFn;
    if (typeof fn !== "function") return () => {};
    const entry = {
      keys: typeof keysOrFn === "function" ? null : new Set(Array.isArray(keysOrFn) ? keysOrFn : [keysOrFn]),
      fn,
    };
    listeners.add(entry);
    return () => {
      listeners.delete(entry);
    };
  }

  /**
   * @param {string} presetKey
   * @param {SourceBookMeta[]} [sourceBooks]
   */
  function startManualPreset(presetKey, sourceBooks = []) {
    state.manualPreset = presetModes.has(presetKey) ? presetKey : "rec";
    state.manualSources = new Set(
      (sourceBooks || []).filter(b => bookInPreset(b, state.manualPreset)).map(b => b.code.toLowerCase())
    );
    state.excludedSources = new Set();
    state.seededManual = true;
  }

  /**
   * @param {Map<string, SourceBookMeta> | null} [sourceBookIndex]
   */
  function persistManual(sourceBookIndex = null) {
    /** @param {string} k */
    const codeFn = k => sourceBookIndex?.get(k)?.code || k;
    write(STORAGE_KEYS.manualSources, JSON.stringify([...(state.manualSources || [])].map(codeFn)));
    write(STORAGE_KEYS.excludedSources, JSON.stringify([...state.excludedSources].map(codeFn)));
    if (state.manualPreset) write(STORAGE_KEYS.manualPreset, state.manualPreset);
  }

  /**
   * @param {string} nextMode
   * @param {UniModeMutationOptions} [options]
   * @returns {boolean}
   */
  function setMode(nextMode, {sourceBooks = null, persist = true, silent = false, source = "user"} = {}) {
    const valid = pickValid(nextMode, VALID_MODES, "rec");
    const prev = state.appliedMode;
    const changed = valid !== state.mode;
    state.mode = valid;
    state.appliedMode = valid;
    if (persist) write(STORAGE_KEYS.mode, valid);
    if (valid === "manual" && (!state.manualSources || state.seededManual) && sourceBooks) {
      startManualPreset(prev, sourceBooks);
    }
    if (changed && !silent) notify(["mode"], {source, prevMode: prev});
    return changed;
  }

  /**
   * @param {string} nextEd
   * @param {UniMutationOptions} [options]
   * @returns {boolean}
   */
  function setEdition(nextEd, {persist = true, silent = false, source = "user"} = {}) {
    const valid = pickValid(nextEd, VALID_EDITIONS, "24");
    const changed = valid !== state.edition;
    state.edition = valid;
    if (persist) write(STORAGE_KEYS.edition, valid);
    if (changed && !silent) notify(["edition"], {source});
    return changed;
  }

  /**
   * @param {string} nextLang
   * @param {UniMutationOptions} [options]
   * @returns {boolean}
   */
  function setLang(nextLang, {persist = true, silent = false, source = "user"} = {}) {
    const valid = pickValid(nextLang, VALID_LANGS, "zh");
    const changed = valid !== state.lang;
    state.lang = valid;
    if (persist) write(STORAGE_KEYS.lang, valid);
    if (changed && !silent) notify(["lang"], {source});
    return changed;
  }

  /**
   * @param {UniMutationOptions} [opts]
   * @returns {boolean}
   */
  function toggleLang(opts = {}) {
    return setLang(state.lang === "en" ? "zh" : "en", opts);
  }

  /**
   * @param {UniManualUpdate} [update]
   * @param {Map<string, SourceBookMeta> | null} [sourceBookIndex]
   */
  function updateManualSources({codes = [], checked = false, exclude = null} = {}, sourceBookIndex = null) {
    const next = new Set(state.manualSources || []);
    const skipped = new Set(state.excludedSources || []);
    if (exclude) {
      if (skipped.has(exclude)) skipped.delete(exclude);
      else {
        skipped.add(exclude);
        next.delete(exclude);
      }
    } else {
      for (const c of codes) {
        if (checked) {
          next.add(c);
          skipped.delete(c);
        } else {
          next.delete(c);
        }
      }
    }
    state.manualPreset = "custom-full";
    state.manualSources = next;
    state.excludedSources = skipped;
    state.seededManual = false;
    persistManual(sourceBookIndex);
    notify(["manual"], {source: "user"});
  }

  /**
   * @param {string} preset
   * @param {SourceBookMeta[]} [sourceBooks]
   * @param {Map<string, SourceBookMeta> | null} [sourceBookIndex]
   */
  function applyManualPreset(preset, sourceBooks = [], sourceBookIndex = null) {
    if (preset === "none") {
      state.manualPreset = "custom-full";
      state.manualSources = new Set();
      state.excludedSources = new Set();
      state.seededManual = false;
    } else {
      startManualPreset(preset, sourceBooks);
    }
    persistManual(sourceBookIndex);
    notify(["manual"], {source: "user"});
  }

  /**
   * @param {string} nextTheme
   * @param {UniMutationOptions} [options]
   * @returns {boolean}
   */
  function setTheme(nextTheme, {persist = true, silent = false, source = "user"} = {}) {
    /** @type {UniTheme} */
    const valid = nextTheme === "night" ? "night" : "day";
    const changed = valid !== state.theme;
    state.theme = valid;
    if (doc?.documentElement) doc.documentElement.dataset.uniTheme = valid;
    if (persist) write(STORAGE_KEYS.theme, valid);
    if (changed && !silent) notify(["theme"], {source});
    return changed;
  }

  /**
   * @param {boolean} on
   * @param {UniMutationOptions} [options]
   * @returns {boolean}
   */
  function setMotionPref(on, {persist = true, silent = false, source = "user"} = {}) {
    const next = Boolean(on);
    const changed = next !== state.motion;
    state.motion = next;
    if (persist) write(STORAGE_KEYS.motion, next ? "1" : "0");
    if (changed && !silent) notify(["motion"], {source});
    return changed;
  }

  /**
   * @param {boolean} on
   * @param {UniMutationOptions} [options]
   * @returns {boolean}
   */
  function setPlain(on, {persist = true, silent = false, source = "user"} = {}) {
    const next = Boolean(on);
    const changed = next !== state.plain;
    state.plain = next;
    if (doc?.documentElement) {
      if (next) doc.documentElement.dataset.uniPlain = "1";
      else delete doc.documentElement.dataset.uniPlain;
    }
    if (persist) write(STORAGE_KEYS.plain, next ? "1" : "0");
    if (changed && !silent) notify(["plain"], {source});
    return changed;
  }

  /**
   * @param {boolean} on
   * @param {UniMutationOptions} [options]
   * @returns {boolean}
   */
  function setReviewsOn(on, {persist = true, silent = false, source = "user"} = {}) {
    const next = Boolean(on);
    const changed = next !== state.reviewsOn;
    state.reviewsOn = next;
    if (persist) write(STORAGE_KEYS.reviews, next ? "1" : "0");
    if (changed && !silent) notify(["reviewsOn"], {source});
    return changed;
  }

  /**
   * @param {boolean} on
   * @param {UniMutationOptions} [options]
   * @returns {boolean}
   */
  function setZhAltsOn(on, {persist = true, silent = false, source = "user"} = {}) {
    const next = Boolean(on);
    const changed = next !== state.zhAltsOn;
    state.zhAltsOn = next;
    if (doc?.documentElement) doc.documentElement.dataset.uniZhAlts = next ? "1" : "0";
    if (persist) write(STORAGE_KEYS.zhAlts, next ? "1" : "0");
    if (changed && !silent) notify(["zhAltsOn"], {source});
    return changed;
  }

  /**
   * @param {UniMutationOptions} [opts]
   * @returns {boolean}
   */
  function toggleZhAlts(opts = {}) {
    return setZhAltsOn(!state.zhAltsOn, opts);
  }

  /**
   * @param {URL | string} urlOrString
   * @param {{preferences?: string} | null} [historyState]
   * @param {UniHydrateOptions} [options]
   * @returns {{params: URLSearchParams, url: URL}}
   */
  function hydrateFromUrl(urlOrString, historyState = null, {persist = true, silent = true, sourceBooks = null} = {}) {
    const url = urlOrString instanceof URL ? urlOrString : new URL(String(urlOrString));
    const p = new URLSearchParams(historyState?.preferences ?? url.search);
    const hasManualParams = ["sources", "excludeSources", "sourceScope"].some(k => p.has(k));

    const nextMode = pickValid(
      p.get("mode") ?? (hasManualParams ? "manual" : read(STORAGE_KEYS.mode)),
      VALID_MODES,
      "rec"
    );
    const nextEd = pickValid(p.get("ed") ?? read(STORAGE_KEYS.edition), VALID_EDITIONS, "24");
    const nextLang = pickValid(p.get("lang") ?? read(STORAGE_KEYS.lang), VALID_LANGS, "zh");

    state.mode = nextMode;
    state.appliedMode = nextMode;
    state.edition = nextEd;
    state.lang = nextLang;
    state.seededManual = false;

    const rawPreset = hasManualParams ? p.get("sourceScope") : read(STORAGE_KEYS.manualPreset);
    state.manualPreset = validPreset(rawPreset) ? rawPreset : null;

    try {
      const rawSrc = hasManualParams ? p.get("sources") : read(STORAGE_KEYS.manualSources);
      const saved = rawSrc ? JSON.parse(rawSrc) : null;
      state.manualSources = Array.isArray(saved) ? normalizeSet(saved) : hasManualParams ? new Set() : undefined;
    } catch {
      state.manualSources = hasManualParams ? new Set() : undefined;
    }

    try {
      const rawExc = hasManualParams ? p.get("excludeSources") : read(STORAGE_KEYS.excludedSources);
      state.excludedSources = normalizeSet(rawExc ? JSON.parse(rawExc) : []);
    } catch {
      state.excludedSources = new Set();
    }

    if (state.mode === "manual" && !state.manualSources && sourceBooks) {
      startManualPreset(read(STORAGE_KEYS.mode) || "rec", sourceBooks);
    }

    if (persist) {
      write(STORAGE_KEYS.mode, state.mode);
      write(STORAGE_KEYS.edition, state.edition);
      write(STORAGE_KEYS.lang, state.lang);
    }

    if (!silent) notify(["mode", "edition", "lang", "manual"], {source: "hydrate"});
    return {params: p, url};
  }

  /**
   * @param {URL} url
   * @param {Map<string, SourceBookMeta> | null} [sourceBookIndex]
   */
  function writeManualParams(url, sourceBookIndex = null) {
    for (const k of ["sources", "excludeSources", "sourceScope"]) url.searchParams.delete(k);
    if (state.mode !== "manual") return;
    /** @param {string} k */
    const codeFn = k => sourceBookIndex?.get(k)?.code || k;
    if (state.manualSources) url.searchParams.set("sources", JSON.stringify([...state.manualSources].map(codeFn)));
    if (state.excludedSources.size) {
      url.searchParams.set("excludeSources", JSON.stringify([...state.excludedSources].map(codeFn)));
    }
    if (state.manualPreset) url.searchParams.set("sourceScope", state.manualPreset);
  }

  /**
   * @param {URL} url
   * @param {Map<string, SourceBookMeta> | null} [sourceBookIndex]
   */
  function writeScopeParams(url, sourceBookIndex = null) {
    url.searchParams.set("mode", state.mode);
    url.searchParams.set("ed", state.edition);
    if (state.lang === "en") url.searchParams.set("lang", "en");
    else url.searchParams.delete("lang");
    writeManualParams(url, sourceBookIndex);
  }

  /** @returns {string} */
  function effectiveMode() {
    return state.mode === "manual" && state.manualPreset && presetModes.has(state.manualPreset)
      ? state.manualPreset
      : state.mode;
  }

  /**
   * @param {Map<string, SourceBookMeta> | null} [sourceBookIndex]
   * @returns {UniScopeContext}
   */
  function getScopeContext(sourceBookIndex = null) {
    return {
      mode: effectiveMode(),
      edition: state.edition,
      lang: state.lang,
      manualSources: state.manualSources,
      excludedSources: state.excludedSources,
      strictManual: !!state.manualPreset,
      sourceCode: k => sourceBookIndex?.get(String(k).toLowerCase())?.code || k,
    };
  }

  /** @returns {UniSearchScopeSettings} */
  function getSearchScopeSettings() {
    return {
      included: [...(state.manualSources || [])],
      excluded: [...state.excludedSources],
      includeNone: !!state.manualPreset && !state.manualSources?.size,
    };
  }

  return {
    getState,
    subscribe,
    setMode,
    setEdition,
    setLang,
    toggleLang,
    startManualPreset,
    updateManualSources,
    applyManualPreset,
    setTheme,
    setMotionPref,
    setPlain,
    setReviewsOn,
    setZhAltsOn,
    toggleZhAlts,
    hydrateFromUrl,
    writeManualParams,
    writeScopeParams,
    effectiveMode,
    getScopeContext,
    getSearchScopeSettings,
  };
}

/** @type {UniStore} */
export const uniStore = createUniStore();
