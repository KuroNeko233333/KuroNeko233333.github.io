// @ts-check
// Class Tree (`classes.html` left column) — every class in one list with its subclasses nested beneath it.

import {attachBruteSearch, runPageFulltextSearch} from "./brute-search.js?v=2e41ee97c5a0";
import {resolveSourceDisplay, renderLangBadge, renderSourceTag, setSourceAnchor, classifySourceKind} from "./uni-source.js?v=2e41ee97c5a0";
import {displayNames, siteDataUrl} from "./data-client.js?v=2e41ee97c5a0";
import {el, btn} from "./kit/uni-dom.js?v=2e41ee97c5a0";
import {icon} from "./kit/uni-icons.js?v=2e41ee97c5a0";
import {captureListMotion} from "./kit/motion.js?v=2e41ee97c5a0";
import {bindDisclosure} from "./kit/uni-controls.js?v=2e41ee97c5a0";
import {createSearchField} from "./kit/uni-ui.js?v=2e41ee97c5a0";
import {filterClassTree, resolveSubclassKind} from "./class-model.js?v=2e41ee97c5a0";

/** @typedef {import("../types/uni.js").ClassIndexEntry} ClassIndexEntry */
/** @typedef {import("../types/uni.js").ClassSubclassIndexEntry} ClassSubclassIndexEntry */
/** @typedef {import("../types/uni.js").ClassTreeHandle} ClassTreeHandle */
/** @typedef {import("../types/uni.js").ClassTreeOptions} ClassTreeOptions */
/** @typedef {import("../types/uni.js").ClassTreeRow} ClassTreeRow */
/** @typedef {import("../types/uni.js").Disclosure} Disclosure */

/** @param {MouseEvent} ev */
export const isPlainClick = ev => !ev.button && !ev.metaKey && !ev.ctrlKey && !ev.shiftKey && !ev.altKey;

/**
 * @param {ClassTreeOptions} opts
 * @returns {ClassTreeHandle}
 */
export function createClassTree({
  classes,
  activeId,
  selected,
  state,
  lang,
  manifest = null,
  sourcesMap,
  signal,
  hasTwin,
  subsOf,
  isOutside,
  hrefOf,
  tierTagOf,
  onPick,
  onToggle,
  onFollow,
}) {
  /** @param {string} zh @param {string} en */
  const L = (zh, en) => (lang === "en" ? en : zh);
  const bruteState = (state.brute ||= {
    open: false,
    regex: false,
    caseSensitive: false,
    activeQuery: "",
    clsHits: null,
    subHits: null,
  });

  /** @type {Map<string, string>} */
  const textCache = new Map();
  /** @param {ClassIndexEntry | ClassSubclassIndexEntry} entry */
  const textOf = entry => {
    let text = textCache.get(entry.id);
    if (text === undefined) {
      const info = resolveSourceDisplay(entry.s, {oursSrc: entry.oursSrc, sourcesMap, editionHint: entry.ed, lang});
      text = [entry.zh, entry.en, entry.short, ...(entry.al || []), entry.s, entry.oursSrc, info?.abv, info?.primaryTitle, info?.secondaryTitle]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      textCache.set(entry.id, text);
    }
    return text;
  };

  /** @param {string} subId */
  const findSubHit = subId => bruteState.subHits?.get(subId) || bruteState.subHits?.get(subId.replace(/:efa-bridge$/, "")) || null;
  const bruteActive = () => Boolean(bruteState.open && bruteState.clsHits && bruteState.subHits);

  /** @returns {ClassTreeRow[]} */
  function filterRows() {
    if (!bruteActive()) return filterClassTree(classes, state, {subsOf, textOf});
    const src = state.src;
    const zhOnly = state.zhOnly;
    /** @param {{langs?: string[]}} e */
    const hasZh = e => !Array.isArray(e.langs) || e.langs.includes("zh");
    /** @type {ClassTreeRow[]} */
    const rows = [];
    for (const cls of classes) {
      if (zhOnly && !hasZh(cls)) continue;
      const subs = zhOnly ? subsOf(cls).filter(hasZh) : subsOf(cls);
      const hits = subs.filter(sub => (!src || sub.s === src) && Boolean(findSubHit(sub.id)));
      const clsMatched = (!src || cls.s === src) && Boolean(bruteState.clsHits?.has(cls.id));
      if (!hits.length && !clsMatched) continue;
      rows.push({
        cls,
        group: cls.core ? "core" : cls.featured ? "featured" : "other",
        subs: hits.length ? hits : subs,
        revealed: hits.length > 0,
      });
    }
    return rows;
  }

  // A search or filter that hides the class just opened would leave the reader without a place in the tree.
  if (!filterRows().some(row => row.cls.id === activeId)) {
    Object.assign(state, {query: "", src: "", zhOnly: false});
    Object.assign(bruteState, {open: false, regex: false, caseSensitive: false, activeQuery: "", clsHits: null, subHits: null});
  }

  // -------------------- Search & Filters --------------------
  const searchPlaceholder = L("搜索职业、子职、来源", "Search class, subclass, source");
  const searchField = createSearchField({
    size: "sm",
    cls: "class-search-box",
    inputCls: "class-query",
    placeholder: searchPlaceholder,
    ariaLabel: searchPlaceholder,
    value: state.query,
  });
  const searchBox = searchField.root;
  const query = searchField.input;

  const filters = el("div", "class-tree-filters");
  const srcFilter = el("select", "class-query");
  srcFilter.setAttribute("aria-label", L("按来源筛选", "Filter by source"));
  const srcCodes = new Set([...classes.map(c => c.s), ...classes.flatMap(c => subsOf(c).map(s => s.s))]);
  if (state.src) srcCodes.add(state.src);
  for (const code of ["", ...srcCodes]) {
    const info = code ? resolveSourceDisplay(code, {sourcesMap, lang}) : null;
    const label = !code
      ? L("全部来源", "All Sources")
      : info?.primaryTitle && info.primaryTitle !== info.abv
      ? `${info.abv} · ${info.primaryTitle}`
      : info?.abv || code;
    srcFilter.append(new Option(label, code));
  }
  srcFilter.value = state.src;
  filters.append(srcFilter);
  const hasEnOnly = classes.some(c => [c, ...subsOf(c)].some(e => Array.isArray(e.langs) && !e.langs.includes("zh")));
  if (hasEnOnly) {
    const zhBtn = btn(L("仅看中文", "Has ZH"), () => {
      state.zhOnly = !state.zhOnly;
      zhBtn.setAttribute("aria-pressed", String(state.zhOnly));
      refilter();
    }, {cls: "class-zh-only", pressed: state.zhOnly});
    filters.append(zhBtn);
  }
  if (state.src || state.zhOnly) state.filtersOpen = true;
  const filterBtn = btn(L("筛选", "Filter"), null, {cls: "class-filter-btn", icon: icon("filter", {size: 14})});
  bindDisclosure(filterBtn, filters, {
    open: state.filtersOpen,
    onToggle: open => {
      state.filtersOpen = open;
    },
  });
  const toolbar = el("div", "class-toolbar", [searchBox, filterBtn]);

  // -------------------- Tree --------------------
  const list = el("div", "class-links");
  list.dataset.scrollPreserve = `class-tree:${activeId}`;
  /** @type {Map<string, Disclosure>} */
  const folds = new Map();
  /** Classes the reader folded away while a search or source filter held them open. */
  const foldedMatches = new Set();

  /**
   * @param {ClassIndexEntry} cls
   * @param {ClassSubclassIndexEntry} sub
   */
  function renderSub(cls, sub) {
    const isActiveClass = cls.id === activeId;
    const on = isActiveClass && selected.has(sub.id);
    const {primary, secondary, singleOnly} = displayNames(sub, lang);
    const name = primary || sub.short;
    const info = resolveSourceDisplay(sub.s, {oursSrc: sub.oursSrc, sourcesMap, editionHint: sub.ed, lang});
    const li = el("li", "class-sub" + (on ? " on" : ""));
    li.dataset.key = sub.id;
    li.dataset.k = resolveSubclassKind(sub, sourcesMap).kind;

    if (isActiveClass) {
      const check = el("input", "class-sub__check");
      check.type = "checkbox";
      check.checked = on;
      check.setAttribute("aria-label", L(`加入对比：${name}`, `Add to comparison: ${name}`));
      check.onchange = () => onToggle(sub.id);
      li.append(check);
    }
    const link = el("a", "class-sub__link");
    link.href = hrefOf(cls.id, sub.id);
    const subHit = bruteActive() ? findSubHit(sub.id) : null;
    link.title = [secondary ? `${name} ${secondary}` : name, info?.primaryTitle, subHit?.snippet].filter(Boolean).join("\n");
    if (on) link.setAttribute("aria-current", "true");
    const tier = tierTagOf(cls, sub);
    if (tier) link.append(tier);
    link.append(el("span", "class-sub__name", name));
    if (subHit) {
      link.append(el("span", "class-brute-badge", subHit.count > 1 ? `×${subHit.count >= 50 ? "50+" : subHit.count}` : L("命中", "Hit")));
    }
    const badge = renderLangBadge(singleOnly, {lang, compact: true});
    if (badge) link.append(badge);
    link.addEventListener("click", ev => {
      if (!isPlainClick(ev)) return;
      if (isActiveClass) {
        ev.preventDefault();
        onPick(sub.id);
      }
      onFollow();
    });
    li.append(link);
    if (isOutside(sub)) li.append(el("span", "class-sub__note", L("范围外", "Out of scope")));
    if (sub.from2014) li.append(el("span", "class-sub__note", "2014"));
    const src = el("span", "class-sub__source", info?.abv || sub.s);
    setSourceAnchor(src, info);
    li.append(src);
    return li;
  }

  /** @param {ClassTreeRow} row */
  function renderSubs({cls, subs}) {
    const ul = el("ul", "class-subs", subs.map(s => renderSub(cls, s)));
    ul.classList.toggle("is-comparing", cls.id === activeId && selected.size > 1);
    return ul;
  }

  /** @param {ClassTreeRow} row */
  const isOpen = ({cls, revealed}) => (revealed ? !foldedMatches.has(cls.id) : state.open.has(cls.id));

  /** @param {ClassTreeRow} row */
  function renderNode(row) {
    const {cls, subs, revealed} = row;
    const {primary, secondary, singleOnly} = displayNames(cls, lang);
    const node = el("div", "class-node");
    node.dataset.key = cls.id;
    node.dataset.k = classifySourceKind(cls.s, cls.oursSrc, sourcesMap, cls.ed);
    if (cls.core) node.dataset.core = "";
    node.classList.toggle("current", cls.id === activeId);

    const head = el("div", "class-node__head");
    const twist = subs.length ? btn("", null, {cls: "class-node__twist", icon: icon("chevron", {size: 12})}) : null;
    if (twist) head.append(twist);

    const link = el("a", "class-link");
    link.href = hrefOf(cls.id);
    if (cls.id === activeId) link.setAttribute("aria-current", "page");
    const clsHit = bruteActive() ? bruteState.clsHits?.get(cls.id) || null : null;
    link.append(el("span", "class-link__name", primary));
    if (secondary) link.append(el("span", "class-link__en", secondary));
    if (clsHit) {
      link.append(el("span", "class-brute-badge", clsHit.count > 1 ? `×${clsHit.count >= 50 ? "50+" : clsHit.count}` : L("命中", "Hit")));
    }
    link.title = [secondary ? `${primary} ${secondary}` : primary, clsHit?.snippet].filter(Boolean).join("\n");
    const badge = renderLangBadge(singleOnly, {lang, compact: true});
    if (badge) link.append(badge);
    link.addEventListener("click", ev => {
      if (isPlainClick(ev)) onFollow();
    });
    head.append(link);
    if (!hasTwin(cls)) head.append(renderSourceTag({srcCode: cls.s, oursSrc: cls.oursSrc || null, sourcesMap, editionHint: cls.ed}));
    if (subs.length) head.append(el("span", "class-node__count", String(subs.length)));
    node.append(head);

    if (!twist) return node;
    /** @type {HTMLElement | null} */
    let kids = null;
    node.classList.toggle("open", isOpen(row));
    const fold = bindDisclosure(
      twist,
      open => {
        if (open && !kids) {
          kids = renderSubs(row);
          node.append(kids);
        }
        return [kids];
      },
      {
        open: isOpen(row),
        labels: {open: L(`收起${primary}的子职`, `Hide ${primary} subclasses`), closed: L(`展开${primary}的子职`, `Show ${primary} subclasses`)},
        onToggle: open => {
          if (revealed) foldedMatches[open ? "delete" : "add"](cls.id);
          else state.open[open ? "add" : "delete"](cls.id);
          node.classList.toggle("open", open);
        },
        onSettled: open => {
          if (open) return;
          kids?.remove();
          kids = null;
        },
      }
    );
    folds.set(cls.id, fold);
    return node;
  }

  function paint() {
    const rows = filterRows();
    list.replaceChildren();
    folds.clear();
    let prevGroup = "core";
    for (const row of rows) {
      if (row.group !== prevGroup) {
        const heading = el(
          "div",
          "class-list-group",
          row.group === "featured" ? L("不全书收录的第三方职业", "Featured 3P Classes") : L("其他第三方职业", "Other 3P Classes")
        );
        heading.dataset.key = row.group;
        list.append(heading);
        prevGroup = row.group;
      }
      list.append(renderNode(row));
    }
    if (!rows.length) {
      const empty = el("div", "class-empty", L("没有匹配的职业或子职。", "No matching class or subclass."));
      if (state.src || state.zhOnly) empty.append(" ", L("可以放宽上方的筛选。", "Try relaxing the filters above."));
      list.append(empty);
    }
  }

  function refilter() {
    const settle = captureListMotion(list, ".class-node,.class-list-group");
    foldedMatches.clear();
    list.scrollTop = 0;
    paint();
    settle();
  }

  /** Re-render only the active class after its selection changed, keeping keyboard focus where it was. */
  function syncSelection() {
    const node = [...list.children].find(n => /** @type {HTMLElement} */ (n).dataset.key === activeId);
    const row = node && filterRows().find(r => r.cls.id === activeId);
    if (!node || !row) return;
    const focused = document.activeElement;
    const focusKey = focused && node.contains(focused) ? /** @type {HTMLElement | null} */ (focused.closest(".class-sub"))?.dataset.key : "";
    const focusSelector = focused?.classList.contains("class-sub__check") ? ".class-sub__check" : ".class-sub__link";
    const next = renderNode(row);
    node.replaceWith(next);
    if (!focusKey) return;
    const li = [...next.querySelectorAll(".class-sub")].find(n => /** @type {HTMLElement} */ (n).dataset.key === focusKey);
    /** @type {HTMLElement | null | undefined} */ (li?.querySelector(focusSelector))?.focus({preventScroll: true});
  }

  const bruteCtrl = attachBruteSearch({
    input: query,
    fieldEl: searchBox,
    scopeKey: "class-tree",
    size: "sm",
    getLang: () => lang,
    signal,
    initialOpen: bruteState.open,
    initialRegex: bruteState.regex,
    initialCase: bruteState.caseSensitive,
    onNormalInput: value => {
      state.query = value;
      foldedMatches.clear();
      list.scrollTop = 0;
      paint();
    },
    onToggle: open => {
      bruteState.open = open;
    },
    onFlagsChange: ({regex, caseSensitive}) => {
      bruteState.regex = regex;
      bruteState.caseSensitive = caseSensitive;
    },
    onExitBrute: () => {
      bruteState.open = false;
      bruteState.activeQuery = "";
      bruteState.clsHits = null;
      bruteState.subHits = null;
      state.query = query.value;
      foldedMatches.clear();
      list.scrollTop = 0;
      paint();
    },
    onBruteSubmit: async ({query: rawQ, regex, caseSensitive, isCurrent}) => {
      bruteState.open = true;
      bruteState.regex = regex;
      bruteState.caseSensitive = caseSensitive;
      state.query = rawQ;
      if (!rawQ.trim()) {
        bruteState.activeQuery = "";
        bruteState.clsHits = null;
        bruteState.subHits = null;
        bruteCtrl.clearStatus();
        refilter();
        return;
      }
      const clsMeta = manifest?.fulltext?.pages?.classes;
      if (!clsMeta?.file) {
        bruteCtrl.setStatus(L("暂无职业全文索引。", "Classes full-text shard unavailable."), {error: true});
        return;
      }
      bruteCtrl.setStatus(L("正在加载职业全文分片…", "Loading classes full-text shard…"));
      const res = await runPageFulltextSearch({
        shards: [{id: "classes", url: siteDataUrl(clsMeta.file, {useGzip: manifest?.objectEncoding === "gzip"})}],
        query: rawQ,
        scopeKey: "class-tree",
        options: {regex, caseSensitive, preferredLang: lang, dedupByEntity: true},
        onProgress: p => {
          if (!isCurrent()) return;
          bruteCtrl.setStatus(
            p.phase === "fetching"
              ? L("正在加载职业全文分片…", "Loading classes full-text shard…")
              : L(`正在扫描…（已命中 ${p.hitsSoFar}）`, `Scanning… (${p.hitsSoFar} hit(s))`)
          );
        },
      });
      if (!isCurrent()) return;
      /** @type {Map<string, import("../types/uni.js").PageFulltextHit>} */
      const clsHits = new Map();
      /** @type {Map<string, import("../types/uni.js").PageFulltextHit>} */
      const subHits = new Map();
      for (const h of res.items) {
        if (h.kEn === "Class" || h.kEn === "Class Feature") {
          const key = h.kEn === "Class" ? h.id : h.clsId || "";
          if (key && !clsHits.has(key)) clsHits.set(key, h);
        } else if (h.kEn === "Subclass" || h.kEn === "Subclass Feature") {
          const subKey = (h.kEn === "Subclass" ? h.id : h.subId || "").replace(/:efa-bridge$/, "");
          if (subKey && !subHits.has(subKey)) subHits.set(subKey, h);
          if (h.clsId && !clsHits.has(h.clsId)) clsHits.set(h.clsId, h);
        }
      }
      bruteState.activeQuery = rawQ;
      bruteState.clsHits = clsHits;
      bruteState.subHits = subHits;
      bruteCtrl.setStatus(
        L(
          `命中 ${clsHits.size} 个职业 / ${subHits.size} 个子职`,
          `${clsHits.size} class(es) / ${subHits.size} subclass(es)`
        )
      );
      refilter();
    },
  });
  bruteCtrl.strip.classList.add("class-brute-strip");
  srcFilter.onchange = () => {
    state.src = srcFilter.value;
    refilter();
  };

  paint();
  return {
    nodes: [toolbar, bruteCtrl.strip, filters, list],
    list,
    paint,
    syncSelection,
    foldClass: (classId, opts) => folds.get(classId)?.setOpen(false, opts),
  };
}
