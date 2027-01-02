// @ts-check
// Unified SPA Route Coordinator (`5etools-uni`)
// Orchestrates `uniStore`, `CatalogListController`, `DetailPaneController`,
// `reading.js` reading/tool pages, `encounter.js` lazy adapter, and owner reviews.

import {mountCatalogBruteSearch} from "./brute-search.js?v=2e41ee97c5a0";
import {getManifest, ensureClassesLookup, loadShard, loadEntityById, siteDataUrl} from "./data-client.js?v=2e41ee97c5a0";
import {manualPanel} from "./manual-sources.js?v=2e41ee97c5a0";
import {CatalogFilters, defaultFilters, isMechanicsFilterKey, paintTierFilter, parseCatalogFilterState} from "./item-filters.js?v=2e41ee97c5a0";
import {attachBacklinkTriggers} from "./backlinks-trigger.js?v=2e41ee97c5a0";
import {attachInteractions} from "./item-interactions.js?v=2e41ee97c5a0";
import {enter} from "./kit/motion.js?v=2e41ee97c5a0";
import {describeTrail, sameTrail, scrollMemo, flushScrollMemos} from "./trail.js?v=2e41ee97c5a0";
import {byId, captureScroll, paneScrollTop} from "./kit/uni-dom.js?v=2e41ee97c5a0";
import {renderTierTag} from "./uni-source.js?v=2e41ee97c5a0";
import {
  READING_PAGES, CATALOG_TITLES, REVIEW_KINDS, DETAIL_ROUTE_PARAM_KEYS,
  pageTitle as routePageTitle, parseEntityId, parseRouteKind, parseRouteHash, parseCatalogRouteHash,
  formatCatalogRouteHash, parseRouteState, resolveOwnedRouteKind, isClassDomainEntityId,
  defaultBacklinksFilters, writeBacklinksFilterParams,
} from "./uni-routes.js?v=2e41ee97c5a0";
import {uniStore} from "./uni-store.js?v=2e41ee97c5a0";
import {CatalogListController, allowedRowIndices} from "./uni-catalog-list.js?v=2e41ee97c5a0";
import {DetailPaneController} from "./uni-detail-pane.js?v=2e41ee97c5a0";
import {isCatalogEncounterOpen, mountCatalogEncounter, unmountCatalogEncounter} from "./encounter.js?v=2e41ee97c5a0";

/** @typedef {import("../types/uni.js").ManifestData} ManifestData */
/** @typedef {import("../types/uni.js").SourceBookMeta} SourceBookMeta */
/** @typedef {import("../types/uni.js").CatalogData} CatalogData */
/** @typedef {import("../types/uni.js").CatalogRow} CatalogRow */
/** @typedef {import("../types/uni.js").ReviewMountPayload} ReviewMountPayload */
/** @typedef {import("../types/uni.js").EncounterViewHandle} EncounterViewHandle */
/** @typedef {import("../types/uni.js").EncounterItemScale} EncounterItemScale */
/** @typedef {import("../types/uni.js").UniLang} UniLang */

let kind = "index";
let rootManifest = /** @type {ManifestData | null} */ (null);
let initialized = false;
let listTicket = 0;
let paintedPage = /** @type {string | null} */ (null);
let readingController = /** @type {AbortController | null} */ (null);

let sourceBooks = /** @type {SourceBookMeta[] | null} */ (null);
let sourceBookIndex = /** @type {Map<string, SourceBookMeta> | null} */ (null);
let paintManualPanel =
  /** @type {((books: SourceBookMeta[] | null, manual: Set<string> | null | undefined, excluded: Set<string> | null | undefined) => void) | null} */ (null);

let reviews = /** @type {typeof import("./reviews.js?v=2e41ee97c5a0") | null} */ (null);
let reviewsLoading = /** @type {Promise<void> | null} */ (null);
let reviewTarget = /** @type {ReviewMountPayload | null} */ (null);
let classTiersRepaint = /** @type {(() => void) | null} */ (null);
let encounterView = /** @type {EncounterViewHandle | null} */ (null);
let listBrute = /** @type {import("./brute-search.js?v=2e41ee97c5a0").CatalogBruteHandle | null} */ (null);
const rememberedRoutes = /** @type {Map<string, {url: string, state: Record<string, unknown> | null}>} */ (new Map());

export const currentKind = () => kind;

const searchEl = () => /** @type {HTMLInputElement} */ (byId("search"));
const listEl = () => /** @type {HTMLElement} */ (byId("list"));
const detailEl = () => /** @type {HTMLElement} */ (byId("detail"));
const manualEl = () => /** @type {HTMLDetailsElement} */ (byId("manual"));
const setHidden = (/** @type {string} */ id, /** @type {boolean} */ hide) => {
  const n = byId(id);
  if (n) n.hidden = hide;
};
const preferredLang = () => uniStore.getState().lang;
const pageTitle = (/** @type {string} */ page = kind, /** @type {UniLang} */ lang = preferredLang()) => routePageTitle(page, lang);
const routeKind = () => parseRouteKind(location.pathname);
const routeHash = () => parseRouteHash(location.hash);
export const scopeContext = () => uniStore.getScopeContext(sourceBookIndex);
export const searchScopeSettings = () => uniStore.getSearchScopeSettings();

function ensureSourceBooks(/** @type {ManifestData} */ m) {
  if (sourceBooks) return sourceBooks;
  sourceBooks = Object.values(m.sources || {});
  sourceBookIndex = new Map();
  for (const b of sourceBooks) {
    sourceBookIndex.set(b.code.toLowerCase(), b);
    for (const al of b.aliasedFrom || []) sourceBookIndex.set(String(al).toLowerCase(), b);
  }
  return sourceBooks;
}
export async function boardSources() {
  const m = rootManifest || (await getManifest());
  ensureSourceBooks(m);
  return sourceBookIndex || /** @type {Map<string, SourceBookMeta>} */ (new Map());
}
export async function boardGroups(/** @type {string} */ page) {
  const m = rootManifest || (await getManifest());
  const pInfo = m.pages?.[page];
  const out = /** @type {Map<string, string>} */ (new Map());
  if (!pInfo) return out;
  const cat = /** @type {CatalogData | null} */ (await loadShard(pInfo.catalog));
  for (const r of cat?.rows || []) {
    out.set(r.id, r.g || "");
    if (r.h) out.set(r.h.toLowerCase(), r.g || "");
  }
  return out;
}

const reviewsWanted = () => uniStore.getState().reviewsOn;
const hasReviews = () => (REVIEW_KINDS.has(kind) || kind === "classes") && reviewsWanted();
const reviewTierOfRow = (/** @type {CatalogRow} */ r) =>
  reviews ? reviews.tierOf(r.id) ?? reviews.tierOf(`${kind}|${r.h}`) ?? null : null;
const showTiers = () => REVIEW_KINDS.has(kind) && reviewsWanted() && !!reviews?.kindHasTiers(kind);

const encounterOpen = () => isCatalogEncounterOpen(kind, rootManifest);

function endEncounter() {
  encounterView = null;
  unmountCatalogEncounter();
}

function toggleEncounter(
  /** @type {boolean} */ on,
  /** @type {{h: string, scale?: EncounterItemScale | null, customHashId: string | null} | undefined} */ addEntry = undefined
) {
  saveScrollPosition();
  const listTop = history.state?.listTop ?? 0;
  const u = new URL(location.href);
  const parsedHash = parseCatalogRouteHash(u.hash);
  u.hash = parsedHash.entityId ? encodeURIComponent(parsedHash.entityId) : "";
  if (on) u.searchParams.set("encounter", "1");
  else u.searchParams.delete("encounter");
  history.pushState({listTop, selectionPinned: detail.selectionPinned, theme: uniStore.getState().theme}, "", u);
  restoreRoute().then(() => addEntry && encounterView?.add(addEntry));
}

async function mountEncounter(/** @type {number} */ ticket) {
  endEncounter();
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

function showError(/** @type {unknown} */ err) {
  const msg = "资料读取失败：" + (err instanceof Error ? err.message : String(err));
  if (READING_PAGES.has(kind)) {
    const r = byId("reading");
    if (r && !r.childElementCount) r.textContent = msg;
  } else {
    const c = byId("count");
    if (c) c.textContent = msg;
  }
}

function paintReview(/** @type {ReviewMountPayload | null} */ target = null) {
  reviewTarget = target;
  reviews?.show(target, hasReviews());
}

function reviewTag(/** @type {string} */ key, /** @type {string | null} */ legacyKey = null) {
  const tier = reviews?.tierOf(key) ?? (legacyKey ? reviews?.tierOf(legacyKey) : null);
  return tier == null ? null : renderTierTag(tier, reviews?.tierNames || []);
}

const filters = new CatalogFilters(() => changeView());
filters.tierOf = () => (showTiers() ? reviewTierOfRow : null);

function saveScrollPosition() {
  if (!initialized) return;
  flushScrollMemos();
  const listTop = paneScrollTop(listEl(), history.state?.listTop);
  const detailTop = paneScrollTop(detailEl().parentElement, history.state?.detailTop);
  history.replaceState({...history.state, listTop, detailTop}, "");
}
const saveScrollPositionSoon = scrollMemo(saveScrollPosition);

function buildStateUrl(/** @type {string} */ idHash, /** @type {string} */ sec = "") {
  const url = new URL(location.href);
  uniStore.writeScopeParams(url, sourceBookIndex);

  const q = searchEl().value.trim();
  if (q) url.searchParams.set("q", q);
  else url.searchParams.delete("q");

  const serializedState = uniStore.getState().mechanicsOn
    ? filters.state
    : {...filters.state, rules: (filters.state.rules || []).filter(r => !isMechanicsFilterKey(r.key))};
  const fJson = JSON.stringify(serializedState) === JSON.stringify(defaultFilters()) ? "" : JSON.stringify(serializedState);
  if (fJson) url.searchParams.set("filters", fJson);
  else url.searchParams.delete("filters");

  url.hash = idHash ? formatCatalogRouteHash({entityId: idHash, sec}) : "";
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
  showMechanics: () => uniStore.getState().mechanicsOn,
  getMechanicsDefault: () => uniStore.getState().mechanicsDefault,
  getList: () => list,
  buildStateUrl,
  canLeaveReview: () => reviews?.canLeave() !== false,
  paintReview,
  saveScrollPosition,
  toggleEncounter,
  getPaintedPage: () => paintedPage,
  onError: showError,
  onClearFilters: () => {
    searchEl().value = "";
    listBrute?.reset({close: false});
    const {sort, desc} = filters.state;
    filters.state = {...defaultFilters(), sort, desc};
    changeView();
  },
});

export async function entryVisible(/** @type {string} */ page, /** @type {string} */ idOrHash) {
  const cleanPage = String(page || "").replace(/\.html$/, "");
  if (!cleanPage || !rootManifest) return true;
  if (cleanPage === "classes") {
    const {classVisible} = await import("./class-page.js?v=2e41ee97c5a0");
    return classVisible({manifest: rootManifest, ...scopeContext()}, idOrHash);
  }
  if (!Object.hasOwn(CATALOG_TITLES, cleanPage)) return true;
  const pageCatalog = rootManifest.pages?.[cleanPage]?.catalog;
  const cat = cleanPage === kind && list.catalog ? list.catalog : pageCatalog ? /** @type {CatalogData | null} */ (await loadShard(pageCatalog)) : null;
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

async function previewData(/** @type {{id?: string, hash?: string, page?: string}} */ target) {
  const key = target.id || (target.hash ? parseRouteHash(target.hash) : "");
  if (!key) return null;
  const pageHint = (target.page || kind || "").replace(/\.html$/, "");
  if (pageHint === "book" || pageHint === "adventure" || parseEntityId(key)?.kind === "prose") return null;

  if (pageHint === "classes" || isClassDomainEntityId(key)) {
    const {classPreview} = await import("./class-page.js?v=2e41ee97c5a0");
    return classPreview({manifest: rootManifest, ...scopeContext()}, key);
  }

  const loaded = await loadEntityById(key, pageHint);
  if (!loaded || loaded.page === "book" || loaded.page === "adventure") return null;
  const outside = !(await entryVisible(loaded.page, loaded.id));
  return {entity: loaded.entity, page: loaded.page, outside, scopeState: scopeContext()};
}

function restoreControlsFromUrl({silent = true} = {}) {
  const route = parseRouteState(location.href);
  if (rootManifest) ensureSourceBooks(rootManifest);
  const {params: p} = uniStore.hydrateFromUrl(route.url, history.state, {persist: true, silent, sourceBooks});
  detail.hydrateFromUrl(route.url, history.state);

  searchEl().value = p.get("q") || "";
  filters.state = parseCatalogFilterState(p.get("filters"));
  return route;
}

function showManualPanel() {
  const el = manualEl();
  const st = uniStore.getState();
  el.hidden = st.mode !== "manual";
  if (el.hidden) {
    el.open = false;
    return;
  }
  if (rootManifest) ensureSourceBooks(rootManifest);
  if (!st.manualSources) uniStore.startManualPreset(st.appliedMode, sourceBooks ?? undefined);
  const updated = uniStore.getState();
  setHidden("manual-loading", true);
  const manualControls = /** @type {HTMLFieldSetElement | null} */ (byId("manual-controls"));
  if (manualControls) manualControls.disabled = false;
  setHidden("manual-legacy-note", !!updated.manualPreset || !!updated.manualSources?.size);
  paintManualPanel?.(sourceBooks, updated.manualSources, updated.excludedSources);
}

// -------------------- Route Lifecycle --------------------
function setKind(/** @type {string} */ next) {
  if (kind === next && (READING_PAGES.has(next) || list.catalog)) return;
  endEncounter();
  readingController?.abort();

  const isReading = READING_PAGES.has(next);
  const mainEl = /** @type {HTMLElement | null} */ (document.querySelector("main"));
  if (mainEl) mainEl.hidden = isReading;
  const readingEl = byId("reading");
  if (readingEl) {
    readingEl.hidden = !isReading;
    readingEl.replaceChildren();
  }

  ++listTicket;
  listBrute?.reset({close: true});
  kind = next;
  list.reset();
  detail.reset();
  classTiersRepaint = null;
  paintReview(null);

  document.body.dataset.page = next;
  document.body.dataset.ready = "false";
  document.title = `${pageTitle(next)} · 5e全书`;
  document.querySelector(".catalog")?.setAttribute("aria-label", `${pageTitle(next)}目录`);
  const isRaces = next === "races";
  setHidden("family-sort", !isRaces);
  setHidden("list-sort", isRaces);
  document.dispatchEvent(new Event("catalog-controls"));
}

function markReady() {
  initialized = true;
  document.body.dataset.ready = "true";
  if (hasReviews() && !reviewsLoading) {
    reviewsLoading = import("./reviews.js?v=2e41ee97c5a0")
      .then(mod => {
        reviews = mod;
        reviews.show(reviewTarget, hasReviews());
      })
      .catch(() => {});
  }
  if (paintedPage && paintedPage !== kind) {
    enter(
      READING_PAGES.has(kind) ? byId("reading") : /** @type {HTMLElement | null} */ (document.querySelector("main")),
      {y: 14, ms: 360}
    );
  }
  if (READING_PAGES.has(kind) && !["classes", "book", "adventure", "quickreference", "backlinks"].includes(kind)) {
    describeTrail(kind, pageTitle(kind));
  }
  paintedPage = kind;
}

async function restoreRoute({preserveReadingRoot = false} = {}) {
  const nextKind = routeKind();
  const sameReadingPage = initialized && kind === nextKind && READING_PAGES.has(nextKind);
  const readingEl = /** @type {HTMLElement} */ (byId("reading"));
  const readingScroll = sameReadingPage ? captureScroll(readingEl, {includeRoot: preserveReadingRoot}) : null;
  // The page is rebuilt only after its data has loaded; the reader may scroll on in the meantime.
  const stopFollowing = readingScroll?.follow(readingEl);
  setKind(nextKind);
  const ticket = ++listTicket;
  const savedState = history.state || {};

  try {
    const route = restoreControlsFromUrl({silent: true});
    document.title = `${pageTitle(kind)} · 5e全书`;
    document.dispatchEvent(new Event("catalog-controls"));

    if (READING_PAGES.has(kind)) {
      readingController?.abort();
      readingController = new AbortController();
      const signal = readingController.signal;
      const readingMod = await import("./reading.js?v=2e41ee97c5a0");
      if (signal.aborted || ticket !== listTicket) return;
      await readingMod.show({
        kind,
        root: byId("reading"),
        manifest: rootManifest,
        route,
        previewData,
        sourceAbbreviation: (/** @type {string} */ k) => rootManifest?.sources?.[k]?.abv || k,
        ...scopeContext(),
        signal,
        paintReview,
        canLeaveReview: () => reviews?.canLeave() !== false,
        reviewTag,
        onReviewTiers: (/** @type {(() => void) | null} */ fn) => {
          classTiersRepaint = fn;
        },
        reviewTierOf: (/** @type {string} */ key, /** @type {string | null | undefined} */ legacyKey) =>
          reviews?.tierOf(key) ?? (legacyKey ? reviews?.tierOf(legacyKey) : null) ?? null,
        tierNames: () => reviews?.tierNames || [],
        reviewsOn: reviewsWanted(),
      });
      if (!signal.aborted && ticket === listTicket) {
        readingScroll?.restore();
        showManualPanel();
        markReady();
        document.dispatchEvent(new Event("catalog-controls"));
      }
      return;
    }

    const catMeta = rootManifest?.pages?.[kind];
    if (!catMeta) throw new Error(`未找到 ${kind} 目录`);
    const [loadedCat] = await Promise.all([
      /** @type {Promise<CatalogData>} */ (loadShard(catMeta.catalog)),
      kind === "spells" ? ensureClassesLookup().catch(() => null) : Promise.resolve(null),
    ]);
    if (ticket !== listTicket) return;

    list.setCatalog(loadedCat);
    filters.configure(kind, loadedCat, rootManifest?.sources, preferredLang(), {
      showMechanics: uniStore.getState().mechanicsOn,
      scopeCtx: scopeContext(),
    });
    if (kind === "races") {
      byId("family-sort")?.replaceChildren(
        ...Object.entries(filters.sortNames).map(([k, lbl]) => {
          const b = document.createElement("button");
          b.type = "button";
          b.dataset.sort = k;
          b.textContent = String(lbl);
          b.onclick = () => filters.sortBy(k, k !== "catalog" && k === filters.state.sort && !filters.state.desc);
          return b;
        })
      );
    }

    const hashKey = route.kind === "catalog" ? route.entityId : routeHash();
    list.setPendingFamilyReveal(kind === "races" ? hashKey : null);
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

    detail.selectionPinned = savedState.selectionPinned ?? !!hashKey;
    const pane = detail.applyInitialMobilePane(savedState, Boolean(hashKey));
    // A list that was hidden until now could not take its position above.
    if (savedState.listTop && listEl().scrollTop !== savedState.listTop) {
      listEl().scrollTop = savedState.listTop;
      list.renderRows(true);
    }
    const firstRow = !hashKey ? list.firstVisibleRow() : null;
    history.replaceState({...history.state, selectionPinned: detail.selectionPinned, mobilePane: pane}, "", firstRow ? buildStateUrl(firstRow.id) : location.href);

    const opening = detail.openCard(hashKey, {
      reveal: savedState.listTop == null,
      scroll: savedState.detailTop || 0,
      sec: route.kind === "catalog" ? route.sec : "",
    });
    markReady();
    await opening;
  } catch (err) {
    if (ticket === listTicket) showError(err);
  } finally {
    stopFollowing?.();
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
  filters.configure(kind, list.catalog, rootManifest?.sources, preferredLang(), {
    showMechanics: uniStore.getState().mechanicsOn,
    scopeCtx: scopeContext(),
  });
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
      theme: uniStore.getState().theme,
    },
    "",
    buildStateUrl(targetId)
  );
  listEl().scrollTop = 0;
  list.renderRows(true);

  if (encounterOpen()) {
    if (!encounterView) await mountEncounter(listTicket);
    else await encounterView.refreshLang?.();
    return;
  }
  detail.resetCardLang();
  await detail.openCard(keepSelected ? prevRef.id : "", {reveal: true, keepPresentation: false});
}

function navigateToItem(/** @type {string} */ idOrHash, /** @type {{reveal?: boolean; sec?: string}} */ {reveal = true, sec = ""} = {}) {
  if (encounterOpen()) {
    encounterView?.adjust(idOrHash, 1);
    return;
  }
  if (idOrHash !== detail.currentRef?.id && reviews?.canLeave() === false) return;
  saveScrollPosition();
  if (detail.isInMobileListPane()) history.replaceState({...history.state, mobilePane: "list"}, "");
  detail.prepareNavigate();
  const u = buildStateUrl(idOrHash, sec);
  for (const k of DETAIL_ROUTE_PARAM_KEYS) u.searchParams.delete(k);
  history.pushState({listTop: history.state?.listTop ?? 0, selectionPinned: detail.selectionPinned, mobilePane: "detail", theme: uniStore.getState().theme}, "", u);
  detail.syncMobilePane("detail");
  detail.openCard(idOrHash, {reveal, sec});
}

let followTicket = 0;

export async function followPage(/** @type {string} */ next, /** @type {URL | null} */ url = null) {
  if (reviews?.canLeave() === false) return;
  saveScrollPosition();
  rememberedRoutes.set(kind, {url: location.href, state: history.state});

  /** @type {Record<string, unknown>} */
  let state = {};
  const storeState = uniStore.getState();
  const saved = !url ? rememberedRoutes.get(next) : null;
  if (saved) {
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
  const entry = {...state, theme: uniStore.getState().theme};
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
        uniStore.startManualPreset(meta.prevMode || "rec", sourceBooks ?? undefined);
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
    if (initialized && kind === "index") restoreRoute({preserveReadingRoot: true});
  });

  uniStore.subscribe(["zhAltsOn", "cjkSpacing"], (_st, keys) => {
    if (!initialized) return;
    if (keys.includes("zhAltsOn") && !READING_PAGES.has(kind)) listBrute?.rerunIfActive();
    if (!READING_PAGES.has(kind) && detail.currentRef) {
      detail.paintPresentation().catch(showError);
    }
  });

  uniStore.subscribe(["mechanicsOn"], st => {
    if (!initialized) return;
    if (kind === "classes") {
      flushScrollMemos();
      restoreRoute();
      return;
    }
    if (READING_PAGES.has(kind)) return;
    const hadMechRule = !st.mechanicsOn && filters.state.rules.some(r => isMechanicsFilterKey(r.key));
    if (hadMechRule) filters.state.rules = filters.state.rules.filter(r => !isMechanicsFilterKey(r.key));
    filters.setShowMechanics(st.mechanicsOn);
    if (!st.mechanicsOn) detail.resetDisabledStructure();
    if (list.catalog) {
      if (hadMechRule) return void changeView({replace: true});
      list.filterAndLayout();
      list.renderRows(true);
    }
    if (detail.currentRef) detail.syncMechanicsSetting().catch(showError);
  });

  uniStore.subscribe(["mechanicsDefault"], st => {
    if (!initialized || !st.mechanicsOn) return;
    if (kind === "classes") return void (flushScrollMemos(), restoreRoute());
    if (!READING_PAGES.has(kind) && detail.currentRef) detail.toggleStructure(st.mechanicsDefault);
  });

  uniStore.subscribe(["reviewsOn"], st => {
    if (!initialized) return;
    if (kind === "board" || kind === "classes") {
      flushScrollMemos();
      restoreRoute({preserveReadingRoot: kind === "board"});
      return;
    }
    if (REVIEW_KINDS.has(kind)) {
      if (st.reviewsOn && !reviewsLoading) {
        reviewsLoading = import("./reviews.js?v=2e41ee97c5a0")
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
  listBrute = mountCatalogBruteSearch({
    input: searchEl(), getKind: () => kind, getManifest: () => rootManifest, getLang: preferredLang,
    getShardUrl: (file, useGzip) => siteDataUrl(file, {useGzip}), setHits: hits => list.setBruteHits(hits),
    onEditingEnd: () => { editingQuery = false; }, onChangeView: () => changeView({replace: true}),
    onBeforeNormalInput: () => {
      if (editingQuery) return;
      saveScrollPosition(); editingQuery = true;
      history.pushState({...sameTrail(), theme: uniStore.getState().theme}, "", buildStateUrl(detail.currentRef?.id || ""));
    },
  });

  paintManualPanel = manualPanel(
    manualEl(),
    change => uniStore.updateManualSources(change, sourceBookIndex),
    preset => uniStore.applyManualPreset(preset, sourceBooks ?? undefined, sourceBookIndex)
  );

  list.bindDomEvents();
  detailEl().parentElement?.addEventListener("scroll", saveScrollPositionSoon, {passive: true});
  window.addEventListener("pagehide", saveScrollPosition);
  history.scrollRestoration = "manual";
  window.addEventListener("popstate", () => {
    editingQuery = false;
    if (reviews?.allowPopstate() !== false) restoreRoute();
  });

  // Same-page hash link delegation
  document.addEventListener("click", e => {
    if (!initialized || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = /** @type {HTMLAnchorElement | null} */ (e.target instanceof Element ? e.target.closest("a[href]") : null);
    if (!a || a.target === "_blank") return;
    const u = new URL(a.href, location.href);
    if (u.origin !== location.origin || resolveOwnedRouteKind(u.pathname) !== kind || !u.hash) return;
    if (READING_PAGES.has(kind)) {
      e.preventDefault();
      const nextUrl = new URL(u.href);
      if (!u.search && location.search) nextUrl.search = location.search;
      if (kind === "backlinks" && !u.search) writeBacklinksFilterParams(nextUrl, defaultBacklinksFilters());
      followPage(kind, nextUrl).catch(showError);
      return;
    }
    e.preventDefault();
    const parsedCat = parseCatalogRouteHash(u.hash);
    const idTarget = a.dataset.id || parsedCat.entityId;
    navigateToItem(idTarget, {reveal: !a.closest("#rows"), sec: parsedCat.sec});
  });

  attachInteractions(previewData);
  attachBacklinkTriggers({getScopeContext: scopeContext, getManifest: () => rootManifest});
  await restoreRoute();
}
