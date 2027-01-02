// @ts-check
import {activeBounds, slideSelection, setMotion, changeTheme, enter, hidePanel, foldGridPane} from "./kit/motion.js?v=2e41ee97c5a0";
import {initUniSelects} from "./kit/uni-select.js?v=2e41ee97c5a0";
import {positionPopoverMenu} from "./kit/uni-select.js?v=2e41ee97c5a0";
import {createSegmented, mountOverflowNav} from "./kit/uni-ui.js?v=2e41ee97c5a0";
import {closestEl, holdClickedRows} from "./kit/uni-dom.js?v=2e41ee97c5a0";
import {NAV_TABS, resolveOwnedRouteKind, isInPlaceSamePageNavigation} from "./uni-routes.js?v=2e41ee97c5a0";
import {uniStore, STORAGE_KEYS, MODE_OPTIONS, EDITION_OPTIONS, LANG_OPTIONS, normalizeTheme, nextTheme, parseStoredFlag} from "./uni-store.js?v=2e41ee97c5a0";
import {ICON_PATHS} from "./kit/uni-icons.js?v=2e41ee97c5a0";
import {setupTrail, sameTrail, flushScrollMemos} from "./trail.js?v=2e41ee97c5a0";
import {getScopeNote, getEditionNote, getLanguageNotes} from "./manual-sources.js?v=2e41ee97c5a0";
import {evaluateRoll} from "./item-interactions.js?v=2e41ee97c5a0";
import {startRouter, currentKind, followPage} from "./router.js?v=2e41ee97c5a0";
import {mountGlobalSearch} from "./global-search.js?v=2e41ee97c5a0";

/** @typedef {import("../types/uni.js").UniLang} UniLang */
/** @typedef {import("../types/uni.js").UniEdition} UniEdition */
/** @typedef {import("../types/uni.js").UniSourceMode} UniSourceMode */
/** @typedef {import("../types/uni.js").UniTheme} UniTheme */
/** @typedef {import("../types/uni.js").ManifestData} ManifestData */

/** @param {string} id */
const $ = id => document.getElementById(id);
/** @param {string} id */
const req = id => /** @type {HTMLElement} */ (document.getElementById(id));
/** @param {string} id */
const inputEl = id => /** @type {HTMLInputElement | null} */ (document.getElementById(id));
/** @param {unknown} err */
const errMsg = err => (err instanceof Error ? err.message : String(err));

for (const [page, zhLabel] of NAV_TABS) {
  const a = document.createElement("a");
  a.className = "tab";
  a.textContent = zhLabel;
  a.dataset.page = page;
  a.href = page + ".html";
  if (page === "board" && !uniStore.getState().reviewsOn) {
    a.dataset.navHidden = "1";
    a.hidden = true;
  }
  req("tabs").append(a);
}

const navOverflow = mountOverflowNav(req("tabs"), {
  getMoreLabel: () => (uniStore.getState().lang === "en" ? "More" : "更多"),
});

function openManual() {
  const manual = /** @type {HTMLDetailsElement} */ (req("manual"));
  manual.hidden = false;
  manual.open = true;
  const settingsPanel = req("settings-panel");
  if (!settingsPanel.matches(":popover-open")) settingsPanel.showPopover();
  syncTopPopovers();
  queueMicrotask(() => manual.scrollIntoView({block: "start"}));
}

/**
 * @param {string} containerId
 * @param {"mode" | "edition" | "lang"} key
 * @param {ReadonlyArray<{value: string, label: string, labelEn: string}>} rawOptions
 * @param {string} attr
 * @param {string} cls
 * @param {(lang: UniLang) => Record<string, string>} getNotesMap
 */
function buildSegmentedTrack(containerId, key, rawOptions, attr, cls, getNotesMap) {
  const initLang = uniStore.getState().lang;
  const notesMap = getNotesMap(initLang);
  const options = rawOptions.map(opt => ({
    value: opt.value,
    label: initLang === "en" ? opt.labelEn : opt.label,
    title: notesMap[opt.value] || "",
  }));
  return createSegmented({
    mount: $(containerId),
    options,
    value: uniStore.getState()[key],
    buttonCls: cls,
    valueAttr: attr,
    onClickOption(val) {
      if (key === "mode" && val === "manual" && uniStore.getState().mode === "manual") {
        openManual();
        return false;
      }
      return true;
    },
    onChange(val) {
      if (key === "mode") {
        uniStore.setMode(/** @type {UniSourceMode} */ (val));
        if (val === "manual") openManual();
      } else if (key === "edition") {
        uniStore.setEdition(/** @type {UniEdition} */ (val));
      } else if (key === "lang") {
        uniStore.setLang(/** @type {UniLang} */ (val));
      }
    },
  });
}

initUniSelects();

/** @type {(lang: UniLang) => Record<string, string>} */
const scopeNotesFor = lang => Object.fromEntries(MODE_OPTIONS.map(o => [o.value, getScopeNote(o.value, lang)]));
/** @type {(lang: UniLang) => Record<string, string>} */
const editionNotesFor = lang => Object.fromEntries(EDITION_OPTIONS.map(o => [o.value, getEditionNote(o.value, lang)]));

/** @type {Array<["mode" | "edition" | "lang", ReadonlyArray<{value: string, label: string, labelEn: string}>, (lang: UniLang) => Record<string, string>, ReturnType<typeof createSegmented>]>} */
const segTracks = [
  ["mode", MODE_OPTIONS, scopeNotesFor, buildSegmentedTrack("switch", "mode", MODE_OPTIONS, "mode", "seg", scopeNotesFor)],
  ["edition", EDITION_OPTIONS, editionNotesFor, buildSegmentedTrack("edsw", "edition", EDITION_OPTIONS, "ed", "eds", editionNotesFor)],
  ["mode", MODE_OPTIONS, scopeNotesFor, buildSegmentedTrack("settings-switch", "mode", MODE_OPTIONS, "mode", "seg", scopeNotesFor)],
  ["edition", EDITION_OPTIONS, editionNotesFor, buildSegmentedTrack("settings-edsw", "edition", EDITION_OPTIONS, "ed", "eds", editionNotesFor)],
  ["lang", LANG_OPTIONS, getLanguageNotes, buildSegmentedTrack("settings-langsw", "lang", LANG_OPTIONS, "lang", "langs", getLanguageNotes)],
];

/** @type {Array<[string, string, string, number]>} */
const topPopoverSpecs = [
  ["range-panel", "range", "bar", 6],
  ["settings-panel", "settings", "bar", 6],
  ["trail-menu", "trail-more", "footsteps", 4],
];
const topPopoverPairs = topPopoverSpecs
  .map(([panelId, openerId, barId, gap]) => ({panel: $(panelId), opener: $(openerId), bar: $(barId), gap}))
  .filter(
    /** @returns {pair is {panel: HTMLElement, opener: HTMLElement, bar: HTMLElement | null, gap: number}} */
    pair => Boolean(pair.panel && pair.opener)
  );

function syncTopPopovers() {
  for (const {panel, opener, bar, gap} of topPopoverPairs) {
    if (!panel.matches(":popover-open")) continue;
    const minTop = bar ? bar.getBoundingClientRect().bottom + 4 : 0;
    positionPopoverMenu(panel, opener, {align: "end", gap, minTop, maxHeight: 680, matchTriggerWidth: false});
  }
}

for (const {panel, opener} of topPopoverPairs) {
  panel.addEventListener("beforetoggle", e => {
    const ev = /** @type {ToggleEvent} */ (e);
    if (ev.newState !== "open") return;
    for (const other of topPopoverPairs) {
      if (other.panel !== panel && other.panel.matches(":popover-open")) other.panel.hidePopover();
    }
  });
  panel.addEventListener("toggle", () => {
    if (panel.matches(":popover-open")) syncTopPopovers();
  });
  opener.addEventListener("click", () => queueMicrotask(syncTopPopovers));
}
$("manual")?.addEventListener("toggle", () => {
  if ($("settings-panel")?.matches(":popover-open")) syncTopPopovers();
});
window.addEventListener("resize", syncTopPopovers);

/** @type {ManifestData | null} */
let lastManifest = null;
function renderVersionInfo() {
  if (!lastManifest) return;
  const lang = uniStore.getState().lang;
  const en = lang === "en";
  const webVer = /** @type {HTMLMetaElement | null} */ (document.querySelector('meta[name="catalog-version"]'))?.content;
  const sig = String(lastManifest.signature || "");
  const revEl = $("revision");
  if (revEl) {
    revEl.textContent = webVer
      ? en
        ? `Web snapshot ${webVer} · Index ${sig.slice(0, 8)}`
        : `网页快照 ${webVer} · 索引 ${sig.slice(0, 8)}`
      : `${lastManifest.version} · ${sig.slice(0, 10)}`;
  }
  const totals = /** @type {{totalPrimaryEntities?: number, bilingual?: number} | undefined} */ (lastManifest.stats?.totals);
  const totalStr = totals?.totalPrimaryEntities?.toLocaleString(en ? "en-US" : "zh-CN") || "";
  const biStr = totals?.bilingual?.toLocaleString(en ? "en-US" : "zh-CN") || "";
  const countTxt = en
    ? `${totalStr} entries (${biStr} bilingual)`
    : `共收录 ${totalStr} 条规则条目（双语 ${biStr} 条）`;
  const noteEl = $("status-note");
  if (noteEl) noteEl.textContent = webVer ? (en ? `${countTxt} · Static read-only web` : `${countTxt} · 静态只读网页版`) : countTxt;
}

/** @type {string | undefined} */
let paintedTab;
/** @type {UniLang | ""} */
let paintedLang = "";
function paintControls() {
  const page = currentKind();
  const state = uniStore.getState();
  const {lang, mode, edition, reviewsOn, zhAltsOn} = state;
  const en = lang === "en";
  /** @param {string} zh @param {string} enTxt */
  const L = (zh, enTxt) => (en ? enTxt : zh);
  const langChanged = paintedLang !== lang;
  paintedLang = lang;
  document.documentElement.lang = en ? "en" : "zh-CN";
  const tabs = $("tabs");
  if (!tabs) return;

  for (const [slug, zhL, enL] of NAV_TABS) {
    const el = /** @type {HTMLElement | null} */ (tabs.querySelector(`.tab[data-page="${slug}"]`));
    if (!el) continue;
    el.textContent = en ? enL : zhL;
    if (slug === "board") {
      el.dataset.navHidden = reviewsOn ? "0" : "1";
      el.hidden = !reviewsOn;
    }
  }

  let extra = /** @type {HTMLAnchorElement | null} */ (tabs.querySelector(".extra-tab"));
  const switched = paintedTab !== page;
  const before = switched && paintedTab ? activeBounds(tabs, ".tab.on:not([hidden])") : null;
  if (page && !NAV_TABS.some(([k]) => k === page)) {
    if (!extra) {
      extra = document.createElement("a");
      extra.className = "tab extra-tab";
      tabs.append(extra);
    }
    extra.dataset.page = page;
    extra.href = location.href;
    extra.textContent = document.title.split(" · ")[0];
  } else {
    extra?.remove();
  }
  for (const node of tabs.querySelectorAll(".tab:not(.uni-tabs-more)")) {
    const a = /** @type {HTMLElement} */ (node);
    const active = a.dataset.page === page;
    a.classList.toggle("on", active);
    if (active) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
  navOverflow.refresh();
  if (switched) {
    paintedTab = page;
    const activeTab = /** @type {HTMLElement | null} */ (tabs.querySelector(".tab.on:not([hidden])"));
    if (activeTab) slideSelection(tabs, before, activeTab);
  }

  for (const [key, rawOptions, getNotes, track] of segTracks) {
    if (langChanged) {
      const notesMap = getNotes(lang);
      track.setOptions(
        rawOptions.map(opt => ({
          value: opt.value,
          label: en ? opt.labelEn : opt.label,
          title: notesMap[opt.value] || "",
        })),
        state[key],
        {animate: false}
      );
    } else {
      track.setValue(state[key], {animate: true});
    }
  }
  for (const rawTitle of document.querySelectorAll("#range-panel .range-title[data-title-en], #settings-panel .range-title[data-title-en]")) {
    const title = /** @type {HTMLElement} */ (rawTitle);
    if (!title.dataset.titleZh) title.dataset.titleZh = title.textContent || "";
    title.textContent = en ? title.dataset.titleEn || "" : title.dataset.titleZh;
  }

  const barEl = $("bar");
  if (barEl) barEl.setAttribute("aria-label", L("主导航", "Primary navigation"));
  tabs.setAttribute("aria-label", L("页面", "Pages"));
  const trailBack = $("trail-back");
  if (trailBack) {
    const lbl = L("返回", "Back");
    trailBack.title = lbl;
    trailBack.setAttribute("aria-label", lbl);
  }
  const trailForward = $("trail-forward");
  if (trailForward) {
    const lbl = L("前进", "Forward");
    trailForward.title = lbl;
    trailForward.setAttribute("aria-label", lbl);
  }
  const trailMore = $("trail-more");
  if (trailMore) {
    trailMore.title = L("这个标签页里看过的条目", "Entries viewed in this tab");
    const moreLbl = trailMore.querySelector(".trail-more-label");
    if (moreLbl) moreLbl.textContent = L("浏览记录", "History");
  }

  const scopeNote = getScopeNote(mode, lang);
  const scopeNoteEl = $("scope-note");
  const rangeNoteEl = $("range-note");
  if (scopeNoteEl) scopeNoteEl.textContent = scopeNote;
  if (rangeNoteEl) rangeNoteEl.textContent = scopeNote;
  const edNote = $("ed-note");
  if (edNote) edNote.textContent = getEditionNote(edition, lang);

  const rangePanel = $("range-panel");
  if (rangePanel) rangePanel.setAttribute("aria-label", L("收录范围与规则版本", "Scope & edition"));
  $("switch")?.setAttribute("aria-label", L("来源模式", "Scope"));
  $("edsw")?.setAttribute("aria-label", L("版本", "Edition"));
  $("settings-switch")?.setAttribute("aria-label", L("资料范围", "Scope"));
  $("settings-edsw")?.setAttribute("aria-label", L("规则版本", "Edition"));
  $("settings-langsw")?.setAttribute("aria-label", L("优先语言", "Language"));
  const settingsHeading = document.querySelector("#settings-panel h1");
  if (settingsHeading) settingsHeading.textContent = L("设置", "Settings");

  const rangeBtn = $("range");
  if (rangeBtn) {
    const rangeTitle = L("收录范围与规则版本", "Scope & edition");
    rangeBtn.title = rangeTitle;
    rangeBtn.setAttribute("aria-label", rangeTitle);
  }
  const rangeLabel = $("range-label");
  if (rangeLabel) rangeLabel.textContent = L("收录", "Scope");
  const rangeMode = $("range-mode");
  if (rangeMode) rangeMode.textContent = $("switch")?.querySelector(".on")?.textContent || "";
  const rangeEd = $("range-ed");
  if (rangeEd) rangeEd.textContent = $("edsw")?.querySelector(".on")?.textContent || "";

  const sbSearchBtn = $("sbsearch");
  if (sbSearchBtn) {
    sbSearchBtn.title = L("全站搜索（/）", "Global Search (/)");
    sbSearchBtn.setAttribute("aria-label", L("全站搜索", "Global Search"));
    const sbSpan = sbSearchBtn.querySelector("span");
    if (sbSpan) sbSpan.textContent = L("全站搜索", "Search");
  }
  const settingsBtn = $("settings");
  if (settingsBtn) {
    const settingsTitle = L("语言、译本与资料设置", "Language, translation variants & settings");
    settingsBtn.title = settingsTitle;
    settingsBtn.setAttribute("aria-label", settingsTitle);
  }
  const zhAltsBox = inputEl("zh-alts-on");
  if (zhAltsBox) zhAltsBox.checked = zhAltsOn;
  const zhAltsTxt = $("zh-alts-setting-text");
  if (zhAltsTxt) zhAltsTxt.textContent = L("显示不同译本切换", "Show translation variant switchers");
  const cjkSpBox = inputEl("cjk-spacing-on");
  if (cjkSpBox) cjkSpBox.checked = state.cjkSpacing;
  const cjkSpTxt = $("cjk-spacing-setting-text");
  if (cjkSpTxt) {
    cjkSpTxt.textContent = L("中西文与数字之间加空格", "Add spaces between Chinese & Latin/numbers");
  }
  const mechOnBox = inputEl("mechanics-on");
  if (mechOnBox) mechOnBox.checked = state.mechanicsOn;
  const mechOnTxt = $("mechanics-on-setting-text");
  if (mechOnTxt) {
    mechOnTxt.textContent = L("显示结构按钮", "Show structure buttons");
  }
  const mechDefaultLabel = $("mechanics-default-label");
  if (mechDefaultLabel) mechDefaultLabel.hidden = !state.mechanicsOn;
  const mechBox = inputEl("mechanics-default-on");
  if (mechBox) mechBox.checked = state.mechanicsDefault;
  const mechTxt = $("mechanics-setting-text");
  if (mechTxt) {
    mechTxt.textContent = L("默认展开条目的规则结构拆解", "Expand structured rule breakdowns by default");
  }
  const plainTxt = $("plain-setting-text");
  if (plainTxt) plainTxt.textContent = L("简洁版：大厅不显示图片和说明文字", "Minimal mode: hide hall artwork and blurbs");
  const motionTxt = $("motion-setting-text");
  if (motionTxt) motionTxt.textContent = L("动画效果", "Animations");
  const reviewsTxt = $("reviews-setting-text");
  if (reviewsTxt) reviewsTxt.textContent = L("显示站长评价（档位、点评、批注）", "Show owner reviews (tiers, notes & highlights)");
  const blFuzzyBox = inputEl("backlinks-fuzzy-on");
  if (blFuzzyBox) blFuzzyBox.checked = state.backlinksFuzzy;
  const blFuzzyTxt = $("backlinks-fuzzy-setting-text");
  if (blFuzzyTxt) {
    blFuzzyTxt.textContent = L("反查模糊匹配", "Fuzzy backlink matching");
  }
  const blFuzzyNote = $("backlinks-fuzzy-note");
  if (blFuzzyNote) {
    blFuzzyNote.textContent = L(
      "开启后合并关联重印版本的引用（尤其用于连通 2014 与 2024 版规则重印条目）。",
      "Merge references across reprinted editions (especially linking 2014 and 2024 rules)."
    );
  }
  const manualSummary = document.querySelector("#manual > summary");
  if (manualSummary) manualSummary.textContent = L("手动选书", "Manual Book Selection");
  const manualLoading = $("manual-loading");
  if (manualLoading) manualLoading.textContent = L("正在读取书目…", "Loading books…");
  const manualQuery = inputEl("manual-query");
  if (manualQuery) {
    manualQuery.placeholder = L("搜索中文书名、英文书名或缩写", "Search title or abbreviation");
    manualQuery.setAttribute("aria-label", L("搜索书目", "Search books"));
  }
  const manualPresets = document.querySelector(".manual-presets");
  if (manualPresets) manualPresets.setAttribute("aria-label", L("快捷勾选", "Quick presets"));
  /** @type {Record<string, [string, string]>} */
  const presetLabels = {
    rec: ["照推荐勾选", "Recommended"],
    official: ["只勾官方", "Official only"],
    all: ["全选", "Select all"],
    none: ["全不选", "Select none"],
  };
  for (const [key, [zhLbl, enLbl]] of Object.entries(presetLabels)) {
    const btn = document.querySelector(`[data-manual-preset="${key}"]`);
    if (btn) btn.textContent = L(zhLbl, enLbl);
  }
  const manualNote = $("manual-note");
  if (manualNote) {
    manualNote.textContent = L(
      "勾选 = 显示这些书的内容；排除 = 一定隐藏命中的条目，即使相关的其他书已勾选。",
      "Checked books are shown; excluded books hide matching entries even if another checked book includes them."
    );
  }
  const manualEmpty = $("manual-empty");
  if (manualEmpty) manualEmpty.textContent = L("没有符合的书目。", "No matching books.");
  const versionSummary = document.querySelector("#version-info > summary");
  if (versionSummary) versionSummary.textContent = L("资料版本", "Data Version");
  renderVersionInfo();

  const brandEl = $("brand");
  if (brandEl) {
    const brandTitle = L("5e全书 · 返回大厅", "5etools · Adventurer's Hall");
    brandEl.title = brandTitle;
    brandEl.setAttribute("aria-label", brandTitle);
    const brandSpan = brandEl.querySelector("span");
    if (brandSpan) brandSpan.textContent = L("5e全书", "5etools");
  }
  const filterBtn = $("filter-button");
  if (filterBtn) {
    const baseTip = L("高级筛选与排序", "Advanced filters & sorting");
    const cnt = filterBtn.dataset.count;
    const fullTip = cnt ? `${baseTip} (${cnt})` : baseTip;
    filterBtn.title = fullTip;
    filterBtn.setAttribute("aria-label", fullTip);
  }
  const searchInput = inputEl("search");
  if (searchInput) {
    searchInput.placeholder = L("检索中英文名称…", "Search English or Chinese names…");
    searchInput.setAttribute("aria-label", L("搜索列表", "Search list"));
  }
  const resetListBtn = $("reset-list");
  if (resetListBtn) {
    const lbl = L("重置筛选", "Reset filters");
    resetListBtn.title = lbl;
    resetListBtn.setAttribute("aria-label", lbl);
  }
  const quickSortSel = $("quick-sort");
  if (quickSortSel) quickSortSel.setAttribute("aria-label", L("列表排序", "Sort list"));
  const quickDirBtn = $("quick-dir");
  if (quickDirBtn && langChanged) {
    const lbl = L("切换升序 / 降序", "Toggle ascending / descending");
    quickDirBtn.title = lbl;
    quickDirBtn.setAttribute("aria-label", lbl);
  }
  const showListBtn = $("show-list");
  if (showListBtn) {
    const showTitle = L("显示列表", "Show list");
    showListBtn.title = showTitle;
    showListBtn.setAttribute("aria-label", showTitle);
    const showLbl = showListBtn.querySelector(".show-list-label");
    if (showLbl) showLbl.textContent = L("列表", "List");
  }
  const hideListBtn = $("hide-list");
  if (hideListBtn) {
    const hideTitle = L("收起列表", "Collapse list");
    hideListBtn.title = hideTitle;
    hideListBtn.setAttribute("aria-label", hideTitle);
  }
  const gsDialog = $("global-search");
  if (gsDialog) gsDialog.setAttribute("aria-label", L("全站搜索", "Global Search"));
  const gsQuery = inputEl("global-query");
  if (gsQuery) {
    gsQuery.placeholder = L("名称、来源或页码，中英文均可…", "Name, source or page, in either language…");
    gsQuery.setAttribute("aria-label", L("全站搜索", "Global Search"));
  }
  const gsClose = $("global-close");
  if (gsClose) {
    const lbl = L("关闭", "Close");
    gsClose.title = lbl;
    gsClose.setAttribute("aria-label", lbl);
  }
  const gsResults = $("global-results");
  if (gsResults) gsResults.setAttribute("aria-label", L("搜索结果", "Search results"));

  const filterTitle = $("filter-title");
  if (filterTitle) filterTitle.textContent = L("筛选", "Filters");
  const filtersClose = $("filters-close");
  if (filtersClose) {
    const lbl = L("关闭", "Close");
    filtersClose.title = lbl;
    filtersClose.setAttribute("aria-label", lbl);
  }
  /** @type {Record<string, [string, string]>} */
  const filterLbls = {
    field: ["条件", "Field"],
    match: ["匹配", "Match"],
    value: ["值", "Value"],
    min: ["最小", "Min"],
    max: ["最大", "Max"],
    sort: ["排序", "Sort"],
  };
  for (const [key, [zhLbl, enLbl]] of Object.entries(filterLbls)) {
    const el = document.querySelector(`[data-filter-lbl="${key}"]`);
    if (el) el.textContent = L(zhLbl, enLbl);
  }
  const opSel = /** @type {HTMLSelectElement | null} */ ($("operator"));
  if (opSel?.options) {
    for (let i = 0; i < opSel.options.length; i++) {
      const opt = opSel.options[i];
      if (opt.value === "include") opt.textContent = L("包含", "Include");
      else if (opt.value === "exclude") opt.textContent = L("排除", "Exclude");
    }
  }
  const addFilterBtn = $("add-filter");
  if (addFilterBtn) addFilterBtn.textContent = L("添加条件", "Add filter");
  const variantToggle = $("caster-variant-toggle");
  if (variantToggle) variantToggle.textContent = L("含可选扩展法术", "Incl. Optional Class Lists");
  const revBtn = $("reverse");
  if (revBtn && langChanged) {
    const lbl = L("当前升序，点击改为降序", "Ascending (click for descending)");
    revBtn.title = lbl;
    revBtn.setAttribute("aria-label", lbl);
  }
  const resetBtn = $("reset");
  if (resetBtn) resetBtn.textContent = L("重置筛选与排序", "Reset filters & sorting");

  const diceOpenBtn = $("dice-open");
  if (diceOpenBtn) {
    const openTitle = L("打开骰盘", "Open dice tray");
    diceOpenBtn.title = openTitle;
    diceOpenBtn.setAttribute("aria-label", openTitle);
  }
  const diceCloseBtn = $("dice-close");
  if (diceCloseBtn) {
    const closeTitle = L("收起骰盘", "Collapse dice tray");
    diceCloseBtn.title = closeTitle;
    diceCloseBtn.setAttribute("aria-label", closeTitle);
  }
  const diceBox = $("dice-box");
  if (diceBox) {
    diceBox.setAttribute("aria-label", L("骰盘", "Dice Tray"));
    const diceHead = diceBox.querySelector(".dice-head strong");
    if (diceHead) diceHead.textContent = L("掷骰盘", "Dice Tray");
  }
  const diceInput = inputEl("dice-input");
  if (diceInput) {
    diceInput.placeholder = L("输入骰式，如 2d6+3 或 /help", "Enter roll, e.g. 2d6+3 or /help");
    diceInput.setAttribute("aria-label", L("骰式", "Dice expression"));
  }
  const imageView = $("image-view");
  if (imageView) {
    imageView.setAttribute("aria-label", L("查看大图（点击或按 Esc 关闭）", "Image preview (click or press Esc to close)"));
  }
  if (langChanged) {
    document.dispatchEvent(new CustomEvent("uni-lang-change", {detail: {lang}}));
  }
}
document.documentElement.lang = uniStore.getState().lang === "en" ? "en" : "zh-CN";
paintControls();
document.addEventListener("catalog-controls", paintControls);
uniStore.subscribe(["mode", "edition", "lang", "reviewsOn", "zhAltsOn", "cjkSpacing", "mechanicsOn", "mechanicsDefault", "backlinksFuzzy"], paintControls);

uniStore.setThemeTransition(changeTheme);

/** @type {Record<UniTheme, string>} */
const THEME_ICONS = {
  day: ICON_PATHS.sun,
  night: ICON_PATHS.moon,
  system: ICON_PATHS.monitor,
};
const THEME_LABELS = {
  zh: {
    day: "亮色",
    night: "暗色",
    system: "跟随系统",
    /**
     * @param {string} next
     * @param {string} current
     */
    switchTo: (next, current) => `切换为${next}（当前：${current}）`,
  },
  en: {
    day: "Light",
    night: "Dark",
    system: "System",
    /**
     * @param {string} next
     * @param {string} current
     */
    switchTo: (next, current) => `Switch to ${next} (current: ${current})`,
  },
};

function paintThemeButton() {
  const btn = $("theme");
  if (!btn) return;
  const {theme, resolvedTheme, lang} = uniStore.getState();
  const ui = THEME_LABELS[lang === "en" ? "en" : "zh"];
  const next = nextTheme(theme);
  const label = ui.switchTo(ui[next], ui[theme]);
  btn.innerHTML =
    '<svg width="17" height="17" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    THEME_ICONS[theme] +
    "</svg>";
  btn.title = label;
  btn.setAttribute("aria-label", label);
  btn.dataset.theme = theme;
  btn.dataset.resolvedTheme = resolvedTheme;
}

let themeTicket = 0;
let queuedTheme = uniStore.getState().theme;

/**
 * @param {UniTheme} theme
 * @param {{persist?: boolean, source?: string}} [opts]
 * @param {number | null} [ticket]
 */
function applyThemePreference(theme, {persist = true, source = "user"} = {}, ticket = null) {
  if (ticket != null && ticket !== themeTicket) return;
  queuedTheme = theme;
  uniStore.setTheme(theme, {persist, silent: true, source});
  paintThemeButton();
}

/**
 * @param {UniTheme} next
 * @param {{persist?: boolean, source?: string}} [opts]
 */
function switchThemePreference(next, {persist = true, source = "user"} = {}) {
  const ticket = ++themeTicket;
  queuedTheme = next;
  const {resolvedTheme: oldResolved} = uniStore.getState();
  if (uniStore.resolveCurrentTheme(next) !== oldResolved) {
    changeTheme(() => applyThemePreference(next, {persist, source}, ticket));
  } else {
    applyThemePreference(next, {persist, source}, ticket);
  }
}

paintThemeButton();
uniStore.subscribe(["theme", "resolvedTheme", "lang"], paintThemeButton);

// Settings toggles (reactive in-place via `uniStore`, zero full-page reloads)
{
  const box = inputEl("plain");
  if (box) {
    box.checked = uniStore.getState().plain;
    box.onchange = () => uniStore.setPlain(box.checked);
  }
}
{
  const box = inputEl("motion");
  if (box) {
    box.checked = uniStore.getState().motion;
    setMotion(box.checked);
    box.onchange = () => {
      uniStore.setMotionPref(box.checked);
      setMotion(box.checked);
    };
  }
  uniStore.subscribe(["motion"], st => {
    const b = inputEl("motion");
    if (b) b.checked = st.motion;
    setMotion(st.motion);
  });
}
{
  const box = inputEl("reviews-on");
  if (box) {
    box.checked = uniStore.getState().reviewsOn;
    box.onchange = () => uniStore.setReviewsOn(box.checked);
  }
}
{
  const box = inputEl("zh-alts-on");
  if (box) {
    box.checked = uniStore.getState().zhAltsOn;
    box.onchange = () => uniStore.setZhAltsOn(box.checked);
  }
}
{
  const box = inputEl("cjk-spacing-on");
  if (box) {
    box.checked = uniStore.getState().cjkSpacing;
    box.onchange = () => uniStore.setCjkSpacing(box.checked);
  }
}
{
  const box = inputEl("mechanics-on");
  if (box) {
    box.checked = uniStore.getState().mechanicsOn;
    box.onchange = () => {
      uniStore.setMechanicsOn(box.checked);
      if ($("settings-panel")?.matches(":popover-open")) syncTopPopovers();
    };
  }
}
{
  const box = inputEl("mechanics-default-on");
  if (box) {
    box.checked = uniStore.getState().mechanicsDefault;
    box.onchange = () => uniStore.setMechanicsDefault(box.checked);
  }
}
{
  const box = inputEl("backlinks-fuzzy-on");
  if (box) {
    box.checked = uniStore.getState().backlinksFuzzy;
    box.onchange = () => uniStore.setBacklinksFuzzy(box.checked);
  }
}

req("theme").onclick = () => {
  const old = queuedTheme;
  history.replaceState({...history.state, theme: old}, "");
  const next = nextTheme(old);
  history.pushState({...history.state, ...sameTrail(), theme: next}, "", location.href);
  switchThemePreference(next);
};
req("reset-list").onclick = () => {
  const search = inputEl("search");
  if (search) search.value = "";
  req("reset").click();
};
const isCoarsePointer = () => Boolean(typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)")?.matches);
const syncVisualViewportBottom = () => {
  const vv = typeof window !== "undefined" ? window.visualViewport : null;
  if (!vv) return;
  const inset = Math.max(0, Math.round(window.innerHeight - (vv.height + vv.offsetTop)));
  document.documentElement.style.setProperty("--vv-bottom", `${inset}px`);
};
if (typeof window !== "undefined" && window.visualViewport) {
  window.visualViewport.addEventListener("resize", () => {
    syncVisualViewportBottom();
    syncTopPopovers();
  });
  window.visualViewport.addEventListener("scroll", syncVisualViewportBottom);
}
window.addEventListener("resize", () => {
  if (window.innerWidth > 820 && document.body.dataset.mobileAutoHidden === "1") {
    document.body.dataset.mobileAutoHidden = "0";
    document.body.classList.remove("hide-list");
    const sb = $("show-list");
    if (sb) sb.hidden = true;
  }
});

/** @param {boolean} showList */
function setCatalogListOpen(showList) {
  const mainEl = /** @type {HTMLElement | null} */ (document.querySelector("main"));
  const catalogEl = /** @type {HTMLElement | null} */ (document.querySelector(".catalog"));
  const showBtn = req("show-list");
  if (window.innerWidth <= 820) {
    flushScrollMemos();
    document.body.dataset.mobileAutoHidden = "0";
    document.body.classList.toggle("hide-list", !showList);
    showBtn.hidden = showList;
    if (showList) {
      if (typeof history.state?.listTop === "number") {
        req("list").scrollTop = history.state.listTop;
      } else {
        document.querySelector("#rows [aria-current]")?.scrollIntoView({block: "nearest"});
      }
    } else {
      enter(showBtn, {x: -8, ms: 200});
    }
    history.replaceState({...history.state, mobilePane: showList ? "list" : "detail"}, "");
    return;
  }
  foldGridPane(mainEl, catalogEl, showList, {
    classHost: document.body,
    collapsedClass: "hide-list",
    onToggle(open) {
      if (open) {
        showBtn.hidden = true;
      } else {
        showBtn.hidden = false;
        enter(showBtn, {x: -8, ms: 220});
      }
    },
  });
}
req("hide-list").onclick = e => {
  const fromKeyboard = e.detail === 0;
  setCatalogListOpen(false);
  if (fromKeyboard) req("show-list").focus({preventScroll: true});
};
req("show-list").onclick = e => {
  const fromKeyboard = e.detail === 0;
  setCatalogListOpen(true);
  if (fromKeyboard) req("hide-list").focus({preventScroll: true});
};

// Dice Roller
/** @param {boolean} show */
function toggleDice(show) {
  const box = req("dice-box");
  if (show) {
    box.hidden = false;
    box.inert = false;
    syncVisualViewportBottom();
    enter(box, {y: 8, ms: 200});
  } else {
    hidePanel(box);
  }
  const opener = req("dice-open");
  opener.hidden = show;
  opener.setAttribute("aria-expanded", String(show));
  if (show && !isCoarsePointer()) req("dice-input").focus();
  else if (!show) opener.focus();
}
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && !$("dice-box")?.hidden && !document.querySelector("dialog[open], :popover-open")) {
    toggleDice(false);
  }
});
$("filters-close")?.addEventListener("click", () => {
  /** @type {HTMLDialogElement | null} */ ($("filters"))?.close();
});
/** @param {string} text */
function addDiceLine(text) {
  const p = document.createElement("p");
  p.textContent = text;
  const log = req("dice-log");
  log.append(p);
  log.scrollTop = log.scrollHeight;
}
req("dice-open").onclick = () => toggleDice(true);
req("dice-close").onclick = () => toggleDice(false);
document.addEventListener("catalog-roll", e => addDiceLine(/** @type {CustomEvent<string>} */ (e).detail));
req("dice-form").onsubmit = e => {
  e.preventDefault();
  const input = /** @type {HTMLInputElement} */ (req("dice-input"));
  const expr = input.value.trim();
  if (!expr) return;
  input.value = "";
  if (expr === "/clear") {
    req("dice-log").replaceChildren();
    return;
  }
  if (expr === "/help") {
    addDiceLine(
      uniStore.getState().lang === "en"
        ? "Enter a dice expression and press Enter, e.g. 1d20+5. /clear clears the log."
        : "输入骰式后按回车，例如 1d20+5。/clear 清空记录。"
    );
    return;
  }
  try {
    const {total, details} = evaluateRoll(expr);
    addDiceLine(expr + " = " + total + (details.length ? "　" + details.join("，") : ""));
  } catch (err) {
    addDiceLine(expr + " · " + errMsg(err));
  }
};

document.addEventListener("catalog-manifest", e => {
  lastManifest = /** @type {CustomEvent<ManifestData>} */ (e).detail;
  renderVersionInfo();
});

mountGlobalSearch();

// Close modal dialog when both press & release land outside its bounds
/** @type {HTMLDialogElement | null} */
let pressOutside = null;
/**
 * @param {HTMLDialogElement} d
 * @param {MouseEvent} e
 */
const outsideOf = (d, e) => {
  const r = d.getBoundingClientRect();
  return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
};
document.addEventListener(
  "pointerdown",
  e => {
    if (document.querySelector(":popover-open")) {
      pressOutside = null;
      return;
    }
    const d = e.target;
    pressOutside =
      d instanceof HTMLDialogElement && d.open && d.matches(":modal") && !d.hasAttribute("data-keep-open") && outsideOf(d, e)
        ? d
        : null;
  },
  true
);
document.addEventListener(
  "click",
  e => {
    const d = pressOutside;
    pressOutside = null;
    if (d && e.target === d && d.open && outsideOf(d, e)) d.close();
  },
  true
);

window.addEventListener("popstate", () => {
  const next = normalizeTheme(history.state?.theme ?? queuedTheme);
  if (next === queuedTheme) return;
  switchThemePreference(next);
});

window.addEventListener("storage", e => {
  if (e.key === STORAGE_KEYS.backlinksFuzzy) {
    uniStore.setBacklinksFuzzy(parseStoredFlag(e.newValue, true), {persist: false, source: "storage"});
    return;
  }
  if (e.key !== STORAGE_KEYS.theme) return;
  const next = normalizeTheme(e.newValue);
  if (next === queuedTheme) return;
  switchThemePreference(next, {persist: false, source: "storage"});
});

// A result chosen from global search hands focus to the content it opened, not back to the trigger.
function focusContent() {
  const main = /** @type {HTMLElement | null} */ (document.querySelector("main"));
  const target = main?.hidden ? $("reading") : $("detail");
  target?.focus({preventScroll: true});
}

// SPA link interception across all owned pages
const searchDialog = /** @type {HTMLDialogElement} */ (req("global-search"));
document.addEventListener(
  "click",
  e => {
    if (e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    const a = /** @type {HTMLAnchorElement | null} */ (closestEl(e.target, "a[href]"));
    if (!a || a.target === "_blank") return;
    const u = new URL(a.href, location.href);
    if (u.origin !== location.origin) return;
    const name = resolveOwnedRouteKind(u.pathname);
    if (!name) return;
    const isTab = a.classList.contains("tab");
    const fromSearch = searchDialog.contains(a);
    const fromCatalogRow = Boolean(a.closest("#rows"));
    if (!isTab && !fromSearch && isInPlaceSamePageNavigation(location.href, u, currentKind(), {fromCatalogRow})) {
      // Same-page in-place navigation handled by router / reader click listeners
      return;
    }
    e.preventDefault();
    if (searchDialog.open) searchDialog.close();
    if (fromSearch) req("sbsearch").blur();
    if (isTab && name === currentKind()) return;
    followPage(name, isTab ? null : u)
      .then(() => fromSearch && focusContent())
      .catch(err => {
        req("count").textContent = errMsg(err);
      });
  },
  true
);

setupTrail();
holdClickedRows();
startRouter().catch(err => {
  const prefix = uniStore.getState().lang === "en" ? "Failed to load data: " : "资料读取失败：";
  req("count").textContent = prefix + errMsg(err);
});
