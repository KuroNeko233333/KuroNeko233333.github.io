// Reading & Tool Page Dispatcher, Hardcover Bookshelf (`books.html`, `adventures.html`),
// and Bilingual Prose Reader (`book.html`, `adventure.html`, `quickreference.html`)

import {foldElement, entryBlocks} from "./motion.js?v=9704384460ab";
import {describeTrail, scrollMemo} from "./trail.js?v=9704384460ab";
import {mediaUrl, tryImageMirror} from "./card-media.js?v=9704384460ab";
import {showHall} from "./hall.js?v=9704384460ab";
import {bookInScope, sourceSections} from "./manual-sources.js?v=9704384460ab";
import {loadShard, loadEntityById, fnv1a64, siteDataUrl} from "./data-client.js?v=9704384460ab";
import {renderAstBlocks} from "./ast-renderer.js?v=9704384460ab";
import {renderEntityCard} from "./card-renderer.js?v=9704384460ab";
import {el as make} from "./uni-dom.js?v=9704384460ab";
import {iconSvg} from "./uni-icons.js?v=9704384460ab";
import {createSegmented, renderSourceTag, renderLangBadge} from "./uni-ui.js?v=9704384460ab";

const anchor = (text, href, cls) => {
  const a = make("a", cls, text);
  a.href = href;
  return a;
};
const button = (text, cls, fn) => {
  const b = make("button", cls, text);
  b.type = "button";
  b.onclick = fn;
  return b;
};

const COVER_PALETTE = ["#6b1e19", "#1f3a52", "#2c4a34", "#54325c", "#5e3d1e", "#2d4249", "#63283b", "#3e4a27"];
const EN_GLYPH_SVG = iconSvg("bilingual", {size: 13});

function coverColor(code) {
  return COVER_PALETTE[fnv1a64(code) % COVER_PALETTE.length];
}

function makeGeneratedCover(book, lang) {
  const gen = make("div", "bk5-gen");
  gen.style.setProperty("--c", coverColor(book.s || book.slug));
  gen.append(
    make("span", "bk5-gen__a", book.abv || book.s),
    make("span", "bk5-gen__t", lang === "en" ? book.en || book.zh : book.zh || book.en),
    make("span", "bk5-gen__f", [book.edition === "2024" ? "2024" : "5e", (book.published || "").slice(0, 4)].filter(Boolean).join(" · "))
  );
  return gen;
}

function buildBookTile(book, kind, lang) {
  const title = lang === "en" ? book.en || book.zh : book.zh || book.en;
  const pageTarget = kind === "books" ? "book" : "adventure";
  const card = anchor("", `${pageTarget}.html#${book.slug}`, "bk5-book");
  card.setAttribute("aria-label", title);

  const coverBox = make("div", "bk5-cover");
  const jacket = make("div", "bk5-jacket");
  if (book.cover) {
    const img = new Image();
    img.loading = "lazy";
    img.decoding = "async";
    img.alt = title;
    img.src = mediaUrl(book.cover);
    img.onerror = () => {
      if (!tryImageMirror(img)) {
        jacket.replaceChildren(makeGeneratedCover(book, lang));
      }
    };
    jacket.append(img);
  } else {
    jacket.append(makeGeneratedCover(book, lang));
  }
  coverBox.append(jacket);

  const nameEl = make("span", "bk5-name", title);
  const metaEl = make("span", "bk5-meta");
  const badge = renderSourceTag({
    srcCode: book.s,
    oursSrc: book.ours ? book.s : null,
    sourcesMap: {[book.s]: book},
    editionHint: book.edition,
    abv: book.abv || book.s,
    variant: "nt",
  });
  metaEl.append(badge);
  const subParts = [];
  if (book.level?.start != null) {
    subParts.push(`Lv ${book.level.start}–${book.level.end || book.level.start}`);
  } else if (book.published) {
    subParts.push(book.published.slice(0, 4));
  }
  if (book.langs?.length === 1) {
    subParts.push(book.langs[0] === "en" ? "EN" : "中");
  }
  if (subParts.length) {
    metaEl.append(make("span", "bk5-meta__sub", subParts.join(" · ")));
  }

  card.append(coverBox, nameEl, metaEl);
  return card;
}

function memoState(k, v) {
  history.replaceState({...history.state, [k]: v}, "");
}

// -------------------- Bookshelf (`books.html`, `adventures.html`) --------------------
async function showShelf(ctx) {
  const {root, kind, manifest, lang = "zh", signal} = ctx;
  const L = (zh, en) => (lang === "en" ? en : zh);
  const shelves = await loadShard(manifest.prose.shelves);
  if (signal.aborted) return;
  const rows = shelves?.[kind] || [];

  const section = make("div", "bk5");
  const head = make("div", "bk5-head");
  const count = make("span", "bk5-n");
  const wrap = make("label", "bk5-search");
  const search = make("input", "shelf-query");
  search.type = "search";
  search.placeholder = L("搜索书名或缩写…", "Search title or code…");
  search.value = history.state?.shelfQuery || "";
  wrap.append(search);
  head.append(make("h1", "bk5-title", kind === "books" ? L("书库", "Rulebooks & Supplements") : L("冒险模组", "Adventures")), count, wrap);

  let selectedSec = history.state?.shelfSection || "";
  const chipSeg = createSegmented({
    cls: "bk5-chips",
    buttonCls: "bk5-chip",
    valueAttr: "sec",
    ariaLabel: L("书目分类", "Shelf Sections"),
    value: selectedSec,
    onChange(nextKey) {
      selectedSec = nextKey;
      memoState("shelfSection", nextKey);
      paint(true);
    },
  });
  const groups = make("div", "bk5-sections");
  section.append(head, chipSeg.root, groups);
  root.replaceChildren(section);

  function paint(animateSeg = false) {
    const q = search.value.trim().toLowerCase();
    const vis = rows.filter(
      b => bookInScope(b, ctx) && (!q || [b.zh, b.en, b.s, b.abv, b.storyline].some(v => v?.toLowerCase().includes(q)))
    );
    const bySec = Map.groupBy(vis, r => r.section || "other");
    if (!bySec.has(selectedSec)) selectedSec = "";

    const segOptions = [{value: "", label: L("全部", "All"), count: vis.length}];
    groups.replaceChildren();

    for (const [secKey, secTitleZh] of Object.entries(sourceSections)) {
      const set = bySec.get(secKey);
      if (!set?.length) continue;
      segOptions.push({value: secKey, label: secTitleZh, count: set.length});
      if (selectedSec && selectedSec !== secKey) continue;
      const sec = make("section", "bk5-sec");
      sec.dataset.sec = secKey;
      const h2 = make("h2", "bk5-h", secTitleZh);
      h2.append(make("span", null, L(`${set.length} 本`, `${set.length}`)));
      const grid = make("div", "bk5-shelf");
      for (const b of set) grid.append(buildBookTile(b, kind, lang));
      sec.append(h2, grid);
      groups.append(sec);
    }
    chipSeg.setOptions(segOptions, selectedSec, {animate: animateSeg});
    count.textContent = L(
      `${selectedSec ? bySec.get(selectedSec)?.length || 0 : vis.length} 本`,
      `${selectedSec ? bySec.get(selectedSec)?.length || 0 : vis.length} books`
    );
  }

  search.oninput = () => {
    memoState("shelfQuery", search.value);
    paint();
  };
  paint();
}

// -------------------- Lazy Statblock Embeds (`[data-book-embed]`) --------------------
function attachBookEmbedObserver(scroller, manifest, getActiveLang, signal) {
  const io = new IntersectionObserver(
    entries => {
      for (const {target, isIntersecting} of entries) {
        if (!isIntersecting) continue;
        io.unobserve(target);
        const entityId = target.dataset.bookEmbed;
        loadEntityById(entityId)
          .then(res => {
            if (signal?.aborted || !target.isConnected) return;
            if (!res?.entity) {
              target.textContent = entityId;
              return;
            }
            const {table} = renderEntityCard(res.entity, res.page, {
              manifest,
              preferredLang: getActiveLang(),
              preview: false,
            });
            target.replaceChildren(table);
          })
          .catch(() => {});
      }
    },
    {root: scroller, rootMargin: "200px"}
  );
  signal?.addEventListener("abort", () => io.disconnect(), {once: true});
  return io;
}

// -------------------- Whole-Book Search (`F` key) --------------------
function mountBookSearch(ctx, bookDoc, slug, toc, crumbs, getActiveLang) {
  if (!bookDoc.search) return;
  let worker = null;
  let seq = 0;
  const L = (zh, en) => (getActiveLang() === "en" ? en : zh);
  const input = make("input", "reader-query");
  input.type = "search";
  input.placeholder = L("整书查找 (按 F)", "Search in book (F)");
  input.setAttribute("aria-label", "整书查找");
  input.hidden = true;
  const status = make("p", "find-count");
  const resultsBox = make("div", "reader-results");

  const openSearch = () => {
    input.hidden = false;
    input.focus();
  };
  crumbs.append(button(L("整书查找", "Find"), null, openSearch));
  toc.append(input, status, resultsBox);

  let hits = [];
  let offset = 0;
  function showMore() {
    const slice = hits.slice(offset, offset + 40);
    offset += slice.length;
    for (const [cIdx, anchorHash, snippet, blockIdx] of slice) {
      const ch = bookDoc.chapters[cIdx];
      const chTitle = (getActiveLang() === "en" ? ch?.title?.en || ch?.title?.zh : ch?.title?.zh || ch?.title?.en) || `#${cIdx + 1}`;
      const u = new URL(location.href);
      u.searchParams.set("findrow", blockIdx);
      u.hash = `${slug},${cIdx}${anchorHash ? `,${anchorHash}` : ""}`;
      resultsBox.append(anchor(`${chTitle} · ${snippet}`, u.href));
    }
    if (offset < hits.length) {
      const b = button(L("更多结果", "More"), null, () => {
        b.remove();
        showMore();
      });
      resultsBox.append(b);
    }
  }

  input.oninput = () => {
    resultsBox.replaceChildren();
    status.textContent = "";
    const reqId = ++seq;
    if (!input.value.trim()) return;
    worker ||= new Worker(new URL("./book-search-worker.js?v=9704384460ab", import.meta.url));
    worker.onmessage = ({data}) => {
      if (data.id !== reqId) return;
      if (data.error) {
        status.textContent = data.error;
        return;
      }
      hits = data.results || [];
      offset = 0;
      status.textContent = L(`${hits.length} 处结果`, `${hits.length} matches`);
      showMore();
    };
    const srcUrl = siteDataUrl(bookDoc.search, {useGzip: ctx.manifest.objectEncoding === "gzip"});
    worker.postMessage({id: reqId, src: srcUrl, query: input.value, lang: getActiveLang()});
  };

  document.addEventListener(
    "keydown",
    e => {
      if (e.key.toLowerCase() === "f" && !e.ctrlKey && !e.altKey && !e.metaKey && !(e.target instanceof Element && e.target.matches("input,textarea,select"))) {
        e.preventDefault();
        openSearch();
      }
    },
    {signal: ctx.signal}
  );
  ctx.signal.addEventListener("abort", () => worker?.terminate(), {once: true});
}

// -------------------- Prose Reader (`book.html`, `adventure.html`, `quickreference.html`) --------------------
let lastReaderIdentity = "";

async function showReader(ctx) {
  const {root, kind, manifest, lang: globalLang = "zh", signal} = ctx;
  const L = (zh, en) => (globalLang === "en" ? en : zh);
  const rawHash = decodeURIComponent(location.hash.slice(1)).trim();
  const [slugRaw, chapterRaw, ...restParts] = rawHash.split(",");
  const shelfPage = kind === "adventure" ? "adventures" : "books";

  let docRelPath = null;
  let slug = (slugRaw || "").replace(/^(?:book|adventure):/i, "").toLowerCase();
  if (kind === "quickreference") {
    slug = "quickref";
    docRelPath = manifest.prose.quickref;
  } else if (slug) {
    const shelves = await loadShard(manifest.prose.shelves);
    const list = shelves?.[shelfPage] || [];
    const hit = list.find(b => b.slug.toLowerCase() === slug || b.s.toLowerCase() === slug || b.id.toLowerCase() === slugRaw.toLowerCase());
    if (hit) {
      slug = hit.slug;
      docRelPath = hit.file;
    } else {
      docRelPath = `prose/${shelfPage}/${slug}.json`;
    }
  }

  if (!docRelPath) {
    root.replaceChildren(anchor(L("选择要阅读的书目", "Choose a book to read"), `${shelfPage}.html`));
    return;
  }

  let bookDoc;
  try {
    bookDoc = await loadShard(docRelPath, 8);
  } catch {
    if (!signal.aborted) {
      const box = make("div", "bk5");
      box.append(
        make("h1", "bk5-title", L("未找到该书目正文", "Book Not Found")),
        anchor(L("← 返回书库", "← Back to Shelf"), `${shelfPage}.html`)
      );
      root.replaceChildren(box);
    }
    return;
  }
  if (signal.aborted || !bookDoc?.chapters?.length) return;

  const findAnchorInBlocks = (blocks, key) => {
    if (!Array.isArray(blocks)) return null;
    for (const b of blocks) {
      if (!b || typeof b !== "object") continue;
      if (b.anchor && String(b.anchor).trim().toLowerCase() === key) return String(b.anchor);
      if (Array.isArray(b.c)) {
        const hit = findAnchorInBlocks(b.c, key);
        if (hit) return hit;
      }
    }
    return null;
  };

  const findChapterForAnchor = (anchorStr, preferCi = -1) => {
    const key = String(anchorStr || "").trim().toLowerCase();
    if (!key) return null;
    for (let ci = 0; ci < bookDoc.chapters.length; ci++) {
      const ch = bookDoc.chapters[ci];
      if (String(ch.id || "").trim().toLowerCase() === key) {
        return {chapterIdx: ci, chapterRoot: true, hash: ""};
      }
    }
    const order = [];
    if (preferCi >= 0 && preferCi < bookDoc.chapters.length) order.push(preferCi);
    for (let ci = 0; ci < bookDoc.chapters.length; ci++) {
      if (ci !== preferCi) order.push(ci);
    }
    for (const ci of order) {
      const ch = bookDoc.chapters[ci];
      const hdrs = [...(ch.headers?.zh || []), ...(ch.headers?.en || [])];
      const hHit = hdrs.find(
        h => String(h.hash || "").trim().toLowerCase() === key || String(h.text || "").trim().toLowerCase() === key
      );
      if (hHit) return {chapterIdx: ci, chapterRoot: false, hash: String(hHit.hash || anchorStr)};
    }
    for (const ci of order) {
      const ch = bookDoc.chapters[ci];
      const bHit = findAnchorInBlocks(ch.body?.zh, key) || findAnchorInBlocks(ch.body?.en, key);
      if (bHit) return {chapterIdx: ci, chapterRoot: false, hash: bHit};
    }
    return null;
  };

  const resolveAreaHref = (areaTarget, fromCi) => {
    const hit = findChapterForAnchor(areaTarget, fromCi);
    if (hit) {
      return hit.chapterRoot
        ? `#${slug},${hit.chapterIdx}`
        : `#${slug},${hit.chapterIdx},${encodeURIComponent(hit.hash)}`;
    }
    return `#${slug},${fromCi ?? 0},${encodeURIComponent(areaTarget)}`;
  };

  const isFullBook = chapterRaw === "-1";
  let chapterIdx = Math.max(0, Math.min(Number(chapterRaw) || 0, bookDoc.chapters.length - 1));
  let requestedAnchor = restParts.filter(x => !/^page:/i.test(x)).join(",");
  if (isFullBook && requestedAnchor) {
    const hit = findChapterForAnchor(requestedAnchor);
    if (hit) {
      chapterIdx = hit.chapterIdx;
      requestedAnchor = hit.chapterRoot ? "" : hit.hash;
    }
  }

  // Chapter language resolution ("language is an option, not a filter")
  let chapterLangOverride = null;
  const resolveChapterLang = ch => {
    const want = chapterLangOverride || globalLang;
    const hasZh = !!ch?.body?.zh?.length;
    const hasEn = !!ch?.body?.en?.length;
    const bilingual = hasZh && hasEn;
    const active = want === "en" ? (hasEn ? "en" : "zh") : hasZh ? "zh" : "en";
    return {active, bilingual, singleOnly: !bilingual ? (hasEn ? "en" : "zh") : null};
  };

  const curChapter = bookDoc.chapters[chapterIdx];
  const frame = make("div", "reader-layout");
  const toc = make("aside", "reader-toc");
  const scroller = make("div", "reader-scroll");
  const crumbs = make("div", "bk5-crumbs");
  const sectionCrumb = make("span", "bk5-crumbs__sec");
  const article = make("article", "bk5-doc");
  const prevNext = make("div", "bk5-pn");

  if (kind !== "quickreference") {
    toc.append(anchor(kind === "adventure" ? L("← 冒险模组", "← Adventures") : L("← 书库", "← Books"), `${shelfPage}.html`));
  } else {
    toc.append(anchor(L("← 大厅", "← Hall"), "index.html"));
  }

  const abv = ctx.sourceAbbreviation(bookDoc.source);
  const bookTitle = lang => (lang === "en" ? bookDoc.title?.en || bookDoc.title?.zh : bookDoc.title?.zh || bookDoc.title?.en) || abv;
  const tocHead = make("div", "bk5-tochead");
  const tocIcon = make("span", "bk5-tochead__gen", abv);
  tocIcon.style.setProperty("--c", coverColor(bookDoc.source));
  if (bookDoc.cover) {
    const img = make("img", "bk5-tochead__img");
    img.src = mediaUrl(bookDoc.cover);
    img.onerror = () => {
      if (!tryImageMirror(img)) img.replaceWith(tocIcon);
    };
    tocHead.append(img);
  } else {
    tocHead.append(tocIcon);
  }
  const tocTitleEl = make("span", "bk5-tochead__t", bookTitle(globalLang));
  const tree = make("div", "reader-chapters");
  let treeOpen = true;
  const collapseBtn = button("▾", "bk5-car open", () => {
    treeOpen = !treeOpen;
    foldElement(tree, treeOpen);
    collapseBtn.classList.toggle("open", treeOpen);
    collapseBtn.setAttribute("aria-pressed", String(treeOpen));
  });
  collapseBtn.setAttribute("aria-pressed", "true");
  tocHead.prepend(collapseBtn);
  tocHead.append(tocTitleEl, make("small", "bk5-tochead__s", `${abv} · ${bookDoc.chapters.length} ${L("章", "ch.")}`));
  toc.append(tocHead);

  mountBookSearch(ctx, bookDoc, slug, toc, crumbs, () => resolveChapterLang(curChapter).active);
  toc.append(tree);

  const baseHash = `#${slug},`;
  const headingLinks = new Map();

  const chapterTitle = (chRow, idx, activeLang) =>
    (activeLang === "en"
      ? chRow?.title?.en || chRow?.headers?.en?.[0]?.text || chRow?.title?.zh
      : chRow?.title?.zh || chRow?.headers?.zh?.[0]?.text || chRow?.title?.en) || `Chapter ${idx + 1}`;

  function buildTocTree(activeLang) {
    tree.replaceChildren();
    headingLinks.clear();
    bookDoc.chapters.forEach((chRow, idx) => {
      const chName = chapterTitle(chRow, idx, activeLang);
      const line = make("div", "reader-chapter");
      const rowHead = make("div", idx === chapterIdx ? "bk5-cur" : "");
      const children = make("div", "reader-headings");
      const headers = chRow.headers?.[activeLang]?.length
        ? chRow.headers[activeLang]
        : chRow.headers?.zh || chRow.headers?.en || [];

      const expand = (open, animate = false) => {
        tog.classList.toggle("open", open);
        tog.setAttribute("aria-expanded", String(open));
        if (open && !children.childElementCount) {
          for (const h of headers) {
            const a = anchor(h.text, `${baseHash}${idx},${h.hash}`);
            a.dataset.header = h.text;
            if (h.depth) a.style.paddingLeft = "1.4em";
            children.append(a);
            if (idx === chapterIdx) {
              const hashKey = String(h.hash || "").trim().toLowerCase();
              const textKey = String(h.text || "").trim().toLowerCase();
              if (hashKey) headingLinks.set(hashKey, a);
              if (textKey && !headingLinks.has(textKey)) headingLinks.set(textKey, a);
            }
          }
        }
        if (animate) foldElement(children, open);
        else children.hidden = !open;
      };
      const tog = button("▸", "bk5-car", () => expand(tog.getAttribute("aria-expanded") !== "true", true));
      tog.setAttribute("aria-label", "展开或收起目录");
      const chLink = anchor(chName, `${baseHash}${idx}`);
      if (idx === chapterIdx) chLink.setAttribute("aria-current", "page");
      rowHead.append(tog, chLink);
      line.append(rowHead, children);
      tree.append(line);
      expand(idx === chapterIdx || kind === "quickreference");
    });
  }

  const curChTitle = activeLang => chapterTitle(curChapter, chapterIdx, activeLang);
  const currentCrumb = make("span", "bk5-crumbs__ch", curChTitle(globalLang));
  const bookCrumb = anchor(bookTitle(globalLang), `#${slug}`, "bk5-crumbs__book");
  const chSep = make("span", "bk5-crumbs__sep", "›");
  const secSep = make("span", "bk5-crumbs__sep", "›");
  secSep.hidden = true;
  const fullToggleLink = anchor(
    isFullBook ? L("按章阅读", "Single Chapter") : L("查看完整书籍", "Full Book"),
    `${baseHash}${isFullBook ? chapterIdx : -1}`
  );
  crumbs.prepend(bookCrumb, chSep, currentCrumb, secSep, sectionCrumb, make("span", "bk5-crumbs__sp"), fullToggleLink);

  // Bilingual chapter flip button (`原文` ↔ `回中文`, shortcut `E`)
  const initLangInfo = resolveChapterLang(curChapter);
  let langBtn = null;
  if (initLangInfo.bilingual && !isFullBook) {
    langBtn = make("button", "english-original-button");
    langBtn.type = "button";
    langBtn.title = "快捷键 E：切换英文原文 / 中文";
    langBtn.innerHTML = EN_GLYPH_SVG;
    const btnLbl = make("span", "", "");
    langBtn.append(btnLbl);
    const sep = make("span", "english-tool-sep");
    sep.setAttribute("aria-hidden", "true");
    fullToggleLink.before(langBtn, sep);

    langBtn.onclick = () => {
      const cur = resolveChapterLang(curChapter).active;
      chapterLangOverride = cur === "en" ? "zh" : "en";
      paintActiveChapter(true);
    };
    document.addEventListener(
      "keydown",
      ev => {
        if (ev.key.toLowerCase() !== "e" || ev.ctrlKey || ev.metaKey || ev.altKey) return;
        if (ev.target instanceof Element && ev.target.matches("input,textarea,select,[contenteditable]")) return;
        if (document.querySelector("dialog[open]")) return;
        ev.preventDefault();
        langBtn.click();
      },
      {signal}
    );
  } else if (initLangInfo.singleOnly) {
    const badge = renderLangBadge(initLangInfo.singleOnly, {lang: globalLang});
    if (badge) fullToggleLink.before(badge);
  }

  scroller.append(crumbs, article, prevNext);
  frame.append(toc, scroller);
  root.replaceChildren(frame);

  const embedObserver = attachBookEmbedObserver(scroller, manifest, () => resolveChapterLang(curChapter).active, signal);
  let scrollSpyPositions = [];
  let activeTocLink = null;

  function highlightToc(link, scrollToc = false) {
    if (activeTocLink !== link) {
      activeTocLink?.classList.remove("bk5-cur-sec");
      activeTocLink = link;
      link?.classList.add("bk5-cur-sec");
      if (scrollToc && link) link.scrollIntoView({block: "nearest"});
    }
    const secText = link?.dataset.header || "";
    sectionCrumb.textContent = secText;
    secSep.hidden = !secText;
  }

  const plainInline = spans => {
    if (!Array.isArray(spans)) return spans == null ? "" : String(spans);
    return spans
      .map(s => (typeof s === "string" ? s : s && typeof s === "object" ? s.label || plainInline(s.c) : ""))
      .join("")
      .trim();
  };

  function renderSingleChapterDom(ch, ci, langSide) {
    const blocks = ch.body?.[langSide] || ch.body?.zh || ch.body?.en || [];
    const wrap = make("section", "book-chapter");
    wrap.dataset.chapter = String(ci);
    if (langSide === "en") wrap.lang = "en";
    const part = make("div", "book-part laid-out");
    const primaryTitle = chapterTitle(ch, ci, langSide);
    const firstBlockHeading = blocks[0]?.t === "section" && blocks[0]?.name ? plainInline(blocks[0].name) : "";
    if (primaryTitle && firstBlockHeading !== primaryTitle) {
      const h1 = make("h1", "ve-rd__h ve-rd__h--0 bk-ch-title");
      if (ch?.id) h1.dataset.heading = String(ch.id);
      const inner = make("span", "entry-title-inner", primaryTitle);
      const subEn = langSide === "zh" && ch?.title?.en && ch.title.en !== primaryTitle ? ch.title.en : "";
      if (subEn) inner.append(make("span", "bk-doc-en bk-doc-en-start", subEn));
      h1.append(inner);
      part.append(h1);
    }
    part.append(
      renderAstBlocks(blocks, {
        lang: langSide,
        bookMode: true,
        bookId: bookDoc.id || slug,
        bookSlug: slug,
        chapterIndex: ci,
        resolveAreaHref: target => resolveAreaHref(target, ci),
      })
    );
    wrap.append(part);
    for (const slot of wrap.querySelectorAll("[data-book-embed]")) {
      embedObserver.observe(slot);
    }
    for (const die of wrap.querySelectorAll("[data-roll]")) {
      die.tabIndex = 0;
      die.setAttribute("role", "button");
    }
    return wrap;
  }

  function paintActiveChapter(preserveScroll = false) {
    const savedScroll = scroller.scrollTop;
    const {active: activeLang} = resolveChapterLang(curChapter);

    tocTitleEl.textContent = bookTitle(activeLang);
    bookCrumb.textContent = bookTitle(activeLang);
    currentCrumb.textContent = curChTitle(activeLang);
    if (langBtn) {
      const flipped = activeLang !== globalLang;
      langBtn.setAttribute("aria-pressed", String(flipped));
      langBtn.querySelector("span").textContent =
        globalLang === "zh" ? (activeLang === "en" ? "回中文" : "原文") : activeLang === "zh" ? "Original" : "中文";
    }

    buildTocTree(activeLang);
    highlightToc(null);
    article.replaceChildren();
    const wrap = renderSingleChapterDom(curChapter, chapterIdx, activeLang);
    article.append(wrap);

    // Build scroll-spy targets
    scrollSpyPositions = [];
    const targetMap = new Map();
    for (const el of wrap.querySelectorAll("[data-heading], [id]")) {
      const keyCandidates = [];
      if (el.id) keyCandidates.push(el.id.toLowerCase());
      if (el.dataset.heading) {
        keyCandidates.push(el.dataset.heading.trim().toLowerCase());
        keyCandidates.push(encodeURIComponent(el.dataset.heading.trim().toLowerCase()).toLowerCase());
      }
      for (const k of keyCandidates) {
        if (!targetMap.has(k)) targetMap.set(k, el);
        const link = headingLinks.get(k);
        if (link && !scrollSpyPositions.some(p => p.link === link)) {
          scrollSpyPositions.push({el, link});
        }
      }
    }

    if (preserveScroll) {
      scroller.scrollTop = savedScroll;
      return wrap;
    }

    const findRowParam = new URL(location.href).searchParams.get("findrow");
    const reqKey = requestedAnchor ? requestedAnchor.trim().toLowerCase() : "";
    let jumpEl = reqKey ? targetMap.get(reqKey) || targetMap.get(encodeURIComponent(reqKey).toLowerCase()) : null;
    if (findRowParam !== null) {
      const candidates = [...wrap.querySelectorAll(".ve-rd__h, p, tr, li")];
      jumpEl = candidates[Number(findRowParam)] || jumpEl;
      const u = new URL(location.href);
      u.searchParams.delete("findrow");
      history.replaceState(history.state, "", u);
    }
    if (jumpEl) {
      jumpEl.scrollIntoView({block: "start"});
      const matchedLink =
        (reqKey && (headingLinks.get(reqKey) || headingLinks.get(encodeURIComponent(reqKey).toLowerCase()))) ||
        scrollSpyPositions.find(p => p.el === jumpEl)?.link ||
        null;
      if (matchedLink) highlightToc(matchedLink, true);
    } else {
      scroller.scrollTop = history.state?.readerTop || 0;
      tree.querySelector(".bk5-cur")?.scrollIntoView({block: "nearest"});
    }
    return wrap;
  }

  const firstWrap = paintActiveChapter(false);

  // Prev / Next chapter links or Full-Book infinite scroll
  prevNext.replaceChildren();
  if (isFullBook && chapterIdx + 1 < bookDoc.chapters.length) {
    const sentinel = make("div", "reader-end");
    scroller.append(sentinel);
    let nextCi = chapterIdx + 1;
    const io = new IntersectionObserver(
      entries => {
        if (!entries.some(e => e.isIntersecting)) return;
        io.unobserve(sentinel);
        if (nextCi < bookDoc.chapters.length) {
          const chNext = bookDoc.chapters[nextCi];
          const sideNext = resolveChapterLang(chNext).active;
          article.append(renderSingleChapterDom(chNext, nextCi, sideNext));
          nextCi++;
        }
        if (!signal.aborted && nextCi < bookDoc.chapters.length) io.observe(sentinel);
      },
      {root: scroller, rootMargin: "320px"}
    );
    io.observe(sentinel);
    signal.addEventListener("abort", () => io.disconnect(), {once: true});
  } else {
    for (const [ci, cls, lbl] of [
      [chapterIdx - 1, "prev", L("← 上一章", "← Previous")],
      [chapterIdx + 1, "next", L("下一章 →", "Next →")],
    ]) {
      const targetCh = bookDoc.chapters[ci];
      if (!targetCh) {
        prevNext.append(make("span"));
        continue;
      }
      const chLbl =
        (globalLang === "en" ? targetCh.title?.en || targetCh.title?.zh : targetCh.title?.zh || targetCh.title?.en) || "";
      const a = anchor("", `${baseHash}${ci}`, `bk5-pn__${cls}`);
      a.append(make("small", null, lbl), make("span", null, chLbl));
      prevNext.append(a);
    }
  }

  let ticking = false;
  const keepTop = scrollMemo(() => {
    if (!signal.aborted) memoState("readerTop", scroller.scrollTop);
  });
  scroller.onscroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      if (signal.aborted) return;
      keepTop();
      const top = crumbs.getBoundingClientRect().bottom + 28;
      let lo = 0;
      let hi = scrollSpyPositions.length;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (scrollSpyPositions[mid].el.getBoundingClientRect().top <= top) lo = mid + 1;
        else hi = mid;
      }
      if (lo) highlightToc(scrollSpyPositions[lo - 1].link);
      else highlightToc(null);
    });
  };

  const identity = `${kind}#${slug},${chapterIdx}`;
  describeTrail(kind, curChTitle(globalLang) || bookTitle(globalLang), bookDoc.title?.en || "", identity, bookTitle(globalLang));
  if (lastReaderIdentity && lastReaderIdentity !== identity) entryBlocks(firstWrap);
  lastReaderIdentity = identity;
}

// -------------------- Top-Level Reading & Tool Dispatcher --------------------
export async function show(ctx) {
  const {root, kind, manifest, lang = "zh", signal} = ctx;

  if (kind === "classes") {
    const {showClasses} = await import("./class-page.js?v=9704384460ab");
    if (!signal.aborted) await showClasses(ctx);
    return;
  }
  if (kind === "board") {
    const {showBoard} = await import("./board.js?v=9704384460ab");
    if (!signal.aborted) await showBoard(ctx);
    return;
  }
  if (kind === "dmscreen") {
    const {showScreen} = await import("./dmscreen.js?v=9704384460ab");
    if (!signal.aborted) await showScreen(ctx);
    return;
  }
  if (kind === "statgen") {
    const [{showStatgen}, data] = await Promise.all([
      import("./statgen.js?v=9704384460ab"),
      loadShard(manifest.tools.statgen),
    ]);
    if (!signal.aborted) await showStatgen({...ctx, data});
    return;
  }
  if (kind === "crcalculator") {
    const [{showCr}, rules] = await Promise.all([
      import("./cr-calculator.js?v=9704384460ab"),
      loadShard(manifest.tools.rules),
    ]);
    if (!signal.aborted) {
      root.scrollTop = 0;
      showCr(root, rules);
    }
    return;
  }
  if (kind === "lootgen") {
    const [{showLootgen}, data] = await Promise.all([
      import("./lootgen.js?v=9704384460ab"),
      loadShard(manifest.tools.loot),
    ]);
    if (!signal.aborted) showLootgen(root, data, lang);
    return;
  }
  if (kind === "lifegen") {
    const [{showLifegen}, data] = await Promise.all([
      import("./lifegen.js?v=9704384460ab"),
      loadShard(manifest.tools.life),
    ]);
    if (!signal.aborted) showLifegen(root, data, lang);
    return;
  }
  if (kind === "maps") {
    const [{showMaps}, data] = await Promise.all([
      import("./maps.js?v=9704384460ab"),
      loadShard(manifest.tools.maps),
    ]);
    if (!signal.aborted) showMaps(root, data, lang, signal);
    return;
  }

  root.replaceChildren();
  root.scrollTop = 0;

  if (kind === "index") {
    showHall(root, manifest.stats, lang, signal);
    return;
  }
  if (kind === "library") {
    const {showLibrary} = await import("./source-library.js?v=9704384460ab");
    if (!signal.aborted) showLibrary(root, manifest, lang, signal);
    return;
  }
  if (kind === "terms") {
    const {showTerms} = await import("./terms.js?v=9704384460ab");
    if (!signal.aborted) await showTerms(ctx);
    return;
  }
  if (kind === "search") {
    const box = make("div", "bk5");
    box.append(
      make("h1", "bk5-title", lang === "en" ? "Global Search" : "全站搜索"),
      button(lang === "en" ? "Open Search" : "打开搜索", null, () => document.getElementById("sbsearch")?.click())
    );
    root.append(box);
    const q = new URLSearchParams(location.search).get("q") || decodeURIComponent(location.hash.slice(1));
    if (q) document.getElementById("global-query").value = q;
    document.getElementById("sbsearch")?.click();
    return;
  }
  if (["books", "adventures"].includes(kind)) {
    await showShelf(ctx);
    return;
  }
  if (["book", "adventure", "quickreference"].includes(kind)) {
    await showReader(ctx);
  }
}
