// @ts-check
// Adventure & Rulebook Map Gallery (`maps.html`)
import {appendHighlightedText, attachInlineBruteSearch} from "./brute-search.js?v=2e41ee97c5a0";
import {mediaUrl, tryImageMirror} from "./card-media.js?v=2e41ee97c5a0";
import {getManifestSync, sourceInScope} from "./data-client.js?v=2e41ee97c5a0";
import {captureListMotion, openImageLightbox} from "./kit/motion.js?v=2e41ee97c5a0";
import {createSegmented} from "./kit/uni-ui.js?v=2e41ee97c5a0";
import {uniStore} from "./uni-store.js?v=2e41ee97c5a0";

/** @typedef {import("../types/uni.js").ManifestData} ManifestData */
/** @typedef {import("../types/uni.js").UniLang} UniLang */
/** @typedef {{title: string; kind: string; path: string; bookId: string; bookZh: string; bookEn: string; source: string; chapter: number; chapterTitle: string}} MapGalleryItem */

/**
 * @param {HTMLElement} root
 * @param {MapGalleryItem[]} mapsList
 * @param {UniLang} [lang]
 * @param {AbortSignal} [signal]
 * @param {ManifestData | null} [manifest]
 */
export function showMaps(root, mapsList, lang = "zh", signal, manifest = null) {
  /**
   * @param {string} zh
   * @param {string} en
   */
  const L = (zh, en) => (lang === "en" ? en : zh);
  const allMaps = Array.isArray(mapsList) ? mapsList : [];
  const sourcesMap = manifest?.sources || getManifestSync()?.sources || null;

  const wrap = document.createElement("section");
  wrap.className = "bk5";
  wrap.innerHTML = `
    <div class="bk5-head">
      <h1 class="bk5-title">${L("冒险地图与插画集", "Adventure & Rulebook Maps")}</h1>
      <span class="bk5-n" id="maps-count"></span>
      <div class="bk5-search uni-search"><input type="search" id="maps-q" class="shelf-query uni-search__input" aria-label="${L("搜地图名、模组名或缩写", "Search map title, adventure or code")}" placeholder="${L("搜地图名、模组名或缩写…", "Search map title, adventure or code…")}"></div>
    </div>
    <div class="bk5-chips maps-controls">
      <div id="maps-kind"></div>
      <select id="maps-book" class="chip maps-book-select" aria-label="${L("按书目筛选", "Filter by book")}"></select>
      <label class="maps-scope-toggle"><input type="checkbox" id="maps-scope"> ${L("仅当前范围", "Current Scope")}</label>
    </div>
    <div id="maps-grid" class="maps-grid"></div>
  `;
  root.replaceChildren(wrap);

  const qInput = /** @type {HTMLInputElement} */ (wrap.querySelector("#maps-q"));
  const qField = /** @type {HTMLElement | null} */ (qInput.closest(".bk5-search"));
  const headEl = /** @type {HTMLElement | null} */ (wrap.querySelector(".bk5-head"));
  const countEl = /** @type {HTMLElement} */ (wrap.querySelector("#maps-count"));
  const grid = /** @type {HTMLElement} */ (wrap.querySelector("#maps-grid"));
  const bookSel = /** @type {HTMLSelectElement} */ (wrap.querySelector("#maps-book"));
  const scopeCheck = /** @type {HTMLInputElement} */ (wrap.querySelector("#maps-scope"));
  /** @type {Map<string, string>} */
  const bookNames = new Map();
  for (const m of allMaps) {
    if (!bookNames.has(m.bookId)) bookNames.set(m.bookId, (lang === "en" ? m.bookEn : m.bookZh) || m.source);
  }
  bookSel.add(new Option(L("全部书目", "All Books"), ""));
  for (const [bid, bname] of [...bookNames.entries()].sort((a, b) => a[1].localeCompare(b[1], "zh-Hans-CN"))) {
    bookSel.add(new Option(bname, bid));
  }
  let filterKind = "all";
  let filterBook = "";
  let scopeOnly = false;
  /** @param {() => void} change */
  const refilter = change => {
    const settle = captureListMotion(grid, "[data-key]");
    change();
    render();
    settle();
  };
  bookSel.onchange = () => refilter(() => (filterBook = bookSel.value));
  scopeCheck.onchange = () => refilter(() => (scopeOnly = scopeCheck.checked));
  createSegmented({
    mount: wrap.querySelector("#maps-kind"),
    cls: "bk5-chips__seg",
    buttonCls: "bk5-chip",
    valueAttr: "k",
    ariaLabel: L("图集分类", "Map collections"),
    value: filterKind,
    options: [
      {value: "all", label: L("全部", "All")},
      {value: "adventure", label: L("冒险模组", "Adventures")},
      {value: "book", label: L("规则书与设定集", "Rulebooks")},
    ],
    onChange: kind => refilter(() => (filterKind = kind)),
  });

  /** @type {Set<string> | null} */
  let bruteKeys = null;
  /** @type {import("./fulltext-matcher.js?v=2e41ee97c5a0").FulltextMatcher | null} */
  let bruteMatcher = null;

  /** @type {IntersectionObserver | null} */
  let observer = null;
  const unsubScope = uniStore.subscribe(["mode", "edition", "manual"], () => {
    if (scopeOnly && !signal?.aborted) render();
  });
  signal?.addEventListener(
    "abort",
    () => {
      observer?.disconnect();
      unsubScope();
    },
    {once: true}
  );

  function render() {
    const q = qInput.value.trim().toLowerCase();
    const scopeCtx = scopeOnly ? uniStore.getScopeContext() : null;
    const filtered = allMaps.filter(m => {
      if (filterKind !== "all" && m.kind !== filterKind) return false;
      if (filterBook && m.bookId !== filterBook) return false;
      if (scopeCtx && !sourceInScope(m.source, undefined, m.kind, scopeCtx, sourcesMap)) return false;
      if (bruteKeys) return bruteKeys.has(`${m.path}:${m.chapter}`);
      return !q || `${m.title} ${m.bookZh} ${m.bookEn} ${m.source} ${m.chapterTitle}`.toLowerCase().includes(q);
    });
    countEl.textContent = L(`共 ${filtered.length.toLocaleString("zh-CN")} 张`, `${filtered.length.toLocaleString()} maps`);
    observer?.disconnect();
    grid.replaceChildren();
    let offset = 0;

    const appendBatch = () => {
      const limit = Math.min(offset + 36, filtered.length);
      for (const m of filtered.slice(offset, limit)) {
        const card = document.createElement("article");
        card.className = "maps-card";
        card.dataset.key = `${m.path}:${m.chapter}`;

        const thumb = document.createElement("button");
        thumb.type = "button";
        thumb.className = "maps-card__thumb";
        thumb.setAttribute("aria-label", L(`查看大图：${m.title}`, `View map: ${m.title}`));
        const img = new Image();
        img.className = "maps-card__img";
        img.loading = "lazy";
        img.decoding = "async";
        img.alt = m.title;
        img.src = mediaUrl(m.path) || "";
        img.addEventListener("error", () => tryImageMirror(img), {once: true});
        thumb.onclick = () => openImageLightbox(img, {alt: m.title});
        thumb.append(img);

        const body = document.createElement("div");
        body.className = "maps-card__body";
        const title = document.createElement("div");
        title.className = "maps-card__title";
        appendHighlightedText(title, m.title, bruteMatcher);
        const slug = m.bookId.split(":")[1] || m.source.toLowerCase();
        const link = document.createElement("a");
        link.className = "maps-card__link";
        link.href = `${m.kind}.html#${slug},${m.chapter}`;
        appendHighlightedText(link, `${lang === "en" ? m.bookEn : m.bookZh} · ${m.chapterTitle} ›`, bruteMatcher);

        const actions = document.createElement("div");
        actions.className = "maps-card__actions";
        const termsLink = document.createElement("a");
        termsLink.className = "maps-card__action";
        termsLink.href = `terms.html?source=${encodeURIComponent(m.source)}`;
        termsLink.textContent = L("本书术语", "Book terms");
        const filterBtn = document.createElement("button");
        filterBtn.type = "button";
        filterBtn.className = "maps-card__action maps-card__filter-btn";
        filterBtn.textContent = L("只看本书", "This book");
        filterBtn.onclick = () => {
          bookSel.value = m.bookId;
          refilter(() => (filterBook = m.bookId));
        };
        actions.append(termsLink, filterBtn);

        body.append(title, link, actions);
        card.append(thumb, body);
        grid.append(card);
      }
      offset = limit;
      if (offset < filtered.length && grid.lastElementChild) {
        observer?.observe(grid.lastElementChild);
      }
    };
    observer = new IntersectionObserver(
      entries => {
        if (entries.some(e => e.isIntersecting)) {
          observer?.disconnect();
          appendBatch();
        }
      },
      {root, rootMargin: "240px"}
    );
    appendBatch();
  }

  const mapsBrute = attachInlineBruteSearch({
    input: qInput,
    fieldEl: qField,
    scopeKey: "maps",
    size: "md",
    getLang: () => lang,
    signal,
    onNormalInput: render,
    getEntries: () =>
      allMaps.map(m => ({
        key: `${m.path}:${m.chapter}`,
        title: m.title,
        text: `${m.title} ${m.bookZh} ${m.bookEn} ${m.source} ${m.chapterTitle} ${m.path}`,
      })),
    scanningText: () => L("正在扫描地图索引…", "Scanning maps…"),
    hitText: total => L(`命中 ${total} 张`, `${total} matched`),
    onResult: (keys, matcher) => {
      bruteKeys = keys;
      bruteMatcher = matcher;
      render();
    },
  });
  headEl?.after(mapsBrute.strip);
  render();
}
