// @ts-check
// Global Search — one trigger in the bar, one dialog that unfolds over it, one result list.
// Includes an opt-in Brute-Force Full-Text / Regex mode with explicit pre-search range selection.
// Results open the entry directly; the shell's link interception closes the dialog and hands focus to the content.
import {appendHighlightedSnippet} from "./brute-search.js?v=2e41ee97c5a0";
import {motionOn, resizeElement} from "./kit/motion.js?v=2e41ee97c5a0";
import {bindDisclosure} from "./kit/uni-controls.js?v=2e41ee97c5a0";
import {preserveScroll} from "./kit/uni-dom.js?v=2e41ee97c5a0";
import {icon} from "./kit/uni-icons.js?v=2e41ee97c5a0";
import {bindSearchInput, isTextEntryTarget} from "./kit/uni-ui.js?v=2e41ee97c5a0";
import {resolveSourceDisplay, setSourceAnchor} from "./uni-source.js?v=2e41ee97c5a0";
import {uniStore} from "./uni-store.js?v=2e41ee97c5a0";
import {buildEntityHref} from "./uni-routes.js?v=2e41ee97c5a0";
import {getManifest, displayNames, siteDataUrl, SITE_ROOT_URL} from "./data-client.js?v=2e41ee97c5a0";
import {currentKind, searchScopeSettings} from "./router.js?v=2e41ee97c5a0";

/** @typedef {import("../types/uni.js").ManifestData} ManifestData */
/** @typedef {import("../types/uni.js").UniLang} UniLang */
/** @typedef {import("../types/uni.js").FulltextShardId} FulltextShardId */
/** @typedef {import("../types/uni.js").FulltextIndexDoc} FulltextIndexDoc */
/** @typedef {import("../types/uni.js").FulltextMatchRange} FulltextMatchRange */
/** @typedef {import("../types/uni.js").FulltextSearchHit} FulltextSearchHit */
/** @typedef {import("../types/uni.js").FulltextSearchResult} FulltextSearchResult */
/** @typedef {{id: string; p: string; s: string; oursSrc?: string | null; zh?: string | null; en?: string | null; kZh?: string; kEn?: string; pg?: string | number; clsId?: string | null; subId?: string | null; tr?: Array<string | number>; _outside?: boolean; _fuzzy?: boolean}} SearchDoc */
/** @typedef {{items: Array<{doc: SearchDoc}>; total: number; outside: number}} SearchWorkerResult */
/** @typedef {{phase: "fetching" | "scanning"; shardId: FulltextShardId; doneShards: number; totalShards: number; hitsSoFar: number}} FulltextProgress */

const PAGE_SIZE = 30;
const SCAN_WATCHDOG_MS = 2200;

/** @type {ReadonlyArray<{id: FulltextShardId; file: string; zh: string; en: string; lang: "zh" | "en" | "bi"}>} */
const FULLTEXT_SHARDS = [
  {id: "rec_zh", file: "fulltext/rec-zh.json", zh: "推荐词条·中", en: "Rec Entries · ZH", lang: "zh"},
  {id: "rec_en", file: "fulltext/rec-en.json", zh: "推荐词条·英", en: "Rec Entries · EN", lang: "en"},
  {id: "rest_zh", file: "fulltext/rest-zh.json", zh: "其余词条/多译本·中", en: "3P & Alts · ZH", lang: "zh"},
  {id: "rest_en", file: "fulltext/rest-en.json", zh: "其余词条·英", en: "3P Entries · EN", lang: "en"},
  {id: "books_zh", file: "fulltext/books-zh.json", zh: "规则书·中", en: "Books · ZH", lang: "zh"},
  {id: "books_en", file: "fulltext/books-en.json", zh: "规则书·英", en: "Books · EN", lang: "en"},
  {id: "adventures_zh", file: "fulltext/adventures-zh.json", zh: "冒险模组·中", en: "Adventures · ZH", lang: "zh"},
  {id: "adventures_en", file: "fulltext/adventures-en.json", zh: "冒险模组·英", en: "Adventures · EN", lang: "en"},
  {id: "reviews", file: "fulltext/reviews.json", zh: "站长评价", en: "Reviews", lang: "bi"},
];
const SHARD_DEF_BY_ID = new Map(FULLTEXT_SHARDS.map(s => [s.id, s]));

/**
 * @param {string} zh
 * @param {string} en
 */
const L = (zh, en) => (uniStore.getState().lang === "en" ? en : zh);

/**
 * @param {string} cls
 * @param {string} text
 */
function span(cls, text) {
  const el = document.createElement("span");
  el.className = cls;
  el.textContent = text;
  return el;
}

/**
 * @param {string} cls
 * @param {string} text
 */
function block(cls, text) {
  const el = document.createElement("div");
  el.className = cls;
  el.textContent = text;
  return el;
}

/**
 * @param {FulltextShardId} shardId
 * @param {UniLang} lang
 */
function shardLabel(shardId, lang) {
  const def = SHARD_DEF_BY_ID.get(shardId);
  return def ? (lang === "en" ? def.en : def.zh) : shardId;
}

// Fast name-search Worker client
/** @type {Worker | null} */
let worker = null;
let workerReqId = 0;
/** @type {Map<number, {resolve: (val: any) => void; reject: (err: Error) => void}>} */
const workerTasks = new Map();

/**
 * @param {string} cmd
 * @param {string} query
 * @param {Record<string, unknown>} options
 * @param {string} indexUrl
 * @returns {Promise<any>}
 */
function callWorker(cmd, query, options, indexUrl) {
  if (!worker) {
    worker = new Worker(new URL("./search-worker.js?v=2e41ee97c5a0", import.meta.url), {type: "module"});
    worker.onmessage = ({data: {id, result, error}}) => {
      const task = workerTasks.get(id);
      if (!task) return;
      workerTasks.delete(id);
      if (error) task.reject(new Error(error));
      else task.resolve(result);
    };
    worker.onerror = ev => {
      worker?.terminate();
      worker = null;
      for (const task of workerTasks.values()) task.reject(new Error(ev.message || L("搜索服务异常", "Search worker failed")));
      workerTasks.clear();
    };
  }
  const activeWorker = worker;
  return new Promise((resolve, reject) => {
    const id = ++workerReqId;
    workerTasks.set(id, {resolve, reject});
    activeWorker.postMessage({id, cmd, indexUrl, query, options});
  });
}

// Brute-force full-text / regex Worker client with scanning ReDoS watchdog
/** @type {Worker | null} */
let ftWorker = null;
let ftReqId = 0;
let activeFtReqId = 0;
/** @type {ReturnType<typeof setTimeout> | null} */
let ftWatchdog = null;
/** @type {Map<number, {resolve: (val: FulltextSearchResult) => void; reject: (err: Error) => void; onProgress?: (p: FulltextProgress) => void}>} */
const ftTasks = new Map();

function clearFtWatchdog() {
  if (ftWatchdog !== null) {
    clearTimeout(ftWatchdog);
    ftWatchdog = null;
  }
}

/** @param {string} reason */
function terminateFtWorker(reason) {
  clearFtWatchdog();
  activeFtReqId = 0;
  ftWorker?.terminate();
  ftWorker = null;
  const err = new Error(reason);
  for (const task of ftTasks.values()) task.reject(err);
  ftTasks.clear();
}

function cancelActiveFtSearch() {
  clearFtWatchdog();
  if (!activeFtReqId) return;
  const targetId = activeFtReqId;
  activeFtReqId = 0;
  ftTasks.delete(targetId);
  ftWorker?.postMessage({cmd: "cancel", targetId});
}

/**
 * @param {Array<{id: FulltextShardId; url: string}>} shards
 * @param {string} query
 * @param {Record<string, unknown>} options
 * @param {(p: FulltextProgress) => void} onProgress
 * @returns {Promise<FulltextSearchResult>}
 */
function callFtWorker(shards, query, options, onProgress) {
  cancelActiveFtSearch();
  if (!ftWorker) {
    ftWorker = new Worker(new URL("./fulltext-worker.js?v=2e41ee97c5a0", import.meta.url), {type: "module"});
    ftWorker.onmessage = ({data}) => {
      const {id, progress, result, error} = /** @type {{id: number; progress?: FulltextProgress; result?: FulltextSearchResult; error?: string}} */ (data);
      const task = ftTasks.get(id);
      if (!task) return;
      if (progress) {
        if (id !== activeFtReqId) return;
        clearFtWatchdog();
        task.onProgress?.(progress);
        if (progress.phase === "scanning") {
          ftWatchdog = setTimeout(() => {
            terminateFtWorker(
              L(
                "正则表达式回溯超时，请简化量词或缩小模式",
                "Regex timed out due to catastrophic backtracking; please simplify the pattern"
              )
            );
          }, SCAN_WATCHDOG_MS);
        }
        return;
      }
      if (id === activeFtReqId) {
        clearFtWatchdog();
        activeFtReqId = 0;
      }
      ftTasks.delete(id);
      if (error) task.reject(new Error(error));
      else if (result) task.resolve(result);
    };
    ftWorker.onerror = ev => {
      terminateFtWorker(ev.message || L("全文搜索服务异常", "Full-text search worker failed"));
    };
  }
  const activeWorker = ftWorker;
  return new Promise((resolve, reject) => {
    const id = ++ftReqId;
    activeFtReqId = id;
    ftTasks.set(id, {resolve, reject, onProgress});
    activeWorker.postMessage({id, cmd: "search", shards, query, options});
  });
}

/** @param {ManifestData} m */
const searchIndexUrl = m => siteDataUrl(m.search || "search-index.json", {useGzip: m.objectEncoding === "gzip"});

/**
 * @param {SearchDoc} doc
 * @param {UniLang} lang
 */
function formatDetail(doc, lang) {
  const tr = doc.tr || [];
  if (doc.p === "bestiary") {
    const tp = lang === "en" ? tr[2] || tr[0] : tr[0];
    return tp ? `${tp} · CR ${tr[1] || "?"}` : "";
  }
  if (doc.p === "spells") {
    const lvl = tr[0];
    const sch = lang === "en" ? tr[2] || tr[1] : tr[1];
    const lvlStr = lang === "en" ? (lvl === 0 ? "Cantrip" : `Level ${lvl}`) : lvl === 0 ? "戏法" : `${lvl} 环`;
    return [lvlStr, sch].filter(Boolean).join(" · ");
  }
  if (doc.p === "items") {
    const r = lang === "en" ? tr[2] || tr[0] : tr[1] || tr[0];
    return r ? (lang === "en" ? `Rarity: ${r}` : `稀有度：${r}`) : "";
  }
  return String((lang === "en" ? tr[1] || tr[0] : tr[0]) || "");
}

/** @param {{id: string; p: string; s: string; kEn?: string; clsId?: string | null; subId?: string | null}} doc */
function resultHref(doc) {
  const kindHint =
    doc.kEn === "Subclass"
      ? "subclass"
      : doc.kEn === "Class Feature"
      ? "class-feature"
      : doc.kEn === "Subclass Feature"
      ? "subclass-feature"
      : undefined;
  return buildEntityHref({
    page: doc.p,
    kind: kindHint,
    id: doc.id,
    clsId: doc.clsId || null,
    subId: doc.subId || null,
    source: doc.s || null,
    baseUrl: SITE_ROOT_URL,
  });
}

/** @type {(query?: string) => void} */
let openDialog = () => {};

/**
 * Opens global search, optionally replacing the query (e.g. handing a term over from another page).
 * @param {string} [query]
 */
export function openGlobalSearch(query) {
  openDialog(query);
}

function makeAngryEmoji() {
  const em = document.createElement("em");
  em.className = "gs-angry";
  em.setAttribute("aria-hidden", "true");
  em.textContent = "😡";
  return em;
}

/**
 * Ensure brute-force controls exist inside `trigger` and `dialog` without querying `document.getElementById`
 * (keeping minimal test stubs isolated and `index.html` markup idempotent).
 * @param {HTMLButtonElement} trigger
 * @param {HTMLDialogElement} dialog
 * @param {HTMLInputElement} queryInput
 * @param {HTMLElement} statusBox
 */
function ensureBruteControls(trigger, dialog, queryInput, statusBox) {
  let sbMag = /** @type {HTMLElement | null} */ (trigger.querySelector("#sbsearch-mag"));
  if (!sbMag) {
    sbMag = document.createElement("i");
    sbMag.id = "sbsearch-mag";
    sbMag.className = "gs-mag-hit";
    const existingSvg = [...trigger.children].find(el => el.tagName?.toLowerCase() === "svg");
    sbMag.append(existingSvg || icon("search", {size: 16}), makeAngryEmoji());
    const labelSpan = trigger.querySelector("span");
    if (labelSpan) trigger.insertBefore(sbMag, labelSpan);
    else trigger.prepend(sbMag);
  } else if (!sbMag.querySelector(".gs-angry")) {
    sbMag.append(makeAngryEmoji());
  }

  let fieldWrap = /** @type {HTMLElement | null} */ (queryInput.parentElement);
  if (!fieldWrap || fieldWrap === dialog || !fieldWrap.classList.contains("gs-field")) {
    fieldWrap = document.createElement("div");
    fieldWrap.className = "gs-field uni-search uni-search--lg";
    const closeSibling = dialog.querySelector("#global-close");
    dialog.insertBefore(fieldWrap, queryInput);
    fieldWrap.append(queryInput);
    if (closeSibling && closeSibling.parentElement === dialog) fieldWrap.append(closeSibling);
  } else {
    fieldWrap.classList.add("uni-search", "uni-search--lg");
  }
  queryInput.classList.add("uni-search__input");

  let magBtn = /** @type {HTMLButtonElement | null} */ (fieldWrap.querySelector("#global-mag-btn"));
  if (!magBtn) {
    magBtn = document.createElement("button");
    magBtn.id = "global-mag-btn";
    magBtn.type = "button";
    magBtn.className = "gs-mag-btn uni-search__lead";
    magBtn.setAttribute("aria-pressed", "false");
    const existingFieldSvg = [...fieldWrap.children].find(el => el.tagName?.toLowerCase() === "svg");
    magBtn.append(existingFieldSvg || icon("search", {size: 16}), makeAngryEmoji());
    fieldWrap.insertBefore(magBtn, queryInput);
  } else {
    magBtn.classList.add("uni-search__lead");
    if (!magBtn.querySelector(".gs-angry")) magBtn.append(makeAngryEmoji());
  }

  let bar = /** @type {HTMLElement | null} */ (dialog.querySelector(".gs-bar"));
  if (!bar) {
    bar = document.createElement("div");
    bar.className = "gs-bar";
    dialog.insertBefore(bar, fieldWrap);
    bar.append(fieldWrap);
  }
  let actionsWrap = /** @type {HTMLElement | null} */ (bar.querySelector(".gs-bar-actions"));
  if (!actionsWrap) {
    actionsWrap = document.createElement("div");
    actionsWrap.className = "gs-bar-actions";
    actionsWrap.hidden = true;
    bar.append(actionsWrap);
  } else {
    actionsWrap.hidden = true;
  }
  let bruteToggle = /** @type {HTMLButtonElement | null} */ (dialog.querySelector("#global-brute-toggle"));
  if (!bruteToggle) {
    bruteToggle = document.createElement("button");
    bruteToggle.id = "global-brute-toggle";
    bruteToggle.type = "button";
    bruteToggle.className = "chip gs-brute-btn";
    bruteToggle.hidden = true;
    actionsWrap.append(bruteToggle);
  } else {
    bruteToggle.hidden = true;
    if (bruteToggle.parentElement !== actionsWrap) actionsWrap.append(bruteToggle);
  }
  let bruteRun = /** @type {HTMLButtonElement | null} */ (dialog.querySelector("#global-brute-run"));
  if (!bruteRun) {
    bruteRun = document.createElement("button");
    bruteRun.id = "global-brute-run";
    bruteRun.type = "button";
    bruteRun.className = "uni-btn uni-btn--primary gs-run-btn";
    bruteRun.hidden = true;
    actionsWrap.append(bruteRun);
  } else {
    bruteRun.hidden = true;
    if (bruteRun.parentElement !== actionsWrap) actionsWrap.append(bruteRun);
  }
  let brutePanel = /** @type {HTMLElement | null} */ (dialog.querySelector("#global-brute-panel"));
  if (!brutePanel) {
    brutePanel = document.createElement("div");
    brutePanel.id = "global-brute-panel";
    brutePanel.className = "gs-brute-panel";
    brutePanel.hidden = true;
    dialog.insertBefore(brutePanel, statusBox);
  } else {
    brutePanel.hidden = true;
  }
  return {sbMag, fieldWrap, magBtn, actionsWrap, bruteToggle, bruteRun, brutePanel};
}

export function mountGlobalSearch() {
  const triggerNode = /** @type {HTMLButtonElement | null} */ (document.getElementById("sbsearch"));
  const dialogNode = /** @type {HTMLDialogElement | null} */ (document.getElementById("global-search"));
  const queryNode = /** @type {HTMLInputElement | null} */ (document.getElementById("global-query"));
  const resultsNode = document.getElementById("global-results");
  const statusNode = document.getElementById("global-status");
  if (!triggerNode || !dialogNode || !queryNode || !resultsNode || !statusNode) return;
  const trigger = triggerNode;
  const dialog = dialogNode;
  const queryInput = queryNode;
  const resultsBox = resultsNode;
  const statusBox = statusNode;

  const {sbMag, fieldWrap, magBtn, actionsWrap, bruteToggle, bruteRun, brutePanel} = ensureBruteControls(
    trigger,
    dialog,
    queryInput,
    statusBox
  );

  /** @type {ManifestData | null} */
  let manifest = null;
  let ticket = 0;
  let limit = PAGE_SIZE;
  /** @type {HTMLAnchorElement[]} */
  let rows = [];
  let selected = -1;

  // Brute-force state: starts off and defaults to only the active-language recommended shard.
  let bruteOpen = false;
  let bruteDirty = true;
  let regexOn = false;
  let caseSensitive = false;
  /** @type {Set<FulltextShardId>} */
  const selectedShards = new Set([uniStore.getState().lang === "en" ? "rec_en" : "rec_zh"]);
  /** @type {{res: FulltextSearchResult; text: string} | null} */
  let lastBrute = null;

  // Coordinated expand/collapse transition handles
  const BOX_EASE = "cubic-bezier(.16,1,.3,1)";
  /** @type {Animation | null} */
  let dialogBoxAnim = null;
  /** @type {Animation | null} */
  let actionsAnim = null;
  /** @type {Animation | null} */
  let resultsCollapseAnim = null;
  let animateModeToggle = true;
  let bruteFolding = false;
  let openingTriggerWidth = 0;

  /** @param {HTMLElement} node */
  function layoutBox(node) {
    const r = node.getBoundingClientRect();
    if (typeof getComputedStyle === "function") {
      const cs = getComputedStyle(node);
      const w = parseFloat(cs?.width || "");
      const l = parseFloat(cs?.left || "");
      if (Number.isFinite(w) && w > 0 && Number.isFinite(l)) {
        return {left: l, width: w, right: l + w, top: r.top, bottom: r.bottom, height: r.height};
      }
    }
    return {left: r.left, width: r.width, right: r.right, top: r.top, bottom: r.bottom, height: r.height};
  }

  /** @param {() => void} fn */
  function withInstantModeToggle(fn) {
    const prev = animateModeToggle;
    animateModeToggle = false;
    try {
      fn();
    } finally {
      animateModeToggle = prev;
    }
  }

  function clearResultsCollapseAnim() {
    if (resultsCollapseAnim) {
      const anim = resultsCollapseAnim;
      resultsCollapseAnim = null;
      anim.cancel();
    }
    resultsBox.style.removeProperty("flex");
    resultsBox.style.removeProperty("overflow");
    resultsBox.style.removeProperty("height");
    resultsBox.style.removeProperty("opacity");
  }

  function cancelNonCssDialogAnimations() {
    if (typeof dialog.getAnimations === "function") {
      for (const anim of dialog.getAnimations()) {
        if (!("transitionProperty" in anim)) anim.cancel();
      }
    }
    dialog.style.removeProperty("overflow");
  }

  function clearModeAnimations() {
    if (dialogBoxAnim) {
      const anim = dialogBoxAnim;
      dialogBoxAnim = null;
      anim.cancel();
    }
    if (actionsAnim) {
      const anim = actionsAnim;
      actionsAnim = null;
      anim.cancel();
    }
    clearResultsCollapseAnim();
    cancelNonCssDialogAnimations();
    brutePanel.style.removeProperty("width");
  }

  /** @param {() => void} change */
  function resizeIfIdle(change) {
    clearResultsCollapseAnim();
    if (dialog.open && !bruteFolding) resizeElement(dialog, change);
    else change();
  }

  // Build brute-force controls panel inside `#global-brute-panel`
  const optsRow = document.createElement("div");
  optsRow.className = "gs-bf-opts";
  const flagsBox = document.createElement("div");
  flagsBox.className = "gs-bf-flags";

  const regexBtn = document.createElement("button");
  regexBtn.type = "button";
  regexBtn.id = "global-brute-regex";
  regexBtn.className = "chip gs-scope-chip";
  regexBtn.setAttribute("aria-pressed", "false");

  const caseBtn = document.createElement("button");
  caseBtn.type = "button";
  caseBtn.id = "global-brute-case";
  caseBtn.className = "chip gs-scope-chip";
  caseBtn.setAttribute("aria-pressed", "false");
  flagsBox.append(regexBtn, caseBtn);

  const presetsBox = document.createElement("div");
  presetsBox.className = "gs-bf-presets";
  /** @type {Array<{key: string; zh: string; en: string}>} */
  const PRESET_SPECS = [
    {key: "rec_lang", zh: "推荐中文", en: "Rec EN"},
    {key: "all_zh", zh: "全部中文", en: "All ZH"},
    {key: "all_en", zh: "全部英文", en: "All EN"},
    {key: "all", zh: "全选", en: "All"},
    {key: "none", zh: "清空", en: "Clear"},
  ];
  /** @type {Map<string, HTMLButtonElement>} */
  const presetBtns = new Map();
  for (const spec of PRESET_SPECS) {
    const pb = document.createElement("button");
    pb.type = "button";
    pb.className = "gs-preset-btn";
    pb.dataset.preset = spec.key;
    presetsBox.append(pb);
    presetBtns.set(spec.key, pb);
  }
  optsRow.append(flagsBox, presetsBox);

  const scopesRow = document.createElement("div");
  scopesRow.className = "gs-bf-scopes";
  /** @type {Map<FulltextShardId, HTMLButtonElement>} */
  const scopeChips = new Map();
  for (const def of FULLTEXT_SHARDS) {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "chip gs-scope-chip";
    chip.dataset.shard = def.id;
    chip.setAttribute("aria-pressed", String(selectedShards.has(def.id)));
    scopesRow.append(chip);
    scopeChips.set(def.id, chip);
  }

  const bruteNote = document.createElement("p");
  bruteNote.className = "gs-bf-note";
  brutePanel.replaceChildren(optsRow, scopesRow, bruteNote);

  const closeBtn = dialog.querySelector("#global-close");
  const syncViewport = () => {
    const vv = window.visualViewport;
    dialog.style.setProperty("--gs-vh", `${Math.round(vv ? vv.height : window.innerHeight)}px`);
  };
  if (closeBtn) closeBtn.addEventListener("click", () => dialog.close());

  /** @returns {Array<typeof FULLTEXT_SHARDS[number]>} */
  function getActiveShards() {
    const reviewsOn = uniStore.getState().reviewsOn;
    return FULLTEXT_SHARDS.filter(s => selectedShards.has(s.id) && (s.id !== "reviews" || reviewsOn));
  }

  function updateBruteNote() {
    const active = getActiveShards();
    if (!active.length) {
      bruteNote.textContent = L(
        "请先勾选至少一个要扫描的范围；首次选中分片按需下载并缓存。",
        "Select at least one range first; shards download on demand and stay cached."
      );
      return;
    }
    bruteNote.textContent = L(
      `已选 ${active.length} 个范围 · 按回车或点「搜索」开始扫描（分片按需下载并缓存）。`,
      `${active.length} range(s) selected · Press Enter or click Search to scan (shards cache on demand).`
    );
  }

  function syncScopeChipTooltips() {
    const lang = uniStore.getState().lang;
    const reviewsOn = uniStore.getState().reviewsOn;
    for (const def of FULLTEXT_SHARDS) {
      const chip = scopeChips.get(def.id);
      if (!chip) continue;
      chip.textContent = lang === "en" ? def.en : def.zh;
      chip.hidden = def.id === "reviews" && !reviewsOn;
      chip.setAttribute("aria-pressed", String(selectedShards.has(def.id)));
      const meta = manifest?.fulltext?.shards?.[def.id];
      if (meta) {
        const charsWan = lang === "en" ? `${(meta.chars / 1e6).toFixed(1)}M chars` : `${(meta.chars / 1e4).toFixed(0)} 万字`;
        chip.title =
          lang === "en"
            ? `${meta.count.toLocaleString("en-US")} docs · ${charsWan}`
            : `${meta.count.toLocaleString("zh-CN")} 条文档 · 约 ${charsWan}`;
      } else {
        chip.title = lang === "en" ? def.en : def.zh;
      }
    }
  }

  function paintLabels() {
    const label = L("全站搜索", "Search All");
    trigger.title = L("全站搜索（/）", "Search All (/)");
    trigger.setAttribute("aria-label", label);
    const text = trigger.querySelector("span");
    if (text) text.textContent = label;
    dialog.setAttribute("aria-label", label);
    queryInput.setAttribute("aria-label", label);
    queryInput.placeholder = bruteOpen
      ? regexOn
        ? L("输入正则表达式…", "Enter regex pattern…")
        : L("输入任意正文短语…", "Enter full-text phrase…")
      : L("名称、来源或页码，中英文均可…", "Name, source or page, in either language…");
    resultsBox.setAttribute("aria-label", L("搜索结果", "Search results"));
    if (closeBtn) {
      const closeLbl = L("关闭", "Close");
      closeBtn.setAttribute("title", closeLbl);
      closeBtn.setAttribute("aria-label", closeLbl);
    }
    const enterTip = L("暴力全文 / 正则搜索", "Brute-force full-text / regex search");
    const exitTip = L("返回普通全站搜索", "Back to quick name search");
    sbMag.title = enterTip;
    magBtn.title = bruteOpen ? exitTip : enterTip;
    magBtn.setAttribute("aria-label", bruteOpen ? exitTip : enterTip);
    magBtn.setAttribute("aria-pressed", String(bruteOpen));
    const bruteLbl = L("暴力全文", "Full Text");
    bruteToggle.textContent = bruteLbl;
    bruteToggle.title = exitTip;
    bruteToggle.setAttribute("aria-label", bruteLbl);
    bruteRun.textContent = L("搜索", "Search");
    bruteRun.setAttribute("aria-label", L("开始全文搜索", "Run full-text search"));
    regexBtn.textContent = L(".* 正则", ".* Regex");
    regexBtn.title = L("启用 JavaScript 正则表达式（支持 Unicode /u）", "Enable JavaScript RegExp (/u Unicode mode)");
    regexBtn.setAttribute("aria-pressed", String(regexOn));
    caseBtn.textContent = L("Aa 区分大小写", "Aa Match Case");
    caseBtn.title = L("区分英文字母大小写", "Case-sensitive matching");
    caseBtn.setAttribute("aria-pressed", String(caseSensitive));
    for (const spec of PRESET_SPECS) {
      const pb = presetBtns.get(spec.key);
      if (pb) pb.textContent = uniStore.getState().lang === "en" ? spec.en : spec.zh;
    }
    updateBruteNote();
    syncScopeChipTooltips();
  }

  function markBruteDirty() {
    bruteDirty = true;
    selected = -1;
    cancelActiveFtSearch();
    updateBruteNote();
    if (bruteOpen && !resultsBox.childElementCount) statusBox.textContent = "";
  }

  for (const [id, chip] of scopeChips) {
    chip.addEventListener("click", () => {
      if (selectedShards.has(id)) selectedShards.delete(id);
      else selectedShards.add(id);
      chip.setAttribute("aria-pressed", String(selectedShards.has(id)));
      markBruteDirty();
    });
  }

  regexBtn.addEventListener("click", () => {
    regexOn = !regexOn;
    regexBtn.setAttribute("aria-pressed", String(regexOn));
    paintLabels();
    markBruteDirty();
  });

  caseBtn.addEventListener("click", () => {
    caseSensitive = !caseSensitive;
    caseBtn.setAttribute("aria-pressed", String(caseSensitive));
    markBruteDirty();
  });

  for (const [key, pb] of presetBtns) {
    pb.addEventListener("click", () => {
      selectedShards.clear();
      const reviewsOn = uniStore.getState().reviewsOn;
      if (key === "rec_lang") {
        selectedShards.add(uniStore.getState().lang === "en" ? "rec_en" : "rec_zh");
      } else if (key === "all_zh") {
        for (const s of FULLTEXT_SHARDS) {
          if (s.lang === "zh" || (s.id === "reviews" && reviewsOn)) selectedShards.add(s.id);
        }
      } else if (key === "all_en") {
        for (const s of FULLTEXT_SHARDS) {
          if (s.lang === "en") selectedShards.add(s.id);
        }
      } else if (key === "all") {
        for (const s of FULLTEXT_SHARDS) {
          if (s.id !== "reviews" || reviewsOn) selectedShards.add(s.id);
        }
      }
      syncScopeChipTooltips();
      markBruteDirty();
    });
  }

  // The dialog's search field sits exactly where the trigger is, so opening reads as the trigger unfolding.
  function anchorToTrigger() {
    const r = trigger.getBoundingClientRect();
    dialog.style.setProperty("--gs-top", `${Math.round(r.top)}px`);
    dialog.style.setProperty("--gs-right", `${Math.round(r.right)}px`);
    return r;
  }

  /** @param {DOMRect} triggerRect */
  function animateOpenFromTrigger(triggerRect) {
    if (!motionOn() || typeof dialog.animate !== "function" || triggerRect.width <= 0) return;
    const toDialog = layoutBox(dialog);
    const startW = Math.min(toDialog.width, Math.max(140, triggerRect.width + 14));
    if (toDialog.width <= 0 || Math.abs(toDialog.width - startW) <= 1) return;
    const startLeft = toDialog.right - startW;
    clearModeAnimations();
    const anim = dialog.animate(
      [
        {left: `${startLeft}px`, width: `${startW}px`},
        {left: `${toDialog.left}px`, width: `${toDialog.width}px`},
      ],
      {duration: 260, easing: BOX_EASE}
    );
    dialogBoxAnim = anim;
    anim.finished.catch(() => {}).finally(() => {
      if (dialogBoxAnim === anim) dialogBoxAnim = null;
    });
  }

  /**
   * @param {number} index
   * @param {boolean} [scroll]
   */
  function setSelected(index, scroll = false) {
    rows[selected]?.setAttribute("aria-selected", "false");
    selected = index;
    const row = rows[selected];
    queryInput.setAttribute("aria-expanded", String(!!row));
    if (!row) {
      queryInput.removeAttribute("aria-activedescendant");
      return;
    }
    row.setAttribute("aria-selected", "true");
    queryInput.setAttribute("aria-activedescendant", row.id);
    if (scroll) row.scrollIntoView({block: "nearest"});
  }

  function clearResults() {
    rows = [];
    setSelected(-1);
    resultsBox.replaceChildren();
    resultsBox.removeAttribute("role");
    resultsBox.scrollTop = 0;
  }

  /**
   * @param {SearchDoc} doc
   * @param {number} index
   * @param {UniLang} lang
   */
  function renderRow(doc, index, lang) {
    const a = document.createElement("a");
    a.className = "result";
    a.href = resultHref(doc);
    a.id = "global-result-" + index;
    a.setAttribute("role", "option");
    a.setAttribute("aria-selected", "false");
    a.dataset.entityId = doc.id;
    a.dataset.hoverPage = doc.p;

    const {primary, secondary} = displayNames(doc, lang);
    const content = span("result-content", "");
    const heading = span("result-heading", "");
    heading.append(span("result-kind", (lang === "en" ? doc.kEn : doc.kZh) || ""), span("result-name", primary));
    if (secondary) heading.append(span("result-english", secondary));
    content.append(heading);
    const detail = formatDetail(doc, lang);
    if (detail) content.append(span("result-detail", detail));

    const srcInfo = resolveSourceDisplay(doc.s, {oursSrc: doc.oursSrc || null, sourcesMap: manifest?.sources});
    const abv = srcInfo?.abv || doc.s;
    const source = span("result-source", [abv, doc.pg && "p. " + doc.pg].filter(Boolean).join(" · "));
    setSourceAnchor(source, srcInfo);
    const enter = span("result-enter", "↵");
    enter.setAttribute("aria-hidden", "true");
    a.append(content, source, enter);
    a.addEventListener("pointermove", () => setSelected(rows.indexOf(a)));
    a.addEventListener("focus", () => setSelected(rows.indexOf(a)));
    return a;
  }

  /**
   * @param {FulltextSearchHit} hit
   * @param {number} index
   * @param {UniLang} lang
   */
  function renderBruteRow(hit, index, lang) {
    const doc = hit.doc;
    const isProse = doc.p === "book" || doc.p === "adventure";
    const a = document.createElement("a");
    a.className = "result";
    a.href = resultHref(doc);
    a.id = "global-result-" + index;
    a.setAttribute("role", "option");
    a.setAttribute("aria-selected", "false");
    if (!isProse) {
      a.dataset.entityId = doc.id;
      a.dataset.hoverPage = doc.p;
    }

    const {primary, secondary} = displayNames(doc, lang);
    const content = span("result-content", "");
    const heading = span("result-heading", "");
    heading.append(span("result-kind", (lang === "en" ? doc.kEn : doc.kZh) || ""), span("result-name", primary || doc.id));
    if (secondary) heading.append(span("result-english", secondary));
    if (doc.sub) heading.append(span("result-sub", doc.sub));
    if (hit.count > 1) heading.append(span("result-count", hit.count >= 50 ? "×50+" : `×${hit.count}`));
    content.append(heading);

    const snipEl = span("result-snippet", "");
    appendHighlightedSnippet(snipEl, hit.snippet, hit.ranges);
    content.append(snipEl);

    const srcInfo = resolveSourceDisplay(doc.s, {oursSrc: doc.oursSrc || null, sourcesMap: manifest?.sources});
    const abv = srcInfo?.abv || doc.s;
    const source = span("result-source", [abv, doc.pg && "p. " + doc.pg].filter(Boolean).join(" · "));
    setSourceAnchor(source, srcInfo);
    const enter = span("result-enter", "↵");
    enter.setAttribute("aria-hidden", "true");
    a.append(content, source, enter);
    a.addEventListener("pointermove", () => setSelected(rows.indexOf(a)));
    a.addEventListener("focus", () => setSelected(rows.indexOf(a)));
    return a;
  }

  /**
   * @param {SearchWorkerResult} res
   * @param {string} text
   * @param {UniLang} lang
   * @param {boolean} keepPosition
   */
  function render({items, total, outside}, text, lang, keepPosition) {
    const keep = keepPosition ? Math.max(0, selected) : 0;
    rows = [];
    setSelected(-1);
    if (!total) {
      statusBox.textContent = L(`没找到「${text}」`, `No results for “${text}”`);
      resultsBox.removeAttribute("role");
      resultsBox.replaceChildren(
        block("search-tips", L("试试中英文名称、`in:法术` 或 `source:XPHB`。", "Try a Chinese or English name, `in:spells` or `source:XPHB`."))
      );
      resultsBox.scrollTop = 0;
      return;
    }

    statusBox.textContent = L(`${total} 条结果`, `${total} results`);
    const frag = document.createDocumentFragment();
    let markedOutside = false;
    let markedFuzzy = false;
    items.forEach(({doc}, i) => {
      if (doc._outside && !markedOutside) {
        frag.append(block("search-group", L(`以下 ${outside} 条不在当前资料范围或版本内`, `${outside} below are outside the current scope or edition`)));
        markedOutside = true;
      }
      if (doc._fuzzy && !markedFuzzy) {
        frag.append(block("search-group", L("近似拼写结果", "Similar spellings")));
        markedFuzzy = true;
      }
      const row = renderRow(doc, i, lang);
      rows.push(row);
      frag.append(row);
    });
    if (items.length < total) {
      const more = document.createElement("button");
      more.type = "button";
      more.className = "search-more";
      more.textContent = L(`更多结果（还有 ${total - items.length} 条）`, `More results (${total - items.length} left)`);
      more.onclick = () => {
        limit += PAGE_SIZE;
        queryInput.focus({preventScroll: true});
        runSearch({keepPosition: true});
      };
      frag.append(more);
    }
    const apply = () => {
      resultsBox.setAttribute("role", "listbox");
      resultsBox.replaceChildren(frag);
      if (!keepPosition) resultsBox.scrollTop = 0;
    };
    if (keepPosition) preserveScroll(resultsBox, apply);
    else resizeIfIdle(apply);
    setSelected(Math.min(keep, rows.length - 1));
  }

  /**
   * @param {FulltextSearchResult} res
   * @param {string} text
   * @param {UniLang} lang
   * @param {boolean} keepPosition
   */
  function renderBruteResults(res, text, lang, keepPosition) {
    const {items, total, outside, shardCounts} = res;
    const keep = keepPosition ? Math.max(0, selected) : -1;
    rows = [];
    setSelected(-1);
    if (!total) {
      statusBox.textContent = L(`所选范围内没找到「${text}」`, `No full-text results for “${text}” in selected ranges`);
      resultsBox.removeAttribute("role");
      resultsBox.replaceChildren(
        block(
          "search-tips",
          L("可勾选更多语种或书库范围后重试；正则模式支持 JS /u 语法。", "Try enabling more ranges or languages; Regex mode uses JS /u syntax.")
        )
      );
      resultsBox.scrollTop = 0;
      return;
    }

    const parts = Object.entries(shardCounts || {})
      .filter(([, cnt]) => Number(cnt) > 0)
      .map(([sid, cnt]) => `${shardLabel(/** @type {FulltextShardId} */ (sid), lang)} ${cnt}`);
    statusBox.textContent = [L(`${total} 条结果`, `${total} results`), ...parts].join(" · ");

    const frag = document.createDocumentFragment();
    let markedOutside = false;
    items.forEach((hit, i) => {
      if (hit.outside && !markedOutside) {
        frag.append(block("search-group", L(`以下 ${outside} 条不在当前资料范围或版本内`, `${outside} below are outside the current scope or edition`)));
        markedOutside = true;
      }
      const row = renderBruteRow(hit, i, lang);
      rows.push(row);
      frag.append(row);
    });
    if (items.length < total) {
      const more = document.createElement("button");
      more.type = "button";
      more.className = "search-more";
      more.textContent = L(`更多结果（还有 ${total - items.length} 条）`, `More results (${total - items.length} left)`);
      more.onclick = () => {
        limit += PAGE_SIZE;
        queryInput.focus({preventScroll: true});
        runBruteSearch({keepPosition: true});
      };
      frag.append(more);
    }
    const apply = () => {
      resultsBox.setAttribute("role", "listbox");
      resultsBox.replaceChildren(frag);
      if (!keepPosition) resultsBox.scrollTop = 0;
    };
    if (keepPosition) preserveScroll(resultsBox, apply);
    else resizeIfIdle(apply);
    if (keep >= 0 && rows.length) setSelected(Math.min(keep, rows.length - 1));
  }

  async function runSearch({keepPosition = false} = {}) {
    if (bruteOpen) return;
    const n = ++ticket;
    const text = queryInput.value.trim();
    if (!text) {
      resizeIfIdle(() => {
        clearResults();
        statusBox.textContent = "";
      });
      return;
    }
    if (!resultsBox.childElementCount) {
      resizeIfIdle(() => {
        statusBox.textContent = L("搜索中…", "Searching…");
      });
    }
    try {
      const m = manifest || (await getManifest());
      if (n !== ticket || bruteOpen) return;
      const {lang, mode, edition} = uniStore.getState();
      const options = {mode, edition, currentPage: currentKind(), sources: m.sources, size: limit, ...searchScopeSettings()};
      const matches = await callWorker("search", text, options, searchIndexUrl(m));
      if (n !== ticket || bruteOpen) return;
      render(matches, text, lang, keepPosition);
    } catch (err) {
      if (n !== ticket || bruteOpen) return;
      clearResults();
      statusBox.textContent = L("搜索资料读取失败：", "Search index failed to load: ") + (err instanceof Error ? err.message : String(err));
    }
  }

  async function runBruteSearch({keepPosition = false} = {}) {
    const n = ++ticket;
    const rawQuery = regexOn ? queryInput.value : queryInput.value.trim();
    if (!rawQuery.trim()) {
      lastBrute = null;
      bruteDirty = true;
      updateBruteNote();
      resizeIfIdle(() => {
        clearResults();
        statusBox.textContent = "";
      });
      return;
    }
    const activeShards = getActiveShards();
    if (!activeShards.length) {
      cancelActiveFtSearch();
      statusBox.textContent = L("请至少选择一个搜索范围", "Select at least one range to search");
      return;
    }
    if (regexOn) {
      try {
        new RegExp(rawQuery, caseSensitive ? "gu" : "giu");
      } catch (err) {
        cancelActiveFtSearch();
        statusBox.textContent = L("正则语法错误：", "Invalid regex: ") + (err instanceof Error ? err.message : String(err));
        return;
      }
    }

    bruteDirty = false;
    statusBox.textContent = L(`准备扫描 ${activeShards.length} 个范围…`, `Preparing ${activeShards.length} range(s)…`);
    try {
      const m = manifest || (await getManifest());
      if (n !== ticket || !bruteOpen) return;
      const {lang, mode, edition} = uniStore.getState();
      const shardSpecs = activeShards.map(def => ({
        id: def.id,
        url: siteDataUrl(m.fulltext?.shards?.[def.id]?.file || def.file, {useGzip: m.objectEncoding === "gzip"}),
      }));
      const options = {
        mode,
        edition,
        currentPage: currentKind(),
        sources: m.sources,
        regex: regexOn,
        caseSensitive,
        size: limit,
        ...searchScopeSettings(),
      };
      const res = await callFtWorker(shardSpecs, rawQuery, options, progress => {
        if (n !== ticket || !bruteOpen) return;
        const lbl = shardLabel(progress.shardId, lang);
        const step = `${Math.min(progress.doneShards + 1, progress.totalShards)}/${progress.totalShards}`;
        statusBox.textContent =
          progress.phase === "fetching"
            ? L(`正在加载「${lbl}」（${step}）…`, `Loading ${lbl} (${step})…`)
            : L(
                `正在扫描「${lbl}」（${step}，已命中 ${progress.hitsSoFar}）…`,
                `Scanning ${lbl} (${step}, ${progress.hitsSoFar} hit(s))…`
              );
      });
      if (n !== ticket || !bruteOpen) return;
      lastBrute = {res, text: rawQuery};
      renderBruteResults(res, rawQuery, lang, keepPosition);
    } catch (err) {
      if (n !== ticket || !bruteOpen) return;
      clearResults();
      lastBrute = null;
      bruteDirty = true;
      statusBox.textContent = err instanceof Error ? err.message : String(err);
    }
  }

  // Bind disclosure panel via shared kit control (`docs/ui-controls.md`)
  const bruteDisclosure = bindDisclosure(bruteToggle, brutePanel, {
    open: false,
    onToggle(open) {
      const canAnimate = animateModeToggle && dialog.open && motionOn() && typeof dialog.animate === "function";
      const fromDialog = canAnimate ? layoutBox(dialog) : null;
      const fromField = canAnimate ? fieldWrap.getBoundingClientRect() : null;
      const fromActionsShown = canAnimate && !actionsWrap.hidden;
      const fromActionsRect = fromActionsShown ? actionsWrap.getBoundingClientRect() : null;
      const fromActionsCs = fromActionsShown && typeof getComputedStyle === "function" ? getComputedStyle(actionsWrap) : null;
      const fromActionsOp = fromActionsCs ? Number(fromActionsCs.opacity) : 0;
      const fromActionsML = fromActionsCs?.marginLeft || "0px";
      const fromActionsMT = fromActionsCs?.marginTop || "0px";
      const fromPanelW = canAnimate && !brutePanel.hidden ? brutePanel.getBoundingClientRect().width : 0;
      const fromResultsH = canAnimate && resultsBox.childElementCount ? resultsBox.getBoundingClientRect().height : 0;
      const triggerStartW = openingTriggerWidth;
      openingTriggerWidth = 0;
      const isOpeningDialog = open && triggerStartW > 0;

      clearModeAnimations();
      if (!open && canAnimate && fromPanelW > 0) brutePanel.style.width = `${fromPanelW}px`;

      bruteOpen = open;
      bruteFolding = canAnimate;
      dialog.classList.toggle("is-brute", open);
      ticket++;
      cancelActiveFtSearch();
      lastBrute = null;
      paintLabels();
      clearResults();
      statusBox.textContent = "";

      if (!canAnimate) {
        actionsWrap.hidden = !open;
        actionsWrap.inert = false;
        bruteToggle.hidden = !open;
        bruteRun.hidden = !open;
        brutePanel.style.removeProperty("width");
        if (!dialog.open) return;
        if (open) {
          bruteDirty = true;
          queryInput.focus({preventScroll: true});
        } else if (queryInput.value.trim()) {
          runSearch();
        } else {
          queryInput.focus({preventScroll: true});
        }
        return;
      }

      const dur = open ? 260 : 190;
      if (open) {
        actionsWrap.inert = false;
        actionsWrap.hidden = false;
        bruteToggle.hidden = false;
        bruteRun.hidden = false;
        const toDialog = layoutBox(dialog);
        const toField = fieldWrap.getBoundingClientRect();
        const toActions = actionsWrap.getBoundingClientRect();
        const targetPanelW = Math.max(0, (dialog.clientWidth || toDialog.width) - 12);
        if (targetPanelW > 0) brutePanel.style.width = `${targetPanelW}px`;

        const startW = isOpeningDialog
          ? Math.min(toDialog.width, Math.max(140, triggerStartW))
          : fromDialog
          ? fromDialog.width
          : toDialog.width;
        const startLeft = isOpeningDialog
          ? toDialog.right - startW
          : fromDialog
          ? fromDialog.left
          : toDialog.left;
        if (toDialog.width > 0 && Math.abs(toDialog.width - startW) > 1) {
          const anim = dialog.animate(
            [
              {left: `${startLeft}px`, width: `${startW}px`},
              {left: `${toDialog.left}px`, width: `${toDialog.width}px`},
            ],
            {duration: dur, easing: BOX_EASE}
          );
          dialogBoxAnim = anim;
          anim.finished.catch(() => {}).finally(() => {
            if (dialogBoxAnim === anim) dialogBoxAnim = null;
          });
        }

        if (!isOpeningDialog) {
          const stacked = toActions.top >= toField.bottom - 2;
          const fromOp = Number.isFinite(fromActionsOp) ? fromActionsOp : 0;
          if (stacked) {
            const fromH = fromActionsRect ? fromActionsRect.height : 0;
            if (Math.abs(toActions.height - fromH) > 0.5) {
              const anim = actionsWrap.animate(
                [
                  {height: `${fromH}px`, marginTop: fromActionsRect ? fromActionsMT : "-6px", opacity: fromOp},
                  {height: `${toActions.height}px`, marginTop: "0px", opacity: 1},
                ],
                {duration: dur, easing: BOX_EASE}
              );
              actionsAnim = anim;
              anim.finished.catch(() => {}).finally(() => {
                if (actionsAnim === anim) actionsAnim = null;
              });
            }
          } else {
            const fromW = fromActionsRect ? fromActionsRect.width : 0;
            if (Math.abs(toActions.width - fromW) > 0.5) {
              const anim = actionsWrap.animate(
                [
                  {width: `${fromW}px`, marginLeft: fromActionsRect ? fromActionsML : "-6px", opacity: fromOp},
                  {width: `${toActions.width}px`, marginLeft: "0px", opacity: 1},
                ],
                {duration: dur, easing: BOX_EASE}
              );
              actionsAnim = anim;
              anim.finished.catch(() => {}).finally(() => {
                if (actionsAnim === anim) actionsAnim = null;
              });
            }
          }
        }

        bruteDirty = true;
        queryInput.focus({preventScroll: true});
      } else {
        actionsWrap.hidden = true;
        bruteToggle.hidden = true;
        bruteRun.hidden = true;
        const toDialog = layoutBox(dialog);
        if (fromDialog && toDialog.width > 0 && Math.abs(toDialog.width - fromDialog.width) > 1) {
          const anim = dialog.animate(
            [
              {left: `${fromDialog.left}px`, width: `${fromDialog.width}px`},
              {left: `${toDialog.left}px`, width: `${toDialog.width}px`},
            ],
            {duration: dur, easing: BOX_EASE}
          );
          dialogBoxAnim = anim;
          anim.finished.catch(() => {}).finally(() => {
            if (dialogBoxAnim === anim) dialogBoxAnim = null;
          });
        }

        if (fromActionsRect && (fromActionsRect.width > 0.5 || fromActionsRect.height > 0.5)) {
          actionsWrap.hidden = false;
          bruteToggle.hidden = false;
          bruteRun.hidden = false;
          actionsWrap.inert = true;
          const stacked = Boolean(fromField && fromActionsRect.top >= fromField.bottom - 2);
          const fromOp = Number.isFinite(fromActionsOp) ? fromActionsOp : 1;
          const anim = actionsWrap.animate(
            stacked
              ? [
                  {height: `${fromActionsRect.height}px`, marginTop: fromActionsMT, opacity: fromOp},
                  {height: "0px", marginTop: "-6px", opacity: 0},
                ]
              : [
                  {width: `${fromActionsRect.width}px`, marginLeft: fromActionsML, opacity: fromOp},
                  {width: "0px", marginLeft: "-6px", opacity: 0},
                ],
            {duration: dur, easing: BOX_EASE}
          );
          actionsAnim = anim;
          anim.finished.catch(() => {}).finally(() => {
            if (actionsAnim !== anim) return;
            actionsAnim = null;
            if (!bruteOpen) {
              actionsWrap.hidden = true;
              bruteToggle.hidden = true;
              bruteRun.hidden = true;
              actionsWrap.inert = false;
            }
          });
        } else {
          actionsWrap.inert = false;
        }

        if (queryInput.value.trim()) runSearch();
        else queryInput.focus({preventScroll: true});
      }

      if (fromResultsH > 0.5 && !(!open && queryInput.value.trim())) {
        resultsBox.style.flex = "none";
        resultsBox.style.overflow = "clip";
        const anim = resultsBox.animate(
          [
            {height: `${fromResultsH}px`, opacity: 1},
            {height: "0px", opacity: 0},
          ],
          {duration: 190, easing: BOX_EASE}
        );
        resultsCollapseAnim = anim;
        anim.finished.catch(() => {}).finally(() => {
          if (resultsCollapseAnim === anim) clearResultsCollapseAnim();
        });
      }
    },
    onSettled() {
      bruteFolding = false;
      brutePanel.style.removeProperty("width");
    },
  });
  actionsWrap.hidden = !bruteDisclosure.isOpen();
  bruteToggle.hidden = !bruteDisclosure.isOpen();
  bruteRun.hidden = !bruteDisclosure.isOpen();

  sbMag.addEventListener("click", e => {
    e.stopPropagation();
    open(undefined, {brute: true});
  });

  magBtn.addEventListener("click", () => {
    bruteDisclosure.toggle();
  });

  bruteRun.addEventListener("click", () => {
    limit = PAGE_SIZE;
    queryInput.focus({preventScroll: true});
    runBruteSearch();
  });

  const binding = bindSearchInput(queryInput, () => {
    limit = PAGE_SIZE;
    if (bruteOpen) {
      markBruteDirty();
      if (!queryInput.value.trim()) {
        clearResults();
        lastBrute = null;
      }
      return;
    }
    runSearch();
  });

  // The `/` that opens the dialog must not land in the freshly focused field.
  let suppressOpeningSlash = false;
  queryInput.addEventListener("keypress", e => {
    if (suppressOpeningSlash && e.key === "/") e.preventDefault();
  });
  queryInput.addEventListener("beforeinput", e => {
    if (!suppressOpeningSlash) return;
    if (e.data === "/") e.preventDefault();
    else suppressOpeningSlash = false;
  });
  window.addEventListener("keyup", () => {
    suppressOpeningSlash = false;
  });

  function syncActionsVisibility() {
    actionsWrap.hidden = !bruteOpen;
    actionsWrap.inert = false;
    bruteToggle.hidden = !bruteOpen;
    bruteRun.hidden = !bruteOpen;
  }

  /**
   * @param {string} [query]
   * @param {{brute?: boolean}} [opts]
   */
  function open(query, {brute = false} = {}) {
    if (typeof query === "string") queryInput.value = query;
    const wantBrute = Boolean(brute);
    if (!dialog.open) {
      clearModeAnimations();
      if (bruteDisclosure.isOpen()) {
        withInstantModeToggle(() => bruteDisclosure.setOpen(false, {animate: false}));
      }
      syncActionsVisibility();
      const r = anchorToTrigger();
      syncViewport();
      dialog.showModal();
      if (wantBrute) {
        openingTriggerWidth = r.width > 0 ? r.width + 14 : 0;
        bruteDisclosure.setOpen(true, {animate: true});
      } else {
        animateOpenFromTrigger(r);
      }
    } else {
      bruteDisclosure.setOpen(wantBrute, {animate: true});
    }
    binding.reset();
    limit = PAGE_SIZE;
    queryInput.focus();
    queryInput.select();
    if (bruteOpen) {
      bruteDirty = true;
    } else if (queryInput.value.trim() || resultsBox.childElementCount || statusBox.textContent) {
      runSearch();
    }
  }

  openDialog = open;
  trigger.onclick = e => {
    if (e?.target instanceof Node && sbMag.contains(e.target)) return;
    open();
  };
  dialog.addEventListener("close", () => {
    suppressOpeningSlash = false;
    binding.reset();
    ticket++;
    cancelActiveFtSearch();
    setSelected(-1);
    const exitAnims = motionOn() && typeof dialog.getAnimations === "function" ? dialog.getAnimations() : [];
    if (exitAnims.length > 0) {
      Promise.allSettled(exitAnims.map(a => a.finished)).then(() => {
        if (!dialog.open && bruteDisclosure.isOpen()) {
          withInstantModeToggle(() => bruteDisclosure.setOpen(false, {animate: false}));
        }
      });
    } else if (bruteDisclosure.isOpen()) {
      withInstantModeToggle(() => bruteDisclosure.setOpen(false, {animate: false}));
    }
  });
  window.addEventListener("resize", () => {
    if (dialog.open) {
      clearModeAnimations();
      syncActionsVisibility();
      anchorToTrigger();
      syncViewport();
    }
  });
  window.visualViewport?.addEventListener("resize", () => {
    if (dialog.open) syncViewport();
  });
  window.visualViewport?.addEventListener("scroll", () => {
    if (dialog.open) syncViewport();
  });

  document.addEventListener("keydown", e => {
    if (e.target === queryInput && !e.repeat) suppressOpeningSlash = false;
    if (
      e.key === "/" &&
      !e.defaultPrevented &&
      !e.ctrlKey &&
      !e.metaKey &&
      !e.altKey &&
      !e.isComposing &&
      !binding.isComposing() &&
      e.keyCode !== 229 &&
      !isTextEntryTarget(e.target) &&
      !document.querySelector("dialog[open]:not(#global-search)")
    ) {
      e.preventDefault();
      suppressOpeningSlash = true;
      for (const pop of document.querySelectorAll("[popover]:popover-open")) {
        if (pop instanceof HTMLElement) pop.hidePopover?.();
      }
      open();
      return;
    }
    if (
      !dialog.open ||
      e.isComposing ||
      binding.isComposing() ||
      e.keyCode === 229 ||
      (e.target !== queryInput && !(e.target instanceof Node && resultsBox.contains(e.target)))
    ) {
      return;
    }
    if (e.key === "Escape") {
      // One press closes: the search field's own Escape would only clear the text.
      e.preventDefault();
      dialog.close();
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (!rows.length) return;
      e.preventDefault();
      const delta = e.key === "ArrowDown" ? 1 : -1;
      setSelected(Math.max(0, Math.min(rows.length - 1, selected + delta)), true);
    } else if (e.key === "Enter" && (e.target === queryInput || (e.target instanceof Element && e.target.classList.contains("result")))) {
      e.preventDefault();
      if (bruteOpen && e.target === queryInput && (bruteDirty || selected < 0 || !rows[selected])) {
        limit = PAGE_SIZE;
        runBruteSearch();
      } else {
        rows[selected]?.click();
      }
    }
  });

  document.addEventListener("catalog-manifest", e => {
    manifest = /** @type {CustomEvent<ManifestData>} */ (e).detail;
    syncScopeChipTooltips();
    callWorker("warm", "", {}, searchIndexUrl(manifest)).catch(() => {});
    if (dialog.open && !bruteOpen && queryInput.value.trim()) runSearch();
  });

  paintLabels();
  uniStore.subscribe(["lang", "reviewsOn"], () => {
    paintLabels();
    if (!dialog.open) return;
    if (bruteOpen) {
      if (!bruteDirty && lastBrute) renderBruteResults(lastBrute.res, lastBrute.text, uniStore.getState().lang, true);
    } else if (queryInput.value.trim()) {
      runSearch({keepPosition: true});
    }
  });
}
