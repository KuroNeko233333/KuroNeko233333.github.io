// @ts-check
// Shared Backlinks Entry Trigger Factory & Hover/Focus Prefetch Controller (`5etools-uni`)
// Idle rendering stays zero-network via static `BacklinkHint` metadata; hover/focus debounces
// and prefetches via `data-client.js`'s LRU cache to display exact scope-filtered counts.

import {filterAndSortBacklinks, mergeBacklinkBundle} from "./backlinks-engine.js?v=b2006b253e6b";
import {getManifest, getManifestSync, loadBacklinkBundle} from "./data-client.js?v=b2006b253e6b";
import {closestEl, el} from "./kit/uni-dom.js?v=b2006b253e6b";
import {icon} from "./kit/uni-icons.js?v=b2006b253e6b";
import {buildBacklinksHref, defaultBacklinksFilters, normalizeBacklinkTargetId} from "./uni-routes.js?v=b2006b253e6b";
import {uniStore} from "./uni-store.js?v=b2006b253e6b";
import {createFloatingTipHost} from "./kit/uni-ui.js?v=b2006b253e6b";

/** @typedef {import("../types/uni.js").UniLang} UniLang */
/** @typedef {import("../types/uni.js").ManifestData} ManifestData */
/** @typedef {import("../types/uni.js").UniScopeContext} UniScopeContext */
/** @typedef {import("../types/uni.js").BacklinkHint} BacklinkHint */
/** @typedef {import("../types/uni.js").BacklinksTriggerKind} BacklinksTriggerKind */
/** @typedef {import("../types/uni.js").BacklinksTriggerOptions} BacklinksTriggerOptions */
/** @typedef {import("../types/uni.js").BacklinkPrefetchSummary} BacklinkPrefetchSummary */
/** @typedef {import("../types/uni.js").BacklinksTriggerControllerOptions} BacklinksTriggerControllerOptions */
/** @typedef {import("../types/uni.js").BacklinksTriggerHandle} BacklinksTriggerHandle */

export const BACKLINK_PREFETCH_DELAY_MS = 120;

/** @type {Record<BacklinksTriggerKind, [string, string]>} */
const IDLE_KIND_LABELS = {
  entry: ["查看反向引用", "View backlinks"],
  class: ["查看职业反向引用", "View class backlinks"],
  subclass: ["查看子职反向引用", "View subclass backlinks"],
  feature: ["查看特性反向引用", "View feature backlinks"],
  book: ["查看本书反向引用", "View book backlinks"],
  chapter: ["查看本章反向引用", "View chapter backlinks"],
  section: ["查看此小节反向引用", "View section backlinks"],
  table: ["查看此表格反向引用", "View table backlinks"],
  list: ["查看此列表反向引用", "View list backlinks"],
};

/**
 * Check whether a static `BacklinkHint` has at least one reachable reference (incl. sub-sections).
 * @param {BacklinkHint | null | undefined} hint
 * @param {boolean} [fuzzy]
 * @returns {boolean}
 */
export function hasBacklinkHint(hint, fuzzy = uniStore.getState().backlinksFuzzy) {
  if (!hint || typeof hint !== "object") return false;
  const direct = fuzzy ? Math.max(Number(hint.exact) || 0, Number(hint.fuzzy) || 0) : Number(hint.exact) || 0;
  return direct + (Number(hint.children) || 0) > 0;
}

/**
 * Sync a mounted backlinks trigger (`<a>`) with the active `lang` / `fuzzy` / scope state.
 * @param {HTMLAnchorElement} link
 * @param {{lang?: UniLang; fuzzy?: boolean}} [opts]
 */
export function syncBacklinkTrigger(link, {lang = uniStore.getState().lang, fuzzy = uniStore.getState().backlinksFuzzy} = {}) {
  const targetId = link.dataset.backlinkTarget || "";
  const kind = /** @type {BacklinksTriggerKind} */ (link.dataset.blKind || "entry");
  const subject = link.dataset.blSubject || "";
  const hint = {
    exact: Number(link.dataset.blExact) || 0,
    fuzzy: Number(link.dataset.blFuzzy) || 0,
    children: Number(link.dataset.blChildren) || 0,
  };
  const withSubject = (/** @type {string} */ base) => (subject ? `${subject} · ${base}` : base);

  delete link.dataset.blCount;
  if (targetId && hasBacklinkHint(hint, fuzzy)) {
    const pair = IDLE_KIND_LABELS[kind] || IDLE_KIND_LABELS.entry;
    link.href = buildBacklinksHref(targetId, {preserveScope: true});
    link.removeAttribute("aria-disabled");
    link.removeAttribute("tabindex");
    link.removeAttribute("title");
    link.classList.remove("is-disabled");
    link.setAttribute("aria-label", withSubject(lang === "en" ? pair[1] : pair[0]));
  } else {
    const none = withSubject(lang === "en" ? "No backlinks" : "暂无反向引用");
    link.removeAttribute("href");
    link.setAttribute("aria-disabled", "true");
    link.tabIndex = -1;
    link.classList.add("is-disabled");
    link.title = none;
    link.setAttribute("aria-label", none);
  }
}

/**
 * Create a toolbar or hover-revealed heading backlinks trigger (`null` for 0-ref heading triggers).
 * @param {string | null | undefined} targetId
 * @param {BacklinkHint | null | undefined} hint
 * @param {BacklinksTriggerOptions} [opts]
 * @returns {HTMLAnchorElement | null}
 */
export function createBacklinksTrigger(targetId, hint, opts = {}) {
  const variant = opts.variant || "toolbar";
  const lang = opts.lang || uniStore.getState().lang;
  const fuzzy = opts.fuzzy ?? uniStore.getState().backlinksFuzzy;
  const normId = normalizeBacklinkTargetId(targetId) || "";
  if (variant === "heading" && !(normId && hasBacklinkHint(hint, fuzzy))) return null;

  const baseCls = variant === "heading" ? "bk-h-action bl-trigger" : "bl-trigger";
  const link = el("a", opts.cls ? `${baseCls} ${opts.cls}` : baseCls, [
    icon("backlinks", {size: opts.size ?? (variant === "heading" ? 13 : 14)}),
  ]);
  if (normId) link.dataset.backlinkTarget = normId;
  link.dataset.blVariant = variant;
  link.dataset.blKind = opts.kind || "entry";
  link.dataset.blExact = String(Number(hint?.exact) || 0);
  if (hint?.fuzzy) link.dataset.blFuzzy = String(Number(hint.fuzzy));
  if (hint?.children) link.dataset.blChildren = String(Number(hint.children));
  if (opts.subject) link.dataset.blSubject = opts.subject;
  if (opts.action) link.dataset.action = opts.action;

  syncBacklinkTrigger(link, {lang, fuzzy});
  return link;
}

/**
 * Format tooltip headline, count badge, meta detail line, and accessible `aria-label`.
 * @param {BacklinkPrefetchSummary} summary
 * @param {UniLang} [lang]
 * @param {string} [subject]
 * @returns {{title: string; badge: string; meta: string; ariaLabel: string}}
 */
export function formatBacklinkTipLines(summary, lang = "zh", subject = "") {
  const {inScopeCount, outsideScopeCount, childTotal, childCount, reprintCount, fuzzy} = summary;
  const en = lang === "en";
  const fmt = (/** @type {number} */ v) => v.toLocaleString(en ? "en-US" : "zh-CN");
  const pl = (/** @type {number} */ v, /** @type {string} */ w) => `${v} ${w}${v === 1 ? "" : "s"}`;
  /** @type {string[]} */
  const metaParts = [];
  let title = en ? "No backlinks" : "暂无反向引用";
  let count = 0;

  if (inScopeCount > 0) {
    title = en ? "Backlinks" : "反向引用";
    count = inScopeCount;
    if (fuzzy && reprintCount > 0) {
      metaParts.push(en ? `incl. ${pl(reprintCount, "reprint")}` : `含 ${reprintCount} 个重印版本`);
    }
    if (childTotal > 0) {
      metaParts.push(en ? `+ ${fmt(childTotal)} in ${pl(childCount, "sub-section")}` : `另含下属 ${childCount} 处小节共 ${fmt(childTotal)} 条`);
    }
    if (outsideScopeCount > 0) {
      metaParts.push(en ? `${fmt(outsideScopeCount)} outside scope` : `当前范围外 ${fmt(outsideScopeCount)} 条`);
    }
  } else if (childTotal > 0) {
    title = en ? "Sub-section backlinks" : "下属小节反向引用";
    count = childTotal;
    metaParts.push(en ? `Across ${pl(childCount, "sub-section")}` : `分布于 ${childCount} 处下属章节/小节`);
    if (outsideScopeCount > 0) {
      metaParts.push(en ? `${fmt(outsideScopeCount)} direct ref(s) outside scope` : `当前范围外另有 ${fmt(outsideScopeCount)} 条直接引用`);
    }
  } else if (outsideScopeCount > 0) {
    title = en ? "Backlinks in scope" : "当前范围内反向引用";
    metaParts.push(en ? `${fmt(outsideScopeCount)} outside current scope` : `当前收录范围外共有 ${fmt(outsideScopeCount)} 条`);
  } else if (fuzzy && reprintCount > 0) {
    metaParts.push(en ? `${pl(reprintCount, "reprint link")} folded` : `已折叠 ${reprintCount} 条重印互链`);
  }

  const headTitle = subject ? `${subject} · ${title}` : title;
  const badge = en ? fmt(count) : `${fmt(count)} 条`;
  const meta = metaParts.join(" · ");
  const ariaLabel = en
    ? `${headTitle}: ${badge}${meta ? ` (${meta})` : ""}`
    : `${headTitle}：${badge}${meta ? `（${meta}）` : ""}`;
  return {title: headTitle, badge, meta, ariaLabel};
}

/**
 * Prefetch a target's backlink bundle into `data-client.js`'s LRU cache and compute exact scoped counts.
 * @param {string} rawTargetId
 * @param {{scopeCtx?: UniScopeContext | null; manifest?: ManifestData | null; fuzzy?: boolean; lang?: UniLang}} [opts]
 * @returns {Promise<BacklinkPrefetchSummary | null>}
 */
export async function prefetchBacklinkCount(
  rawTargetId,
  {scopeCtx = null, manifest = null, fuzzy = uniStore.getState().backlinksFuzzy, lang = uniStore.getState().lang} = {}
) {
  const targetId = normalizeBacklinkTargetId(rawTargetId);
  if (!targetId) return null;
  const mf = manifest || getManifestSync() || (await getManifest());
  const bundle = await loadBacklinkBundle(targetId, {fuzzy, manifest: mf});
  if (!bundle) return null;
  const merged = mergeBacklinkBundle(bundle, {fuzzy, sourcesMap: mf?.sources});
  const res = filterAndSortBacklinks(merged, defaultBacklinksFilters(), scopeCtx, mf?.sources, {lang});
  const children = bundle.record?.children || [];
  return {
    targetId,
    inScopeCount: res.inScopeCount,
    outsideScopeCount: res.outsideScopeCount,
    childTotal: bundle.record?.childTotal ?? children.reduce((sum, c) => sum + (Number(c.count) || 0), 0),
    childCount: children.length,
    reprintCount: bundle.reprintIds.length,
    fuzzy,
  };
}

/**
 * Attach delegated hover/focus debounced backlink prefetch and `#backlink-tip` rendering.
 * @param {BacklinksTriggerControllerOptions} options
 * @returns {BacklinksTriggerHandle}
 */
export function attachBacklinkTriggers({getScopeContext, getManifest: resolveManifest, delayMs = BACKLINK_PREFETCH_DELAY_MS, signal} = {getScopeContext: () => null}) {
  const ac = new AbortController();
  if (signal?.aborted) ac.abort();
  else signal?.addEventListener("abort", () => ac.abort(), {once: true});
  const ctlSignal = ac.signal;

  const tip = createFloatingTipHost("backlink-tip", "uni-source-tip uni-bl-tip");

  let serial = 0;
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let timer;
  /** @type {HTMLAnchorElement | null} */
  let activeTrigger = null;

  function hide() {
    clearTimeout(timer);
    timer = undefined;
    serial++;
    activeTrigger = null;
    tip.hide();
  }

  /** @param {EventTarget | null} target */
  function triggerOf(target) {
    const node = /** @type {HTMLAnchorElement | null} */ (closestEl(target, "a[data-backlink-target][href]"));
    return node && node.getAttribute("aria-disabled") !== "true" ? node : null;
  }

  /**
   * @param {HTMLAnchorElement} trigger
   * @param {number} ticket
   */
  async function runPrefetch(trigger, ticket) {
    const targetId = trigger.dataset.backlinkTarget || "";
    const alive = () => ticket === serial && activeTrigger === trigger && trigger.isConnected;
    if (!targetId || !alive()) return;

    const {lang, backlinksFuzzy: fuzzy} = uniStore.getState();
    /** @type {BacklinkPrefetchSummary | null} */
    let summary = null;
    try {
      summary = await prefetchBacklinkCount(targetId, {
        scopeCtx: getScopeContext?.() || null,
        manifest: resolveManifest?.() || null,
        fuzzy,
        lang,
      });
    } catch {
      if (!alive()) return;
      tip.show(
        trigger,
        [el("div", "uni-source-tip__head", [el("strong", "uni-source-tip__title", lang === "en" ? "Failed to load backlinks" : "反查索引读取失败")])],
        "var(--bk-gold)"
      );
      return;
    }
    if (!summary || !alive()) return;

    const {title, badge, meta, ariaLabel} = formatBacklinkTipLines(summary, lang, trigger.dataset.blSubject || "");
    trigger.dataset.blCount = String(summary.inScopeCount || summary.childTotal || 0);
    trigger.setAttribute("aria-label", ariaLabel);
    const body = [
      el("div", "uni-source-tip__head", [
        el("strong", "uni-source-tip__title", title),
        el("span", "uni-source-tip__abv uni-bl-tip__count", badge),
      ]),
    ];
    if (meta) body.push(el("div", "uni-source-tip__meta", meta));
    tip.show(trigger, body, "var(--bk-gold)");
  }

  /** @param {HTMLAnchorElement} trigger */
  function schedule(trigger) {
    if (activeTrigger === trigger && (!tip.el.hidden || timer !== undefined)) return;
    hide();
    activeTrigger = trigger;
    const ticket = ++serial;
    if (delayMs <= 0) runPrefetch(trigger, ticket);
    else timer = setTimeout(() => { timer = undefined; runPrefetch(trigger, ticket); }, delayMs);
  }

  /** @param {HTMLAnchorElement} trigger */
  function refreshHref(trigger) {
    const id = trigger.dataset.backlinkTarget || "";
    if (id && trigger.getAttribute("aria-disabled") !== "true") {
      trigger.href = buildBacklinksHref(id, {preserveScope: true});
    }
  }

  const on = {signal: ctlSignal};
  const onCap = {capture: true, signal: ctlSignal};

  document.addEventListener("pointerover", e => {
    if (e.pointerType === "touch") return;
    const trigger = triggerOf(e.target);
    if (trigger) schedule(trigger);
    else if (activeTrigger && !(e.target instanceof Node && activeTrigger.contains(e.target))) hide();
  }, on);

  document.addEventListener("pointerout", e => {
    const tNode = e.target instanceof Node ? e.target : null;
    const rel = e.relatedTarget instanceof Node ? e.relatedTarget : null;
    if (activeTrigger?.contains(tNode) && (!rel || !activeTrigger.contains(rel))) hide();
  }, on);

  document.addEventListener("focusin", e => {
    const trigger = triggerOf(e.target);
    if (trigger && e.target instanceof Element && e.target.matches(":focus-visible")) schedule(trigger);
    else if (activeTrigger) hide();
  }, on);

  document.addEventListener("focusout", e => {
    if (activeTrigger?.contains(e.target instanceof Node ? e.target : null)) hide();
  }, on);

  for (const ev of ["pointerdown", "click"]) {
    document.addEventListener(ev, e => {
      const trigger = triggerOf(e.target);
      if (trigger) refreshHref(trigger);
      if (trigger || (ev === "click" && activeTrigger)) hide();
    }, onCap);
  }

  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && activeTrigger) hide();
  }, on);

  for (const ev of ["scroll", "resize"]) {
    window.addEventListener(ev, () => { if (activeTrigger) hide(); }, onCap);
  }

  const unsub = uniStore.subscribe(["mode", "edition", "lang", "manualSources", "excludedSources", "backlinksFuzzy"], st => {
    hide();
    if (typeof document === "undefined") return;
    for (const node of document.querySelectorAll("a[data-backlink-target]")) {
      if (!(node instanceof HTMLAnchorElement)) continue;
      if (node.dataset.blVariant === "toolbar") syncBacklinkTrigger(node, {lang: st.lang, fuzzy: st.backlinksFuzzy});
      else delete node.dataset.blCount;
    }
  });
  ctlSignal.addEventListener("abort", () => { unsub(); hide(); }, {once: true});

  return {hide, destroy: () => ac.abort()};
}
