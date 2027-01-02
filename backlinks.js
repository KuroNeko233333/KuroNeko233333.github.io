// @ts-check
// Site-Wide Backlinks Page (`backlinks.html#<target-id>`)
// Dynamic `.extra-tab` reading page with target summary, reprint fuzzy toggle,
// prose sub-section index, faceted filtering, and incremental scroll rendering.

import {appendHighlightedText, attachInlineBruteSearch} from "./brute-search.js?v=2e41ee97c5a0";
import {displayNames, loadBacklinkBundle, loadBacklinkRecords, loadEntityById} from "./data-client.js?v=2e41ee97c5a0";
import {
  BACKLINK_REL_LABELS,
  filterAndSortBacklinks,
  formatViaLabel,
  mergeBacklinkBundle,
  resolveReprintSiblingsMeta,
} from "./backlinks-engine.js?v=2e41ee97c5a0";
import {openGlobalSearch} from "./global-search.js?v=2e41ee97c5a0";
import {describeTrail} from "./trail.js?v=2e41ee97c5a0";
import {captureListMotion} from "./kit/motion.js?v=2e41ee97c5a0";
import {captureButtonFocus} from "./kit/uni-controls.js?v=2e41ee97c5a0";
import {btn, copyTextWithFeedback, el as make} from "./kit/uni-dom.js?v=2e41ee97c5a0";
import {icon, iconSvg} from "./kit/uni-icons.js?v=2e41ee97c5a0";
import {createSearchField} from "./kit/uni-ui.js?v=2e41ee97c5a0";
import {
  BACKLINK_RELATIONS,
  buildBacklinksHref,
  buildEntityHref,
  defaultBacklinksFilters,
  encodeProseAnchor,
  formatProseTargetId,
  pageTitle,
  parseBacklinksFilterParams,
  parseBacklinksRouteHash,
  parseEntityId,
  writeBacklinksFilterParams,
} from "./uni-routes.js?v=2e41ee97c5a0";
import {openMultiSelectMenu} from "./kit/uni-select.js?v=2e41ee97c5a0";
import {uniStore} from "./uni-store.js?v=2e41ee97c5a0";
import {renderLangBadge, renderSourceTag} from "./uni-source.js?v=2e41ee97c5a0";

/** @typedef {import("../types/uni.js").ManifestData} ManifestData */
/** @typedef {import("../types/uni.js").UniLang} UniLang */
/** @typedef {import("../types/uni.js").ReadingRouteContext} ReadingRouteContext */
/** @typedef {import("../types/uni.js").EntityRecord} EntityRecord */
/** @typedef {import("../types/uni.js").BacklinkChildSummary} BacklinkChildSummary */
/** @typedef {import("../types/uni.js").BacklinksOriginFilter} BacklinksOriginFilter */
/** @typedef {import("../types/uni.js").BacklinksEditionFilter} BacklinksEditionFilter */
/** @typedef {import("../types/uni.js").BacklinksSortKey} BacklinksSortKey */
/** @typedef {import("../types/uni.js").BacklinksFilterState} BacklinksFilterState */
/** @typedef {import("../types/uni.js").MergedBacklinkEdge} MergedBacklinkEdge */
/** @typedef {import("../types/uni.js").BookProseDoc} BookProseDoc */
/** @typedef {import("../types/uni.js").BookProseChapter} BookProseChapter */
/** @typedef {import("../types/uni.js").ClassBundleDoc} ClassBundleDoc */

const INITIAL_BATCH = 20;
const LOAD_MORE_BATCH = 30;
const MAX_INLINE_DOMAIN_CHIPS = 7;
const maxInlineDomainChips = () => (typeof window !== "undefined" && window.innerWidth <= 560 ? 4 : MAX_INLINE_DOMAIN_CHIPS);

/** @typedef {(zh: string, en: string) => string} LFn */
/** @typedef {{targetId: string; zh: string; en: string; kindLabel: string; source: string; oursSrc: string | null; edition: string; singleOnly: UniLang | null; directHref: string; breadcrumbs: Array<{label: string; href: string}>}} TargetSummary */

/** @param {string} page @param {UniLang} lang */
const domainLabel = (page, lang) =>
  page === "book" ? (lang === "en" ? "Books" : "规则书") : page === "adventure" ? (lang === "en" ? "Adventures" : "冒险模组") : pageTitle(page, lang);

/** @param {unknown} node @returns {string} */
function plainAstText(node) {
  if (typeof node === "string") return node;
  if (Array.isArray(node)) return node.map(plainAstText).join("");
  const rec = node && typeof node === "object" ? /** @type {Record<string, unknown>} */ (node) : null;
  return rec ? plainAstText(rec.c ?? rec.text ?? rec.name ?? "") : "";
}

/** @param {BookProseChapter | null | undefined} ch @param {string} anchor @param {UniLang} side @returns {string} */
function findProseAnchorTitle(ch, anchor, side) {
  const norm = encodeProseAnchor(anchor);
  if (!ch || !norm) return "";
  for (const h of ch.headers?.[side] || []) {
    if (h?.hash && encodeProseAnchor(h.hash) === norm) return h.text || "";
  }
  /** @param {unknown} nodes @returns {string} */
  const walk = nodes => {
    if (!Array.isArray(nodes)) return "";
    for (const item of nodes) {
      if (!item || typeof item !== "object") continue;
      const n = /** @type {Record<string, unknown>} */ (item);
      if (typeof n.anchor === "string" && encodeProseAnchor(n.anchor) === norm) {
        const t = plainAstText(n.t === "table" ? n.caption : n.name).trim();
        if (t) return t;
      }
      const hit = Array.isArray(n.c) ? walk(n.c) : "";
      if (hit) return hit;
    }
    return "";
  };
  return walk(ch.body?.[side]);
}

/**
 * Exact `clsId` / `subId` resolution from compiled `entity.meta.owner` + `bundle.subclasses`
 * (handles colon-containing source codes like `HA:GS`, 2014/2024 duplicate slugs, and `alt-*` features).
 * @param {EntityRecord} entity
 * @param {ClassBundleDoc | undefined} bundle
 */
function resolveClassContext(entity, bundle) {
  const owner = /** @type {{classSlug?: string; classSource?: string; parentId?: string} | undefined} */ (entity.meta?.owner);
  if (!owner) return {clsId: null, subId: null};
  if (entity.kind === "subclass") return {clsId: owner.parentId || null, subId: entity.id};
  if (entity.kind === "class-feature") return {clsId: owner.parentId || null, subId: null};
  if (entity.kind === "subclass-feature") {
    const sub = bundle?.subclasses?.find(
      s => s.id === owner.parentId || /** @type {string[] | undefined} */ (s.meta?.featureIds)?.includes(entity.id)
    );
    const subOwner = /** @type {{parentId?: string} | undefined} */ (sub?.meta?.owner);
    const fallbackCls = owner.classSlug
      ? `class:${(owner.classSource || "xphb").toLowerCase().replace(/[^a-z0-9-]+/g, "-")}:${owner.classSlug}`
      : null;
    return {clsId: subOwner?.parentId || fallbackCls, subId: sub?.id || owner.parentId || null};
  }
  return {clsId: null, subId: null};
}

/** @param {string} targetId @param {ManifestData} manifest @param {UniLang} lang @param {LFn} L @returns {Promise<TargetSummary>} */
async function resolveTargetSummary(targetId, manifest, lang, L) {
  const parsed = parseEntityId(targetId);
  if (parsed?.kind === "prose") {
    const rootId = formatProseTargetId(parsed.prefix, parsed.slug);
    const loaded = await loadEntityById(rootId, parsed.prefix).catch(() => null);
    const doc = /** @type {BookProseDoc | null} */ (/** @type {unknown} */ (loaded?.entity || null));
    const src = doc?.source || parsed.slug.toUpperCase();
    const sm = manifest.sources?.[src];
    const bookZh = doc?.title?.zh || sm?.zh || src;
    const bookEn = doc?.title?.en || sm?.en || src;
    const isAdv = parsed.prefix === "adventure";
    /** @type {Array<{label: string; href: string}>} */
    const breadcrumbs = [];
    let zh = bookZh, en = bookEn;
    let kindLabel = isAdv ? L("冒险模组", "Adventure") : L("规则书", "Rulebook");

    if (parsed.chapter !== null) {
      breadcrumbs.push({label: lang === "en" ? bookEn || bookZh : bookZh || bookEn, href: buildBacklinksHref(rootId)});
      const chObj = doc?.chapters?.find((c, i) => /** @type {any} */ (c).ordinal === parsed.chapter || i === parsed.chapter) || null;
      const chZh = chObj?.title?.zh || `第 ${parsed.chapter + 1} 章`;
      const chEn = chObj?.title?.en || `Chapter ${parsed.chapter + 1}`;
      if (parsed.anchor) {
        breadcrumbs.push({label: lang === "en" ? chEn || chZh : chZh || chEn, href: buildBacklinksHref(formatProseTargetId(parsed.prefix, parsed.slug, parsed.chapter))});
        const sZh = findProseAnchorTitle(chObj, parsed.anchor, "zh");
        const sEn = findProseAnchorTitle(chObj, parsed.anchor, "en");
        zh = sZh || sEn || `#${parsed.anchor}`;
        en = sEn || sZh || `#${parsed.anchor}`;
        kindLabel = isAdv ? L("模组小节", "Adventure Section") : L("书内小节", "Book Section");
      } else {
        zh = chZh;
        en = chEn;
        kindLabel = isAdv ? L("模组章节", "Adventure Chapter") : L("书目章节", "Book Chapter");
      }
    }
    return {
      targetId, zh, en, kindLabel, source: src, oursSrc: sm?.ours ? src : null,
      edition: sm?.edition === "2024" ? "2024" : "2014",
      singleOnly: doc?.title?.zh && doc?.title?.en ? null : doc?.title?.en ? "en" : doc?.title?.zh ? "zh" : null,
      directHref: buildEntityHref({page: parsed.prefix, id: targetId, preserveScope: true}),
      breadcrumbs,
    };
  }

  const loaded = await loadEntityById(targetId).catch(() => null);
  if (loaded?.entity) {
    const entity = loaded.entity;
    const zh = entity.text?.zh?.name || "";
    const en = entity.text?.en?.name || "";
    const kindVocab = entity.kind ? manifest.vocabularies?.entityKinds?.[entity.kind] : undefined;
    const {clsId, subId} = loaded.page === "classes" ? resolveClassContext(entity, loaded.bundle) : {clsId: null, subId: null};
    return {
      targetId,
      zh: zh || en || targetId,
      en: en || zh || targetId,
      kindLabel: (lang === "en" ? kindVocab?.en || kindVocab?.zh : kindVocab?.zh || kindVocab?.en) || pageTitle(loaded.page, lang),
      source: String(entity.meta?.source || ""),
      oursSrc: entity.meta?.oursSource ? String(entity.meta.oursSource) : null,
      edition: entity.meta?.edition === "2024" ? "2024" : "2014",
      singleOnly: displayNames({zh, en}, lang).singleOnly,
      directHref: buildEntityHref({page: loaded.page, id: loaded.id, kind: entity.kind, clsId, subId, source: String(entity.meta?.source || ""), preserveScope: true}),
      breadcrumbs: [],
    };
  }

  return {
    targetId, zh: targetId, en: targetId, kindLabel: L("条目", "Entry"), source: "", oursSrc: null, edition: "", singleOnly: null,
    directHref: buildEntityHref({page: parsed ? undefined : "variantrules", id: targetId, preserveScope: true}),
    breadcrumbs: [],
  };
}

/** @param {MergedBacklinkEdge} edge @param {ManifestData} manifest @param {UniLang} lang @param {LFn} L @param {{primaryZh: string; primaryEn: string}} namesCtx @param {import("./fulltext-matcher.js?v=2e41ee97c5a0").FulltextMatcher | null} [highlightMatcher] */
function renderEdgeRow(edge, manifest, lang, L, namesCtx, highlightMatcher = null) {
  const isProse = edge.p === "book" || edge.p === "adventure";
  const {primary, secondary, singleOnly} = displayNames({zh: edge.zh, en: edge.en}, lang);
  const nameEl = make("span", "bl-row__name");
  appendHighlightedText(nameEl, primary || edge.id, highlightMatcher);
  const link = make("a", "bl-row__link", [nameEl]);
  link.href = buildEntityHref({page: edge.p, id: edge.id, kind: edge.k, clsId: edge.clsId || null, subId: edge.subId || null, source: edge.s, preserveScope: true});
  if (!isProse) {
    link.dataset.entityId = edge.id;
    link.dataset.hoverPage = edge.p;
  }
  if (isProse) {
    const ch = lang === "en" ? edge.chEn || edge.chZh : edge.chZh || edge.chEn;
    const sec = lang === "en" ? edge.secEn || edge.secZh : edge.secZh || edge.secEn;
    if (ch) {
      const chEl = make("span", "bl-row__loc");
      appendHighlightedText(chEl, ch, highlightMatcher);
      link.append(make("span", "bl-row__sep", "›"), chEl);
    }
    if (sec) {
      const secEl = make("span", "bl-row__loc bl-row__loc--sec");
      appendHighlightedText(secEl, sec, highlightMatcher);
      link.append(make("span", "bl-row__sep", "›"), secEl);
    }
  } else if (secondary) {
    const subEl = make("span", "bl-row__sub");
    appendHighlightedText(subEl, secondary, highlightMatcher);
    link.append(subEl);
  }

  const meta = make("div", "bl-row__meta", edge.rels.map(rel => make("span", `bl-rel bl-rel--${rel}`, lang === "en" ? BACKLINK_REL_LABELS[rel].en : BACKLINK_REL_LABELS[rel].zh)));
  if (edge.n > 1) {
    const cnt = make("span", "bl-count", `×${edge.n}`);
    cnt.title = L(`提及 ${edge.n} 次`, `Mentioned ${edge.n} times`);
    meta.append(cnt);
  }
  if (!edge.direct && edge.via.length) {
    const labels = edge.via.map(v => formatViaLabel(v, manifest.sources, lang, namesCtx));
    const viaTag = make("span", "bl-via", labels.length === 1 ? L(`经由 ${labels[0]}`, `via ${labels[0]}`) : L(`经由 ${labels[0]} 等 ${labels.length} 版`, `via ${labels[0]} +${labels.length - 1}`));
    viaTag.title = L(`来自重印条目：${labels.join("、")}`, `Merged from reprinted: ${labels.join(", ")}`);
    meta.append(viaTag);
  }
  meta.append(make("span", "bl-domain", domainLabel(edge.p, lang)));
  if (edge.s) {
    meta.append(renderSourceTag({srcCode: edge.s, oursSrc: edge.oursSrc || null, sourcesMap: manifest.sources, editionHint: edge.ed === "24" ? "2024" : "2014", variant: "nt"}));
  }
  const singleLang = edge.langs?.length === 1 ? edge.langs[0] : singleOnly;
  const langBadge = singleLang ? renderLangBadge(singleLang, {lang, compact: true}) : null;
  if (langBadge) meta.append(langBadge);
  const row = make("article", "bl-row", [make("div", "bl-row__main", [link]), meta]);
  row.dataset.key = link.href;
  return row;
}

/** @param {BacklinkChildSummary[]} children @param {number} childTotal @param {boolean} defaultOpen @param {UniLang} lang @param {LFn} L */
function renderChildrenPanel(children, childTotal, defaultOpen, lang, L) {
  const details = make("details", "bl-children", [
    make("summary", "bl-children__sum", L(`下属章节与小节引用（${children.length} 处，共 ${childTotal} 条）`, `Sub-section backlinks (${children.length} targets, ${childTotal} refs)`)),
    make(
      "div",
      "bl-children__grid",
      children.map(child => {
        const parsed = parseEntityId(child.id);
        const title = (lang === "en" ? child.en || child.zh : child.zh || child.en) || (child.anchor ? `#${child.anchor}` : `Ch.${child.ch + 1}`);
        const blLink = make("a", "bl-child__link", [make("span", "bl-child__ch", `Ch.${child.ch + 1}`), make("span", "bl-child__name", title), make("span", "bl-child__n", String(child.count))]);
        blLink.href = buildBacklinksHref(child.id);
        const readLink = parsed?.kind === "prose" ? make("a", "bl-child__read", [icon("bookOpen", {size: 13})]) : null;
        if (readLink && parsed?.kind === "prose") {
          readLink.href = buildEntityHref({page: parsed.prefix, id: child.id, preserveScope: true});
          const tip = L("前往原文小节", "Open in reader");
          readLink.title = tip;
          readLink.setAttribute("aria-label", tip);
        }
        return make("div", "bl-child", [blLink, readLink]);
      })
    ),
  ]);
  details.open = defaultOpen;
  return details;
}

/** @param {string} label @param {number} count @param {boolean} active @param {() => void} onClick */
function makeFacetChip(label, count, active, onClick) {
  const chip = btn(null, onClick, {cls: active ? "bk5-chip on" : "bk5-chip", pressed: active});
  chip.dataset.key = label;
  chip.append(label, make("b", "", String(count)));
  return chip;
}

/** @param {HTMLSelectElement} sel @param {Array<[string, string]>} opts @param {string} activeVal */
function fillSelect(sel, opts, activeVal) {
  sel.replaceChildren(...opts.map(([val, label]) => Object.assign(make("option", "", label), {value: val, selected: val === activeVal})));
}

/**
 * Mount `backlinks.html#<target-id>`.
 * @param {ReadingRouteContext & {root: HTMLElement; manifest: ManifestData}} ctx
 */
export async function showBacklinks(ctx) {
  const {root, manifest, lang = "zh", edition = "", signal} = ctx;
  /** @type {LFn} */
  const L = (zh, en) => (lang === "en" ? en : zh);
  const route = ctx.route?.kind === "backlinks" ? ctx.route : null;
  const targetId = route ? route.targetId : parseBacklinksRouteHash(location.hash);

  root.scrollTop = 0;
  const shell = make("section", "bk5 bl-page");
  root.replaceChildren(shell);

  if (!targetId) {
    document.title = `${pageTitle("backlinks", lang)} · 5e全书`;
    describeTrail("backlinks", pageTitle("backlinks", lang));
    const searchBtn = btn(null, () => openGlobalSearch(""), {cls: "chip bl-action-btn"});
    searchBtn.append(icon("search", {size: 14}), L("打开全站搜索", "Open Global Search"));
    shell.append(
      make("div", "bl-empty bl-empty--guide", [
        make("h1", "bl-empty__title", L("全站反向查询", "Site-Wide Backlinks")),
        make("p", "bl-empty__desc", L("未指定反查对象。请从任意规则条目、职业特性或书内小节进入反查，或使用全站搜索定位目标条目。", "No target specified. Open backlinks from any entry, class feature, or book section, or use global search to find a target.")),
        searchBtn,
      ])
    );
    return;
  }

  const loadingEl = make("p", "bl-loading", L("正在读取反查索引…", "Loading backlinks…"));
  loadingEl.setAttribute("role", "status");
  shell.append(loadingEl);

  let fuzzyOn = uniStore.getState().backlinksFuzzy;
  let bundle, summary;
  try {
    [bundle, summary] = await Promise.all([
      loadBacklinkBundle(targetId, {fuzzy: fuzzyOn, manifest}),
      resolveTargetSummary(targetId, manifest, lang, L),
    ]);
  } catch (err) {
    if (!signal.aborted) {
      const msg = err instanceof Error ? err.message : String(err);
      shell.replaceChildren(make("div", "bl-empty", [make("p", "bl-empty__desc", L(`反查索引读取失败：${msg}`, `Failed to load backlinks: ${msg}`))]));
    }
    return;
  }
  if (signal.aborted) return;

  const targetPrimary = displayNames({zh: summary.zh, en: summary.en}, lang);
  const targetName = targetPrimary.primary || targetId;
  const namesCtx = {primaryZh: summary.zh, primaryEn: summary.en};
  document.title = `${pageTitle("backlinks", lang)} · ${targetName} · 5e全书`;
  describeTrail("backlinks", targetName, summary.en && summary.en !== targetName ? summary.en : "");
  document.dispatchEvent(new Event("catalog-controls"));

  /** @type {BacklinksFilterState} */
  let filters = route
    ? {...route.filters, rels: [...route.filters.rels], domains: [...route.filters.domains]}
    : parseBacklinksFilterParams(location.search);
  const activeBundle = bundle || {targetId, record: null, reprintIds: [], reprintRecords: new Map()};
  let siblingMeta = resolveReprintSiblingsMeta(activeBundle, manifest.sources);
  let mergedEdges = mergeBacklinkBundle(activeBundle, {fuzzy: fuzzyOn, sourcesMap: manifest.sources, siblingMeta});
  /** @type {IntersectionObserver | null} */
  let io = null;
  let renderedCount = 0;
  /** @type {MergedBacklinkEdge[]} */
  let currentEdges = [];
  let fuzzyTicket = 0;

  const stopObserver = () => {
    io?.disconnect();
    io = null;
  };
  signal.addEventListener("abort", stopObserver, {once: true});

  const applyFilters = () => {
    if (typeof history !== "undefined" && typeof location !== "undefined") {
      const u = new URL(location.href);
      writeBacklinksFilterParams(u, filters);
      if (u.href !== location.href) history.replaceState(history.state, "", u);
    }
    const settle = captureListMotion(shell, ".bl-row,.bk5-chip");
    const restoreFocus = captureButtonFocus(controls);
    renderResults();
    restoreFocus();
    settle();
  };

  // --- 1. Target Summary Card ---
  const crumbs = summary.breadcrumbs.length
    ? make(
        "nav",
        "bl-crumbs",
        summary.breadcrumbs.flatMap(c => [Object.assign(make("a", "bl-crumbs__a", c.label), {href: c.href}), make("span", "bl-crumbs__sep", "›")])
      )
    : null;
  crumbs?.setAttribute("aria-label", L("上级路径", "Parent path"));

  const parsedTarget = parseEntityId(targetId);
  const openBtn = make("a", "chip bl-action-btn", [
    icon("external", {size: 14}),
    make("span", "", parsedTarget?.kind === "prose" ? L("打开原文", "Open Reader") : L("直达原词条", "Open Entry")),
  ]);
  openBtn.href = summary.directHref;
  if (parsedTarget?.kind !== "prose") openBtn.dataset.entityId = targetId;

  const copyIdle = L("复制反查链接", "Copy backlinks URL");
  const copyBtn = btn(null, () => {
    copyTextWithFeedback(copyBtn, location.href, {
      idleLabel: copyIdle,
      copiedLabel: L("已复制链接", "Link copied"),
      restoreIcon: iconSvg("link", {size: 14}),
      copiedIcon: iconSvg("check", {size: 14}),
      fallbackPrompt: copyIdle,
    });
  }, {cls: "chip bl-action-btn", title: copyIdle, ariaLabel: copyIdle});
  copyBtn.append(make("span", "glyph", [icon("link", {size: 14})]), make("span", "", L("复制链接", "Copy Link")));

  const hero = make("header", "bl-hero", [
    make("div", "bl-hero__top", [
      make("div", "bl-hero__id", [
        crumbs,
        make("div", "bl-hero__title-row", [
          make("span", "bl-kind-pill", summary.kindLabel),
          make("h1", "bl-hero__title", targetName),
          targetPrimary.secondary ? make("span", "bl-hero__sub", targetPrimary.secondary) : null,
          summary.source
            ? renderSourceTag({srcCode: summary.source, oursSrc: summary.oursSrc, sourcesMap: manifest.sources, editionHint: summary.edition, variant: "nt"})
            : null,
          summary.singleOnly ? renderLangBadge(summary.singleOnly, {lang, compact: true}) : null,
        ]),
      ]),
      make("div", "bl-hero__actions", [openBtn, copyBtn]),
    ]),
  ]);

  /** @type {HTMLInputElement | null} */
  let fuzzyCheckbox = null;
  /** @type {HTMLElement | null} */
  let reprintChipsWrap = null;
  if (activeBundle.reprintIds.length) {
    fuzzyCheckbox = Object.assign(make("input"), {type: "checkbox", checked: fuzzyOn});
    fuzzyCheckbox.onchange = () => uniStore.setBacklinksFuzzy(Boolean(fuzzyCheckbox?.checked));
    reprintChipsWrap = make("div", "bl-fuzzy__chips");
    hero.append(make("div", "bl-fuzzy", [make("label", "bl-fuzzy__toggle", [fuzzyCheckbox, make("span", "", L("反查模糊匹配", "Fuzzy backlink matching"))]), reprintChipsWrap]));
  }

  const paintReprintChips = () => {
    if (!reprintChipsWrap) return;
    if (fuzzyCheckbox) fuzzyCheckbox.checked = fuzzyOn;
    if (!fuzzyOn) {
      const n = activeBundle.reprintIds.length;
      reprintChipsWrap.replaceChildren(make("span", "bl-fuzzy__hint", L(`已关闭；开启后可合并 ${n} 个关联重印版本的引用`, `Off; enable to merge ${n} reprinted version(s)`)));
      return;
    }
    reprintChipsWrap.replaceChildren(
      make("span", "bl-fuzzy__hint", L("已合并重印：", "Merged reprints:")),
      ...activeBundle.reprintIds.map(sibId => {
        const info = siblingMeta.get(sibId) || {id: sibId, s: sibId, ed: "14"};
        const chip = make("a", "bl-reprint-chip", formatViaLabel(info, manifest.sources, lang, namesCtx));
        chip.href = buildBacklinksHref(sibId);
        chip.dataset.entityId = sibId;
        chip.title = L("切换到此重印条目的反查页", "Inspect backlinks for this reprinted entry");
        return chip;
      })
    );
  };

  // --- 2. Optional Sub-Section Children + 3. Filter Toolbar ---
  const childrenEl = activeBundle.record?.children?.length
    ? renderChildrenPanel(activeBundle.record.children, activeBundle.record.childTotal || activeBundle.record.children.reduce((s, c) => s + c.count, 0), activeBundle.record.edges.length === 0, lang, L)
    : null;

  const relRow = make("div", "bl-facet-row");
  relRow.setAttribute("role", "group");
  relRow.setAttribute("aria-label", L("引用关系筛选", "Filter by relation"));

  const domainRow = make("div", "bl-facet-row");
  domainRow.setAttribute("role", "group");
  domainRow.setAttribute("aria-label", L("来源领域筛选", "Filter by domain"));

  /** @param {string} label @param {(val: string) => void} onChange */
  const makeSelect = (label, onChange) => {
    const sel = make("select", "chip bl-select");
    sel.setAttribute("aria-label", label);
    sel.onchange = () => onChange(sel.value);
    return sel;
  };
  const originSelect = makeSelect(L("来源性质", "Source origin"), v => { filters.origin = /** @type {BacklinksOriginFilter} */ (v || "all"); applyFilters(); });
  const editionSelect = makeSelect(L("规则版本筛选", "Filter by edition"), v => { filters.edition = /** @type {BacklinksEditionFilter} */ (v || ""); applyFilters(); });
  const sortSelect = makeSelect(L("排序方式", "Sort order"), v => { filters.sort = /** @type {BacklinksSortKey} */ (v || "default"); applyFilters(); });
  fillSelect(sortSelect, [["default", L("默认排序", "Default order")], ["mentions", L("按提及次数", "Most mentions")], ["name", L("按名称", "By name")], ["source", L("按来源", "By source")]], filters.sort);

  const blSearchField = createSearchField({
    size: "sm",
    cls: "bl-search",
    inputCls: "bl-search__input",
    placeholder: L("页内筛选名称、章节或来源…", "Filter by name, chapter, or source…"),
    ariaLabel: L("页内关键字筛选", "Filter backlinks"),
    value: filters.q,
  });
  const blSearchWrap = blSearchField.root;
  const searchInput = blSearchField.input;
  /** @type {Set<string> | null} */
  let bruteMatchIds = null;
  /** @type {import("./fulltext-matcher.js?v=2e41ee97c5a0").FulltextMatcher | null} */
  let bruteMatcher = null;

  const blBrute = attachInlineBruteSearch({
    input: searchInput,
    fieldEl: blSearchWrap,
    scopeKey: "backlinks",
    size: "sm",
    getLang: () => lang,
    signal,
    onNormalInput: () => {
      filters.q = searchInput.value.trim();
      applyFilters();
    },
    getEntries: () =>
      mergedEdges.map(e => {
        const sm = manifest.sources?.[e.s];
        return {
          key: e.id,
          title: [e.zh, e.en].filter(Boolean).join(" "),
          text: [e.zh, e.en, e.chZh, e.chEn, e.secZh, e.secEn, e.s, sm?.abv, sm?.zh, sm?.en, e.id].filter(Boolean).join(" "),
        };
      }),
    scanningText: () => L("正在扫描反查条目…", "Scanning backlinks…"),
    hitText: total => L(`命中 ${total} 条`, `${total} matched`),
    onResult: (keys, matcher, query) => {
      bruteMatchIds = keys;
      bruteMatcher = matcher;
      filters.q = keys ? query : searchInput.value.trim();
      applyFilters();
    },
  });

  const resetBtn = btn(L("重置页内筛选", "Reset filters"), () => {
    filters = defaultBacklinksFilters();
    searchInput.value = "";
    sortSelect.value = "default";
    bruteMatchIds = null;
    bruteMatcher = null;
    blBrute.reset({close: false, animate: false, silent: true});
    applyFilters();
  }, {cls: "chip bl-reset-btn", icon: icon("reset", {size: 14})});

  const controls = make("div", "bl-controls", [
    relRow,
    domainRow,
    make("div", "bl-filter-bar", [originSelect, editionSelect, sortSelect, blSearchWrap, resetBtn]),
    blBrute.strip,
  ]);

  // --- 4. Status + Incremental Results ---
  const statusEl = make("p", "bl-status");
  statusEl.setAttribute("role", "status");
  const listEl = make("div", "bl-list");
  const moreWrap = make("div", "bl-more");
  moreWrap.hidden = true;
  shell.replaceChildren(hero, ...(childrenEl ? [childrenEl] : []), controls, statusEl, listEl, moreWrap);

  const appendBatch = (/** @type {number} */ count) => {
    const nextEnd = Math.min(renderedCount + count, currentEdges.length);
    if (nextEnd <= renderedCount) return;
    const frag = document.createDocumentFragment();
    for (let i = renderedCount; i < nextEnd; i++) frag.append(renderEdgeRow(currentEdges[i], manifest, lang, L, namesCtx, bruteMatcher));
    listEl.append(frag);
    renderedCount = nextEnd;

    const remaining = currentEdges.length - renderedCount;
    if (remaining <= 0) {
      stopObserver();
      moreWrap.hidden = true;
      moreWrap.replaceChildren();
      return;
    }
    moreWrap.hidden = false;
    moreWrap.replaceChildren(
      btn(L(`加载更多（剩余 ${remaining.toLocaleString("zh-CN")} 条）`, `Load more (${remaining.toLocaleString()} remaining)`), () => appendBatch(LOAD_MORE_BATCH), {cls: "chip bl-more__btn"})
    );
  };

  function renderResults() {
    paintReprintChips();
    const result = filterAndSortBacklinks(mergedEdges, filters, ctx, manifest.sources, {lang, edition, bruteMatchIds});
    const {facets} = result;

    relRow.replaceChildren(
      makeFacetChip(L("全部关系", "All relations"), facets.relsAll, !filters.rels.length, () => { if (filters.rels.length) { filters.rels = []; applyFilters(); } }),
      ...BACKLINK_RELATIONS.flatMap(rel => {
        const cnt = facets.rels[rel] || 0;
        const active = filters.rels.includes(rel);
        if (!cnt && !active) return [];
        const lbl = BACKLINK_REL_LABELS[rel];
        return [makeFacetChip(lang === "en" ? lbl.en : lbl.zh, cnt, active, () => {
          filters.rels = active ? filters.rels.filter(r => r !== rel) : [...filters.rels, rel];
          applyFilters();
        })];
      })
    );

    const domainEntries = Object.entries(facets.domains)
      .filter(([, cnt]) => cnt > 0)
      .sort((a, b) => b[1] - a[1] || domainLabel(a[0], lang).localeCompare(domainLabel(b[0], lang)));
    for (const d of filters.domains) if (!domainEntries.some(([k]) => k === d)) domainEntries.push([d, 0]);
    const maxInline = maxInlineDomainChips();
    const inlineDomains = [...domainEntries.slice(0, maxInline), ...domainEntries.slice(maxInline).filter(([d]) => filters.domains.includes(d))];

    domainRow.replaceChildren(
      makeFacetChip(L("全部领域", "All domains"), domainEntries.reduce((s, [, c]) => s + c, 0), !filters.domains.length, () => { if (filters.domains.length) { filters.domains = []; applyFilters(); } }),
      ...inlineDomains.map(([dom, cnt]) => {
        const active = filters.domains.includes(dom);
        return makeFacetChip(domainLabel(dom, lang), cnt, active, () => {
          filters.domains = active ? filters.domains.filter(d => d !== dom) : [...filters.domains, dom];
          applyFilters();
        });
      })
    );
    if (domainEntries.length > maxInline) {
      const moreDomBtn = btn(null, () => {
        openMultiSelectMenu(moreDomBtn, {
          label: L("选择来源领域", "Select domains"),
          allLabel: L("全部领域", "All domains"),
          searchable: domainEntries.length > 10,
          searchPlaceholder: L("搜索领域…", "Search domains…"),
          emptyLabel: L("无匹配领域", "No matching domains"),
          resolveAnchor: () => /** @type {HTMLElement | null} */ (domainRow.querySelector(".bl-domain-more")),
          items: domainEntries.map(([dom, cnt]) => ({
            value: dom,
            label: `${domainLabel(dom, lang)} (${cnt})`,
            checked: filters.domains.includes(dom),
            searchText: `${dom} ${domainLabel(dom, "zh")} ${domainLabel(dom, "en")}`,
          })),
          onToggle: (val, checked) => {
            filters.domains = checked ? (filters.domains.includes(val) ? filters.domains : [...filters.domains, val]) : filters.domains.filter(d => d !== val);
            applyFilters();
          },
          onClear: () => { filters.domains = []; applyFilters(); },
        });
      }, {cls: "bk5-chip bl-domain-more"});
      moreDomBtn.append(L(`全部领域 (${domainEntries.length})`, `All domains (${domainEntries.length})`), icon("chevron", {size: 12, cls: "uni-chevron"}));
      domainRow.append(moreDomBtn);
    }

    fillSelect(originSelect, [
      ["all", L(`全部来源 (${facets.origin.all})`, `All sources (${facets.origin.all})`)],
      ["official", L(`威世智官方 (${facets.origin.official})`, `Official (${facets.origin.official})`)],
      ["3p", L(`第三方 (${facets.origin["3p"]})`, `Third-Party (${facets.origin["3p"]})`)],
      ["ours", L(`我们的扩充 (${facets.origin.ours})`, `Custom (${facets.origin.ours})`)],
    ], filters.origin);
    fillSelect(editionSelect, [
      ["", L(`全部版本 (${facets.edition[""]})`, `All editions (${facets.edition[""]})`)],
      ["24", L(`仅 2024 (${facets.edition["24"]})`, `2024 only (${facets.edition["24"]})`)],
      ["14", L(`仅 2014 (${facets.edition["14"]})`, `2014 only (${facets.edition["14"]})`)],
    ], filters.edition);
    sortSelect.value = filters.sort;
    resetBtn.disabled = !(filters.rels.length || filters.domains.length || filters.origin !== "all" || filters.edition !== "" || filters.sort !== "default" || filters.q.trim());

    const outsideNote = result.outsideScopeCount > 0
      ? L(`（另有 ${result.outsideScopeCount.toLocaleString("zh-CN")} 条位于当前全局收录范围外）`, ` (${result.outsideScopeCount.toLocaleString()} outside current global scope)`)
      : "";
    statusEl.textContent = L(`共 ${result.edges.length.toLocaleString("zh-CN")} 条引用${outsideNote}`, `${result.edges.length.toLocaleString()} backlinks${outsideNote}`);
    controls.hidden = result.allCount === 0;

    stopObserver();
    listEl.replaceChildren();
    moreWrap.hidden = true;
    moreWrap.replaceChildren();
    currentEdges = result.edges;
    renderedCount = 0;

    if (!currentEdges.length) {
      const msg =
        result.allCount === 0
          ? activeBundle.record?.children?.length
            ? L("当前对象自身暂无直接引用，可从上方「下属章节与小节引用」查看具体小节的反查结果。", "No direct references to this container; check sub-section backlinks above.")
            : L("全库暂无指向该对象的反向引用。", "No backlinks found for this target across the library.")
          : result.inScopeCount === 0
          ? L(`全库共有 ${result.outsideScopeCount.toLocaleString("zh-CN")} 条引用，但全部位于当前全局「收录范围」之外。可在顶栏切换收录范围查看。`, `Found ${result.outsideScopeCount.toLocaleString()} backlinks, all outside your current global scope. Adjust Scope in the top bar to view them.`)
          : L("当前页内筛选条件下没有匹配的引用。", "No backlinks match the active page filters.");
      listEl.append(
        make("div", "bl-empty", [
          make("p", "bl-empty__desc", msg),
          result.inScopeCount > 0 ? btn(L("清空筛选条件", "Clear filters"), () => resetBtn.click(), {cls: "chip bl-action-btn"}) : null,
        ])
      );
      return;
    }

    appendBatch(INITIAL_BATCH);
    if (renderedCount < currentEdges.length && typeof IntersectionObserver === "function") {
      io = new IntersectionObserver(entries => { if (!signal.aborted && entries.some(e => e.isIntersecting)) appendBatch(LOAD_MORE_BATCH); }, {rootMargin: "240px"});
      io.observe(moreWrap);
    }
  }

  const unsubFuzzy = uniStore.subscribe(["backlinksFuzzy"], async st => {
    if (signal.aborted || st.backlinksFuzzy === fuzzyOn) return;
    const prevFuzzy = fuzzyOn;
    fuzzyOn = st.backlinksFuzzy;
    const ticket = ++fuzzyTicket;
    if (fuzzyOn && activeBundle.reprintIds.length && activeBundle.reprintRecords.size < activeBundle.reprintIds.length) {
      const missing = activeBundle.reprintIds.filter(id => !activeBundle.reprintRecords.has(id));
      try {
        const loaded = await loadBacklinkRecords(missing, manifest);
        if (signal.aborted || ticket !== fuzzyTicket) return;
        for (const [k, v] of loaded) activeBundle.reprintRecords.set(k, v);
        siblingMeta = resolveReprintSiblingsMeta(activeBundle, manifest.sources);
      } catch (err) {
        if (signal.aborted || ticket !== fuzzyTicket) return;
        fuzzyOn = prevFuzzy;
        uniStore.setBacklinksFuzzy(prevFuzzy, {persist: false, silent: true});
        document.dispatchEvent(new Event("catalog-controls"));
        if (fuzzyCheckbox) fuzzyCheckbox.checked = prevFuzzy;
        const msg = err instanceof Error ? err.message : String(err);
        statusEl.textContent = L(`重印分片读取失败：${msg}`, `Failed to load reprint shards: ${msg}`);
        return;
      }
    }
    if (signal.aborted || ticket !== fuzzyTicket) return;
    mergedEdges = mergeBacklinkBundle(activeBundle, {fuzzy: fuzzyOn, sourcesMap: manifest.sources, siblingMeta});
    renderResults();
  });
  signal.addEventListener("abort", unsubFuzzy, {once: true});

  renderResults();
}
