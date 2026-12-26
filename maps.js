// @ts-check
// Adventure & Rulebook Map Gallery (`maps.html`)
import {mediaUrl, tryImageMirror} from "./card-media.js?v=b2006b253e6b";
import {captureListMotion, openImageLightbox} from "./kit/motion.js?v=b2006b253e6b";
import {bindSearchInput, createSegmented} from "./kit/uni-ui.js?v=b2006b253e6b";

/** @typedef {import("../types/uni.js").UniLang} UniLang */
/** @typedef {{title: string; kind: string; path: string; bookId: string; bookZh: string; bookEn: string; source: string; chapter: number; chapterTitle: string}} MapGalleryItem */

/**
 * @param {HTMLElement} root
 * @param {MapGalleryItem[]} mapsList
 * @param {UniLang} [lang]
 * @param {AbortSignal} [signal]
 */
export function showMaps(root, mapsList, lang = "zh", signal) {
  /**
   * @param {string} zh
   * @param {string} en
   */
  const L = (zh, en) => (lang === "en" ? en : zh);
  const allMaps = Array.isArray(mapsList) ? mapsList : [];

  const wrap = document.createElement("section");
  wrap.className = "bk5";
  wrap.innerHTML = `
    <div class="bk5-head">
      <h1 class="bk5-title">${L("冒险地图与插画集", "Adventure & Rulebook Maps")}</h1>
      <span class="bk5-n" id="maps-count"></span>
      <label class="bk5-search"><input type="search" id="maps-q" class="shelf-query" placeholder="${L("搜地图名、模组名或缩写…", "Search map title, adventure or code…")}"></label>
    </div>
    <div class="bk5-chips" style="margin-bottom:18px">
      <div id="maps-kind"></div>
      <select id="maps-book" class="chip" aria-label="${L("按书目筛选", "Filter by book")}" style="max-width:min(260px,100%)"></select>
    </div>
    <div id="maps-grid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,160px),1fr));gap:14px"></div>
  `;
  root.replaceChildren(wrap);

  const qInput = /** @type {HTMLInputElement} */ (wrap.querySelector("#maps-q"));
  const countEl = /** @type {HTMLElement} */ (wrap.querySelector("#maps-count"));
  const grid = /** @type {HTMLElement} */ (wrap.querySelector("#maps-grid"));
  const bookSel = /** @type {HTMLSelectElement} */ (wrap.querySelector("#maps-book"));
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
  /** @param {() => void} change */
  const refilter = change => {
    const settle = captureListMotion(grid, "[data-key]");
    change();
    render();
    settle();
  };
  bookSel.onchange = () => refilter(() => (filterBook = bookSel.value));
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
  /** @type {IntersectionObserver | null} */
  let observer = null;
  signal?.addEventListener("abort", () => observer?.disconnect(), {once: true});

  function render() {
    const q = qInput.value.trim().toLowerCase();
    const filtered = allMaps.filter(m => {
      if (filterKind !== "all" && m.kind !== filterKind) return false;
      if (filterBook && m.bookId !== filterBook) return false;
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
        card.dataset.key = `${m.path}:${m.chapter}`;
        card.style.cssText = "display:flex;flex-direction:column;background:var(--v3-card);border-radius:4px;overflow:hidden;box-shadow:inset 0 0 0 1px var(--v3-rule)";
        const thumb = document.createElement("div");
        thumb.style.cssText = "aspect-ratio:4/3;background:var(--v3-deep);overflow:hidden;cursor:zoom-in";
        const img = new Image();
        img.loading = "lazy";
        img.decoding = "async";
        img.alt = m.title;
        img.style.cssText = "width:100%;height:100%;object-fit:cover;display:block";
        img.src = mediaUrl(m.path) || "";
        img.addEventListener("error", () => tryImageMirror(img), {once: true});
        thumb.onclick = () => openImageLightbox(img, {alt: m.title});
        thumb.append(img);

        const body = document.createElement("div");
        body.style.padding = "10px 12px";
        const title = document.createElement("div");
        title.style.cssText = "font-weight:700;font-size:14px;line-height:1.35;margin-bottom:4px";
        title.textContent = m.title;
        const slug = m.bookId.split(":")[1] || m.source.toLowerCase();
        const link = document.createElement("a");
        link.style.fontSize = "12px";
        link.href = `${m.kind}.html#${slug},${m.chapter}`;
        link.textContent = `${lang === "en" ? m.bookEn : m.bookZh} · ${m.chapterTitle} ›`;
        body.append(title, link);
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

  bindSearchInput(qInput, render, {signal});
  render();
}
