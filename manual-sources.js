// @ts-check
import {el as make} from "./kit/uni-dom.js?v=2e41ee97c5a0";
import {bindSearchInput, upgradeSearchField} from "./kit/uni-ui.js?v=2e41ee97c5a0";

/** @typedef {import("../types/uni.js").SourceBookMeta} SourceBookMeta */
/** @typedef {import("../types/uni.js").UniLang} UniLang */
/** @typedef {import("../types/uni.js").UniManualUpdate} UniManualUpdate */
/** @typedef {import("../types/uni.js").UniScopeContext} UniScopeContext */

/** @type {Record<string, string>} */
export const sourceSections = {
  core: "核心规则",
  supplement: "官方扩展",
  setting: "设定集与模组",
  ours: "我们的扩充",
  thirdparty: "第三方",
  partner: "扩展包与合作",
  other: "其他与测试版",
};

/** @type {Record<string, string>} */
export const sourceSectionsEn = {
  core: "Core Rules",
  supplement: "Official Supplements",
  setting: "Settings & Adventures",
  ours: "Our Homebrew",
  thirdparty: "Third-Party",
  partner: "Partnered Content",
  other: "Other & UA",
};

/** @type {Record<string, string>} */
export const scopeNotes = {
  rec: "显示威世智官方、甲乙两档第三方资料和我们的扩充。默认推荐。",
  official: "只显示威世智（WotC）官方资料。",
  all: "在推荐范围之外再加上其余第三方资料。怪物页默认隐藏纯冒险模组专属生物。",
  brew: "只显示甲乙两档第三方资料和我们的扩充。",
  manual: "按勾选和排除的书筛选，也可从现有范围开始。",
};

/** @type {Record<string, string>} */
export const scopeNotesEn = {
  rec: "WotC official, top-tier third-party books, and our homebrew. Recommended default.",
  official: "WotC official material only.",
  all: "Everything in Recommended plus remaining third-party books. Adventure-only creatures stay hidden by default on Bestiary.",
  brew: "Top-tier third-party books and our homebrew only.",
  manual: "Filter by checked and excluded books, optionally starting from a preset.",
};

/** @type {Record<string, string>} */
export const editionNotes = {
  "24": "优先显示新版（2024）重印。没有对应新版的旧条目照常保留。",
  "14": "优先显示旧版（2014）重印。没有对应旧版的新条目照常保留。",
  "": "同时显示两版规则。",
};

/** @type {Record<string, string>} */
export const editionNotesEn = {
  "24": "Prefer 2024 reprints; older entries without a 2024 version remain visible.",
  "14": "Prefer 2014 reprints; newer entries without a 2014 version remain visible.",
  "": "Show both 2014 and 2024 editions together.",
};

/** @type {Record<string, string>} */
export const languageNotes = {
  zh: "列表与正文优先显示中文；仅有英文的条目原样显示英文（语言是展示选项，从不过滤条目）。",
  en: "列表与正文优先显示英文；仅有中文的条目原样显示中文（语言是展示选项，从不过滤条目）。",
};

/** @type {Record<string, string>} */
export const languageNotesEn = {
  zh: "Prefer Chinese in lists and text; English-only entries stay in English (language never filters entries).",
  en: "Prefer English in lists and text; Chinese-only entries stay in Chinese (language never filters entries).",
};

/**
 * @param {UniLang} [lang]
 * @returns {Record<string, string>}
 */
export const getSourceSections = (lang = "zh") => (lang === "en" ? sourceSectionsEn : sourceSections);

/**
 * @param {string} mode
 * @param {UniLang} [lang]
 * @returns {string}
 */
export const getScopeNote = (mode, lang = "zh") => (lang === "en" ? scopeNotesEn : scopeNotes)[mode] || "";

/**
 * @param {string} edition
 * @param {UniLang} [lang]
 * @returns {string}
 */
export const getEditionNote = (edition, lang = "zh") => (lang === "en" ? editionNotesEn : editionNotes)[edition] || "";

/**
 * @param {UniLang} [lang]
 * @returns {Record<string, string>}
 */
export const getLanguageNotes = (lang = "zh") => (lang === "en" ? languageNotesEn : languageNotes);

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
const exclusionTipEn = "Exclude: hide entries from this book even if another checked book includes them, including dependent entries.";
const coreOrder = ["xphb", "xdmg", "xmm", "phb", "dmg", "mm"];
const collator = new Intl.Collator("zh-Hans-CN-u-co-pinyin", {numeric: true, sensitivity: "base"});
const enCollator = new Intl.Collator("en", {numeric: true, sensitivity: "base"});

/**
 * @typedef {{
 *   code: string;
 *   book: SourceBookMeta;
 *   element: HTMLElement;
 *   nameEl: HTMLElement;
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
 * @returns {(entries: SourceBookMeta[] | null, on: Set<string> | null | undefined, off: Set<string> | null | undefined, lang?: UniLang) => void}
 */
export function manualPanel(root, change, preset) {
  const query = /** @type {HTMLInputElement} */ (root.querySelector("#manual-query"));
  if (query) upgradeSearchField(query, {size: "sm", cls: "manual-query-field"});
  const total = /** @type {HTMLElement} */ (root.querySelector("#manual-total"));
  const groupsRoot = /** @type {HTMLElement} */ (root.querySelector("#sources"));
  const empty = /** @type {HTMLElement} */ (root.querySelector("#manual-empty"));
  /** @type {SourceBookMeta[] | undefined} */
  let books;
  /** @type {Array<{section: string; element: HTMLDetailsElement; headName: HTMLElement; rows: ManualRowEntry[]; count: HTMLElement; clear: HTMLButtonElement}>} */
  let groups = [];
  /** @type {Set<string>} */
  let selected = new Set();
  /** @type {Set<string>} */
  let excluded = new Set();
  /** @type {boolean[] | null} */
  let beforeSearch = null;
  /** @type {UniLang | null} */
  let langOverride = null;
  /** @returns {UniLang} */
  const currentLang = () => langOverride || (typeof document !== "undefined" && document.documentElement?.lang === "en" ? "en" : "zh");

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
    const lang = currentLang();
    const sections = getSourceSections(lang);
    const byGroup = Map.groupBy(entries, b => b.section || "other");
    groups = [];
    for (const [section, title] of Object.entries(sections)) {
      const listItems = byGroup.get(section);
      if (!listItems?.length) continue;
      const group = make("details", "manual-group");
      group.dataset.section = section;
      group.open = section === "core";
      const head = make("summary", "manual-group-head");
      const headName = make("span", "manual-group-name", title);
      const count = make("span", "manual-group-count");
      const clear = make("button", "manual-secondary");
      clear.type = "button";
      clear.onclick = e => {
        e.preventDefault();
        const codes = listItems.map(b => b.code.toLowerCase());
        change({codes, checked: !codes.every(c => selected.has(c))});
      };
      head.append(headName, count, clear);
      const list = make("div", "manual-group-rows");
      const cmp = lang === "en" ? enCollator : collator;
      const rows = listItems
        .slice()
        .sort((a, b) =>
          section === "core"
            ? coreOrder.indexOf(a.code.toLowerCase()) - coreOrder.indexOf(b.code.toLowerCase())
            : cmp.compare(
                lang === "en" ? a.en || a.english || a.zh || a.name || "" : a.zh || a.name || a.en || "",
                lang === "en" ? b.en || b.english || b.zh || b.name || "" : b.zh || b.name || b.en || ""
              )
        )
        .map(book => {
          const code = book.code.toLowerCase();
          const zhName = book.zh || book.name || book.code;
          const english = book.en || book.english || "";
          const dispName = lang === "en" ? english || zhName : zhName;
          const element = make("div", "manual-book");
          element.dataset.source = book.code;
          const label = make("label", "manual-book-label");
          const box = make("input");
          box.type = "checkbox";
          box.value = book.code;
          box.onchange = () => change({codes: [code], checked: box.checked});
          const titleEl = make("span", "manual-book-name", dispName);
          titleEl.title = lang === "en" ? zhName || dispName : english || dispName;
          const abbreviation = make("small", "manual-book-code", [book.abv, book.year].filter(Boolean).join(" · "));
          label.append(box, titleEl, abbreviation);
          const exclude = make("button", "manual-secondary manual-exclude", lang === "en" ? "Exclude" : "排除");
          exclude.type = "button";
          exclude.title = lang === "en" ? exclusionTipEn : exclusionTip;
          exclude.dataset.exclude = book.code;
          exclude.setAttribute("aria-label", `${lang === "en" ? "Exclude " : "排除 "}${book.abv}`);
          exclude.onclick = () => change({exclude: code});
          element.append(label, exclude);
          list.append(element);
          const normNames = [zhName, english].map(n => n.toLowerCase().replace(/\s*[（(]\d{4}[）)]$/, ""));
          return {
            code,
            book,
            element,
            nameEl: titleEl,
            box,
            exclude,
            exact: [...normNames, (book.abv || "").toLowerCase(), code],
            query: [zhName, english, book.abv, book.code, book.year, ...(book.aliasedFrom || [])].filter(Boolean).join(" ").toLowerCase(),
          };
        });
      group.append(head, list);
      groups.push({section, element: group, headName, rows, count, clear});
    }
    groupsRoot.replaceChildren(...groups.map(g => g.element));
    filter();
  }

  function paintCountsAndLabels() {
    const lang = currentLang();
    const sections = getSourceSections(lang);
    let sum = 0;
    for (const group of groups) {
      group.headName.textContent = sections[group.section] || group.section;
      let count = 0;
      for (const row of group.rows) {
        const zhName = row.book.zh || row.book.name || row.book.code;
        const english = row.book.en || row.book.english || "";
        const dispName = lang === "en" ? english || zhName : zhName;
        row.nameEl.textContent = dispName;
        row.nameEl.title = lang === "en" ? zhName || dispName : english || dispName;
        row.box.checked = selected.has(row.code);
        row.exclude.textContent = lang === "en" ? "Exclude" : "排除";
        row.exclude.title = lang === "en" ? exclusionTipEn : exclusionTip;
        row.exclude.setAttribute("aria-label", `${lang === "en" ? "Exclude " : "排除 "}${row.book.abv}`);
        row.exclude.setAttribute("aria-pressed", String(excluded.has(row.code)));
        if (row.box.checked) count++;
      }
      const size = group.rows.length;
      const all = count === size;
      group.count.textContent = lang === "en" ? `${count} / ${size} selected` : `已选 ${count} / 共 ${size}`;
      group.clear.textContent = lang === "en" ? (all ? "Select none" : "Select all") : all ? "全不选" : "全选";
      group.clear.title =
        lang === "en"
          ? all
            ? "Uncheck all books in this section"
            : "Check all books in this section"
          : all
          ? "取消本组全部勾选"
          : "勾选本组全部书目";
      sum += count;
    }
    total.textContent = lang === "en" ? `${sum} selected` : `已选 ${sum} 本`;
  }

  if (typeof document !== "undefined") {
    document.addEventListener("uni-lang-change", e => {
      if (!books) return;
      const detailLang = /** @type {CustomEvent<{lang?: UniLang}>} */ (e).detail?.lang;
      if (detailLang === "en" || detailLang === "zh") langOverride = detailLang;
      paintCountsAndLabels();
    });
  }

  return (entries, on, off, lang) => {
    if (lang === "en" || lang === "zh") langOverride = lang;
    selected = on || new Set();
    excluded = off || new Set();
    if (Array.isArray(entries) && books !== entries) draw(entries);
    paintCountsAndLabels();
  };
}
