// @ts-check
// Shared in-page Brute-Force & Regular-Expression Search UI Controller and Worker Client (`5etools-uni`).
// Keeps every search input's default happy path unchanged behind a magnifying-glass -> 😡 hover trigger.
// Brute-force mode executes ONLY on explicit Enter or Search button click (never on mid-typing input).

import {foldElement} from "./kit/motion.js?v=2e41ee97c5a0";
import {icon} from "./kit/uni-icons.js?v=2e41ee97c5a0";
import {bindSearchInput, upgradeSearchField} from "./kit/uni-ui.js?v=2e41ee97c5a0";
import {compileFulltextMatcher, formatPanguSpacing} from "./fulltext-matcher.js?v=2e41ee97c5a0";
import {searchInlineEntries} from "./fulltext-worker.js?v=2e41ee97c5a0";
import {uniStore} from "./uni-store.js?v=2e41ee97c5a0";

/** @typedef {import("../types/uni.js").UniLang} UniLang */
/** @typedef {import("../types/uni.js").FulltextMatchRange} FulltextMatchRange */
/** @typedef {import("../types/uni.js").PageFulltextResult} PageFulltextResult */
/** @typedef {import("../types/uni.js").InlineBruteEntry} InlineBruteEntry */
/** @typedef {import("../types/uni.js").InlineBruteResult} InlineBruteResult */
/** @typedef {import("./fulltext-matcher.js?v=2e41ee97c5a0").FulltextMatcher} FulltextMatcher */
/** @typedef {{phase: "fetching" | "scanning"; shardId: string; doneShards: number; totalShards: number; hitsSoFar: number}} BruteProgress */
/**
 * @typedef {{
 *   query: string;
 *   regex: boolean;
 *   caseSensitive: boolean;
 *   isCurrent: () => boolean;
 * }} BruteSubmitPayload
 */
/**
 * @typedef {{
 *   input: HTMLInputElement;
 *   fieldEl?: HTMLElement | null;
 *   scopeKey?: string;
 *   size?: import("./kit/types.js?v=2e41ee97c5a0").SearchFieldSize;
 *   trailing?: HTMLElement | null;
 *   getLang?: () => UniLang;
 *   signal?: AbortSignal;
 *   normalPlaceholder?: string;
 *   brutePlaceholder?: string;
 *   regexPlaceholder?: string;
 *   initialOpen?: boolean;
 *   initialRegex?: boolean;
 *   initialCase?: boolean;
 *   submitEnterOnlyWhenDirty?: boolean;
 *   onNormalInput?: (value: string) => void;
 *   onBruteSubmit?: (payload: BruteSubmitPayload) => void | Promise<void>;
 *   onToggle?: (open: boolean) => void;
 *   onFlagsChange?: (flags: {regex: boolean; caseSensitive: boolean}) => void;
 *   onDirty?: () => void;
 *   onExitBrute?: () => void;
 * }} AttachBruteOptions
 */
/**
 * @typedef {{
 *   strip: HTMLDivElement;
 *   magBtn: HTMLButtonElement;
 *   regexBtn: HTMLButtonElement;
 *   caseBtn: HTMLButtonElement;
 *   runBtn: HTMLButtonElement;
 *   statusEl: HTMLParagraphElement;
 *   isBrute: () => boolean;
 *   isDirty: () => boolean;
 *   getFlags: () => {regex: boolean; caseSensitive: boolean};
 *   setState: (next: {open?: boolean; regex?: boolean; caseSensitive?: boolean; dirty?: boolean}, opts?: {animate?: boolean; silent?: boolean}) => void;
 *   setStatus: (text: string, opts?: {error?: boolean}) => void;
 *   clearStatus: () => void;
 *   markClean: () => void;
 *   markDirty: () => void;
 *   submit: () => boolean;
 *   reset: (opts?: {close?: boolean; animate?: boolean; silent?: boolean}) => void;
 *   refreshLabels: () => void;
 *   isComposing: () => boolean;
 *   destroy: () => void;
 * }} BruteSearchHandle
 */

export const BRUTE_SCAN_WATCHDOG_MS = 2200;

/** @param {string} zh @param {string} en @param {UniLang} lang */
const LText = (zh, en, lang) => (lang === "en" ? en : zh);

/**
 * Append highlighted snippet text using plain Text nodes and `<mark>` spans (no innerHTML).
 * @param {HTMLElement} parent
 * @param {string} snippet
 * @param {FulltextMatchRange[]} ranges
 * @param {string} [markCls]
 */
export function appendHighlightedSnippet(parent, snippet, ranges, markCls = "gs-mark") {
  let cursor = 0;
  for (const [rawStart, rawEnd] of ranges || []) {
    const start = Math.max(cursor, Math.min(snippet.length, rawStart));
    const end = Math.max(start, Math.min(snippet.length, rawEnd));
    if (end <= start) continue;
    if (start > cursor) parent.append(document.createTextNode(snippet.slice(cursor, start)));
    const mark = document.createElement("mark");
    mark.className = markCls;
    mark.textContent = snippet.slice(start, end);
    parent.append(mark);
    cursor = end;
  }
  if (cursor < snippet.length) parent.append(document.createTextNode(snippet.slice(cursor)));
}

/**
 * Append `text` into `parent` with safe `<mark>` highlights computed from `matcher`.
 * @param {HTMLElement} parent
 * @param {string} text
 * @param {FulltextMatcher | null | undefined} matcher
 * @param {string} [markCls]
 */
export function appendHighlightedText(parent, text, matcher, markCls = "gs-mark") {
  const safeText = String(text ?? "");
  if (!safeText) return;
  if (!matcher) {
    parent.append(document.createTextNode(safeText));
    return;
  }
  const ranges = matcher.collectInRange(safeText, 0, safeText.length, 24);
  if (!ranges.length) {
    parent.append(document.createTextNode(safeText));
    return;
  }
  appendHighlightedSnippet(parent, safeText, ranges, markCls);
}

/**
 * Lightweight client-side Rich-Text AST flattener aligned with `builder/fulltext.py`.
 * Used for in-memory brute-force scans such as subclass matrix feature bodies.
 * @param {unknown} node
 * @returns {string}
 */
export function flattenAstPlain(node) {
  /** @param {unknown} n @returns {string} */
  const walk = n => {
    if (n == null) return "";
    if (typeof n === "string") return n;
    if (Array.isArray(n)) return n.map(walk).filter(Boolean).join(" ");
    if (typeof n !== "object") return String(n);
    const obj = /** @type {Record<string, unknown>} */ (n);
    const t = obj.t;
    if (t === "hit-prefix") return "Hit: 命中：";
    if (t === "miss-prefix") return "Miss: 失手：";
    if (t === "hit-or-miss-prefix") return "Hit or Miss: 命中或失手：";
    if (t === "dc") return `DC ${obj.value ?? ""}`;
    if (t === "hit") return typeof obj.label === "string" && obj.label ? obj.label : `+${obj.bonus ?? 0}`;
    if (t === "roll") return typeof obj.label === "string" && obj.label ? obj.label : String(obj.formula ?? "");
    if (t === "recharge") return Number(obj.min ?? 6) >= 6 ? "Recharge 6 充能 6" : `Recharge ${obj.min}–6 充能 ${obj.min}–6`;
    if (t === "table") {
      return [walk(obj.caption), walk(obj.headers ?? obj.colLabels), walk(obj.rows), walk(obj.footer)].filter(Boolean).join("\n");
    }
    if (t === "list") return walk(obj.items);
    if (t === "ref" || t === "vocab" || t === "link" || t === "filter" || t === "quickref" || t === "5etools") {
      return String(obj.label ?? obj.rawRef ?? "");
    }
    return [walk(obj.name), walk(obj.c), walk(obj.cells), walk(obj.items), walk(obj.label), walk(obj.text), walk(obj.formula)]
      .filter(Boolean)
      .join(" ");
  };
  return formatPanguSpacing(walk(node));
}

// -------------------- Shared Watchdog Worker Client --------------------
/**
 * Create a reusable Web Worker client with per-scope cancellation and a 2.2s scanning-phase ReDoS watchdog.
 * Used by the shared `fulltext-worker.js`, `book-search-worker.js`, and `terms-worker.js`.
 * @param {() => Worker} createWorker
 */
export function createWatchdogWorkerClient(createWorker) {
  /** @type {Worker | null} */
  let worker = null;
  let seq = 0;
  /** @type {Map<string, number>} */
  const activeIdByScope = new Map();
  /** @type {Map<number, {scopeKey: string; watch: boolean; timer: ReturnType<typeof setTimeout> | null; resolve: (val: any) => void; reject: (err: Error) => void; onProgress?: (p: any) => void; onResult?: (val: any) => void; onError?: (err: Error) => void}>} */
  const tasks = new Map();

  /** @param {number} id */
  function clearTaskTimer(id) {
    const task = tasks.get(id);
    if (task && task.timer !== null) {
      clearTimeout(task.timer);
      task.timer = null;
    }
  }

  /** @param {string} reason */
  function terminate(reason) {
    worker?.terminate();
    worker = null;
    activeIdByScope.clear();
    const err = new Error(reason);
    for (const task of tasks.values()) {
      if (task.timer !== null) clearTimeout(task.timer);
      task.onError?.(err);
      task.reject(err);
    }
    tasks.clear();
  }

  /** @param {string} [scopeKey] */
  function cancel(scopeKey) {
    const keys = scopeKey === undefined ? [...activeIdByScope.keys()] : [scopeKey];
    for (const key of keys) {
      const targetId = activeIdByScope.get(key);
      if (targetId == null) continue;
      activeIdByScope.delete(key);
      clearTaskTimer(targetId);
      tasks.delete(targetId);
      worker?.postMessage({cmd: "cancel", targetId});
    }
  }

  function ensureWorker() {
    if (worker) return worker;
    worker = createWorker();
    worker.onmessage = ({data}) => {
      const {id, progress, error} = /** @type {{id: number; progress?: {phase?: string}; error?: string}} */ (data);
      const task = tasks.get(id);
      if (!task) return;
      if (progress) {
        if (task.watch && activeIdByScope.get(task.scopeKey) !== id) return;
        clearTaskTimer(id);
        task.onProgress?.(progress);
        if (progress.phase === "scanning") {
          const lang = uniStore.getState().lang;
          task.timer = setTimeout(() => {
            terminate(
              LText(
                "正则表达式回溯超时，请简化量词或缩小模式",
                "Regex timed out due to catastrophic backtracking; please simplify the pattern",
                lang
              )
            );
          }, BRUTE_SCAN_WATCHDOG_MS);
        }
        return;
      }
      if (activeIdByScope.get(task.scopeKey) === id) activeIdByScope.delete(task.scopeKey);
      clearTaskTimer(id);
      tasks.delete(id);
      if (error) {
        const err = new Error(error);
        task.onError?.(err);
        task.reject(err);
      } else {
        task.onResult?.(data);
        task.resolve(data);
      }
    };
    worker.onerror = ev => {
      const lang = uniStore.getState().lang;
      terminate(ev.message || LText("搜索服务异常", "Search worker failed", lang));
    };
    return worker;
  }

  /**
   * @param {Record<string, unknown>} payload
   * @param {{scopeKey?: string; onProgress?: (p: any) => void; onResult?: (data: any) => void; onError?: (err: Error) => void; watch?: boolean}} [opts]
   * @returns {Promise<any>}
   */
  function call(payload, {scopeKey = "default", onProgress, onResult, onError, watch = true} = {}) {
    if (watch) cancel(scopeKey);
    const w = ensureWorker();
    return new Promise((resolve, reject) => {
      const id = ++seq;
      if (watch) activeIdByScope.set(scopeKey, id);
      tasks.set(id, {scopeKey, watch, timer: null, resolve, reject, onProgress, onResult, onError});
      w.postMessage({...payload, id});
    });
  }

  return {call, cancel, terminate: () => terminate("cancelled"), hasWorker: () => Boolean(worker)};
}

/** @type {ReturnType<typeof createWatchdogWorkerClient> | null} */
let sharedFtClient = null;
/** @type {typeof Worker | null} */
let sharedFtWorkerCtor = null;

function getSharedFtClient() {
  if (sharedFtClient && sharedFtWorkerCtor !== globalThis.Worker) {
    sharedFtClient.terminate();
    sharedFtClient = null;
    sharedFtWorkerCtor = null;
  }
  if (!sharedFtClient) {
    sharedFtWorkerCtor = globalThis.Worker;
    sharedFtClient = createWatchdogWorkerClient(
      () => new Worker(new URL("./fulltext-worker.js?v=2e41ee97c5a0", import.meta.url), {type: "module"})
    );
  }
  return sharedFtClient;
}

/** @param {string} [scopeKey] */
export function cancelPageFulltextSearch(scopeKey = "page") {
  sharedFtClient?.cancel(scopeKey);
}

/**
 * Run an untruncated per-page or prose full-text scan inside the shared `fulltext-worker.js`.
 * @param {{
 *   shards: Array<{id: string; url: string}>;
 *   query: string;
 *   options?: {regex?: boolean; caseSensitive?: boolean; preferredLang?: UniLang; includeZhAlts?: boolean; dedupByEntity?: boolean};
 *   onProgress?: (p: BruteProgress) => void;
 *   scopeKey?: string;
 * }} req
 * @returns {Promise<PageFulltextResult>}
 */
export function runPageFulltextSearch({shards, query, options = {}, onProgress, scopeKey = "page"}) {
  cancelPageFulltextSearch(scopeKey);
  if (typeof Worker !== "function") {
    return Promise.reject(new Error(LText("当前环境不支持全文搜索线程", "Web Worker is unavailable", uniStore.getState().lang)));
  }
  return getSharedFtClient()
    .call({cmd: "pageSearch", shards, query, options}, {scopeKey, onProgress})
    .then(data => data.result);
}

/**
 * Run a chunked in-memory brute-force / regex scan inside `fulltext-worker.js` with ReDoS protection.
 * Falls back synchronously to `searchInlineEntries` only in non-Worker headless test environments.
 * @param {{
 *   entries: InlineBruteEntry[];
 *   query: string;
 *   options?: {regex?: boolean; caseSensitive?: boolean};
 *   onProgress?: (p: BruteProgress) => void;
 *   scopeKey?: string;
 * }} req
 * @returns {Promise<InlineBruteResult>}
 */
export function runInlineBruteSearch({entries, query, options = {}, onProgress, scopeKey = "inline"}) {
  cancelPageFulltextSearch(scopeKey);
  if (typeof Worker !== "function") {
    try {
      const matcher = compileFulltextMatcher(query, {
        regex: Boolean(options.regex),
        caseSensitive: Boolean(options.caseSensitive),
      });
      return Promise.resolve(searchInlineEntries(entries, matcher));
    } catch (err) {
      return Promise.reject(err);
    }
  }
  return getSharedFtClient()
    .call({cmd: "inlineSearch", entries, query, options}, {scopeKey, onProgress})
    .then(data => data.result);
}

// -------------------- Shared DOM Search Input Decorator --------------------
function makeAngryEmoji() {
  const em = document.createElement("em");
  em.className = "gs-angry";
  em.setAttribute("aria-hidden", "true");
  em.textContent = "😡";
  return em;
}

/**
 * Attach a `🔍 → 😡` brute-force toggle button and foldable `[.* 正则] [Aa 大小写] [搜索]` strip to any search input.
 * @param {AttachBruteOptions} opts
 * @returns {BruteSearchHandle}
 */
export function attachBruteSearch({
  input,
  fieldEl = null,
  scopeKey = "",
  size = "md",
  trailing = null,
  getLang = () => uniStore.getState().lang,
  signal,
  normalPlaceholder,
  brutePlaceholder,
  regexPlaceholder,
  initialOpen = false,
  initialRegex = false,
  initialCase = false,
  submitEnterOnlyWhenDirty = false,
  onNormalInput,
  onBruteSubmit,
  onToggle,
  onFlagsChange,
  onDirty,
  onExitBrute,
}) {
  const hostField = fieldEl || input.parentElement;
  const savedNormalPlaceholder = normalPlaceholder ?? input.placeholder ?? "";

  let bruteOpen = Boolean(initialOpen);
  let regexOn = Boolean(initialRegex);
  let caseSensitive = Boolean(initialCase);
  let dirty = true;
  let runSeq = 0;

  const invalidateRun = () => {
    runSeq++;
    if (scopeKey) cancelPageFulltextSearch(scopeKey);
  };
  signal?.addEventListener("abort", invalidateRun, {once: true});

  // Replace or suppress any static magnifying-glass SVG inside `hostField`
  const magBtn = document.createElement("button");
  magBtn.type = "button";
  magBtn.className = "uni-brute-mag";
  magBtn.setAttribute("aria-pressed", String(bruteOpen));
  let reusedSvg = /** @type {Element | null} */ (null);
  if (hostField) {
    for (const child of [...hostField.children]) {
      const tag = child.tagName?.toLowerCase();
      if (tag === "svg") {
        reusedSvg = child;
        break;
      }
      if (tag === "span" && (child.classList?.contains("sg-icon") || child.classList?.contains("uni-search__lead"))) {
        reusedSvg = child.querySelector?.("svg") || child;
        break;
      }
    }
    if (reusedSvg) reusedSvg.remove();
  }
  const searchField = upgradeSearchField(input, {fieldEl: hostField, size, leading: magBtn, trailing});
  searchField.root.classList.add("uni-brute-field", "has-brute-mag");
  magBtn.append(reusedSvg || icon("search", {size: 14}), makeAngryEmoji());
  searchField.root.classList.toggle("is-brute", bruteOpen);
  input.classList.toggle("is-brute", bruteOpen);

  // Build compact foldable option strip
  const strip = document.createElement("div");
  strip.className = "uni-brute-strip";
  strip.hidden = !bruteOpen;

  const optsRow = document.createElement("div");
  optsRow.className = "uni-brute-opts";

  const regexBtn = document.createElement("button");
  regexBtn.type = "button";
  regexBtn.className = "chip uni-brute-chip";
  regexBtn.dataset.bruteFlag = "regex";
  regexBtn.setAttribute("aria-pressed", String(regexOn));

  const caseBtn = document.createElement("button");
  caseBtn.type = "button";
  caseBtn.className = "chip uni-brute-chip";
  caseBtn.dataset.bruteFlag = "case";
  caseBtn.setAttribute("aria-pressed", String(caseSensitive));

  const runBtn = document.createElement("button");
  runBtn.type = "button";
  runBtn.className = "uni-btn uni-btn--primary uni-brute-run";

  const statusEl = document.createElement("p");
  statusEl.className = "uni-brute-status";
  statusEl.setAttribute("role", "status");
  statusEl.hidden = true;

  optsRow.append(regexBtn, caseBtn, runBtn);
  strip.append(optsRow, statusEl);

  function refreshLabels() {
    const lang = getLang();
    const enterTip = LText("暴力全文 / 正则搜索", "Brute-force full-text / regex search", lang);
    const exitTip = LText("返回普通搜索", "Back to quick search", lang);
    magBtn.title = bruteOpen ? exitTip : enterTip;
    magBtn.setAttribute("aria-label", bruteOpen ? exitTip : enterTip);
    magBtn.setAttribute("aria-pressed", String(bruteOpen));
    regexBtn.textContent = LText(".* 正则", ".* Regex", lang);
    regexBtn.title = LText("启用 JavaScript 正则表达式（/u Unicode 模式）", "Enable JavaScript RegExp (/u Unicode mode)", lang);
    regexBtn.setAttribute("aria-pressed", String(regexOn));
    caseBtn.textContent = LText("Aa 大小写", "Aa Case", lang);
    caseBtn.title = LText("区分英文字母大小写", "Case-sensitive matching", lang);
    caseBtn.setAttribute("aria-pressed", String(caseSensitive));
    runBtn.textContent = LText("搜索", "Search", lang);
    runBtn.setAttribute("aria-label", LText("执行暴力搜索", "Run brute-force search", lang));
    input.placeholder = bruteOpen
      ? regexOn
        ? regexPlaceholder || LText("输入正则表达式…", "Regex pattern…", lang)
        : brutePlaceholder || LText("输入正文短语…", "Full-text phrase…", lang)
      : savedNormalPlaceholder;
  }

  /** @param {string} text @param {{error?: boolean}} [opts] */
  function setStatus(text, {error = false} = {}) {
    statusEl.textContent = text;
    if (error) statusEl.dataset.tone = "error";
    else statusEl.removeAttribute("data-tone");
    statusEl.hidden = !text;
  }

  function clearStatus() {
    setStatus("");
  }

  function markDirty() {
    dirty = true;
    invalidateRun();
    onDirty?.();
  }

  function submit() {
    if (!bruteOpen) return false;
    const rawQuery = regexOn ? input.value : input.value.trim();
    const lang = getLang();
    const seq = ++runSeq;
    const isCurrent = () => seq === runSeq && !signal?.aborted;
    const dispatch = (/** @type {string} */ query) => {
      Promise.resolve(onBruteSubmit?.({query, regex: regexOn, caseSensitive, isCurrent})).catch(err => {
        if (isCurrent()) setStatus(err instanceof Error ? err.message : String(err), {error: true});
      });
    };
    if (!rawQuery.trim()) {
      clearStatus();
      dirty = false;
      dispatch("");
      return true;
    }
    if (regexOn) {
      try {
        compileFulltextMatcher(rawQuery, {regex: true, caseSensitive});
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setStatus(LText(`正则语法错误：${msg}`, `Invalid regex: ${msg}`, lang), {error: true});
        return false;
      }
    }
    dirty = false;
    clearStatus();
    dispatch(rawQuery);
    return true;
  }

  /**
   * @param {{open?: boolean; regex?: boolean; caseSensitive?: boolean; dirty?: boolean}} next
   * @param {{animate?: boolean; silent?: boolean}} [opts]
   */
  function setState(next, {animate = true, silent = false} = {}) {
    const prevOpen = bruteOpen;
    if (typeof next.regex === "boolean") regexOn = next.regex;
    if (typeof next.caseSensitive === "boolean") caseSensitive = next.caseSensitive;
    if (typeof next.open === "boolean") bruteOpen = next.open;
    if (typeof next.dirty === "boolean") dirty = next.dirty;
    searchField.root.classList.toggle("is-brute", bruteOpen);
    input.classList.toggle("is-brute", bruteOpen);
    refreshLabels();
    if (prevOpen !== bruteOpen) {
      foldElement(strip, bruteOpen, {animate});
      if (!bruteOpen) {
        invalidateRun();
        clearStatus();
      }
      if (!silent) {
        onToggle?.(bruteOpen);
        if (!bruteOpen) onExitBrute?.();
      }
    }
  }

  /** @param {{close?: boolean; animate?: boolean; silent?: boolean}} [opts] */
  function reset({close = true, animate = false, silent = false} = {}) {
    dirty = true;
    invalidateRun();
    clearStatus();
    if (close) {
      setState({open: false, regex: false, caseSensitive: false, dirty: true}, {animate, silent});
    } else {
      refreshLabels();
    }
  }

  const onMagClick = (/** @type {MouseEvent} */ e) => {
    // Prevent focus stealing or bubbling into surrounding click handlers.
    e.preventDefault();
    e.stopPropagation();
    const nextOpen = !bruteOpen;
    dirty = true;
    setState({open: nextOpen, dirty: true}, {animate: true});
    input.focus({preventScroll: true});
  };
  const onRegexClick = (/** @type {MouseEvent} */ e) => {
    e.preventDefault();
    e.stopPropagation();
    regexOn = !regexOn;
    refreshLabels();
    clearStatus();
    markDirty();
    onFlagsChange?.({regex: regexOn, caseSensitive});
  };
  const onCaseClick = (/** @type {MouseEvent} */ e) => {
    e.preventDefault();
    e.stopPropagation();
    caseSensitive = !caseSensitive;
    refreshLabels();
    clearStatus();
    markDirty();
    onFlagsChange?.({regex: regexOn, caseSensitive});
  };
  const onRunClick = (/** @type {MouseEvent} */ e) => {
    e.preventDefault();
    e.stopPropagation();
    input.focus({preventScroll: true});
    submit();
  };

  magBtn.addEventListener("click", onMagClick, signal ? {signal} : undefined);
  regexBtn.addEventListener("click", onRegexClick, signal ? {signal} : undefined);
  caseBtn.addEventListener("click", onCaseClick, signal ? {signal} : undefined);
  runBtn.addEventListener("click", onRunClick, signal ? {signal} : undefined);

  const binding = bindSearchInput(
    input,
    val => {
      if (bruteOpen) {
        clearStatus();
        markDirty();
        return;
      }
      onNormalInput?.(val);
    },
    signal ? {signal} : undefined
  );

  const onKeydown = (/** @type {KeyboardEvent} */ e) => {
    if (e.isComposing || binding.isComposing() || e.keyCode === 229) return;
    if (bruteOpen && e.key === "Enter") {
      if (submitEnterOnlyWhenDirty && !dirty) return;
      e.preventDefault();
      e.stopPropagation();
      submit();
    }
  };
  input.addEventListener("keydown", onKeydown, signal ? {signal} : undefined);

  refreshLabels();

  function destroy() {
    invalidateRun();
    magBtn.removeEventListener("click", onMagClick);
    regexBtn.removeEventListener("click", onRegexClick);
    caseBtn.removeEventListener("click", onCaseClick);
    runBtn.removeEventListener("click", onRunClick);
    input.removeEventListener("keydown", onKeydown);
    binding.reset();
    strip.remove();
    searchField.setLeading("search");
    searchField.root.classList.remove("uni-brute-field", "has-brute-mag", "is-brute");
    input.classList.remove("is-brute");
    input.placeholder = savedNormalPlaceholder;
  }

  return {
    strip,
    magBtn,
    regexBtn,
    caseBtn,
    runBtn,
    statusEl,
    isBrute: () => bruteOpen,
    isDirty: () => dirty,
    getFlags: () => ({regex: regexOn, caseSensitive}),
    setState,
    setStatus,
    clearStatus,
    markClean: () => {
      dirty = false;
    },
    markDirty,
    submit,
    reset,
    refreshLabels,
    isComposing: () => binding.isComposing(),
    destroy,
  };
}

/**
 * Shared inline brute-force controller for in-memory lists (`maps`, `library`, `backlinks`).
 * @param {Omit<AttachBruteOptions, "onBruteSubmit" | "onExitBrute" | "scopeKey"> & {
 *   scopeKey: string;
 *   getEntries: () => InlineBruteEntry[];
 *   scanningText: () => string;
 *   hitText: (total: number) => string;
 *   onResult: (keys: Set<string> | null, matcher: FulltextMatcher | null, query: string) => void;
 * }} opts
 * @returns {BruteSearchHandle}
 */
export function attachInlineBruteSearch({scopeKey, getEntries, scanningText, hitText, onResult, ...bruteOpts}) {
  const ctrl = attachBruteSearch({
    ...bruteOpts,
    scopeKey,
    onExitBrute: () => onResult(null, null, ""),
    onBruteSubmit: async ({query, regex, caseSensitive, isCurrent}) => {
      if (!query.trim()) {
        ctrl.clearStatus();
        onResult(null, null, "");
        return;
      }
      ctrl.setStatus(scanningText());
      const res = await runInlineBruteSearch({
        entries: getEntries(),
        query,
        scopeKey,
        options: {regex, caseSensitive},
      });
      if (!isCurrent()) return;
      ctrl.setStatus(hitText(res.total));
      onResult(new Set(res.items.map(h => h.key)), compileFulltextMatcher(query, {regex, caseSensitive}), query);
    },
  });
  return ctrl;
}

/**
 * @typedef {{
 *   reset: (opts?: {close?: boolean; animate?: boolean}) => void;
 *   rerunIfActive: () => void;
 * }} CatalogBruteHandle
 */

/**
 * Mount the `#search` brute-force full-text controller for catalog pages while keeping `router.js` slim.
 * @param {{
 *   input: HTMLInputElement;
 *   getKind: () => string;
 *   getManifest: () => import("../types/uni.js").ManifestData | null;
 *   getLang: () => UniLang;
 *   getShardUrl: (file: string, useGzip: boolean) => string;
 *   setHits: (hits: Map<string, import("../types/uni.js").PageFulltextHit> | null) => void;
 *   onBeforeNormalInput: () => void;
 *   onEditingEnd: () => void;
 *   onChangeView: () => unknown;
 * }} opts
 * @returns {CatalogBruteHandle}
 */
export function mountCatalogBruteSearch({
  input,
  getKind,
  getManifest,
  getLang,
  getShardUrl,
  setHits,
  onBeforeNormalInput,
  onEditingEnd,
  onChangeView,
}) {
  let active = false;
  let lastQuery = "";
  const fieldEl = /** @type {HTMLElement | null} */ (input.closest(".uni-search"));
  const queryRow = /** @type {HTMLElement | null} */ (input.closest(".query"));

  const clearHits = () => {
    active = false;
    lastQuery = "";
    setHits(null);
  };

  /** @param {BruteSubmitPayload} payload */
  const execute = async ({query, regex, caseSensitive, isCurrent}) => {
    const lang = getLang();
    if (!query.trim()) {
      clearHits();
      ctrl.clearStatus();
      await onChangeView();
      return;
    }
    const kind = getKind();
    const manifest = getManifest();
    const pageMeta = manifest?.fulltext?.pages?.[kind];
    if (!pageMeta?.file) {
      ctrl.setStatus(lang === "en" ? "No full-text index for this page." : "当前页面暂无全文索引。", {error: true});
      return;
    }
    ctrl.setStatus(lang === "en" ? "Loading full-text shard…" : "正在加载本页全文分片…");
    const url = getShardUrl(pageMeta.file, manifest?.objectEncoding === "gzip");
    const res = await runPageFulltextSearch({
      shards: [{id: kind, url}],
      query,
      scopeKey: "catalog",
      options: {
        regex,
        caseSensitive,
        preferredLang: lang,
        includeZhAlts: uniStore.getState().zhAltsOn,
        dedupByEntity: true,
      },
      onProgress: progress => {
        if (!isCurrent()) return;
        ctrl.setStatus(
          progress.phase === "fetching"
            ? lang === "en"
              ? "Loading full-text shard…"
              : "正在加载本页全文分片…"
            : lang === "en"
            ? `Scanning… (${progress.hitsSoFar} hit(s))`
            : `正在扫描正文…（已命中 ${progress.hitsSoFar} 条）`
        );
      },
    });
    if (!isCurrent()) return;
    active = true;
    lastQuery = query;
    setHits(new Map(res.items.map(h => [h.id, h])));
    ctrl.setStatus(
      lang === "en"
        ? `${res.total} full-text hit(s) (intersected with active filters)`
        : `正文命中 ${res.total} 条（已与当前筛选取交集）`
    );
    await onChangeView();
  };

  const ctrl = attachBruteSearch({
    input,
    fieldEl,
    scopeKey: "catalog",
    getLang,
    onNormalInput: () => {
      onBeforeNormalInput();
      onChangeView();
    },
    onBruteSubmit: execute,
    onExitBrute: () => {
      clearHits();
      onChangeView();
    },
  });

  if (queryRow && queryRow.parentElement) queryRow.after(ctrl.strip);
  input.addEventListener("keydown", e => {
    if (e.isComposing || ctrl.isComposing() || e.keyCode === 229) return;
    if (e.key === "Enter" && !ctrl.isBrute()) onEditingEnd();
  });
  input.addEventListener("blur", onEditingEnd);
  uniStore.subscribe(["lang"], () => ctrl.refreshLabels());

  return {
    reset: ({close = true, animate = false} = {}) => {
      clearHits();
      ctrl.reset({close, animate, silent: true});
    },
    rerunIfActive: () => {
      if (ctrl.isBrute() && active && lastQuery && !ctrl.isDirty()) ctrl.submit();
    },
  };
}
