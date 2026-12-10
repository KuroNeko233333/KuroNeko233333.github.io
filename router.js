// Unified SPA Route Coordinator (`5etools-uni`)
// Orchestrates `uniStore`, `CatalogListController`, `DetailPaneController`,
// `reading.js` reading/tool pages, `encounter.js` lazy adapter, and owner reviews.

import {getManifest, ensureClassesLookup, loadShard, loadEntityById} from "./data-client.js?v=9704384460ab";
import {manualPanel} from "./manual-sources.js?v=9704384460ab";
import {CatalogFilters, defaultFilters, paintTierFilter} from "./item-filters.js?v=9704384460ab";
import {attachInteractions} from "./item-interactions.js?v=9704384460ab";
import {enter} from "./motion.js?v=9704384460ab";
import {describeTrail, sameTrail, scrollMemo, flushScrollMemos} from "./trail.js?v=9704384460ab";
import {byId} from "./uni-dom.js?v=9704384460ab";
import {renderTierTag} from "./uni-ui.js?v=9704384460ab";
import {
  READING_PAGES,
  REFERENCE_PAGES,
  CATALOG_TITLES,
  REVIEW_KINDS,
  ownedPage,
  pageTitle as routePageTitle,
  parseRouteKind,
  parseRouteHash,
} from "./uni-routes.js?v=9704384460ab";
import {uniStore} from "./uni-store.js?v=9704384460ab";
import {CatalogListController, allowedRowIndices} from "./uni-catalog-list.js?v=9704384460ab";
import {DetailPaneController} from "./uni-detail-pane.js?v=9704384460ab";

export {READING_PAGES, REFERENCE_PAGES, CATALOG_TITLES, ownedPage};

let kind = "index";
let rootManifest = null;
let initialized = false;
let listTicket = 0;
let paintedPage = null;
let readingController = null;

let sourceBooks = null;
let sourceBookIndex = null;
let paintManualPanel = null;

let reviews = null;
let reviewsLoading = null;
let reviewTarget = null;
let classTiersRepaint = null;
let encounterView = null;
const rememberedRoutes = new Map();

export const currentKind = () => kind;

const searchEl = () => byId("search");
const listEl = () => byId("list");
const detailEl = () => byId("detail");
const manualEl = () => byId("manual");
const preferredLang = () => uniStore.getState().lang;
const pageTitle = (page = kind, lang = preferredLang()) => routePageTitle(page, lang);
const routeKind = () => parseRouteKind(location.pathname);
const routeHash = () => parseRouteHash(location.hash);

export function scopeContext() {
  return uniStore.getScopeContext(sourceBookIndex);
}

export function searchScopeSettings() {
  return uniStore.getSearchScopeSettings();
}

function ensureSourceBooks(m) {
  if (sourceBooks) return sourceBooks;
  sourceBooks = Object.values(m.sources || {});
  sourceBookIndex = new Map();
  for (const b of sourceBooks) {
    sourceBookIndex.set(b.code.toLowerCase(), b);
    for (const al of b.aliasedFrom || []) {
      sourceBookIndex.set(String(al).toLowerCase(), b);
    }
  }
  return sourceBooks;
}

export async function boardSources() {
  const m = rootManifest || (await getManifest());
  ensureSourceBooks(m);
  return sourceBookIndex;
}

export async function boardGroups(page) {
  const m = rootManifest || (await getManifest());
  const pInfo = m.pages?.[page];
  if (!pInfo) return new Map();
  const cat = await loadShard(pInfo.catalog, 8);
  const out = new Map();
  for (const r of cat?.rows || []) {
    out.set(r.id, r.g || "");
    if (r.h) out.set(r.h.toLowerCase(), r.g || "");
  }
  return out;
}

const reviewsWanted = () => uniStore.getState().reviewsOn;
const hasReviews = () => (REVIEW_KINDS.has(kind) || kind === "classes") && reviewsWanted();
const reviewTierOfRow = r => {
  if (!reviews) return null;
  return reviews.tierOf(r.id) ?? reviews.tierOf(`${kind}|${r.h}`) ?? null;
};
const showTiers = () => REVIEW_KINDS.has(kind) && reviewsWanted() && !!reviews?.kindHasTiers(kind);

const encounterOpen = () =>
  kind === "bestiary" &&
  !!rootManifest?.tools?.rules &&
  (new URL(location.href).searchParams.has("encounter") || /,encounterbuilder:true/i.test(location.hash));

function endEncounter() {
  encounterView = null;
  byId("encounter-workspace")?.remove();
  document.body.classList.remove("enc-open");
}

function toggleEncounter(on, addEntry) {
  const u = new URL(location.href);
  u.hash = u.hash.replace(/,encounterbuilder:true/i, "");
  if (on) u.searchParams.set("encounter", "1");
  else u.searchParams.delete("encounter");
  history.pushState({theme: document.documentElement.dataset.uniTheme}, "", u);
  restoreRoute().then(() => {
    if (addEntry) encounterView?.add(addEntry);
  });
}

async function mountEncounter(ticket) {
  endEncounter();
  const {mountCatalogEncounter} = await import("./encounter.js?v=9704384460ab");
  if (ticket !== listTicket) return;
  const view = await mountCatalogEncounter({
    ticket,
    getTicket: () => listTicket,
    catalog: list.catalog,
    manifest: rootManifest,
    getLang: preferredLang,
    getVisibleIndices: () => list.visible,
    detailParent: detailEl().parentElement,
    onClose: () => toggleEncounter(false),
  });
  if (ticket === listTicket) encounterView = view;
}

function showError(err) {
  const msg = "资料读取失败：" + (err?.message || err);
  if (READING_PAGES.has(kind)) {
    const r = byId("reading");
    if (r && !r.childElementCount) r.textContent = msg;
  } else {
    byId("count").textContent = msg;
  }
}

function paintReview(target = null) {
  reviewTarget = target;
  reviews?.show(target, hasReviews());
}

function reviewTag(key, legacyKey = null) {
  const tier = reviews?.tierOf(key) ?? (legacyKey ? reviews?.tierOf(legacyKey) : null);
  if (tier == null) return null;
  return renderTierTag(tier, reviews?.tierNames || []);
}

const filters = new CatalogFilters(() => changeView());
filters.tierOf = () => (showTiers() ? reviewTierOfRow : null);

function saveScrollPosition() {
  if (!initialized) return;
  flushScrollMemos();
  history.replaceState(
    {
      ...history.state,
      listTop: listEl().scrollTop,
      detailTop: detailEl().parentElement.scrollTop,
    },
    ""
  );
}
const saveScrollPositionSoon = scrollMemo(saveScrollPosition);

function buildStateUrl(idHash) {
  const url = new URL(location.href);
  uniStore.writeScopeParams(url, sourceBookIndex);

  const q = searchEl().value.trim();
  if (q) url.searchParams.set("q", q);
  else url.searchParams.delete("q");

  const fJson = JSON.stringify(filters.state) === JSON.stringify(defaultFilters()) ? "" : JSON.stringify(filters.state);
  if (fJson) url.searchParams.set("filters", fJson);
  else url.searchParams.delete("filters");

  url.hash = idHash ? encodeURIComponent(idHash) : "";
  return url;
}

const list = new CatalogListController({
  filters,
  getKind: () => kind,
  getManifest: () => rootManifest,
  getScopeContext: scopeContext,
  getLang: preferredLang,
  getStoreState: () => uniStore.getState(),
  buildStateUrl,
  isEncounterOpen: encounterOpen,
  onEncounterAdjust: (id, delta) => encounterView?.adjust(id, delta),
  showTiers,
  reviewTierOfRow,
  getTierNames: () => reviews?.tierNames || [],
  onNavigateItem: id => navigateToItem(id),
  onFilterChanged: () => changeView(),
  onScrollMemo: () => saveScrollPositionSoon(),
  getSelectedId: () => detail.selectedId,
});

const detail = new DetailPaneController({
  getKind: () => kind,
  getManifest: () => rootManifest,
  getLang: preferredLang,
  getScopeContext: scopeContext,
  showZhAlts: () => uniStore.getState().zhAltsOn,
  getList: () => list,
  buildStateUrl,
  canLeaveReview: () => reviews?.canLeave(),
  paintReview,
  saveScrollPosition,
  toggleEncounter,
  getPaintedPage: () => paintedPage,
  onError: showError,
  onClearFilters: () => {
    searchEl().value = "";
    const {sort, desc} = filters.state;
    filters.state = {...defaultFilters(), sort, desc};
    changeView();
  },
});

export async function entryVisible(page, idOrHash) {
  const cleanPage = String(page || "").replace(/\.html$/, "");
  if (!cleanPage || !rootManifest) return true;
  if (cleanPage === "classes") {
    const {classVisible} = await import("./class-page.js?v=9704384460ab");
    return classVisible({manifest: rootManifest, ...scopeContext()}, idOrHash);
  }
  if (!Object.hasOwn(CATALOG_TITLES, cleanPage)) return true;
  const cat = cleanPage === kind && list.catalog ? list.catalog : await loadShard(rootManifest.pages[cleanPage]?.catalog, 8);
  if (!cat) return true;
  const allowed = allowedRowIndices(cat, cleanPage, scopeContext(), rootManifest.sources, r => !r.hidden);
  const keyLow = String(idOrHash || "").toLowerCase();
  return allowed.some(i => {
    const r = cat.rows[i];
    return r.id === idOrHash || r.id.toLowerCase() === keyLow || r.h === keyLow;
  });
}

function refreshTierFilter() {
  paintTierFilter({
    show: showTiers(),
    filters,
    tierNames: reviews?.tierNames || [],
    lang: preferredLang(),
    onChange: () => changeView(),
  });
}
document.addEventListener("catalog-controls", refreshTierFilter);
document.addEventListener("uni-reviews", () => {
  if (kind === "classes") {
    classTiersRepaint?.();
    return;
  }
  if (!REVIEW_KINDS.has(kind) || !list.catalog || !initialized) return;
  if (filters.state.tiers?.length || filters.state.sort === "tier") {
    list.filterAndLayout();
    list.renderRows(true);
  } else {
    refreshTierFilter();
    list.renderRows(true);
  }
});

async function previewData(target) {
  const key = target.id || (target.hash ? decodeURIComponent(target.hash) : "");
  if (!key) return null;
  const pageHint = (target.page || kind || "").replace(/\.html$/, "");

  if (
    pageHint === "classes" ||
    key.startsWith("class:") ||
    key.startsWith("subclass:") ||
    key.startsWith("class-feature:") ||
    key.startsWith("subclass-feature:")
  ) {
    const {classPreview} = await import("./class-page.js?v=9704384460ab");
    return classPreview({manifest: rootManifest, lang: preferredLang()}, key);
  }

  const loaded = await loadEntityById(key, pageHint);
  if (!loaded || loaded.page === "book" || loaded.page === "adventure") return null;
  const outside = !(await entryVisible(loaded.page, loaded.id));
  return {entity: loaded.entity, page: loaded.page, outside, scopeState: scopeContext()};
}

function restoreControlsFromUrl({silent = true} = {}) {
  const url = new URL(location.href);
  ensureSourceBooks(rootManifest);
  const {params: p} = uniStore.hydrateFromUrl(url, history.state, {persist: true, silent, sourceBooks});
  detail.hydrateFromUrl(url, history.state);

  searchEl().value = p.get("q") || "";
  try {
    filters.state = Object.assign(defaultFilters(), JSON.parse(p.get("filters") || "{}"));
    if (!Array.isArray(filters.state.rules)) filters.state.rules = [];
  } catch {
    filters.state = defaultFilters();
  }
}

function showManualPanel() {
  const el = manualEl();
  const st = uniStore.getState();
  el.hidden = st.mode !== "manual";
  if (el.hidden) {
    el.open = false;
    return;
  }
  ensureSourceBooks(rootManifest);
  if (!st.manualSources) uniStore.startManualPreset(st.appliedMode, sourceBooks);
  const updated = uniStore.getState();
  byId("manual-loading").hidden = true;
  byId("manual-controls").disabled = false;
  byId("manual-legacy-note").hidden = !!updated.manualPreset || !!updated.manualSources?.size;
  paintManualPanel?.(sourceBooks, updated.manualSources, updated.excludedSources);
}

// -------------------- Route Lifecycle --------------------
function setKind(next) {
  if (kind === next && (READING_PAGES.has(next) || list.catalog)) return;
  endEncounter();
  readingController?.abort();

  const isReading = READING_PAGES.has(next);
  document.querySelector("main").hidden = isReading;
  byId("reading").hidden = !isReading;
  byId("reading").replaceChildren();

  ++listTicket;
  kind = next;
  list.reset();
  detail.reset();
  classTiersRepaint = null;
  paintReview(null);

  document.body.classList.toggle("reference-page", Object.hasOwn(REFERENCE_PAGES, next));
  document.body.dataset.page = next;
  document.body.dataset.ready = "false";
  document.title = `${pageTitle(next)} · 5e全书`;
  document.querySelector(".catalog")?.setAttribute("aria-label", `${pageTitle(next)}目录`);
  const isRaces = next === "races";
  byId("family-sort").hidden = !isRaces;
  if (byId("list-sort")) byId("list-sort").hidden = isRaces;
  document.dispatchEvent(new Event("catalog-controls"));
}

function markReady() {
  initialized = true;
  document.body.dataset.ready = "true";
  if (hasReviews() && !reviewsLoading) {
    reviewsLoading = import("./reviews.js?v=9704384460ab")
      .then(mod => {
        reviews = mod;
        reviews.show(reviewTarget, hasReviews());
      })
      .catch(() => {});
  }
  if (paintedPage && paintedPage !== kind) {
    enter(READING_PAGES.has(kind) ? byId("reading") : document.querySelector("main"), {y: 14, ms: 360});
  }
  if (READING_PAGES.has(kind) && !["classes", "book", "adventure", "quickreference"].includes(kind)) {
    describeTrail(kind, pageTitle(kind));
  }
  paintedPage = kind;
}

async function restoreRoute() {
  const nextKind = routeKind();
  setKind(nextKind);
  const ticket = ++listTicket;
  const savedState = history.state || {};

  try {
    restoreControlsFromUrl({silent: true});
    document.title = `${pageTitle(kind)} · 5e全书`;
    document.dispatchEvent(new Event("catalog-controls"));

    if (READING_PAGES.has(kind)) {
      readingController?.abort();
      readingController = new AbortController();
      const signal = readingController.signal;
      const readingMod = await import("./reading.js?v=9704384460ab");
      if (signal.aborted || ticket !== listTicket) return;
      await readingMod.show({
        kind,
        root: byId("reading"),
        manifest: rootManifest,
        previewData,
        sourceAbbreviation: k => rootManifest.sources?.[k]?.abv || k,
        ...scopeContext(),
        signal,
        paintReview,
        canLeaveReview: () => reviews?.canLeave() !== false,
        reviewTag,
        onReviewTiers: fn => {
          classTiersRepaint = fn;
        },
        reviewTierOf: (key, legacyKey) => reviews?.tierOf(key) ?? (legacyKey ? reviews?.tierOf(legacyKey) : null) ?? null,
        tierNames: () => reviews?.tierNames || [],
        reviewsOn: reviewsWanted(),
      });
      if (!signal.aborted && ticket === listTicket) {
        showManualPanel();
        markReady();
        document.dispatchEvent(new Event("catalog-controls"));
      }
      return;
    }

    const catMeta = rootManifest.pages?.[kind];
    if (!catMeta) throw new Error(`未找到 ${kind} 目录`);
    const [loadedCat] = await Promise.all([
      loadShard(catMeta.catalog, 12),
      kind === "spells" ? ensureClassesLookup().catch(() => null) : Promise.resolve(null),
    ]);
    if (ticket !== listTicket) return;

    list.setCatalog(loadedCat);
    filters.configure(kind, loadedCat, rootManifest.sources, preferredLang());
    if (kind === "races") {
      byId("family-sort").replaceChildren(
        ...Object.entries(filters.sortNames).map(([k, lbl]) => {
          const b = document.createElement("button");
          b.type = "button";
          b.dataset.sort = k;
          b.textContent = lbl;
          b.onclick = () => filters.sortBy(k, k !== "catalog" && k === filters.state.sort && !filters.state.desc);
          return b;
        })
      );
    }

    list.setPendingFamilyReveal(kind === "races" ? routeHash() : null);
    showManualPanel();
    list.filterAndLayout();
    listEl().scrollTop = savedState.listTop ?? 0;
    list.renderRows(true);

    if (savedState.preferences == null) {
      history.replaceState({...savedState, preferences: buildStateUrl("").search}, "");
    }

    if (encounterOpen()) {
      await mountEncounter(ticket);
      if (ticket === listTicket) markReady();
      return;
    }
    endEncounter();

    const hashKey = routeHash();
    detail.selectionPinned = savedState.selectionPinned ?? !!hashKey;
    const firstRow = !hashKey ? list.firstVisibleRow() : null;
    if (firstRow) {
      history.replaceState({...history.state, selectionPinned: detail.selectionPinned}, "", buildStateUrl(firstRow.id));
    }

    const opening = detail.openCard(hashKey, {
      reveal: savedState.listTop == null,
      scroll: savedState.detailTop || 0,
    });
    markReady();
    await opening;
  } catch (err) {
    if (ticket === listTicket) showError(err);
  }
}

async function changeView({replace = false} = {}) {
  if (!initialized) return;
  if (reviews?.canLeave() === false) {
    restoreControlsFromUrl({silent: false});
    return;
  }
  document.title = `${pageTitle(kind)} · 5e全书`;
  if (READING_PAGES.has(kind)) {
    const u = new URL(location.href);
    uniStore.writeScopeParams(u, sourceBookIndex);
    history.pushState(sameTrail(), "", u);
    await restoreRoute();
    return;
  }

  list.setPendingFamilyReveal(null);
  saveScrollPosition();
  const prevRef = detail.currentRef;
  filters.configure(kind, list.catalog, rootManifest.sources, preferredLang());
  showManualPanel();
  list.filterAndLayout();

  const keepSelected = detail.selectionPinned && prevRef;
  const firstRow = list.firstVisibleRow();
  const targetId = keepSelected ? prevRef.id : firstRow ? firstRow.id : "";

  history[replace ? "replaceState" : "pushState"](
    {
      ...sameTrail(),
      detailTop: 0,
      selectionPinned: detail.selectionPinned,
      theme: document.documentElement.dataset.uniTheme,
    },
    "",
    buildStateUrl(targetId)
  );
  listEl().scrollTop = 0;
  list.renderRows(true);

  if (encounterOpen()) {
    if (!encounterView) await mountEncounter(listTicket);
    return;
  }
  detail.resetCardLang();
  await detail.openCard(keepSelected ? prevRef.id : "", {reveal: true, keepPresentation: false});
}

function navigateToItem(idOrHash) {
  if (encounterOpen()) {
    encounterView?.adjust(idOrHash, 1);
    return;
  }
  if (idOrHash !== detail.currentRef?.id && reviews?.canLeave() === false) return;
  saveScrollPosition();
  detail.prepareNavigate();
  const u = buildStateUrl(idOrHash);
  for (const k of ["tab", "cr", "spell", "classLevel", "prof"]) u.searchParams.delete(k);
  history.pushState({selectionPinned: detail.selectionPinned, theme: document.documentElement.dataset.uniTheme}, "", u);
  detail.openCard(idOrHash, {reveal: true});
}

let followTicket = 0;

export async function followPage(next, url = null) {
  if (reviews?.canLeave() === false) return;
  saveScrollPosition();
  rememberedRoutes.set(kind, {url: location.href, state: history.state});

  let state = {};
  const storeState = uniStore.getState();
  if (!url && rememberedRoutes.has(next)) {
    const saved = rememberedRoutes.get(next);
    url = new URL(saved.url);
    state = {...saved.state};
    delete state.preferences;
    url.searchParams.set("mode", storeState.mode);
    url.searchParams.set("ed", storeState.edition);
    if (storeState.lang === "en") url.searchParams.set("lang", "en");
    else url.searchParams.delete("lang");
  }
  url ||= new URL(`${next}.html`, location.href);
  delete state.uniTrailFollow;
  if (!url.searchParams.has("mode") || url.searchParams.get("mode") === storeState.mode) {
    uniStore.writeManualParams(url, sourceBookIndex);
  }
  const entry = {...state, theme: document.documentElement.dataset.uniTheme};
  const ticket = ++followTicket;
  const from = location.href;
  history.pushState(entry, "", url);
  // If browser history throttling dropped this pushState, retry every 400ms until accepted or superseded.
  for (const deadline = performance.now() + 15000; location.href !== url.href; ) {
    await new Promise(resolve => setTimeout(resolve, 400));
    if (ticket !== followTicket || location.href !== from || performance.now() > deadline) return;
    history.pushState(entry, "", url);
  }
  await restoreRoute();
}

export async function startRouter() {
  rootManifest = await getManifest();
  ensureSourceBooks(rootManifest);

  uniStore.subscribe(["mode", "edition", "lang", "manual"], (st, keys, meta) => {
    if (meta?.source !== "user") return;
    if (keys.includes("mode")) {
      if (st.mode === "manual" && (!st.manualSources || st.seededManual)) {
        uniStore.startManualPreset(meta.prevMode || "rec", sourceBooks);
      }
      showManualPanel();
      changeView();
    } else if (keys.includes("lang")) {
      detail.resetCardLang();
      changeView();
    } else if (keys.includes("edition")) {
      changeView();
    } else if (keys.includes("manual")) {
      showManualPanel();
      changeView();
    }
  });

  uniStore.subscribe(["plain"], () => {
    if (initialized && kind === "index") restoreRoute();
  });

  uniStore.subscribe(["zhAltsOn"], () => {
    if (!initialized) return;
    if (!READING_PAGES.has(kind) && detail.currentRef) {
      detail.paintPresentation().catch(showError);
    }
  });

  uniStore.subscribe(["reviewsOn"], st => {
    if (!initialized) return;
    if (kind === "board" || kind === "classes") {
      restoreRoute();
      return;
    }
    if (REVIEW_KINDS.has(kind)) {
      if (st.reviewsOn && !reviewsLoading) {
        reviewsLoading = import("./reviews.js?v=9704384460ab")
          .then(mod => {
            reviews = mod;
            reviews.show(reviewTarget, hasReviews());
            refreshTierFilter();
            if (list.catalog) list.renderRows(true);
          })
          .catch(() => {});
      } else {
        paintReview(reviewTarget);
        refreshTierFilter();
        if (list.catalog) list.renderRows(true);
      }
    }
  });

  let editingQuery = false;
  searchEl().oninput = () => {
    if (!editingQuery) {
      saveScrollPosition();
      history.pushState({...sameTrail(), theme: document.documentElement.dataset.uniTheme}, "", buildStateUrl(detail.currentRef?.id || ""));
      editingQuery = true;
    }
    changeView({replace: true});
  };
  searchEl().onkeydown = e => {
    if (e.key === "Enter") editingQuery = false;
  };
  searchEl().onblur = () => {
    editingQuery = false;
  };

  paintManualPanel = manualPanel(
    manualEl(),
    change => uniStore.updateManualSources(change, sourceBookIndex),
    preset => uniStore.applyManualPreset(preset, sourceBooks, sourceBookIndex)
  );

  list.bindDomEvents();
  detailEl().parentElement.addEventListener("scroll", saveScrollPositionSoon, {passive: true});
  window.addEventListener("pagehide", saveScrollPosition);
  history.scrollRestoration = "manual";
  window.addEventListener("popstate", () => {
    editingQuery = false;
    if (reviews?.allowPopstate() !== false) restoreRoute();
  });

  // Same-page hash link delegation
  document.addEventListener("click", e => {
    if (!initialized || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target instanceof Element ? e.target.closest("a[href]") : null;
    if (!a || a.target === "_blank") return;
    const u = new URL(a.href, location.href);
    if (u.origin !== location.origin || u.pathname !== location.pathname || !u.hash) return;
    if (READING_PAGES.has(kind)) {
      e.preventDefault();
      followPage(kind, u).catch(showError);
      return;
    }
    e.preventDefault();
    const idTarget = a.dataset.id || decodeURIComponent(u.hash.slice(1)).split(",")[0];
    navigateToItem(idTarget);
  });

  attachInteractions(previewData);
  await restoreRoute();
}
