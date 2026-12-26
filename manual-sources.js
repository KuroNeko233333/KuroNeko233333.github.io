// @ts-check
import {el as make} from "./kit/uni-dom.js?v=b2006b253e6b";
import {bindSearchInput} from "./kit/uni-ui.js?v=b2006b253e6b";

/** @typedef {import("../types/uni.js").SourceBookMeta} SourceBookMeta */
/** @typedef {import("../types/uni.js").UniManualUpdate} UniManualUpdate */
/** @typedef {import("../types/uni.js").UniScopeContext} UniScopeContext */

export const sourceSections = {
  core: "核心规则",
  supplement: "官方扩展",
  setting: "设定集与模组",
  ours: "我们的扩充",
  thirdparty: "第三方",
  partner: "扩展包与合作",
  other: "其他与测试版",
};

export const scopeNotes = {
  rec: "显示威世智官方、甲乙两档第三方资料和我们的扩充。默认推荐。",
  official: "只显示威世智（WotC）官方资料。",
  all: "在推荐范围之外再加上其余第三方资料。怪物页默认隐藏纯冒险模组专属生物。",
  brew: "只显示甲乙两档第三方资料和我们的扩充。",
  manual: "按勾选和排除的书筛选，也可从现有范围开始。",
};

export const editionNotes = {
  "24": "优先显示新版（2024）重印。没有对应新版的旧条目照常保留。",
  "14": "优先显示旧版（2014）重印。没有对应旧版的新条目照常保留。",
  "": "同时显示两版规则。",
};

export const languageNotes = {
  zh: "列表与正文优先显示中文；仅有英文的条目原样显示英文（语言是展示选项，从不过滤条目）。",
  en: "列表与正文优先显示英文；仅有中文的条目原样显示中文（语言是展示选项，从不过滤条目）。",
};

export const presetModes = new Set(["rec", "official", "all", "brew"]);

/**
 * @param {{official?: boolean; good?: boolean}} book
 * @param {string | null | undefined} preset
 * @returns {boolean}
 */
export function bookInPreset(book, preset) {
  if (preset === "official") return !!book.official;
  if (preset === "rec") return !!(book.official || book.good);
  if (preset === "brew") return !!(!book.official && book.good);
  return preset === "all";
}

/**
 * @param {{s?: string; code?: string; id?: string; official?: boolean; good?: boolean}} book
 * @param {Pick<UniScopeContext, "mode" | "manualSources" | "excludedSources" | "strictManual">} scope
 * @returns {boolean}
 */
export function bookInScope(book, {mode, manualSources, excludedSources, strictManual}) {
  const code = (book.s || book.code || book.id || "").toLowerCase();
  if (mode === "manual") {
    if (excludedSources?.has(code)) return false;
    if (strictManual) return !!manualSources?.has(code);
    return !manualSources?.size || manualSources.has(code);
  }
  return !presetModes.has(mode) || bookInPreset(book, mode);
}

const exclusionTip = "排除：即使条目同时见于其他已勾选的书，也会隐藏。用到这本书作底材或依赖来源的条目也会排除。";
const coreOrder = ["xphb", "xdmg", "xmm", "phb", "dmg", "mm"];
const collator = new Intl.Collator("zh-Hans-CN-u-co-pinyin", {numeric: true, sensitivity: "base"});

/**
 * @typedef {{
 *   code: string;
 *   element: HTMLElement;
 *   box: HTMLInputElement;
 *   exclude: HTMLButtonElement;
 *   exact: string[];
 *   query: string;
 * }} ManualRowEntry
 */

/**
 * @param {HTMLElement} root
 * @param {(update: UniManualUpdate) => void} change
 * @param {(presetKey: string) => void} preset
 * @returns {(entries: SourceBookMeta[] | null, on: Set<string> | null | undefined, off: Set<string> | null | undefined) => void}
 */
export function manualPanel(root, change, preset) {
  const query = /** @type {HTMLInputElement} */ (root.querySelector("#manual-query"));
  const total = /** @type {HTMLElement} */ (root.querySelector("#manual-total"));
  const groupsRoot = /** @type {HTMLElement} */ (root.querySelector("#sources"));
  const empty = /** @type {HTMLElement} */ (root.querySelector("#manual-empty"));
  /** @type {SourceBookMeta[] | undefined} */
  let books;
  /** @type {Array<{element: HTMLDetailsElement; rows: ManualRowEntry[]; count: HTMLElement; clear: HTMLButtonElement}>} */
  let groups = [];
  /** @type {Set<string>} */
  let selected = new Set();
  /** @type {Set<string>} */
  let excluded = new Set();
  /** @type {boolean[] | null} */
  let beforeSearch = null;

  /** @type {NodeListOf<HTMLElement>} */ (root.querySelectorAll("[data-manual-preset]")).forEach(button => {
    button.onclick = () => preset(button.dataset.manualPreset || "");
  });
  bindSearchInput(query, filter);

  function filter() {
    const text = query.value.trim().toLowerCase();
    const terms = text.split(/\s+/).filter(Boolean);
    const searching = !!terms.length;
    const exactCode = searching && groups.some(g => g.rows.some(r => r.code === text));
    const exact = searching && groups.some(g => g.rows.some(r => r.exact.includes(text)));
    if (searching && !beforeSearch) beforeSearch = groups.map(g => g.element.open);
    let count = 0;
    for (const [i, group] of groups.entries()) {
      let shown = 0;
      for (const row of group.rows) {
        row.element.hidden = exactCode
          ? row.code !== text
          : exact
          ? !row.exact.includes(text)
          : !terms.every(term => row.query.includes(term));
        if (!row.element.hidden) shown++;
      }
      group.element.hidden = !shown;
      if (searching) group.element.open = !!shown;
      else if (beforeSearch) group.element.open = beforeSearch[i];
      count += shown;
    }
    if (!searching) beforeSearch = null;
    empty.hidden = !!count || !books;
  }

  /** @param {SourceBookMeta[]} entries */
  function draw(entries) {
    books = entries;
    beforeSearch = null;
    const byGroup = Map.groupBy(entries, b => b.section || "other");
    groups = [];
    for (const [section, title] of Object.entries(sourceSections)) {
      const listItems = byGroup.get(section);
      if (!listItems?.length) continue;
      const group = make("details", "manual-group");
      group.dataset.section = section;
      group.open = section === "core";
      const head = make("summary", "manual-group-head");
      const count = make("span", "manual-group-count");
      const clear = make("button", "manual-secondary");
      clear.type = "button";
      clear.onclick = e => {
        e.preventDefault();
        const codes = listItems.map(b => b.code.toLowerCase());
        change({codes, checked: !codes.every(c => selected.has(c))});
      };
      head.append(make("span", "manual-group-name", title), count, clear);
      const list = make("div", "manual-group-rows");
      const rows = listItems
        .slice()
        .sort((a, b) =>
          section === "core"
            ? coreOrder.indexOf(a.code.toLowerCase()) - coreOrder.indexOf(b.code.toLowerCase())
            : collator.compare(a.zh || a.name || "", b.zh || b.name || "")
        )
        .map(book => {
          const code = book.code.toLowerCase();
          const name = book.zh || book.name || book.code;
          const english = book.en || book.english || "";
          const element = make("div", "manual-book");
          element.dataset.source = book.code;
          const label = make("label", "manual-book-label");
          const box = make("input");
          box.type = "checkbox";
          box.value = book.code;
          box.onchange = () => change({codes: [code], checked: box.checked});
          const titleEl = make("span", "manual-book-name", name);
          titleEl.title = english || name;
          const abbreviation = make("small", "manual-book-code", [book.abv, book.year].filter(Boolean).join(" · "));
          label.append(box, titleEl, abbreviation);
          const exclude = make("button", "manual-secondary manual-exclude", "排除");
          exclude.type = "button";
          exclude.title = exclusionTip;
          exclude.dataset.exclude = book.code;
          exclude.setAttribute("aria-label", "排除 " + book.abv);
          exclude.onclick = () => change({exclude: code});
          element.append(label, exclude);
          list.append(element);
          const normNames = [name, english].map(n => n.toLowerCase().replace(/\s*[（(]\d{4}[）)]$/, ""));
          return {
            code,
            element,
            box,
            exclude,
            exact: [...normNames, (book.abv || "").toLowerCase(), code],
            query: [name, english, book.abv, book.code, book.year, ...(book.aliasedFrom || [])].filter(Boolean).join(" ").toLowerCase(),
          };
        });
      group.append(head, list);
      groups.push({element: group, rows, count, clear});
    }
    groupsRoot.replaceChildren(...groups.map(g => g.element));
    filter();
  }

  return (entries, on, off) => {
    selected = on || new Set();
    excluded = off || new Set();
    if (Array.isArray(entries) && books !== entries) draw(entries);
    let sum = 0;
    for (const group of groups) {
      let count = 0;
      for (const row of group.rows) {
        row.box.checked = selected.has(row.code);
        row.exclude.setAttribute("aria-pressed", String(excluded.has(row.code)));
        if (row.box.checked) count++;
      }
      const size = group.rows.length;
      const all = count === size;
      group.count.textContent = `已选 ${count} / 共 ${size}`;
      group.clear.textContent = all ? "全不选" : "全选";
      group.clear.title = all ? "取消本组全部勾选" : "勾选本组全部书目";
      sum += count;
    }
    total.textContent = `已选 ${sum} 本`;
  };
}
