// Adventure & Rulebook Map Gallery (`maps.html`)
import {mediaUrl, tryImageMirror} from "./card-media.js?v=9704384460ab";
import {showImageDialog} from "./motion.js?v=9704384460ab";

export function showMaps(root, mapsList, lang = "zh", signal) {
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
      <button type="button" class="bk5-chip on" data-k="all">${L("全部", "All")}</button>
      <button type="button" class="bk5-chip" data-k="adventure">${L("冒险模组", "Adventures")}</button>
      <button type="button" class="bk5-chip" data-k="book">${L("规则书与设定集", "Rulebooks")}</button>
    </div>
    <div id="maps-grid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:18px"></div>
  `;
  root.replaceChildren(wrap);

  const qInput = wrap.querySelector("#maps-q");
  const countEl = wrap.querySelector("#maps-count");
  const grid = wrap.querySelector("#maps-grid");
  let filterKind = "all";
  let observer = null;
  signal?.addEventListener("abort", () => observer?.disconnect(), {once: true});

  function render() {
    const q = qInput.value.trim().toLowerCase();
    const filtered = allMaps.filter(m => {
      if (filterKind !== "all" && m.kind !== filterKind) return false;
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
        card.style.cssText = "display:flex;flex-direction:column;background:var(--v3-card);border-radius:4px;overflow:hidden;box-shadow:inset 0 0 0 1px var(--v3-rule)";
        const thumb = document.createElement("div");
        thumb.style.cssText = "aspect-ratio:4/3;background:var(--v3-deep);overflow:hidden;cursor:zoom-in";
        const img = new Image();
        img.loading = "lazy";
        img.decoding = "async";
        img.alt = m.title;
        img.style.cssText = "width:100%;height:100%;object-fit:cover;display:block";
        img.src = mediaUrl(m.path);
        img.addEventListener("error", () => tryImageMirror(img), {once: true});
        thumb.onclick = () => {
          const dlg = document.getElementById("image-view");
          if (!dlg) return;
          const large = dlg.querySelector("img");
          large.src = img.currentSrc || img.src;
          large.alt = m.title;
          showImageDialog(dlg, img);
        };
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
        observer.observe(grid.lastElementChild);
      }
    };
    observer = new IntersectionObserver(
      entries => {
        if (entries.some(e => e.isIntersecting)) {
          observer.disconnect();
          appendBatch();
        }
      },
      {root, rootMargin: "240px"}
    );
    appendBatch();
  }

  qInput.oninput = render;
  wrap.querySelectorAll("[data-k]").forEach(b => {
    b.onclick = () => {
      wrap.querySelectorAll("[data-k]").forEach(x => x.classList.remove("on"));
      b.classList.add("on");
      filterKind = b.dataset.k;
      render();
    };
  });
  render();
}
