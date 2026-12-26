// @ts-check
// Global Search — one trigger in the bar, one dialog that unfolds over it, one result list.
// Results open the entry directly; the shell's link interception closes the dialog and hands focus to the content.
import {preserveScroll} from "./kit/uni-dom.js?v=b2006b253e6b";
import {bindSearchInput, isTextEntryTarget} from "./kit/uni-ui.js?v=b2006b253e6b";
import {resolveSourceDisplay, setSourceAnchor} from "./uni-source.js?v=b2006b253e6b";
import {uniStore} from "./uni-store.js?v=b2006b253e6b";
import {buildEntityHref} from "./uni-routes.js?v=b2006b253e6b";
import {getManifest, displayNames, siteDataUrl, SITE_ROOT_URL} from "./data-client.js?v=b2006b253e6b";
import {currentKind, searchScopeSettings} from "./router.js?v=b2006b253e6b";

/** @typedef {import("../types/uni.js").ManifestData} ManifestData */
/** @typedef {import("../types/uni.js").UniLang} UniLang */
/** @typedef {{id: string; p: string; s: string; oursSrc?: string | null; zh?: string | null; en?: string | null; kZh?: string; kEn?: string; pg?: string | number; clsId?: string | null; subId?: string | null; tr?: Array<string | number>; _outside?: boolean; _fuzzy?: boolean}} SearchDoc */
/** @typedef {{items: Array<{doc: SearchDoc}>; total: number; outside: number}} SearchWorkerResult */

const PAGE_SIZE = 30;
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

// Worker client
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
    worker = new Worker(new URL("./search-worker.js?v=b2006b253e6b", import.meta.url), {type: "module"});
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

/** @param {SearchDoc} doc */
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

export function mountGlobalSearch() {
  const trigger = /** @type {HTMLButtonElement | null} */ (document.getElementById("sbsearch"));
  const dialog = /** @type {HTMLDialogElement | null} */ (document.getElementById("global-search"));
  const queryInput = /** @type {HTMLInputElement | null} */ (document.getElementById("global-query"));
  const resultsBox = document.getElementById("global-results");
  const statusBox = document.getElementById("global-status");
  if (!trigger || !dialog || !queryInput || !resultsBox || !statusBox) return;

  /** @type {ManifestData | null} */
  let manifest = null;
  let ticket = 0;
  let limit = PAGE_SIZE;
  /** @type {HTMLAnchorElement[]} */
  let rows = [];
  let selected = -1;

  const closeBtn = document.getElementById("global-close");
  const syncViewport = () => {
    if (!dialog) return;
    const vv = window.visualViewport;
    dialog.style.setProperty("--gs-vh", `${Math.round(vv ? vv.height : window.innerHeight)}px`);
  };
  if (closeBtn) closeBtn.addEventListener("click", () => dialog.close());
  function paintLabels() {
    if (!trigger || !dialog || !queryInput || !resultsBox) return;
    const label = L("全站搜索", "Search All");
    trigger.title = L("全站搜索（/）", "Search All (/)");
    trigger.setAttribute("aria-label", label);
    const text = trigger.querySelector("span");
    if (text) text.textContent = label;
    dialog.setAttribute("aria-label", label);
    queryInput.setAttribute("aria-label", label);
    queryInput.placeholder = L("名称、来源或页码，中英文均可…", "Name, source or page, in either language…");
    resultsBox.setAttribute("aria-label", L("搜索结果", "Search results"));
    if (closeBtn) {
      const closeLbl = L("关闭", "Close");
      closeBtn.title = closeLbl;
      closeBtn.setAttribute("aria-label", closeLbl);
    }
  }

  // The dialog's search field sits exactly where the trigger is, so opening reads as the trigger unfolding.
  function anchorToTrigger() {
    if (!trigger || !dialog) return;
    const r = trigger.getBoundingClientRect();
    dialog.style.setProperty("--gs-top", `${Math.round(r.top)}px`);
    dialog.style.setProperty("--gs-right", `${Math.round(r.right)}px`);
  }

  /**
   * @param {number} index
   * @param {boolean} [scroll]
   */
  function setSelected(index, scroll = false) {
    if (!queryInput) return;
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
    if (!resultsBox) return;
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
   * @param {SearchWorkerResult} res
   * @param {string} text
   * @param {UniLang} lang
   * @param {boolean} keepPosition
   */
  function render({items, total, outside}, text, lang, keepPosition) {
    if (!resultsBox || !statusBox || !queryInput) return;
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
    preserveScroll(keepPosition ? resultsBox : null, () => {
      resultsBox.setAttribute("role", "listbox");
      resultsBox.replaceChildren(frag);
      if (!keepPosition) resultsBox.scrollTop = 0;
    });
    setSelected(Math.min(keep, rows.length - 1));
  }

  async function runSearch({keepPosition = false} = {}) {
    if (!queryInput || !resultsBox || !statusBox) return;
    const n = ++ticket;
    const text = queryInput.value.trim();
    if (!text) {
      clearResults();
      statusBox.textContent = "";
      return;
    }
    if (!resultsBox.childElementCount) statusBox.textContent = L("搜索中…", "Searching…");
    try {
      const m = manifest || (await getManifest());
      if (n !== ticket) return;
      const {lang, mode, edition} = uniStore.getState();
      const options = {mode, edition, currentPage: currentKind(), sources: m.sources, size: limit, ...searchScopeSettings()};
      const matches = await callWorker("search", text, options, searchIndexUrl(m));
      if (n !== ticket) return;
      render(matches, text, lang, keepPosition);
    } catch (err) {
      if (n !== ticket) return;
      clearResults();
      statusBox.textContent = L("搜索资料读取失败：", "Search index failed to load: ") + (err instanceof Error ? err.message : String(err));
    }
  }

  const binding = bindSearchInput(queryInput, () => {
    limit = PAGE_SIZE;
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

  /** @param {string} [query] */
  function open(query) {
    if (!dialog || !queryInput || !resultsBox || !statusBox) return;
    if (typeof query === "string") queryInput.value = query;
    if (!dialog.open) {
      anchorToTrigger();
      syncViewport();
      dialog.showModal();
    }
    binding.reset();
    limit = PAGE_SIZE;
    queryInput.focus();
    queryInput.select();
    if (queryInput.value.trim() || resultsBox.childElementCount || statusBox.textContent) runSearch();
  }

  openDialog = open;
  trigger.onclick = () => open();
  dialog.addEventListener("close", () => {
    suppressOpeningSlash = false;
    binding.reset();
    ticket++;
    setSelected(-1);
  });
  window.addEventListener("resize", () => {
    if (dialog.open) {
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
      rows[selected]?.click();
    }
  });

  document.addEventListener("catalog-manifest", e => {
    manifest = /** @type {CustomEvent<ManifestData>} */ (e).detail;
    callWorker("warm", "", {}, searchIndexUrl(manifest)).catch(() => {});
    if (dialog.open && queryInput.value.trim()) runSearch();
  });

  paintLabels();
  uniStore.subscribe(["lang"], () => {
    paintLabels();
    if (dialog.open && queryInput.value.trim()) runSearch({keepPosition: true});
  });
}
