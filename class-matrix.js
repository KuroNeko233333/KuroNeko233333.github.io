// @ts-check
// Subclass Matrix & Side-by-Side Comparison (`classes.html`) — subclasses as rows, subclass levels as columns.

import {resolveTextSide} from "./data-client.js?v=2e41ee97c5a0";
import {renderAstBlocks} from "./ast-renderer.js?v=2e41ee97c5a0";
import {attachBruteSearch, flattenAstPlain, runInlineBruteSearch} from "./brute-search.js?v=2e41ee97c5a0";
import {el, btn} from "./kit/uni-dom.js?v=2e41ee97c5a0";
import {icon} from "./kit/uni-icons.js?v=2e41ee97c5a0";
import {createSearchField, createSegmented} from "./kit/uni-ui.js?v=2e41ee97c5a0";
import {renderLangBadge} from "./uni-source.js?v=2e41ee97c5a0";
import {captureListMotion} from "./kit/motion.js?v=2e41ee97c5a0";
import {bindDisclosure} from "./kit/uni-controls.js?v=2e41ee97c5a0";
import {columnForLevel, subclassGroupOrder} from "./class-model.js?v=2e41ee97c5a0";

/** @typedef {import("../types/uni.js").SubclassDescriptor} SubclassDescriptor */
/** @typedef {import("../types/uni.js").SubclassFeatureEntry} SubclassFeatureEntry */
/** @typedef {import("../types/uni.js").SubclassMatrixHandle} SubclassMatrixHandle */
/** @typedef {import("../types/uni.js").SubclassMatrixOptions} SubclassMatrixOptions */
/** @typedef {import("../types/uni.js").UniLang} UniLang */

/** @type {Record<UniLang, Record<string, string>>} */
const GROUP_LABELS = {
  zh: {off24: "官方 · 2024", off14: "官方 · 2014", ours: "我们的扩充", "3p": "第三方"},
  en: {off24: "Official · 2024", off14: "Official · 2014", ours: "Ours", "3p": "Third-Party"},
};

/**
 * @param {SubclassFeatureEntry} entry
 * @param {UniLang} lang
 * @param {string | null} zhVariant
 * @param {"h3" | "h4"} [headingTag]
 */
function renderFeatureText(entry, lang, zhVariant, headingTag = "h3") {
  const side = resolveTextSide(entry.entity, lang, null, zhVariant).primary;
  const sec = el("section", "class-sub-feature", [el(headingTag, "", side.name || entry.entity.id)]);
  sec.append(renderAstBlocks(side.entries, {lang}, 1));
  return sec;
}

/**
 * @param {SubclassMatrixOptions} opts
 * @returns {SubclassMatrixHandle}
 */
export function createSubclassMatrix({
  subclasses,
  columns,
  edition,
  selected,
  state,
  lang,
  zhVariant,
  signal,
  tierTagOf,
  onToggle,
  onClear,
  onRead,
}) {
  /** @param {string} zh @param {string} en */
  const L = (zh, en) => (lang === "en" ? en : zh);
  const bruteState = (state.brute ||= {
    open: false,
    regex: false,
    caseSensitive: false,
    activeQuery: "",
    hits: null,
  });
  const labels = GROUP_LABELS[lang] || GROUP_LABELS.zh;
  const groupOrder = subclassGroupOrder(edition);
  const outsideCount = subclasses.filter(sc => sc.outside).length;

  const kinds = createSegmented({
    cls: "class-mx-kinds",
    valueAttr: "k",
    ariaLabel: L("来源", "Source"),
    onChange: k => refilter(() => (state.kind = k)),
  });

  const searchPlaceholder = L("搜索子职、特性、来源", "Search subclass, feature, source");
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

  const zhBtn = subclasses.some(sc => sc.singleOnly === "en")
    ? btn(L("仅看中文", "Has ZH"), () => refilter(() => (state.zhOnly = !state.zhOnly)), {cls: "class-zh-only", pressed: state.zhOnly})
    : null;
  const clearBtn = btn(L("清除选择", "Clear Selection"), () => onClear(), {cls: "class-mx-clear"});
  const bar = el("div", "class-mx-bar", [kinds.root, zhBtn, clearBtn, searchBox]);

  const scopeNote = el("span");
  const scopeBtn = btn("", () => refilter(() => (state.showOutside = !state.showOutside)));
  const scope = el("p", "class-mx-scope", [scopeNote, scopeBtn]);
  scope.hidden = !outsideCount;

  const table = el("table", "class-mx");
  const colgroup = el("colgroup", "", [el("col", "class-mx__col-name"), el("col", "class-mx__col-source"), ...columns.map(() => el("col"))]);
  const thead = table.createTHead();
  const headRow = thead.insertRow();
  /** @param {string | Node[]} content */
  const addHead = content => {
    const th = el("th", "", content);
    th.scope = "col";
    headRow.append(th);
  };
  addHead(L("子职", "Subclass"));
  addHead(L("来源", "Source"));
  for (const level of columns) {
    addHead(lang === "en" ? [document.createTextNode("Lv "), el("b", "", String(level))] : [el("b", "", String(level)), document.createTextNode("级")]);
  }
  const tbody = table.createTBody();
  table.prepend(colgroup);
  const wrap = el("div", "class-mx-wrap", [table]);
  wrap.classList.toggle("is-wide", columns.length > 6);
  wrap.style.setProperty("--mx-cols", String(columns.length));
  const root = el("div", "class-matrix", [bar, scope, wrap]);

  /** @type {import("../types/uni.js").InlineBruteEntry[] | null} */
  let bruteEntriesCache = null;
  const getBruteEntries = () => {
    if (!bruteEntriesCache) {
      bruteEntriesCache = subclasses.map(sc => {
        const featParts = sc.entries.flatMap(f => {
          const zhSide = f.entity.text?.zh;
          const enSide = f.entity.text?.en;
          return [
            ...f.names.map(n => n.name),
            zhSide?.name || "",
            enSide?.name || "",
            flattenAstPlain(zhSide?.entries),
            flattenAstPlain(enSide?.entries),
          ];
        });
        return {
          key: sc.id,
          title: [sc.name, sc.secondary, ...sc.altNames].filter(Boolean).join(" "),
          text: [sc.name, ...sc.altNames, sc.secondary, sc.short, sc.abv, sc.fullSource, sc.tagline, ...featParts]
            .filter(Boolean)
            .join("\n"),
        };
      });
    }
    return bruteEntriesCache;
  };

  /** @type {Map<string, HTMLInputElement>} */
  const checks = new Map();

  /** @param {SubclassDescriptor} sc */
  const searchText = sc =>
    [sc.name, ...sc.altNames, sc.secondary, sc.short, sc.abv, sc.fullSource, ...sc.entries.flatMap(f => f.names.map(n => n.name))]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

  /** @param {SubclassDescriptor} sc */
  function renderDetail(sc) {
    const tr = el("tr", "class-mx-detail");
    tr.dataset.k = sc.kind;
    const td = el("td");
    td.colSpan = 2 + columns.length;
    const read = btn(L("和职业特性连起来读", "Read with class features"), () => onRead(sc.id), {cls: "class-mx-read"});
    const text = el("div", "class-mx-detail__body", [el("p", "class-mx-detail__head", [el("span", "", sc.fullSource), read])]);
    const levels = [...new Set(sc.entries.map(f => f.level))].sort((a, b) => a - b);
    const grid = el("div", "class-mx-detail__levels");
    for (const level of levels) {
      grid.append(
        el("section", "class-mx-detail__level", [
          el("h3", "class-mx-detail__no", L(`${level} 级`, `Level ${level}`)),
          ...sc.entries.filter(f => f.level === level).map(f => renderFeatureText(f, lang, zhVariant, "h4")),
        ])
      );
    }
    if (!levels.length) grid.append(el("p", "class-empty", L("这个子职还没有收录任何等级特性。", "No level features are recorded for this subclass.")));
    text.append(grid);
    td.append(text);
    tr.append(td);
    return {tr, text};
  }

  /** @param {SubclassDescriptor} sc */
  function appendRow(sc) {
    const tr = el("tr", "class-mx-row");
    tbody.append(tr);
    tr.dataset.key = sc.id;
    tr.dataset.k = sc.kind;
    const check = el("input");
    check.type = "checkbox";
    check.setAttribute("aria-label", L(`加入对比：${sc.name}`, `Add to comparison: ${sc.name}`));
    check.onchange = () => onToggle(sc.id);
    checks.set(sc.id, check);

    const open = btn("", null, {cls: "class-mx-open"});
    const tier = tierTagOf(sc);
    if (tier) open.append(tier);
    const mxHit = bruteState.open && bruteState.hits ? bruteState.hits.get(sc.id) || null : null;
    open.append(el("span", "class-mx-open__name", sc.name));
    if (sc.secondary) open.append(el("span", "class-mx-open__alt", sc.secondary));
    if (mxHit) {
      open.append(el("span", "class-brute-badge", mxHit.count > 1 ? `×${mxHit.count >= 50 ? "50+" : mxHit.count}` : L("命中", "Hit")));
    }
    const badge = renderLangBadge(sc.singleOnly, {lang, compact: true});
    if (badge) open.append(badge);
    if (sc.outside) open.append(el("span", "class-sub__note", L("范围外", "Out of scope")));
    open.append(icon("chevron", {size: 12, cls: "uni-chevron"}));
    open.title = [sc.name, sc.tagline, mxHit?.snippet].filter(Boolean).join("\n");

    const nameTh = el("th", "class-mx-name", [el("div", "", [check, open])]);
    nameTh.scope = "row";
    const srcTd = el("td", "class-mx-source", [sc.tagEl.cloneNode(true)]);
    if (sc.from2014) srcTd.append(el("span", "class-sub__note", "2014"));
    tr.append(nameTh, srcTd);

    for (const column of columns) {
      const td = tr.insertCell();
      const entries = sc.entries.filter(f => columnForLevel(f.level, columns) === column);
      if (!entries.length) {
        td.append(el("span", "class-mx-none", "—"));
        continue;
      }
      let shownLevel = column;
      entries.forEach((entry, idx) => {
        if (idx) td.append(L("、", ", "));
        if (entry.level !== shownLevel) {
          td.append(el("span", "class-mx-level", L(`${entry.level} 级`, `Lv ${entry.level}`)));
          shownLevel = entry.level;
        }
        td.append(entry.names.map(n => n.name).join(L("、", ", ")));
      });
      td.title = td.textContent || "";
    }

    /** @type {ReturnType<typeof renderDetail> | null} */
    let detail = null;
    tr.classList.toggle("open", state.open.has(sc.id));
    bindDisclosure(
      open,
      show => {
        if (show && !detail) {
          detail = renderDetail(sc);
          tr.after(detail.tr);
        }
        return [detail?.text];
      },
      {
        open: state.open.has(sc.id),
        onToggle: show => {
          state.open[show ? "add" : "delete"](sc.id);
          tr.classList.toggle("open", show);
        },
        onSettled: show => {
          if (show) return;
          detail?.tr.remove();
          detail = null;
        },
      }
    );
  }

  function syncSelection() {
    clearBtn.hidden = !selected.size;
    for (const [id, check] of checks) {
      check.checked = selected.has(id);
      check.closest("tr")?.classList.toggle("on", selected.has(id));
    }
  }

  function paint() {
    const inView = subclasses.filter(sc => (state.showOutside || !sc.outside || selected.has(sc.id)) && !(state.zhOnly && sc.singleOnly === "en"));
    const byGroup = Map.groupBy(inView, sc => sc.group);
    if (state.kind && !byGroup.has(state.kind)) state.kind = "";

    kinds.setOptions(
      ["", ...groupOrder.filter(g => byGroup.has(g))].map(g => ({
        value: g,
        label: g ? labels[g] : L("全部", "All"),
        count: g ? byGroup.get(g)?.length : inView.length,
      })),
      state.kind
    );
    zhBtn?.setAttribute("aria-pressed", String(state.zhOnly));
    scopeNote.textContent = state.showOutside
      ? L(`已临时列出 ${outsideCount} 个范围外子职。`, `Showing ${outsideCount} out-of-scope subclasses. `)
      : L(`另有 ${outsideCount} 个子职在当前资料范围之外。`, `${outsideCount} more subclasses are outside the current scope. `);
    scopeBtn.textContent = state.showOutside ? L("收起范围外", "Current Scope Only") : L("临时显示", "Show Them");
    scopeBtn.setAttribute("aria-pressed", String(state.showOutside));

    const useBrute = Boolean(bruteState.open && bruteState.hits);
    const needle = state.query.trim().toLowerCase();
    const shown = inView.filter(sc => {
      if (state.kind && sc.group !== state.kind) return false;
      if (useBrute) return Boolean(bruteState.hits?.has(sc.id));
      return !needle || searchText(sc).includes(needle);
    });
    checks.clear();
    tbody.replaceChildren();
    shown.forEach(appendRow);
    if (!shown.length) {
      const td = tbody.insertRow().insertCell();
      td.colSpan = 2 + columns.length;
      td.className = "class-empty";
      td.textContent = !inView.length
        ? L("当前资料范围内没有子职。", "No subclasses in the current scope.")
        : L("没有匹配的子职。换个名称，或把来源切回「全部」。", "No matching subclasses. Try another name, or switch the source back to All.");
    }
    syncSelection();
  }

  /** @param {() => void} change */
  function refilter(change) {
    const settle = captureListMotion(wrap, ".class-mx-row");
    change();
    paint();
    settle();
  }

  const bruteCtrl = attachBruteSearch({
    input: query,
    fieldEl: searchBox,
    scopeKey: "class-matrix",
    size: "sm",
    getLang: () => lang,
    signal,
    initialOpen: bruteState.open,
    initialRegex: bruteState.regex,
    initialCase: bruteState.caseSensitive,
    onNormalInput: value => {
      state.query = value;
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
      bruteState.hits = null;
      state.query = query.value;
      paint();
    },
    onBruteSubmit: async ({query: rawQ, regex, caseSensitive, isCurrent}) => {
      bruteState.open = true;
      bruteState.regex = regex;
      bruteState.caseSensitive = caseSensitive;
      state.query = rawQ;
      if (!rawQ.trim()) {
        bruteState.activeQuery = "";
        bruteState.hits = null;
        bruteCtrl.clearStatus();
        refilter(() => {});
        return;
      }
      bruteCtrl.setStatus(L("正在扫描子职全文…", "Scanning subclass text…"));
      const res = await runInlineBruteSearch({
        entries: getBruteEntries(),
        query: rawQ,
        scopeKey: "class-matrix",
        options: {regex, caseSensitive},
        onProgress: p => {
          if (!isCurrent()) return;
          bruteCtrl.setStatus(L(`正在扫描…（已命中 ${p.hitsSoFar}）`, `Scanning… (${p.hitsSoFar} hit(s))`));
        },
      });
      if (!isCurrent()) return;
      bruteState.activeQuery = rawQ;
      bruteState.hits = new Map(res.items.map(h => [h.key, h]));
      bruteCtrl.setStatus(L(`命中 ${res.total} 个子职`, `${res.total} subclass(es) matched`));
      refilter(() => {});
    },
  });
  bar.after(bruteCtrl.strip);
  paint();
  return {root, paint, syncSelection};
}

/**
 * Selected subclasses side by side: one column per subclass, one row per level, full text in every cell.
 * @param {SubclassDescriptor[]} subclasses
 * @param {UniLang} lang
 * @param {string | null} [zhVariant]
 * @returns {HTMLElement}
 */
export function buildComparisonTable(subclasses, lang, zhVariant = null) {
  /** @param {string} zh @param {string} en */
  const L = (zh, en) => (lang === "en" ? en : zh);
  if (subclasses.length < 2) {
    return el(
      "p",
      "class-empty",
      L("在左侧目录或子职总表里勾选两个以上的子职，这里会按等级并排列出全文。", "Tick two or more subclasses in the class tree or the matrix to read them side by side, level by level.")
    );
  }
  const levels = [...new Set(subclasses.flatMap(sc => sc.entries.map(f => f.level)))].sort((a, b) => a - b);
  if (!levels.length) return el("p", "class-empty", L("所选子职都没有收录等级特性。", "None of the selected subclasses has recorded level features."));

  const table = el("table", "class-comparison");
  const headRow = table.createTHead().insertRow();
  const corner = el("th", "class-comparison__level", L("等级", "Level"));
  corner.scope = "col";
  headRow.append(corner);
  for (const sc of subclasses) {
    const th = el("th", "", [sc.name, " ", sc.tagEl.cloneNode(true)]);
    th.scope = "col";
    th.dataset.k = sc.kind;
    headRow.append(th);
  }
  const tbody = table.createTBody();
  for (const level of levels) {
    const tr = tbody.insertRow();
    const th = el("th", "class-comparison__level", String(level));
    th.scope = "row";
    tr.append(th);
    for (const sc of subclasses) {
      const entries = sc.entries.filter(f => f.level === level);
      tr.insertCell().append(...(entries.length ? entries.map(f => renderFeatureText(f, lang, zhVariant)) : [el("span", "class-mx-none", "—")]));
    }
  }
  const wrap = el("div", "class-comparison-wrap", [table]);
  wrap.dataset.cols = String(subclasses.length);
  return wrap;
}
