// @ts-check
// Class Tree (`classes.html` left column) — every class in one list with its subclasses nested beneath it.

import {bindSearchInput} from "./kit/uni-ui.js?v=b2006b253e6b";
import {resolveSourceDisplay, renderLangBadge, renderSourceTag, setSourceAnchor, classifySourceKind} from "./uni-source.js?v=b2006b253e6b";
import {displayNames} from "./data-client.js?v=b2006b253e6b";
import {el, btn} from "./kit/uni-dom.js?v=b2006b253e6b";
import {icon} from "./kit/uni-icons.js?v=b2006b253e6b";
import {captureListMotion} from "./kit/motion.js?v=b2006b253e6b";
import {bindDisclosure} from "./kit/uni-controls.js?v=b2006b253e6b";
import {filterClassTree, resolveSubclassKind} from "./class-model.js?v=b2006b253e6b";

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

  // A search or filter that hides the class just opened would leave the reader without a place in the tree.
  if (!filterClassTree(classes, state, {subsOf, textOf}).some(row => row.cls.id === activeId)) {
    Object.assign(state, {query: "", src: "", zhOnly: false});
  }

  // -------------------- Search & Filters --------------------
  const query = el("input", "class-query");
  query.type = "search";
  query.placeholder = L("搜索职业、子职、来源", "Search class, subclass, source");
  query.setAttribute("aria-label", query.placeholder);
  query.value = state.query;
  const searchBox = el("div", "class-search-box", [query]);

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
    link.title = [secondary ? `${name} ${secondary}` : name, info?.primaryTitle].filter(Boolean).join("\n");
    if (on) link.setAttribute("aria-current", "true");
    const tier = tierTagOf(cls, sub);
    if (tier) link.append(tier);
    link.append(el("span", "class-sub__name", name));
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
    link.append(el("span", "class-link__name", primary));
    if (secondary) link.append(el("span", "class-link__en", secondary));
    link.title = secondary ? `${primary} ${secondary}` : primary;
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
    const rows = filterClassTree(classes, state, {subsOf, textOf});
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
    const row = node && filterClassTree(classes, state, {subsOf, textOf}).find(r => r.cls.id === activeId);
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

  bindSearchInput(query, value => {
    state.query = value;
    foldedMatches.clear();
    list.scrollTop = 0;
    paint();
  }, {signal});
  srcFilter.onchange = () => {
    state.src = srcFilter.value;
    refilter();
  };

  paint();
  return {
    nodes: [toolbar, filters, list],
    list,
    paint,
    syncSelection,
    foldClass: (classId, opts) => folds.get(classId)?.setOpen(false, opts),
  };
}
