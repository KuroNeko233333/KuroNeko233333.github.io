// @ts-check
// Reading & Tool Page Dispatcher, Hardcover Bookshelf (`books.html`, `adventures.html`),
// and Bilingual Prose Reader (`book.html`, `adventure.html`, `quickreference.html`)

import {appendHighlightedSnippet, attachBruteSearch, createWatchdogWorkerClient, runPageFulltextSearch} from "./brute-search.js?v=2e41ee97c5a0";
import {compileFulltextMatcher} from "./fulltext-matcher.js?v=2e41ee97c5a0";
import {createBacklinksTrigger, syncBacklinkTrigger} from "./backlinks-trigger.js?v=2e41ee97c5a0";
import {captureListMotion, foldElement, entryBlocks} from "./kit/motion.js?v=2e41ee97c5a0";
import {bindDisclosure, bindDrawer} from "./kit/uni-controls.js?v=2e41ee97c5a0";
import {describeTrail, scrollMemo} from "./trail.js?v=2e41ee97c5a0";
import {mediaUrl, tryImageMirror} from "./card-media.js?v=2e41ee97c5a0";
import {showHall} from "./hall.js?v=2e41ee97c5a0";
import {bookInScope, getSourceSections} from "./manual-sources.js?v=2e41ee97c5a0";
import {loadShard, loadEntityById, fnv1a64, siteDataUrl} from "./data-client.js?v=2e41ee97c5a0";
import {appendBookHeadingTools, copyHeadingLink, renderAstBlocks} from "./ast-renderer.js?v=2e41ee97c5a0";
import {renderEntityCard, renderSupplementCard} from "./card-renderer.js?v=2e41ee97c5a0";
import {el as make, closestEl, preserveScroll} from "./kit/uni-dom.js?v=2e41ee97c5a0";
import {icon, iconSvg} from "./kit/uni-icons.js?v=2e41ee97c5a0";
import {createSearchField, createSegmented, isTextEntryTarget} from "./kit/uni-ui.js?v=2e41ee97c5a0";
import {renderSourceTag, renderLangBadge} from "./uni-source.js?v=2e41ee97c5a0";
import {buildEntityHref, encodeProseAnchor, formatBookRouteHash, formatProseTargetId, parseBookRouteHash, parseEntityId, parseRouteState} from "./uni-routes.js?v=2e41ee97c5a0";
import {uniStore} from "./uni-store.js?v=2e41ee97c5a0";

/** @typedef {import("../types/uni.js").ManifestData} ManifestData */
/** @typedef {import("../types/uni.js").UniLang} UniLang */
/** @typedef {import("../types/uni.js").SourceBookMeta} SourceBookMeta */
/** @typedef {import("../types/uni.js").ProseShelfBook} ProseShelfBook */
/** @typedef {import("../types/uni.js").ProseShelvesDoc} ProseShelvesDoc */
/** @typedef {import("../types/uni.js").BookProseChapter} BookProseChapter */
/** @typedef {import("../types/uni.js").BookProseDoc} BookProseDoc */
/** @typedef {import("../types/uni.js").ReadingRouteContext} ReadingRouteContext */
/** @typedef {import("../types/uni.js").StatgenData} StatgenData */

/**
 * @param {string} text
 * @param {string} href
 * @param {string} [cls]
 * @returns {HTMLAnchorElement}
 */
const anchor = (text, href, cls = "") => {
  const a = make("a", cls, text);
  a.href = href;
  return a;
};

/**
 * @param {string} text
 * @param {string | null} cls
 * @param {((ev: MouseEvent) => void) | null} [fn]
 * @returns {HTMLButtonElement}
 */
const button = (text, cls, fn = null) => {
  const b = make("button", cls || "", text);
  b.type = "button";
  b.onclick = fn;
  return b;
};

const COVER_PALETTE = ["#6b1e19", "#1f3a52", "#2c4a34", "#54325c", "#5e3d1e", "#2d4249", "#63283b", "#3e4a27"];
const EN_GLYPH_SVG = iconSvg("bilingual", {size: 13});

/** @param {string} code */
function coverColor(code) {
  return COVER_PALETTE[fnv1a64(code) % COVER_PALETTE.length];
}

/**
 * @param {ProseShelfBook} book
 * @param {UniLang} lang
 * @returns {HTMLDivElement}
 */
function makeGeneratedCover(book, lang) {
  const gen = make("div", "bk5-gen");
  gen.style.setProperty("--c", coverColor(book.s || book.slug));
  gen.append(
    make("span", "bk5-gen__a", book.abv || book.s),
    make("span", "bk5-gen__t", (lang === "en" ? book.en || book.zh : book.zh || book.en) || book.s),
    make("span", "bk5-gen__f", [book.edition === "2024" ? "2024" : "5e", (book.published || "").slice(0, 4)].filter(Boolean).join(" · "))
  );
  return gen;
}

/**
 * @param {ProseShelfBook} book
 * @param {string} kind
 * @param {UniLang} lang
 * @returns {HTMLAnchorElement}
 */
function buildBookTile(book, kind, lang) {
  const title = (lang === "en" ? book.en || book.zh : book.zh || book.en) || book.s;
  const pageTarget = kind === "books" ? "book" : "adventure";
  const card = anchor("", `${pageTarget}.html#${book.slug}`, "bk5-book");
  card.dataset.key = book.slug;
  card.setAttribute("aria-label", title);

  const coverBox = make("div", "bk5-cover");
  const jacket = make("div", "bk5-jacket");
  if (book.cover) {
    const img = new Image();
    img.loading = "lazy";
    img.decoding = "async";
    img.alt = title;
    img.src = mediaUrl(book.cover) || "";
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
    sourcesMap: {[book.s]: /** @type {SourceBookMeta} */ ({code: book.s, ...book})},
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

/**
 * @param {string} k
 * @param {unknown} v
 */
function memoState(k, v) {
  history.replaceState({...history.state, [k]: v}, "");
}

// -------------------- Bookshelf (`books.html`, `adventures.html`) --------------------
/** @param {ReadingRouteContext} ctx */
async function showShelf(ctx) {
  const {root, kind, manifest, lang = "zh", signal} = ctx;
  if (!root || !manifest?.prose?.shelves) return;
  /** @param {string} zh @param {string} en */
  const L = (zh, en) => (lang === "en" ? en : zh);
  const shelves = /** @type {ProseShelvesDoc | null} */ (await loadShard(manifest.prose.shelves));
  if (signal.aborted) return;
  const rows = /** @type {ProseShelfBook[]} */ (Array.isArray(shelves?.[kind]) ? shelves[kind] : []);

  const section = make("div", "bk5");
  const head = make("div", "bk5-head");
  const count = make("span", "bk5-n");
  const searchField = createSearchField({
    cls: "bk5-search",
    inputCls: "shelf-query",
    ariaLabel: L("搜索书名或缩写", "Search title or code"),
    placeholder: L("搜索书名或缩写…", "Search title or code…"),
    value: history.state?.shelfQuery || "",
  });
  const wrap = searchField.root;
  const search = searchField.input;
  head.append(make("h1", "bk5-title", kind === "books" ? L("书库", "Rulebooks & Supplements") : L("冒险模组", "Adventures")), count, wrap);

  let selectedSec = history.state?.shelfSection || "";
  /** @type {Map<string, {count: number; docId: string; sub: string; snippet: string; ranges: import("../types/uni.js").FulltextMatchRange[]}> | null} */
  let shelfBruteHits = null;
  /** @type {Set<string> | null} */
  let shelfMetaHits = null;

  const chipSeg = createSegmented({
    cls: "bk5-chips",
    buttonCls: "bk5-chip",
    valueAttr: "sec",
    ariaLabel: L("书目分类", "Shelf Sections"),
    value: selectedSec,
    onClickOption(nextKey) {
      if (nextKey === selectedSec) return false;
      selectedSec = nextKey;
      memoState("shelfSection", nextKey);
      paint(true);
      return false;
    },
  });
  const groups = make("div", "bk5-sections");
  section.append(head, chipSeg.root, groups);
  root.replaceChildren(section);

  function paint(animate = false) {
    const q = search.value.trim().toLowerCase();
    const useBrute = Boolean(shelfBruteHits && shelfMetaHits);
    const vis = rows.filter(b => {
      if (!bookInScope(b, ctx)) return false;
      if (useBrute) {
        return Boolean(shelfBruteHits?.has(b.slug) || shelfMetaHits?.has(b.slug));
      }
      return !q || [b.zh, b.en, b.s, b.abv, b.storyline].some(v => v?.toLowerCase().includes(q));
    });
    const bySec = Map.groupBy(vis, r => r.section || "other");
    if (!bySec.has(selectedSec)) selectedSec = "";

    const settle = animate ? captureListMotion(groups, ".bk5-sec > h2,.bk5-book") : null;
    const segOptions = [{value: "", label: L("全部", "All"), count: vis.length}];
    groups.replaceChildren();

    for (const [secKey, secTitle] of Object.entries(getSourceSections(lang))) {
      const set = bySec.get(secKey);
      if (!set?.length) continue;
      segOptions.push({value: secKey, label: secTitle, count: set.length});
      if (selectedSec && selectedSec !== secKey) continue;
      const sec = make("section", "bk5-sec");
      sec.dataset.sec = secKey;
      const h2 = make("h2", "bk5-h", secTitle);
      h2.dataset.key = secKey;
      h2.append(make("span", "", L(`${set.length} 本`, `${set.length}`)));
      const grid = make("div", "bk5-shelf");
      for (const b of set) {
        const tile = buildBookTile(b, kind, lang);
        const hit = useBrute ? shelfBruteHits?.get(b.slug) : null;
        if (hit) {
          const hitLink = make("a", "bk5-hit-snippet");
          const docPrefix = kind === "adventures" ? "adventure" : "book";
          hitLink.href = buildEntityHref({page: docPrefix, id: hit.docId, preserveScope: true});
          const label = hit.sub ? `×${hit.count} · ${hit.sub}：` : `×${hit.count} · `;
          hitLink.append(make("span", "bk5-hit-meta", label));
          appendHighlightedSnippet(hitLink, hit.snippet, hit.ranges);
          hitLink.title = `${label}${hit.snippet}`;
          const wrapTile = make("div", "bk5-book-wrap", [tile, hitLink]);
          wrapTile.dataset.key = b.slug;
          grid.append(wrapTile);
        } else {
          grid.append(tile);
        }
      }
      sec.append(h2, grid);
      groups.append(sec);
    }
    chipSeg.setOptions(segOptions, selectedSec, {animate});
    settle?.();
    count.textContent = L(
      `${selectedSec ? bySec.get(selectedSec)?.length || 0 : vis.length} 本`,
      `${selectedSec ? bySec.get(selectedSec)?.length || 0 : vis.length} books`
    );
  }

  const shelfBrute = attachBruteSearch({
    input: search,
    fieldEl: wrap,
    scopeKey: "shelf",
    size: "md",
    getLang: () => lang,
    signal,
    onNormalInput: () => {
      memoState("shelfQuery", search.value);
      paint();
    },
    onExitBrute: () => {
      shelfBruteHits = null;
      shelfMetaHits = null;
      memoState("shelfQuery", search.value);
      paint();
    },
    onBruteSubmit: async ({query, regex, caseSensitive, isCurrent}) => {
      memoState("shelfQuery", query);
      if (!query.trim()) {
        shelfBruteHits = null;
        shelfMetaHits = null;
        shelfBrute.clearStatus();
        paint();
        return;
      }
      const matcher = compileFulltextMatcher(query, {regex, caseSensitive});
      /** @type {Set<string>} */
      const metaHits = new Set();
      for (const b of rows) {
        if ([b.zh, b.en, b.s, b.abv, b.storyline].some(v => v && matcher.findFirst(v))) {
          metaHits.add(b.slug);
        }
      }
      /** @type {Array<{id: string; url: string}>} */
      const shardSpecs = [];
      const shardIds = kind === "adventures" ? ["adventures_zh", "adventures_en"] : ["books_zh", "books_en"];
      for (const sid of shardIds) {
        const meta = ctx.manifest?.fulltext?.shards?.[/** @type {import("../types/uni.js").FulltextShardId} */ (sid)];
        if (meta?.file) {
          shardSpecs.push({id: sid, url: siteDataUrl(meta.file, {useGzip: ctx.manifest?.objectEncoding === "gzip"})});
        }
      }
      if (!shardSpecs.length) {
        shelfBruteHits = new Map();
        shelfMetaHits = metaHits;
        shelfBrute.setStatus(L(`仅元数据匹配 ${metaHits.size} 本（正文分片不可用）`, `${metaHits.size} metadata match(es) (prose shards unavailable)`));
        paint();
        return;
      }
      shelfBrute.setStatus(L("正在扫描书库全文…", "Scanning shelf prose…"));
      const res = await runPageFulltextSearch({
        shards: shardSpecs,
        query,
        scopeKey: "shelf",
        options: {regex, caseSensitive, preferredLang: lang, dedupByEntity: false},
        onProgress: p => {
          if (!isCurrent()) return;
          const step = `${Math.min(p.doneShards + 1, p.totalShards)}/${p.totalShards}`;
          shelfBrute.setStatus(
            p.phase === "fetching"
              ? L(`正在加载正文分片（${step}）…`, `Loading prose shard (${step})…`)
              : L(`正在扫描正文（${step}，已命中 ${p.hitsSoFar} 处）…`, `Scanning prose (${step}, ${p.hitsSoFar} hit(s))…`)
          );
        },
      });
      if (!isCurrent()) return;
      /** @type {Map<string, {count: number; docId: string; sub: string; snippet: string; ranges: import("../types/uni.js").FulltextMatchRange[]}>} */
      const bySlug = new Map();
      for (const h of res.items) {
        const parsed = parseEntityId(h.id);
        const slug = parsed?.kind === "prose" ? parsed.slug : "";
        if (!slug) continue;
        const prev = bySlug.get(slug);
        if (!prev) {
          bySlug.set(slug, {count: h.count, docId: h.id, sub: h.sub || "", snippet: h.snippet, ranges: h.ranges});
        } else {
          prev.count += h.count;
        }
      }
      shelfBruteHits = bySlug;
      shelfMetaHits = metaHits;
      const matchedBooks = new Set([...bySlug.keys(), ...metaHits]);
      shelfBrute.setStatus(
        L(
          `匹配 ${matchedBooks.size} 本（正文命中 ${res.total} 处章节）`,
          `${matchedBooks.size} book(s) matched (${res.total} prose section hits)`
        )
      );
      paint();
    },
  });
  head.after(shelfBrute.strip);
  paint();
}

// -------------------- Lazy Statblock Embeds (`[data-book-embed]`) --------------------
/**
 * @param {HTMLElement} scroller
 * @param {ManifestData} manifest
 * @param {() => UniLang} getActiveLang
 * @param {AbortSignal} [signal]
 * @returns {IntersectionObserver}
 */
export function attachBookEmbedObserver(scroller, manifest, getActiveLang, signal) {
  const io = new IntersectionObserver(
    entries => {
      for (const {target, isIntersecting} of entries) {
        if (!isIntersecting) continue;
        io.unobserve(target);
        const targetEl = /** @type {HTMLElement} */ (target);
        const entityId = targetEl.dataset?.bookEmbed;
        if (!entityId) continue;
        const embedMode = targetEl.dataset?.bookEmbedMode || "";
        loadEntityById(entityId)
          .then(res => {
            if (signal?.aborted || !targetEl.isConnected) return;
            if (!res?.entity) {
              return;
            }
            const activeLang = getActiveLang();
            if (embedMode === "fluff") {
              const hasFluff = Boolean(
                res.entity.text?.zh?.fluff?.entries?.length || res.entity.text?.en?.fluff?.entries?.length
              );
              if (!hasFluff) return;
              const {table} = renderSupplementCard(res.entity, res.page, "info", {
                manifest,
                preferredLang: activeLang,
              });
              targetEl.classList.add("is-loaded");
              targetEl.replaceChildren(table);
              return;
            }
            const {table} = renderEntityCard(res.entity, res.page, {
              manifest,
              preferredLang: activeLang,
              preview: false,
              bundle: res.bundle || null,
            });
            targetEl.classList.add("is-loaded");
            targetEl.replaceChildren(table);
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
let lastReaderIdentity = "";
let lastSearchSession = {slug: "", open: false, query: "", bruteOpen: false, regex: false, caseSensitive: false};

/**
 * @param {ReadingRouteContext} ctx
 * @param {BookProseDoc} bookDoc
 * @param {string} slug
 * @param {HTMLElement} toc
 * @param {HTMLElement} crumbs
 * @param {() => UniLang} getActiveLang
 * @param {{onOpenSearch?: (() => void) | null; isMobileTocOpen?: (() => boolean) | null}} [opts]
 */
function mountBookSearch(ctx, bookDoc, slug, toc, crumbs, getActiveLang, {onOpenSearch = null, isMobileTocOpen = null} = {}) {
  if (!bookDoc.search) return null;
  const searchShard = bookDoc.search;
  if (lastSearchSession.slug !== slug) {
    lastSearchSession = {slug, open: false, query: "", bruteOpen: false, regex: false, caseSensitive: false};
  }

  const workerClient = createWatchdogWorkerClient(
    () => new Worker(new URL("./book-search-worker.js?v=2e41ee97c5a0", import.meta.url), {type: "module"})
  );
  let seq = 0;
  let searchOpen = false;
  let activeReqPending = false;
  /** @type {HTMLAnchorElement | null} */
  let activeHitLink = null;
  /** @param {string} zh @param {string} en */
  const L = (zh, en) => (ctx.lang === "en" ? en : zh);

  const searchPanel = make("div", "reader-search");
  searchPanel.id = "reader-search-panel";
  const inputField = createSearchField({
    size: "sm",
    cls: "reader-query-field",
    inputCls: "reader-query",
  });
  const inputWrap = inputField.root;
  const input = inputField.input;
  const status = make("p", "find-count");
  const resultsBox = make("div", "reader-results");
  resultsBox.dataset.scrollPreserve = `reader-results:${slug}`;
  searchPanel.append(inputWrap, status, resultsBox);

  const isCoarsePointer = () => Boolean(typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)")?.matches);
  const findBtn = button("", "bk5-mode-btn", () => {
    const mobileClosed = typeof window !== "undefined" && window.innerWidth <= 760 && !isMobileTocOpen?.();
    if (searchOpen && mobileClosed) {
      onOpenSearch?.();
      if (!isCoarsePointer()) input.focus();
      return;
    }
    const nextOpen = !searchOpen;
    setSearchOpen(nextOpen, {focus: nextOpen && !isCoarsePointer()});
    if (nextOpen && isCoarsePointer()) onOpenSearch?.();
  });
  findBtn.dataset.readerMode = "search";
  findBtn.setAttribute("aria-controls", "reader-search-panel");

  function applySearchLabels() {
    input.placeholder = L("整书查找 (按 F)", "Search in book (F)");
    input.setAttribute("aria-label", L("整书查找", "Search in book"));
    const findLabel = L("整书查找", "Search in book");
    findBtn.replaceChildren(icon("search", {size: 14}));
    findBtn.title = L("快捷键 F：切换整书查找", "Shortcut F: Toggle search in book");
    findBtn.setAttribute("aria-label", findLabel);
  }
  applySearchLabels();

  crumbs.append(findBtn);
  toc.append(searchPanel);

  /** @type {Array<[number, string, string, number, string?, import("../types/uni.js").FulltextMatchRange[]?]>} */
  let hits = [];
  let offset = 0;
  function showMore() {
    const slice = hits.slice(offset, offset + 40);
    offset += slice.length;
    for (const [cIdx, anchorHash, snippet, blockIdx, , ranges] of slice) {
      const ch = bookDoc.chapters[cIdx];
      const chTitle = (getActiveLang() === "en" ? ch?.title?.en || ch?.title?.zh : ch?.title?.zh || ch?.title?.en) || `#${cIdx + 1}`;
      const u = new URL(location.href);
      u.searchParams.set("findrow", String(blockIdx));
      u.hash = formatBookRouteHash({slug, chapter: cIdx, anchor: anchorHash, encodeAnchor: false});
      const hitLink = anchor("", u.href);
      hitLink.append(document.createTextNode(`${chTitle} · `));
      if (ranges?.length) appendHighlightedSnippet(hitLink, snippet, ranges);
      else hitLink.append(document.createTextNode(snippet));
      hitLink.dataset.findRow = String(blockIdx);
      hitLink.addEventListener("click", () => {
        activeHitLink?.classList.remove("bk5-cur-sec");
        activeHitLink = hitLink;
        hitLink.classList.add("bk5-cur-sec");
      });
      resultsBox.append(hitLink);
    }
    if (offset < hits.length) {
      const b = button(L("更多结果", "More"), null, () => {
        b.remove();
        showMore();
      });
      resultsBox.append(b);
    }
  }

  /** @param {{query: string; regex: boolean; caseSensitive: boolean} | null} [bruteOpts] */
  function runSearch(bruteOpts = null) {
    const isBrute = Boolean(bruteOpts || bookBrute.isBrute());
    const flags = bruteOpts || bookBrute.getFlags();
    const rawQuery = bruteOpts ? bruteOpts.query : input.value;
    lastSearchSession = {
      slug,
      open: searchOpen,
      query: input.value,
      bruteOpen: isBrute,
      regex: flags.regex,
      caseSensitive: flags.caseSensitive,
    };
    resultsBox.replaceChildren();
    activeHitLink = null;
    status.textContent = "";
    const reqId = ++seq;
    const hasQuery = isBrute && flags.regex ? Boolean(rawQuery.trim()) : Boolean(rawQuery.trim());
    if (!hasQuery) {
      activeReqPending = false;
      workerClient.cancel();
      return;
    }
    activeReqPending = true;
    if (isBrute) bookBrute.setStatus(L("正在加载本书搜索索引…", "Loading book search index…"));
    const srcUrl = siteDataUrl(searchShard, {useGzip: ctx.manifest?.objectEncoding === "gzip"});
    workerClient
      .call(
        {src: srcUrl, query: rawQuery, lang: getActiveLang(), brute: isBrute, regex: flags.regex, caseSensitive: flags.caseSensitive},
        {
          watch: isBrute,
          onProgress: progress => {
            if (reqId !== seq || !isBrute) return;
            bookBrute.setStatus(
              progress.phase === "fetching"
                ? L("正在加载本书搜索索引…", "Loading book search index…")
                : L(`正在扫描…（已命中 ${progress.hitsSoFar || 0}）`, `Scanning… (${progress.hitsSoFar || 0} hit(s))`)
            );
          },
          onResult: data => {
            if (reqId !== seq) return;
            activeReqPending = false;
            if (isBrute) bookBrute.clearStatus();
            hits = data.results || [];
            offset = 0;
            const capNote = data.truncated ? L(`（前 ${hits.length} / 共 ${data.total}）`, ` (first ${hits.length} of ${data.total})`) : "";
            status.textContent = L(`${hits.length} 处结果${capNote}`, `${hits.length} matches${capNote}`);
            showMore();
          },
          onError: err => {
            if (reqId !== seq) return;
            activeReqPending = false;
            const msg = err instanceof Error ? err.message : String(err);
            if (isBrute) bookBrute.setStatus(msg, {error: true});
            else status.textContent = msg;
          },
        }
      )
      .catch(() => {});
  }

  /**
   * @param {boolean} nextOpen
   * @param {{focus?: boolean; animate?: boolean}} [opts]
   */
  function setSearchOpen(nextOpen, {focus = false, animate = true} = {}) {
    searchOpen = Boolean(nextOpen);
    const flags = bookBrute.getFlags();
    lastSearchSession = {
      slug,
      open: searchOpen,
      query: input.value,
      bruteOpen: bookBrute.isBrute(),
      regex: flags.regex,
      caseSensitive: flags.caseSensitive,
    };
    foldElement(searchPanel, searchOpen, {animate});
    findBtn.setAttribute("aria-pressed", String(searchOpen));
    if (searchOpen) {
      if (focus) {
        onOpenSearch?.();
        input.focus();
        input.select?.();
      } else if (isCoarsePointer()) {
        onOpenSearch?.();
      }
      if (input.value.trim() && !resultsBox.childElementCount && !activeReqPending && !bookBrute.isBrute()) {
        runSearch();
      }
    }
  }

  const bookBrute = attachBruteSearch({
    input,
    fieldEl: inputWrap,
    size: "sm",
    getLang: () => ctx.lang || "zh",
    signal: ctx.signal,
    initialOpen: lastSearchSession.bruteOpen,
    initialRegex: lastSearchSession.regex,
    initialCase: lastSearchSession.caseSensitive,
    onNormalInput: () => runSearch(),
    onBruteSubmit: payload => runSearch(payload),
    onDirty: () => {
      seq++;
      activeReqPending = false;
      workerClient.cancel();
    },
    onToggle: open => {
      const flags = bookBrute.getFlags();
      lastSearchSession = {slug, open: searchOpen, query: input.value, bruteOpen: open, regex: flags.regex, caseSensitive: flags.caseSensitive};
      if (open) {
        seq++;
        activeReqPending = false;
        workerClient.cancel();
        resultsBox.replaceChildren();
        status.textContent = "";
      }
    },
    onFlagsChange: ({regex, caseSensitive}) => {
      lastSearchSession = {slug, open: searchOpen, query: input.value, bruteOpen: bookBrute.isBrute(), regex, caseSensitive};
    },
    onExitBrute: () => {
      seq++;
      workerClient.cancel();
      if (input.value.trim()) runSearch();
      else {
        resultsBox.replaceChildren();
        status.textContent = "";
      }
    },
  });
  inputWrap.after(bookBrute.strip);
  input.addEventListener("keydown", e => {
    if (e.isComposing || bookBrute.isComposing() || e.keyCode === 229) return;
    if (e.key === "Escape" && !isMobileTocOpen?.()) {
      e.preventDefault();
      e.stopPropagation();
      setSearchOpen(false);
      findBtn.focus({preventScroll: true});
    }
  });

  document.addEventListener(
    "keydown",
    e => {
      if (
        e.key.toLowerCase() === "f" &&
        !e.ctrlKey &&
        !e.altKey &&
        !e.metaKey &&
        !isTextEntryTarget(e.target) &&
        !document.querySelector("dialog[open]")
      ) {
        e.preventDefault();
        setSearchOpen(true, {focus: true});
      }
    },
    {signal: ctx.signal}
  );
  ctx.signal.addEventListener("abort", () => workerClient.terminate(), {once: true});

  input.value = lastSearchSession.query;
  setSearchOpen(lastSearchSession.open, {focus: false, animate: false});

  return {
    refreshLang() {
      applySearchLabels();
      bookBrute.refreshLabels();
      if (searchOpen && input.value.trim() && (!bookBrute.isBrute() || !bookBrute.isDirty())) runSearch();
    },
  };
}

// -------------------- Prose Reader (`book.html`, `adventure.html`, `quickreference.html`) --------------------
/** @param {ReadingRouteContext} ctx */
async function showReader(ctx) {
  const {root, kind, manifest, lang: globalLang = "zh", signal} = ctx;
  if (!root || !manifest) return;
  /** @param {string} zh @param {string} en */
  const L = (zh, en) => (globalLang === "en" ? en : zh);
  const initRoute = ctx.route?.kind === "reader" ? ctx.route : parseRouteState(location.href);
  if (initRoute.kind !== "reader") return;
  const {bookHash} = initRoute;
  const shelfPage = kind === "adventure" ? "adventures" : "books";

  /** @type {string | null} */
  let docRelPath = null;
  let slug = bookHash.slug;
  if (kind === "quickreference") {
    slug = "quickref";
    docRelPath = manifest.prose?.quickref || null;
  } else if (slug) {
    const shelves = manifest.prose?.shelves
      ? /** @type {ProseShelvesDoc | null} */ (await loadShard(manifest.prose.shelves))
      : null;
    const list = /** @type {ProseShelfBook[]} */ (Array.isArray(shelves?.[shelfPage]) ? shelves[shelfPage] : []);
    const hit = list.find(
      b => b.slug.toLowerCase() === slug || b.s.toLowerCase() === slug || b.id.toLowerCase() === bookHash.slugRaw.toLowerCase()
    );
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

  /** @type {BookProseDoc | null} */
  let bookDoc;
  try {
    bookDoc = /** @type {BookProseDoc | null} */ (await loadShard(docRelPath));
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
  const loadedBookDoc = bookDoc;

  /**
   * @param {unknown} blocks
   * @param {string} key
   * @returns {string | null}
   */
  const findAnchorInBlocks = (blocks, key) => {
    if (!Array.isArray(blocks)) return null;
    for (const raw of blocks) {
      if (!raw || typeof raw !== "object") continue;
      const b = /** @type {{anchor?: unknown; c?: unknown; items?: unknown}} */ (raw);
      if (b.anchor && String(b.anchor).trim().toLowerCase() === key) return String(b.anchor);
      if (Array.isArray(b.c)) {
        const hit = findAnchorInBlocks(b.c, key);
        if (hit) return hit;
      }
      if (Array.isArray(b.items)) {
        const hit = findAnchorInBlocks(b.items, key);
        if (hit) return hit;
      }
    }
    return null;
  };

  /**
   * @param {string} anchorStr
   * @param {number} [preferCi]
   * @returns {{chapterIdx: number; chapterRoot: boolean; hash: string} | null}
   */
  const findChapterForAnchor = (anchorStr, preferCi = -1) => {
    const key = String(anchorStr || "").trim().toLowerCase();
    if (!key) return null;
    for (let ci = 0; ci < loadedBookDoc.chapters.length; ci++) {
      const ch = loadedBookDoc.chapters[ci];
      if (String(ch.id || "").trim().toLowerCase() === key) {
        return {chapterIdx: ci, chapterRoot: true, hash: ""};
      }
    }
    const order = [];
    if (preferCi >= 0 && preferCi < loadedBookDoc.chapters.length) order.push(preferCi);
    for (let ci = 0; ci < loadedBookDoc.chapters.length; ci++) {
      if (ci !== preferCi) order.push(ci);
    }
    for (const ci of order) {
      const ch = loadedBookDoc.chapters[ci];
      const hdrs = [...(ch.headers?.zh || []), ...(ch.headers?.en || [])];
      const hHit = hdrs.find(
        h => String(h.hash || "").trim().toLowerCase() === key || String(h.text || "").trim().toLowerCase() === key
      );
      if (hHit) return {chapterIdx: ci, chapterRoot: false, hash: String(hHit.hash || anchorStr)};
    }
    for (const ci of order) {
      const ch = loadedBookDoc.chapters[ci];
      const bHit = findAnchorInBlocks(ch.body?.zh, key) || findAnchorInBlocks(ch.body?.en, key);
      if (bHit) return {chapterIdx: ci, chapterRoot: false, hash: bHit};
    }
    return null;
  };

  /**
   * @param {string} areaTarget
   * @param {number} [fromCi]
   */
  const resolveAreaHref = (areaTarget, fromCi) => {
    const hit = findChapterForAnchor(areaTarget, fromCi);
    if (hit) {
      return "#" + formatBookRouteHash({slug, chapter: hit.chapterIdx, anchor: hit.chapterRoot ? "" : hit.hash});
    }
    return "#" + formatBookRouteHash({slug, chapter: fromCi ?? 0, anchor: areaTarget});
  };

  let isFullBook = initRoute.fullBook;
  let chapterIdx =
    bookHash.chapter === null ? 0 : Math.max(0, Math.min(bookHash.chapter, loadedBookDoc.chapters.length - 1));
  let requestedAnchor = bookHash.anchor;
  if (requestedAnchor) {
    const hit = findChapterForAnchor(requestedAnchor, bookHash.chapter === null ? -1 : chapterIdx);
    if (hit) {
      chapterIdx = hit.chapterIdx;
      requestedAnchor = hit.chapterRoot ? "" : hit.hash;
    }
  }

  const buildReaderUrl = (ci = chapterIdx, anchorStr = "") => {
    const u = new URL(location.href);
    u.searchParams.delete("findrow");
    if (isFullBook) u.searchParams.set("full", "1");
    else u.searchParams.delete("full");
    u.hash = formatBookRouteHash({slug, chapter: ci, anchor: anchorStr});
    return u;
  };

  if (bookHash.legacyFullBook) {
    history.replaceState({...history.state, readerFull: true}, "", buildReaderUrl(chapterIdx, requestedAnchor));
  }

  // Chapter language resolution ("language is an option, not a filter")
  /** @type {UniLang | null} */
  let chapterLangOverride = null;
  /**
   * @param {BookProseChapter} ch
   * @returns {{active: UniLang; bilingual: boolean; singleOnly: UniLang | null}}
   */
  const resolveChapterLang = ch => {
    const want = chapterLangOverride || globalLang;
    const hasZh = !!ch?.body?.zh?.length;
    const hasEn = !!ch?.body?.en?.length;
    const bilingual = hasZh && hasEn;
    /** @type {UniLang} */
    const active = want === "en" ? (hasEn ? "en" : "zh") : hasZh ? "zh" : "en";
    /** @type {UniLang | null} */
    const singleOnly = !bilingual ? (hasEn ? "en" : "zh") : null;
    return {active, bilingual, singleOnly};
  };

  let curChapter = loadedBookDoc.chapters[chapterIdx];
  const frame = make("div", "reader-layout");
  const toc = make("aside", "reader-toc");
  toc.id = "reader-toc";
  toc.dataset.scrollPreserve = `reader-toc:${slug}`;
  const scroller = make("div", "reader-scroll");
  const crumbs = make("div", "bk5-crumbs");
  const sectionCrumb = make("span", "bk5-crumbs__sec");
  const article = make("article", "bk5-doc");
  const prevNext = make("div", "bk5-pn");

  const tocLabel = L("目录", "Contents");
  const tocToggleBtn = button("", "bk5-toc-toggle");
  tocToggleBtn.append(icon("panelLeftOpen", {size: 15}));
  tocToggleBtn.title = tocLabel;
  tocToggleBtn.setAttribute("aria-label", tocLabel);
  const tocDrawer = bindDrawer(tocToggleBtn, frame, toc, {openClass: "toc-open", scrimCls: "reader-toc-scrim", signal});

  if (kind !== "quickreference") {
    toc.append(anchor(kind === "adventure" ? L("← 冒险模组", "← Adventures") : L("← 书库", "← Books"), `${shelfPage}.html`));
  } else {
    toc.append(anchor(L("← 大厅", "← Hall"), "index.html"));
  }

  const abv = ctx.sourceAbbreviation(loadedBookDoc.source);
  /** @param {UniLang} lang */
  const bookTitle = lang => (lang === "en" ? loadedBookDoc.title?.en || loadedBookDoc.title?.zh : loadedBookDoc.title?.zh || loadedBookDoc.title?.en) || abv;
  const tocHead = make("div", "bk5-tochead");
  const tocIcon = make("span", "bk5-tochead__gen", abv);
  tocIcon.style.setProperty("--c", coverColor(loadedBookDoc.source));
  if (loadedBookDoc.cover) {
    const img = make("img", "bk5-tochead__img");
    img.src = mediaUrl(loadedBookDoc.cover) || "";
    img.onerror = () => {
      if (!tryImageMirror(img)) img.replaceWith(tocIcon);
    };
    tocHead.append(img);
  } else {
    tocHead.append(tocIcon);
  }
  const tocTitleEl = make("span", "bk5-tochead__t", bookTitle(globalLang));
  const tree = make("div", "reader-chapters");
  const collapseBtn = button("▾", "bk5-car open");
  bindDisclosure(collapseBtn, tree, {
    open: true,
    labels: {open: L("收起目录", "Collapse contents"), closed: L("展开目录", "Expand contents")},
    onToggle: open => collapseBtn.classList.toggle("open", open),
  });
  tocHead.prepend(collapseBtn);
  tocHead.append(tocTitleEl, make("small", "bk5-tochead__s", `${abv} · ${loadedBookDoc.chapters.length} ${L("章", "ch.")}`));
  toc.append(tocHead);

  const searchHandle = mountBookSearch(
    ctx,
    loadedBookDoc,
    slug,
    toc,
    crumbs,
    () => resolveChapterLang(curChapter).active,
    {
      onOpenSearch: () => {
        if (typeof window !== "undefined" && window.innerWidth <= 760) tocDrawer.setOpen(true);
      },
      isMobileTocOpen: tocDrawer.isOpen,
    }
  );
  toc.append(tree);
  frame.append(tocDrawer.scrim);
  toc.addEventListener(
    "click",
    e => {
      if (e.target instanceof Element && e.target.closest("a[href]")) tocDrawer.setOpen(false);
    },
    {signal}
  );
  scroller.addEventListener(
    "click",
    e => {
      if (
        tocDrawer.isOpen() &&
        !(e.target instanceof Element && e.target.closest('.bk5-toc-toggle, [data-reader-mode="search"]'))
      ) {
        e.preventDefault();
        e.stopPropagation();
        tocDrawer.setOpen(false);
      }
    },
    {capture: true, signal}
  );
  const baseHash = `#${slug},`;
  /** @type {Array<{rowHead: HTMLElement; chLink: HTMLAnchorElement; children: HTMLElement; headings: import("../types/uni.js").Disclosure; headingMap: Map<string, HTMLAnchorElement>} | null>} */
  const chapterToc = new Array(loadedBookDoc.chapters.length).fill(null);
  /** @type {Array<HTMLElement | null>} */
  const chapterWraps = new Array(loadedBookDoc.chapters.length).fill(null);
  /** @type {Array<{targetMap: Map<string, HTMLElement>; spies: Array<{el: HTMLElement; header: string; key: string}>} | null>} */
  const chapterSpies = new Array(loadedBookDoc.chapters.length).fill(null);

  /**
   * @param {BookProseChapter} chRow
   * @param {number} idx
   * @param {UniLang} activeLang
   */
  const chapterTitle = (chRow, idx, activeLang) =>
    (activeLang === "en"
      ? chRow?.title?.en || chRow?.headers?.en?.[0]?.text || chRow?.title?.zh
      : chRow?.title?.zh || chRow?.headers?.zh?.[0]?.text || chRow?.title?.en) || `Chapter ${idx + 1}`;

  /**
   * @param {UniLang} activeLang
   * @param {Set<number> | null} [expandedChapters]
   */
  function buildTocTree(activeLang, expandedChapters = null) {
    tree.replaceChildren();
    for (let i = 0; i < chapterToc.length; i++) chapterToc[i] = null;
    loadedBookDoc.chapters.forEach((chRow, idx) => {
      const chName = chapterTitle(chRow, idx, activeLang);
      const line = make("div", "reader-chapter");
      const rowHead = make("div", idx === chapterIdx ? "bk5-cur" : "");
      const children = make("div", "reader-headings");
      const headers = chRow.headers?.[activeLang]?.length
        ? chRow.headers[activeLang]
        : chRow.headers?.zh || chRow.headers?.en || [];
      /** @type {Map<string, HTMLAnchorElement>} */
      const headingMap = new Map();

      const tog = button("▸", "bk5-car");
      /** @param {boolean} open */
      const onToggle = open => {
        tog.classList.toggle("open", open);
        if (!open || children.childElementCount) return;
        for (const h of headers) {
          const a = anchor(h.text, `${baseHash}${idx},${h.hash}`);
          a.dataset.header = h.text;
          if (h.depth) a.style.paddingLeft = "1.4em";
          children.append(a);
          const hashKey = String(h.hash || "").trim().toLowerCase();
          const textKey = String(h.text || "").trim().toLowerCase();
          if (hashKey && !headingMap.has(hashKey)) headingMap.set(hashKey, a);
          if (textKey && !headingMap.has(textKey)) headingMap.set(textKey, a);
        }
      };
      const open = expandedChapters ? expandedChapters.has(idx) : idx === chapterIdx || kind === "quickreference";
      onToggle(open);
      const headings = bindDisclosure(tog, children, {
        open,
        labels: {open: L(`收起${chName}`, `Collapse ${chName}`), closed: L(`展开${chName}`, `Expand ${chName}`)},
        onToggle,
      });
      const chLink = anchor(chName, `${baseHash}${idx}`);
      if (idx === chapterIdx) chLink.setAttribute("aria-current", "page");
      rowHead.append(tog, chLink);
      line.append(rowHead, children);
      tree.append(line);
      chapterToc[idx] = {rowHead, chLink, children, headings, headingMap};
    });
  }

  /** @param {UniLang} activeLang */
  const curChTitle = activeLang => chapterTitle(curChapter, chapterIdx, activeLang);
  const currentCrumb = make("span", "bk5-crumbs__ch", curChTitle(globalLang));
  const bookCrumb = anchor(bookTitle(globalLang), `#${slug}`, "bk5-crumbs__book");
  const bookTag = loadedBookDoc.source
    ? renderSourceTag({srcCode: loadedBookDoc.source, sourcesMap: manifest.sources, variant: "nt"})
    : null;
  if (bookTag) bookTag.tabIndex = 0;
  const chSep = make("span", "bk5-crumbs__sep", "›");
  const secSep = make("span", "bk5-crumbs__sep bk5-crumbs__sec-sep", "›");
  secSep.hidden = true;
  const fullBookLabel = L("查看完整书籍", "Full Book");
  const fullBookBtn = button("", "bk5-mode-btn", () => toggleFullBook());
  fullBookBtn.append(icon("bookOpen", {size: 15}));
  fullBookBtn.title = fullBookLabel;
  fullBookBtn.setAttribute("aria-label", fullBookLabel);
  fullBookBtn.dataset.readerMode = "full";
  fullBookBtn.setAttribute("aria-pressed", String(isFullBook));

  const prosePrefix = kind === "book" || kind === "adventure" ? kind : null;
  /** @param {number | null} [chIdx] @param {string} [anchorStr] */
  const proseBacklink = (chIdx = null, anchorStr = "") => {
    if (!prosePrefix || !loadedBookDoc.backlinks) return null;
    const key = chIdx === null ? "" : anchorStr ? `${chIdx},${encodeProseAnchor(anchorStr)}` : String(chIdx);
    const hint = loadedBookDoc.backlinks[key];
    return hint ? {targetId: formatProseTargetId(prosePrefix, slug, chIdx, anchorStr || null), hint} : null;
  };
  const bookBlBtn = prosePrefix
    ? createBacklinksTrigger(formatProseTargetId(prosePrefix, slug), loadedBookDoc.backlinks?.[""], {
        variant: "toolbar",
        cls: "bk5-mode-btn",
        size: 15,
        lang: globalLang,
        kind: "book",
      })
    : null;

  crumbs.prepend(
    tocToggleBtn,
    bookCrumb,
    ...(bookTag ? [bookTag] : []),
    chSep,
    currentCrumb,
    secSep,
    sectionCrumb,
    make("span", "bk5-crumbs__sp"),
    fullBookBtn,
    ...(bookBlBtn ? [bookBlBtn] : [])
  );

  // Bilingual chapter flip button (`原文` ↔ `回中文`, shortcut `E`) and single-language badge
  const langBtn = make("button", "english-original-button");
  langBtn.type = "button";
  langBtn.title = L("快捷键 E：切换英文原文 / 中文", "Shortcut E: Toggle Original / Chinese");
  langBtn.innerHTML = EN_GLYPH_SVG;
  const langBtnLbl = make("span", "", "");
  langBtn.append(langBtnLbl);
  const langSep = make("span", "english-tool-sep");
  langSep.setAttribute("aria-hidden", "true");
  /** @type {HTMLElement[]} */
  let mountedLangNodes = [];

  function syncLangControls() {
    const info = resolveChapterLang(curChapter);
    for (const node of mountedLangNodes) node.remove();
    mountedLangNodes = [];
    if (info.bilingual) {
      const flipped = info.active !== globalLang;
      langBtn.setAttribute("aria-pressed", String(flipped));
      langBtnLbl.textContent =
        globalLang === "zh" ? (info.active === "en" ? "回中文" : "原文") : info.active === "zh" ? "Original" : "中文";
      fullBookBtn.before(langBtn, langSep);
      mountedLangNodes = [langBtn, langSep];
    } else if (info.singleOnly) {
      const badge = renderLangBadge(info.singleOnly, {lang: globalLang});
      if (badge) {
        fullBookBtn.before(badge, langSep);
        mountedLangNodes = [badge, langSep];
      }
    }
  }

  langBtn.onclick = () => {
    const info = resolveChapterLang(curChapter);
    if (!info.bilingual) return;
    chapterLangOverride = info.active === "en" ? "zh" : "en";
    repaintPreservingPosition();
  };
  document.addEventListener(
    "keydown",
    ev => {
      if (ev.key.toLowerCase() !== "e" || ev.ctrlKey || ev.metaKey || ev.altKey) return;
      if (isTextEntryTarget(ev.target)) return;
      if (document.querySelector("dialog[open]")) return;
      if (!resolveChapterLang(curChapter).bilingual) return;
      ev.preventDefault();
      langBtn.click();
    },
    {signal}
  );

  scroller.append(crumbs, article, prevNext);
  frame.append(toc, scroller);
  root.replaceChildren(frame);

  const embedObserver = attachBookEmbedObserver(scroller, manifest, () => resolveChapterLang(curChapter).active, signal);
  /** @type {HTMLAnchorElement | null} */
  let activeTocLink = null;
  let activeTocChapterIdx = chapterIdx;

  /**
   * @param {HTMLAnchorElement | null} link
   * @param {string} [headerText]
   * @param {boolean} [scrollToc]
   */
  function highlightToc(link, headerText = undefined, scrollToc = false) {
    if (activeTocLink !== link) {
      activeTocLink?.classList.remove("bk5-cur-sec");
      activeTocLink = link;
      link?.classList.add("bk5-cur-sec");
      if (scrollToc && link) link.scrollIntoView({block: "nearest"});
    }
    const secText = headerText !== undefined ? headerText : link?.dataset.header || "";
    sectionCrumb.textContent = secText;
    secSep.hidden = !secText;
  }

  /**
   * @param {number} nextCi
   * @param {{scrollToc?: boolean}} [opts]
   */
  function setActiveChapter(nextCi, {scrollToc = false} = {}) {
    const clamped = Math.max(0, Math.min(nextCi, loadedBookDoc.chapters.length - 1));
    const prevToc = chapterToc[activeTocChapterIdx];
    if (activeTocChapterIdx !== clamped && prevToc) {
      prevToc.rowHead.classList.remove("bk5-cur");
      prevToc.chLink.removeAttribute("aria-current");
    }
    activeTocChapterIdx = clamped;
    chapterIdx = clamped;
    curChapter = loadedBookDoc.chapters[chapterIdx];
    const tocEntry = chapterToc[chapterIdx];
    if (tocEntry) {
      tocEntry.rowHead.classList.add("bk5-cur");
      tocEntry.chLink.setAttribute("aria-current", "page");
      if (scrollToc) tocEntry.rowHead.scrollIntoView({block: "nearest"});
    }
    currentCrumb.textContent = curChTitle(resolveChapterLang(curChapter).active);
    syncLangControls();
  }

  /**
   * @param {BookProseChapter} ch
   * @param {number} ci
   * @param {UniLang} langSide
   * @returns {HTMLElement}
   */
  function renderSingleChapterDom(ch, ci, langSide) {
    const blocks = ch.body?.[langSide] || ch.body?.zh || ch.body?.en || [];
    const wrap = make("section", "book-chapter");
    wrap.dataset.chapter = String(ci);
    if (langSide === "en") wrap.lang = "en";
    const part = make("div", "book-part laid-out");
    const primaryTitle = chapterTitle(ch, ci, langSide);
    if (primaryTitle) {
      const h1 = make("h1", "ve-rd__h bk-ch-title");
      if (ch?.id) h1.dataset.heading = String(ch.id);
      const inner = make("span", "entry-title-inner", primaryTitle);
      const subEn = langSide === "zh" && ch?.title?.en && ch.title.en !== primaryTitle ? ch.title.en : "";
      if (subEn) inner.append(make("span", "bk-doc-en bk-doc-en-start", subEn));
      h1.append(inner);
      appendBookHeadingTools(h1, "", {lang: langSide, chapter: true, backlink: proseBacklink(ci)});
      part.append(h1, make("hr", "ve-divider ve-divider--emblem"));
    }
    part.append(
      renderAstBlocks(blocks, {
        lang: langSide,
        bookMode: true,
        bookId: loadedBookDoc.id || slug,
        bookSlug: slug,
        chapterIndex: ci,
        resolveAreaHref: target => resolveAreaHref(target, ci),
        resolveSectionBacklink: anchorStr => proseBacklink(ci, anchorStr),
      })
    );
    wrap.append(part);
    for (const slot of wrap.querySelectorAll("[data-book-embed]")) {
      embedObserver.observe(slot);
    }
    return wrap;
  }

  /**
   * @param {number} ci
   * @param {HTMLElement} wrap
   * @param {UniLang} langSide
   */
  function indexChapterDom(ci, wrap, langSide) {
    const ch = loadedBookDoc.chapters[ci];
    const headers = ch.headers?.[langSide]?.length ? ch.headers[langSide] : ch.headers?.zh || ch.headers?.en || [];
    /** @type {Map<string, {text: string; key: string}>} */
    const headerLookup = new Map();
    for (const h of headers) {
      const hashKey = String(h.hash || "").trim().toLowerCase();
      const textKey = String(h.text || "").trim().toLowerCase();
      const info = {text: h.text, key: hashKey || textKey};
      if (hashKey && !headerLookup.has(hashKey)) headerLookup.set(hashKey, info);
      if (hashKey) {
        const enc = encodeURIComponent(hashKey).toLowerCase();
        if (!headerLookup.has(enc)) headerLookup.set(enc, info);
      }
      if (textKey && !headerLookup.has(textKey)) headerLookup.set(textKey, info);
    }
    /** @type {Map<string, HTMLElement>} */
    const targetMap = new Map();
    /** @type {Array<{el: HTMLElement; header: string; key: string}>} */
    const spies = [];
    const seenKeys = new Set();
    for (const rawEl of wrap.querySelectorAll("[data-heading], [id]")) {
      const el = /** @type {HTMLElement} */ (rawEl);
      const keyCandidates = [];
      if (el.id) keyCandidates.push(el.id.toLowerCase());
      if (el.dataset.heading) {
        keyCandidates.push(el.dataset.heading.trim().toLowerCase());
        keyCandidates.push(encodeURIComponent(el.dataset.heading.trim().toLowerCase()).toLowerCase());
      }
      /** @type {{text: string; key: string} | null} */
      let matchedInfo = null;
      for (const k of keyCandidates) {
        if (!targetMap.has(k)) targetMap.set(k, el);
        if (!matchedInfo && headerLookup.has(k)) matchedInfo = headerLookup.get(k) || null;
      }
      if (matchedInfo && !el.classList?.contains("bk-ch-title") && !seenKeys.has(matchedInfo.key)) {
        seenKeys.add(matchedInfo.key);
        spies.push({el, header: matchedInfo.text, key: matchedInfo.key});
      }
    }
    chapterSpies[ci] = {targetMap, spies};
  }

  /** @param {number} ci */
  function renderAndIndexChapter(ci) {
    const ch = loadedBookDoc.chapters[ci];
    const langSide = resolveChapterLang(ch).active;
    const wrap = renderSingleChapterDom(ch, ci, langSide);
    chapterWraps[ci] = wrap;
    indexChapterDom(ci, wrap, langSide);
    return wrap;
  }

  function renderPrevNext() {
    prevNext.replaceChildren();
    if (isFullBook || loadedBookDoc.chapters.length <= 1) {
      prevNext.hidden = true;
      return;
    }
    prevNext.hidden = false;
    prevNext.append(make("hr", "ve-divider ve-divider--emblem"));
    const activeLang = resolveChapterLang(curChapter).active;
    /** @type {Array<[number, string, string]>} */
    const navPairs = [
      [chapterIdx - 1, "prev", L("← 上一章", "← Previous")],
      [chapterIdx + 1, "next", L("下一章 →", "Next →")],
    ];
    for (const [ci, cls, lbl] of navPairs) {
      const targetCh = loadedBookDoc.chapters[ci];
      if (!targetCh) {
        prevNext.append(make("span"));
        continue;
      }
      const chLbl = chapterTitle(targetCh, ci, activeLang);
      const a = anchor("", `${baseHash}${ci}`, `bk5-pn__${cls}`);
      a.append(make("small", "", lbl), make("span", "", chLbl));
      prevNext.append(a);
    }
  }

  function mountChapters() {
    article.replaceChildren();
    for (let i = 0; i < loadedBookDoc.chapters.length; i++) {
      chapterWraps[i] = null;
      chapterSpies[i] = null;
    }
    if (isFullBook) {
      const frag = document.createDocumentFragment();
      for (let ci = 0; ci < loadedBookDoc.chapters.length; ci++) {
        frag.append(renderAndIndexChapter(ci));
      }
      article.append(frag);
    } else {
      article.append(renderAndIndexChapter(chapterIdx));
    }
    renderPrevNext();
  }

  let alignRafId = 0;
  function cancelAlign() {
    if (alignRafId && typeof cancelAnimationFrame === "function") cancelAnimationFrame(alignRafId);
    alignRafId = 0;
  }
  for (const evName of ["wheel", "touchstart", "pointerdown"]) {
    scroller.addEventListener(evName, cancelAlign, {passive: true, signal});
  }
  signal.addEventListener("abort", cancelAlign, {once: true});

  /** @param {HTMLElement | null | undefined} targetEl */
  function alignElement(targetEl) {
    if (!targetEl) return;
    cancelAlign();
    const desiredTop = () => (crumbs.getBoundingClientRect?.().bottom || 0) + 12;
    /** @param {number} threshold */
    const snap = threshold => {
      const top = targetEl.getBoundingClientRect?.().top;
      if (typeof top === "number") {
        const delta = top - desiredTop();
        if (Math.abs(delta) > threshold) scroller.scrollTop += delta;
      }
    };
    snap(1);
    if (typeof requestAnimationFrame === "function") {
      let framesLeft = 2;
      const tick = () => {
        alignRafId = 0;
        if (signal.aborted || !targetEl.isConnected) return;
        snap(2);
        if (--framesLeft > 0) alignRafId = requestAnimationFrame(tick);
      };
      alignRafId = requestAnimationFrame(tick);
    }
  }

  function updateTrail() {
    const identity = `${kind}#${slug},${chapterIdx}`;
    describeTrail(kind, curChTitle(globalLang) || bookTitle(globalLang), loadedBookDoc.title?.en || "", identity, bookTitle(globalLang));
    lastReaderIdentity = identity;
  }

  function saveReaderScrollState(forceUrlSync = false) {
    if (signal.aborted) return;
    const activeWrap = chapterWraps[chapterIdx];
    const chOffset = activeWrap && typeof activeWrap.offsetTop === "number" ? scroller.scrollTop - activeWrap.offsetTop : 0;
    const nextState = {
      ...history.state,
      readerTop: scroller.scrollTop,
      readerChapter: chapterIdx,
      readerChapterOffset: chOffset,
      readerFull: isFullBook,
    };
    const curRoute = parseRouteState(location.href);
    const curParsed = curRoute.kind === "reader" ? curRoute.bookHash : parseBookRouteHash(location.hash);
    const curUrlFull = curRoute.url.searchParams.get("full") === "1";
    const needUrlUpdate =
      forceUrlSync ||
      curUrlFull !== isFullBook ||
      (isFullBook && String(chapterIdx) !== curParsed.chapterRaw && curParsed.chapterRaw !== "");
    if (needUrlUpdate) {
      history.replaceState(nextState, "", buildReaderUrl(chapterIdx, ""));
    } else {
      history.replaceState(nextState, "");
    }
  }

  function updateScrollSpy() {
    const top = (crumbs.getBoundingClientRect?.().bottom || 0) + 28;
    /** @type {Array<[number, HTMLElement]>} */
    const mounted = [];
    for (let ci = 0; ci < chapterWraps.length; ci++) {
      const wrap = chapterWraps[ci];
      if (wrap) mounted.push([ci, wrap]);
    }
    if (!mounted.length) return;

    // Level 1: binary search outer `<section class="book-chapter">` wraps without touching off-screen `.book-part` descendants
    let lo = 0;
    let hi = mounted.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if ((mounted[mid][1].getBoundingClientRect?.().top ?? Infinity) <= top) lo = mid + 1;
      else hi = mid;
    }
    const activeCi = lo > 0 ? mounted[lo - 1][0] : mounted[0][0];
    if (activeCi !== chapterIdx) setActiveChapter(activeCi);

    // Level 2: binary search headings only within the active on-screen chapter
    const spies = chapterSpies[activeCi]?.spies || [];
    let sLo = 0;
    let sHi = spies.length;
    while (sLo < sHi) {
      const mid = (sLo + sHi) >> 1;
      if ((spies[mid].el.getBoundingClientRect?.().top ?? Infinity) <= top) sLo = mid + 1;
      else sHi = mid;
    }
    if (sLo > 0) {
      const hit = spies[sLo - 1];
      const link = chapterToc[activeCi]?.headingMap.get(hit.key) || null;
      highlightToc(link, hit.header);
    } else {
      highlightToc(null, "");
    }
  }

  /**
   * @param {{ci: number; anchorStr?: string; findRow?: number | null; useSavedScroll?: boolean; scrollToc?: boolean}} opts
   */
  function scrollToReaderTarget({ci, anchorStr = "", findRow = null, useSavedScroll = false, scrollToc = true}) {
    cancelAlign();
    const wrap = chapterWraps[ci];
    if (!wrap) return;
    const {targetMap, spies} = chapterSpies[ci] || {};
    const reqKey = anchorStr ? anchorStr.trim().toLowerCase() : "";
    /** @type {HTMLElement | null} */
    let jumpEl = (reqKey && targetMap ? targetMap.get(reqKey) || targetMap.get(encodeURIComponent(reqKey).toLowerCase()) : null) || null;
    if (findRow !== null) {
      const candidates = [...wrap.querySelectorAll(".ve-rd__h, p, tr, li")];
      const cand = /** @type {HTMLElement | undefined} */ (candidates[findRow]);
      if (cand) jumpEl = cand;
    }

    if (jumpEl) {
      chapterToc[ci]?.headings.setOpen(true, {animate: false});
      alignElement(jumpEl);
      const matchedSpy = spies?.find(s => s.el === jumpEl) || null;
      const headingMap = chapterToc[ci]?.headingMap;
      const matchedLink =
        (reqKey && headingMap && (headingMap.get(reqKey) || headingMap.get(encodeURIComponent(reqKey).toLowerCase()))) ||
        (matchedSpy && headingMap?.get(matchedSpy.key)) ||
        null;
      if (matchedLink || matchedSpy) {
        highlightToc(matchedLink, matchedSpy?.header ?? matchedLink?.dataset.header ?? "", scrollToc);
      }
      return;
    }

    if (useSavedScroll) {
      const savedWrap =
        isFullBook && history.state?.readerChapter != null ? chapterWraps[history.state.readerChapter] : null;
      if (isFullBook && history.state?.readerChapterOffset != null && savedWrap) {
        const savedOffset = Number(history.state.readerChapterOffset) || 0;
        const restoreOffset = () => {
          if (typeof savedWrap.offsetTop === "number") scroller.scrollTop = savedWrap.offsetTop + savedOffset;
        };
        restoreOffset();
        if (typeof requestAnimationFrame === "function") {
          alignRafId = requestAnimationFrame(() => {
            alignRafId = 0;
            if (!signal.aborted && savedWrap.isConnected) restoreOffset();
          });
        }
      } else if (history.state?.readerTop != null) {
        scroller.scrollTop = history.state.readerTop;
      } else if (isFullBook && ci > 0) {
        alignElement(wrap);
      } else {
        scroller.scrollTop = 0;
      }
      if (scrollToc) tree.querySelector(".bk5-cur")?.scrollIntoView({block: "nearest"});
      return;
    }

    chapterToc[ci]?.headings.setOpen(true);
    highlightToc(null, "");
    if (!isFullBook || ci === 0) {
      scroller.scrollTop = 0;
    } else {
      alignElement(wrap);
    }
  }

  function repaintPreservingPosition() {
    cancelAlign();
    const prevWrap = chapterWraps[chapterIdx];
    const rectBefore = prevWrap?.getBoundingClientRect?.().top ?? null;
    const {active: activeLang} = resolveChapterLang(curChapter);
    /** @type {Set<number>} */
    const expandedChapters = new Set();
    chapterToc.forEach((entry, idx) => {
      if (entry?.headings.isOpen()) expandedChapters.add(idx);
    });

    tocTitleEl.textContent = bookTitle(activeLang);
    bookCrumb.textContent = bookTitle(activeLang);
    currentCrumb.textContent = curChTitle(activeLang);
    if (bookBlBtn) syncBacklinkTrigger(bookBlBtn, {lang: activeLang});
    syncLangControls();
    preserveScroll(toc, () => {
      buildTocTree(activeLang, expandedChapters);
      searchHandle?.refreshLang();
    });
    highlightToc(null, "");
    mountChapters();

    const nextWrap = chapterWraps[chapterIdx];
    if (nextWrap && rectBefore !== null) {
      const afterTop = nextWrap.getBoundingClientRect?.().top;
      if (typeof afterTop === "number") scroller.scrollTop += afterTop - rectBefore;
    }
    updateScrollSpy();
  }

  function toggleFullBook() {
    cancelAlign();
    const anchorWrap = chapterWraps[chapterIdx];
    const rectBefore = anchorWrap?.getBoundingClientRect?.().top ?? null;
    isFullBook = !isFullBook;
    fullBookBtn.setAttribute("aria-pressed", String(isFullBook));

    if (isFullBook) {
      if (anchorWrap && anchorWrap.parentElement === article) {
        if (chapterIdx > 0) {
          const beforeFrag = document.createDocumentFragment();
          for (let ci = 0; ci < chapterIdx; ci++) beforeFrag.append(renderAndIndexChapter(ci));
          article.prepend(beforeFrag);
        }
        if (chapterIdx + 1 < loadedBookDoc.chapters.length) {
          const afterFrag = document.createDocumentFragment();
          for (let ci = chapterIdx + 1; ci < loadedBookDoc.chapters.length; ci++) afterFrag.append(renderAndIndexChapter(ci));
          article.append(afterFrag);
        }
      } else {
        mountChapters();
      }
      renderPrevNext();
    } else {
      for (let ci = 0; ci < loadedBookDoc.chapters.length; ci++) {
        const w = chapterWraps[ci];
        if (ci !== chapterIdx && w) {
          w.remove();
          chapterWraps[ci] = null;
          chapterSpies[ci] = null;
        }
      }
      if (!chapterWraps[chapterIdx]) mountChapters();
      renderPrevNext();
      chapterToc[chapterIdx]?.headings.setOpen(true, {animate: false});
    }

    if (anchorWrap && rectBefore !== null) {
      const afterTop = anchorWrap.getBoundingClientRect?.().top;
      if (typeof afterTop === "number") scroller.scrollTop += afterTop - rectBefore;
      if (typeof requestAnimationFrame === "function") {
        alignRafId = requestAnimationFrame(() => {
          alignRafId = 0;
          if (signal.aborted || !anchorWrap.isConnected) return;
          const settledTop = anchorWrap.getBoundingClientRect?.().top;
          if (typeof settledTop === "number") {
            const delta = settledTop - rectBefore;
            if (Math.abs(delta) > 2) scroller.scrollTop += delta;
          }
        });
      }
    }

    saveReaderScrollState(true);
    updateScrollSpy();
    updateTrail();
  }

  // Initial render
  const initActiveLang = resolveChapterLang(curChapter).active;
  tocTitleEl.textContent = bookTitle(initActiveLang);
  bookCrumb.textContent = bookTitle(initActiveLang);
  currentCrumb.textContent = curChTitle(initActiveLang);
  syncLangControls();
  buildTocTree(initActiveLang);
  highlightToc(null, "");
  mountChapters();

  const initFindRow = initRoute.findRow;
  if (initRoute.url.searchParams.has("findrow")) {
    const cleanInitUrl = buildReaderUrl(chapterIdx, requestedAnchor);
    history.replaceState(history.state, "", cleanInitUrl);
  }
  scrollToReaderTarget({
    ci: chapterIdx,
    anchorStr: requestedAnchor,
    findRow: initFindRow,
    useSavedScroll: true,
  });

  // Delegated chapter/section link copy buttons inside rendered chapters
  article.addEventListener(
    "click",
    ev => {
      const copyBtn = /** @type {HTMLButtonElement | null} */ (closestEl(ev.target, "button[data-copy-anchor]"));
      if (!copyBtn) return;
      ev.preventDefault();
      ev.stopPropagation();
      const rawCi = closestEl(copyBtn, "[data-chapter]")?.getAttribute("data-chapter");
      const targetCi = rawCi != null && /^\d+$/.test(rawCi) ? Number(rawCi) : chapterIdx;
      const activeLang = resolveChapterLang(loadedBookDoc.chapters[targetCi] || curChapter).active;
      copyHeadingLink(copyBtn, buildReaderUrl(targetCi, copyBtn.dataset.copyAnchor || "").href, activeLang);
    },
    {signal}
  );

  // In-place same-book navigation (TOC chapters/headings, book crumb, `@area` links, search hits, prev/next)
  frame.addEventListener(
    "click",
    e => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = /** @type {HTMLAnchorElement | null} */ (e.target instanceof Element ? e.target.closest("a[href]") : null);
      if (!a || a.target === "_blank") return;
      const u = new URL(a.href, location.href);
      if (u.origin !== location.origin || u.pathname !== location.pathname || !u.hash) return;

      const tRoute = parseRouteState(u);
      if (tRoute.kind !== "reader") return;
      const tBook = tRoute.bookHash;
      const sameBook =
        kind === "quickreference"
          ? !tBook.slug || tBook.slug === "quickref"
          : tBook.slug === slug.toLowerCase() ||
            tBook.slug === String(loadedBookDoc.source || "").toLowerCase() ||
            tBook.slugRaw.toLowerCase() === String(loadedBookDoc.id || "").toLowerCase();
      if (!sameBook) return;

      e.preventDefault();
      saveReaderScrollState(false);

      if (tBook.legacyFullBook && !isFullBook) {
        toggleFullBook();
      }

      let nextCi =
        tBook.chapter === null ? 0 : Math.max(0, Math.min(tBook.chapter, loadedBookDoc.chapters.length - 1));
      let nextAnchor = tBook.anchor;
      if (nextAnchor) {
        const hit = findChapterForAnchor(nextAnchor, tBook.chapter === null ? -1 : nextCi);
        if (hit) {
          nextCi = hit.chapterIdx;
          nextAnchor = hit.chapterRoot ? "" : hit.hash;
        }
      }
      const rawDataFind = a.dataset.findRow;
      const findRow = rawDataFind != null && /^\d+$/.test(rawDataFind.trim()) ? Number(rawDataFind.trim()) : tRoute.findRow;

      const destUrl = buildReaderUrl(nextCi, nextAnchor);
      if (destUrl.href !== location.href) {
        history.pushState(
          {theme: uniStore.getState().theme, readerFull: isFullBook},
          "",
          destUrl
        );
      }

      const fromToc = toc.contains(a);
      preserveScroll(fromToc ? toc : null, () => {
        const needChapterMount = !isFullBook && (nextCi !== chapterIdx || !chapterWraps[nextCi]);
        setActiveChapter(nextCi, {scrollToc: !fromToc && !nextAnchor});
        if (needChapterMount) {
          mountChapters();
          const nextWrap = chapterWraps[nextCi];
          if (nextWrap) entryBlocks(nextWrap);
        }
        scrollToReaderTarget({ci: nextCi, anchorStr: nextAnchor, findRow, useSavedScroll: false, scrollToc: !fromToc});
      });
      updateTrail();
    },
    {signal}
  );

  let ticking = false;
  const keepTop = scrollMemo(() => saveReaderScrollState(false));
  scroller.onscroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      if (signal.aborted) return;
      updateScrollSpy();
      keepTop();
    });
  };
  if (typeof window !== "undefined") {
    window.addEventListener(
      "resize",
      () => {
        if (!signal.aborted) updateScrollSpy();
      },
      {passive: true, signal}
    );
  }

  const prevIdentity = lastReaderIdentity;
  updateTrail();
  const activeWrap = chapterWraps[chapterIdx];
  if (prevIdentity && prevIdentity !== lastReaderIdentity && activeWrap) {
    entryBlocks(activeWrap);
  }

  const unsubSpacing = uniStore.subscribe(["cjkSpacing"], () => {
    if (!signal.aborted) repaintPreservingPosition();
  });
  signal.addEventListener("abort", unsubSpacing, {once: true});
}

// -------------------- Top-Level Reading & Tool Dispatcher --------------------
/** @param {ReadingRouteContext} ctx */
export async function show(ctx) {
  const {root, kind, manifest, lang = "zh", signal} = ctx;
  if (!root || !manifest) return;

  if (kind === "classes") {
    const {showClasses} = await import("./class-page.js?v=2e41ee97c5a0");
    if (!signal.aborted) await showClasses(ctx);
    return;
  }
  if (kind === "board") {
    const {showBoard} = await import("./board.js?v=2e41ee97c5a0");
    if (!signal.aborted) await showBoard({...ctx, root, lang});
    return;
  }
  if (kind === "backlinks") {
    const {showBacklinks} = await import("./backlinks.js?v=2e41ee97c5a0");
    if (!signal.aborted) await showBacklinks({...ctx, root, manifest, lang});
    return;
  }
  if (kind === "statgen") {
    if (!manifest.tools?.statgen) return;
    const [{showStatgen}, data] = await Promise.all([
      import("./statgen.js?v=2e41ee97c5a0"),
      loadShard(manifest.tools.statgen),
    ]);
    if (!signal.aborted && data) await showStatgen({...ctx, root, manifest, lang, data: /** @type {StatgenData} */ (data)});
    return;
  }
  if (kind === "lootgen") {
    if (!manifest.tools?.loot) return;
    const [{showLootgen}, rawData] = await Promise.all([
      import("./lootgen.js?v=2e41ee97c5a0"),
      loadShard(manifest.tools.loot),
    ]);
    const data = /** @type {Parameters<typeof showLootgen>[1]} */ (rawData);
    if (!signal.aborted && data) showLootgen(root, data, lang, {edition: ctx.edition});
    return;
  }
  if (kind === "lifegen") {
    if (!manifest.tools?.life) return;
    const [{showLifegen}, rawData] = await Promise.all([
      import("./lifegen.js?v=2e41ee97c5a0"),
      loadShard(manifest.tools.life),
    ]);
    const data = /** @type {Parameters<typeof showLifegen>[1]} */ (rawData);
    if (!signal.aborted && data) showLifegen(root, data, lang);
    return;
  }
  if (kind === "maps") {
    if (!manifest.tools?.maps) return;
    const [{showMaps}, rawData] = await Promise.all([
      import("./maps.js?v=2e41ee97c5a0"),
      loadShard(manifest.tools.maps),
    ]);
    const data = /** @type {Parameters<typeof showMaps>[1]} */ (rawData);
    if (!signal.aborted && data) showMaps(root, data, lang, signal);
    return;
  }

  root.replaceChildren();
  root.scrollTop = 0;

  if (kind === "index") {
    showHall(root, manifest.stats, lang, signal);
    return;
  }
  if (kind === "library") {
    const {showLibrary} = await import("./source-library.js?v=2e41ee97c5a0");
    if (!signal.aborted) showLibrary(root, manifest, lang, signal);
    return;
  }
  if (kind === "terms") {
    const {showTerms} = await import("./terms.js?v=2e41ee97c5a0");
    if (!signal.aborted) await showTerms({...ctx, root, manifest});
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
