// @ts-check
// Bilingual Term Glossary (`terms.html`) — Built directly on `5etools-uni` aligned entities & vocabularies
import {appendHighlightedSnippet, attachBruteSearch, createWatchdogWorkerClient} from "./brute-search.js?v=2e41ee97c5a0";
import {compileFulltextMatcher} from "./fulltext-matcher.js?v=2e41ee97c5a0";
import {SITE_ROOT_URL, loadShard, siteDataUrl} from "./data-client.js?v=2e41ee97c5a0";
import {openGlobalSearch} from "./global-search.js?v=2e41ee97c5a0";
import {buildEntityHref} from "./uni-routes.js?v=2e41ee97c5a0";
import {setSourceAnchor} from "./uni-source.js?v=2e41ee97c5a0";
import {uniStore} from "./uni-store.js?v=2e41ee97c5a0";
import {attachTermRanges, buildTermRows, filterTermRows} from "./terms-worker.js?v=2e41ee97c5a0";

/** @typedef {import("../types/uni.js").ManifestData} ManifestData */
/** @typedef {import("../types/uni.js").UniLang} UniLang */
/** @typedef {import("../types/uni.js").VocabEntry} VocabEntry */
/** @typedef {import("./terms-worker.js?v=2e41ee97c5a0").TermRow} TermRow */
/** @typedef {import("./terms-worker.js?v=2e41ee97c5a0").TermFilterQuery} TermFilterQuery */
/** @typedef {import("./terms-worker.js?v=2e41ee97c5a0").TermScopeQuery} TermScopeQuery */

/** @type {ManifestData | null} */
let cachedManifest = null;
/** @type {TermRow[] | null} */
let cachedTermRows = null;

/**
 * Build the in-process bilingual glossary corpus (used directly by tests and when Web Workers are unavailable).
 * @param {ManifestData} manifest
 * @returns {Promise<TermRow[]>}
 */
export async function getTermCorpus(manifest) {
  if (cachedManifest === manifest && cachedTermRows) return cachedTermRows;
  const vocabs = /** @type {Record<string, Record<string, VocabEntry> | undefined>} */ (manifest.vocabularies || {});
  const index = await loadShard(manifest.search);
  const rows = buildTermRows(vocabs, index?.rows || [], manifest.sources);
  cachedManifest = manifest;
  cachedTermRows = rows;
  return rows;
}

/**
 * Resolve a glossary row's canonical target URL, preserving `clsId` / `subId` class context and active scope.
 * @param {TermRow} r
 * @returns {string | null}
 */
export function termRowHref(r) {
  if (!r.id || !r.page) return null;
  const kindHint =
    r.kindEn === "Subclass"
      ? "subclass"
      : r.kindEn === "Class Feature"
      ? "class-feature"
      : r.kindEn === "Subclass Feature"
      ? "subclass-feature"
      : undefined;
  return buildEntityHref({
    page: r.page,
    kind: kindHint,
    id: r.id,
    clsId: r.clsId || null,
    subId: r.subId || null,
    source: r.rawSource || r.source || null,
    baseUrl: SITE_ROOT_URL,
    preserveScope: true,
  });
}

/**
 * @returns {TermScopeQuery}
 */
function readCurrentScopeQuery() {
  const ctx = uniStore.getScopeContext();
  const manual = uniStore.getSearchScopeSettings();
  return {
    mode: ctx.mode,
    edition: ctx.edition,
    included: manual.included,
    excluded: manual.excluded,
    includeNone: manual.includeNone,
  };
}

/**
 * @param {{root: HTMLElement; manifest: ManifestData; lang?: UniLang; signal?: AbortSignal}} opts
 */
export async function showTerms({root, manifest, lang = "zh", signal}) {
  /**
   * @param {string} zh
   * @param {string} en
   */
  const L = (zh, en) => (lang === "en" ? en : zh);
  const wrapper = document.createElement("section");
  wrapper.className = "bk5";
  wrapper.innerHTML = `
    <h1 class="bk5-title">${L("译名术语库", "Bilingual Term Glossary")}</h1>
    <form class="terms-form">
      <div class="uni-search uni-brute-field terms-q-field"><input type="search" name="q" class="uni-search__input" placeholder="${L("中文名或英文名", "Chinese or English term")}" aria-label="${L("译名", "Term")}"></div>
      <input type="text" name="category" aria-label="${L("类别", "Category")}" placeholder="${L("类别（如 法术、怪物、专长）", "Category (e.g. Spells, Bestiary)")}">
      <input type="text" name="source" aria-label="${L("来源", "Source")}" placeholder="${L("来源（如 XPHB、PHB）", "Source (e.g. XPHB, PHB)")}">
      <label><input type="checkbox" name="exact"> ${L("精确匹配", "Exact match")}</label>
      <label><input type="checkbox" name="scope"> ${L("仅当前收录范围", "Current scope only")}</label>
      <button type="submit">${L("查询", "Search")}</button>
      <button type="button" class="site-query">${L("全站搜索", "Global Search")}</button>
    </form>
    <p role="status">${L("正在载入双语术语索引…", "Loading bilingual glossary…")}</p>
    <div class="term-results"></div>
  `;
  root.replaceChildren(wrapper);

  const form = /** @type {HTMLFormElement} */ (wrapper.querySelector("form"));
  const out = /** @type {HTMLElement} */ (wrapper.querySelector(".term-results"));
  const status = /** @type {HTMLElement} */ (wrapper.querySelector("p[role=status]"));
  /** @param {string} name */
  const field = name => /** @type {HTMLInputElement} */ (form.querySelector(`[name="${name}"]`));
  const saved = new URLSearchParams(location.search);
  for (const k of ["q", "source", "category"]) field(k).value = saved.get(k) || "";
  field("exact").checked = saved.get("exact") === "1";
  field("scope").checked = saved.get("scope") === "1";
  const initBrute = saved.get("brute") === "1";
  const initRegex = saved.get("regex") === "1";
  const initCase = saved.get("case") === "1";

  // Handing the term to global search needs no glossary data, so it works while the index loads.
  /** @type {any} */ (wrapper).querySelector(".site-query").onclick = () => openGlobalSearch(field("q").value);

  const PAGE_SIZE = 40;
  /** @type {TermRow[] | null} */
  let fallbackData = null;
  let workerClient = /** @type {ReturnType<typeof createWatchdogWorkerClient> | null} */ (null);
  let reqSeq = 0;
  let workerDisabled = false;

  const stopWorker = () => {
    workerClient?.terminate();
    workerClient = null;
  };
  signal?.addEventListener("abort", stopWorker, {once: true});

  const qInput = field("q");
  const qWrap = /** @type {HTMLElement | null} */ (qInput.parentElement);
  let committedBruteQ = initBrute ? (initRegex ? qInput.value : qInput.value.trim()) : "";
  const termsBrute = attachBruteSearch({
    input: qInput,
    fieldEl: qWrap,
    size: "md",
    getLang: () => lang,
    signal,
    initialOpen: initBrute,
    initialRegex: initRegex,
    initialCase: initCase,
    onToggle: open => {
      field("exact").disabled = open;
      if (open) {
        reqSeq++;
        workerClient?.cancel();
        committedBruteQ = "";
      }
    },
    onDirty: () => {
      reqSeq++;
      workerClient?.cancel();
    },
    onBruteSubmit: () => commitSearch(null),
    onExitBrute: () => {
      field("exact").disabled = false;
      committedBruteQ = "";
      commitSearch(null);
    },
  });
  form.after(termsBrute.strip);
  field("exact").disabled = termsBrute.isBrute();

  /**
   * @returns {TermFilterQuery}
   */
  const readQuery = () => {
    const brute = termsBrute.isBrute();
    const flags = termsBrute.getFlags();
    return {
      q: brute ? committedBruteQ : qInput.value.trim(),
      category: field("category").value.trim(),
      source: field("source").value.trim(),
      exact: field("exact").checked && !brute,
      brute,
      regex: flags.regex,
      caseSensitive: flags.caseSensitive,
      scopeOnly: field("scope").checked,
      scope: field("scope").checked ? readCurrentScopeQuery() : null,
    };
  };

  /**
   * @param {TermRow[]} items
   * @param {number} total
   * @param {number} offset
   * @param {() => void} onMore
   */
  function appendResults(items, total, offset, onMore) {
    if (offset === 0) {
      out.replaceChildren();
      status.textContent = L(
        `共匹配 ${total.toLocaleString("zh-CN")} 条中英对照术语`,
        `${total.toLocaleString()} bilingual terms`
      );
    }
    for (const r of items) {
      const row = document.createElement("article");
      const title = document.createElement("b");
      const href = termRowHref(r);
      const renderTitleNode = (/** @type {HTMLElement} */ host) => {
        if (r.enRanges?.length) appendHighlightedSnippet(host, r.en, r.enRanges);
        else host.append(document.createTextNode(r.en));
        host.append(document.createTextNode(" · "));
        if (r.cnRanges?.length) appendHighlightedSnippet(host, r.cn, r.cnRanges);
        else host.append(document.createTextNode(r.cn));
      };
      if (href) {
        const a = document.createElement("a");
        a.href = href;
        renderTitleNode(a);
        title.append(a);
      } else {
        renderTitleNode(title);
      }
      const desc = document.createElement("p");
      const catLabel = lang === "en" ? r.categoryEn || r.category : r.category;
      if (catLabel) desc.append(catLabel);
      if (r.source) {
        if (catLabel) desc.append(" · ");
        if (r.rawSource) {
          const srcSpan = document.createElement("span");
          srcSpan.className = "term-source";
          srcSpan.textContent = r.source;
          setSourceAnchor(srcSpan, {code: r.rawSource, oursSource: r.oursSrc || null});
          desc.append(srcSpan);
        } else {
          desc.append(r.source);
        }
      }
      row.append(title, desc);
      out.append(row);
    }
    const nextOffset = offset + items.length;
    if (nextOffset < total) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = L("更多结果", "Load More");
      b.onclick = () => {
        b.remove();
        onMore();
      };
      out.append(b);
    }
  }

  /** @param {number} [offset] */
  function paintFallback(offset = 0) {
    if (!fallbackData || signal?.aborted) return;
    const qObj = readQuery();
    try {
      const hits = filterTermRows(fallbackData, qObj, manifest.sources);
      const slice = attachTermRanges(hits.slice(offset, offset + PAGE_SIZE), qObj);
      termsBrute.clearStatus();
      appendResults(slice, hits.length, offset, () => paintFallback(offset + PAGE_SIZE));
    } catch (err) {
      termsBrute.setStatus(err instanceof Error ? err.message : String(err), {error: true});
    }
  }

  /** @param {number} [offset] */
  function requestWorkerPage(offset = 0) {
    if (!workerClient || !manifest.search || signal?.aborted) return;
    const qObj = readQuery();
    if (qObj.brute && qObj.regex && qObj.q?.trim()) {
      try {
        compileFulltextMatcher(qObj.q, {regex: true, caseSensitive: Boolean(qObj.caseSensitive)});
      } catch (err) {
        termsBrute.setStatus(
          L("正则语法错误：", "Invalid regex: ") + (err instanceof Error ? err.message : String(err)),
          {error: true}
        );
        return;
      }
    }
    const id = ++reqSeq;
    const vocabs = /** @type {Record<string, Record<string, VocabEntry> | undefined>} */ (manifest.vocabularies || {});
    if (qObj.brute && qObj.q?.trim()) {
      termsBrute.setStatus(L("正在扫描术语索引…", "Scanning glossary…"));
    }
    workerClient
      .call(
        {
          indexUrl: siteDataUrl(manifest.search),
          vocabs,
          sources: manifest.sources || {},
          query: qObj,
          offset,
          limit: PAGE_SIZE,
        },
        {
          watch: Boolean(qObj.brute && qObj.q?.trim()),
          onProgress: p => {
            if (signal?.aborted || id !== reqSeq || !qObj.brute) return;
            termsBrute.setStatus(
              p.phase === "fetching"
                ? L("正在加载双语术语索引…", "Loading glossary index…")
                : L(`正在扫描…（已命中 ${p.hitsSoFar || 0}）`, `Scanning… (${p.hitsSoFar || 0} hit(s))`)
            );
          },
        }
      )
      .then(data => {
        if (signal?.aborted || id !== reqSeq) return;
        termsBrute.clearStatus();
        const items = /** @type {TermRow[]} */ (data.items || []);
        const total = Number(data.total || 0);
        const startOffset = Number(data.offset || 0);
        appendResults(items, total, startOffset, () => requestWorkerPage(startOffset + PAGE_SIZE));
      })
      .catch(err => {
        if (signal?.aborted || id !== reqSeq) return;
        const msg = err instanceof Error ? err.message : String(err);
        if (qObj.brute) termsBrute.setStatus(msg, {error: true});
        else status.textContent = L("术语索引读取失败：", "Glossary failed to load: ") + msg;
      });
  }

  async function ensureFallbackLoaded() {
    if (fallbackData) return true;
    try {
      fallbackData = await getTermCorpus(manifest);
    } catch (err) {
      if (!signal?.aborted) {
        status.textContent =
          L("术语索引读取失败：", "Glossary failed to load: ") + (err instanceof Error ? err.message : String(err));
      }
      return false;
    }
    return !signal?.aborted;
  }

  /** @param {number} [offset] */
  function paint(offset = 0) {
    if (workerClient && !workerDisabled) {
      requestWorkerPage(offset);
      return;
    }
    if (fallbackData) {
      paintFallback(offset);
    }
  }

  /** @param {Event | null} [e] */
  const commitSearch = e => {
    e?.preventDefault?.();
    const brute = termsBrute.isBrute();
    const flags = termsBrute.getFlags();
    if (brute && flags.regex && qInput.value.trim()) {
      try {
        compileFulltextMatcher(qInput.value, {regex: true, caseSensitive: flags.caseSensitive});
      } catch (err) {
        termsBrute.setStatus(
          L("正则语法错误：", "Invalid regex: ") + (err instanceof Error ? err.message : String(err)),
          {error: true}
        );
        return;
      }
    }
    committedBruteQ = brute ? (flags.regex ? qInput.value : qInput.value.trim()) : "";
    termsBrute.markClean();
    const u = new URL(location.href);
    for (const k of ["q", "category", "source"]) {
      const v = k === "q" && brute ? committedBruteQ : field(k).value.trim();
      if (v.trim()) u.searchParams.set(k, v);
      else u.searchParams.delete(k);
    }
    if (field("exact").checked && !brute) u.searchParams.set("exact", "1");
    else u.searchParams.delete("exact");
    if (field("scope").checked) u.searchParams.set("scope", "1");
    else u.searchParams.delete("scope");
    if (brute) u.searchParams.set("brute", "1");
    else u.searchParams.delete("brute");
    if (brute && flags.regex) u.searchParams.set("regex", "1");
    else u.searchParams.delete("regex");
    if (brute && flags.caseSensitive) u.searchParams.set("case", "1");
    else u.searchParams.delete("case");
    history.replaceState(history.state, "", u);
    paint(0);
  };

  field("exact").addEventListener("change", () => commitSearch());
  field("scope").addEventListener("change", () => {
    if (termsBrute.isBrute()) paint(0);
    else commitSearch();
  });
  form.onsubmit = commitSearch;

  const unsubScope = uniStore.subscribe(["mode", "edition", "manual"], () => {
    if (field("scope").checked && !signal?.aborted) paint(0);
  });
  signal?.addEventListener("abort", unsubScope, {once: true});

  if (typeof Worker === "function" && manifest.search) {
    try {
      workerClient = createWatchdogWorkerClient(
        () => new Worker(new URL("./terms-worker.js?v=2e41ee97c5a0", import.meta.url), {type: "module"})
      );
      requestWorkerPage(0);
      return;
    } catch {
      workerDisabled = true;
      stopWorker();
    }
  }

  const ok = await ensureFallbackLoaded();
  if (!ok) return;
  paintFallback(0);
}
