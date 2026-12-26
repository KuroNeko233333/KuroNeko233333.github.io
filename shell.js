// @ts-check
import {activeBounds, slideSelection, setMotion, changeTheme, enter, hidePanel, foldGridPane} from "./kit/motion.js?v=b2006b253e6b";
import {initUniSelects} from "./kit/uni-select.js?v=b2006b253e6b";
import {positionPopoverMenu} from "./kit/uni-select.js?v=b2006b253e6b";
import {createSegmented, mountOverflowNav} from "./kit/uni-ui.js?v=b2006b253e6b";
import {closestEl, holdClickedRows} from "./kit/uni-dom.js?v=b2006b253e6b";
import {NAV_TABS, resolveOwnedRouteKind, isInPlaceSamePageNavigation} from "./uni-routes.js?v=b2006b253e6b";
import {uniStore, STORAGE_KEYS, MODE_OPTIONS, EDITION_OPTIONS, LANG_OPTIONS, normalizeTheme, nextTheme, parseStoredFlag} from "./uni-store.js?v=b2006b253e6b";
import {ICON_PATHS} from "./kit/uni-icons.js?v=b2006b253e6b";
import {setupTrail, sameTrail} from "./trail.js?v=b2006b253e6b";
import {scopeNotes, editionNotes, languageNotes} from "./manual-sources.js?v=b2006b253e6b";
import {evaluateRoll} from "./item-interactions.js?v=b2006b253e6b";
import {startRouter, currentKind, followPage} from "./router.js?v=b2006b253e6b";
import {mountGlobalSearch} from "./global-search.js?v=b2006b253e6b";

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
 * @param {ReadonlyArray<{value: string, label: string}>} rawOptions
 * @param {string} attr
 * @param {string} cls
 * @param {Record<string, string>} notesMap
 */
function buildSegmentedTrack(containerId, key, rawOptions, attr, cls, notesMap) {
  const options = rawOptions.map(opt => ({
    value: opt.value,
    label: opt.label,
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

/** @type {Array<["mode" | "edition" | "lang", ReturnType<typeof createSegmented>]>} */
const segTracks = [
  ["mode", buildSegmentedTrack("switch", "mode", MODE_OPTIONS, "mode", "seg", scopeNotes)],
  ["edition", buildSegmentedTrack("edsw", "edition", EDITION_OPTIONS, "ed", "eds", editionNotes)],
  ["mode", buildSegmentedTrack("settings-switch", "mode", MODE_OPTIONS, "mode", "seg", scopeNotes)],
  ["edition", buildSegmentedTrack("settings-edsw", "edition", EDITION_OPTIONS, "ed", "eds", editionNotes)],
  ["lang", buildSegmentedTrack("settings-langsw", "lang", LANG_OPTIONS, "lang", "langs", languageNotes)],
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

/** @type {string | undefined} */
let paintedTab;
function paintControls() {
  const page = currentKind();
  const state = uniStore.getState();
  const {lang, mode, edition, reviewsOn, zhAltsOn} = state;
  const tabs = req("tabs");

  for (const [slug, zhL, enL] of NAV_TABS) {
    const el = /** @type {HTMLElement | null} */ (tabs.querySelector(`.tab[data-page="${slug}"]`));
    if (!el) continue;
    el.textContent = lang === "en" ? enL : zhL;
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

  for (const [key, track] of segTracks) {
    track.setValue(state[key], {animate: true});
  }
  for (const rawTitle of document.querySelectorAll("#settings-panel .range-title[data-title-en]")) {
    const title = /** @type {HTMLElement} */ (rawTitle);
    if (!title.dataset.titleZh) title.dataset.titleZh = title.textContent || "";
    title.textContent = lang === "en" ? title.dataset.titleEn || "" : title.dataset.titleZh;
  }

  req("scope-note").textContent = req("range-note").textContent = scopeNotes[mode] || "";
  const edNote = $("ed-note");
  if (edNote) edNote.textContent = editionNotes[edition] || "";
  const rangeLabel = $("range-label");
  if (rangeLabel) rangeLabel.textContent = lang === "en" ? "Scope" : "收录";
  req("range-mode").textContent = req("switch").querySelector(".on")?.textContent || "";
  req("range-ed").textContent = req("edsw").querySelector(".on")?.textContent || "";
  const settingsBtn = $("settings");
  if (settingsBtn) {
    const settingsTitle = lang === "en" ? "Language, translation variants & settings" : "语言、译本与资料设置";
    settingsBtn.title = settingsTitle;
    settingsBtn.setAttribute("aria-label", settingsTitle);
  }
  const zhAltsBox = inputEl("zh-alts-on");
  if (zhAltsBox) zhAltsBox.checked = zhAltsOn;
  const zhAltsTxt = $("zh-alts-setting-text");
  if (zhAltsTxt) zhAltsTxt.textContent = lang === "en" ? "Show translation variant switchers" : "显示不同译本切换";
  const cjkSpBox = inputEl("cjk-spacing-on");
  if (cjkSpBox) cjkSpBox.checked = state.cjkSpacing;
  const cjkSpTxt = $("cjk-spacing-setting-text");
  if (cjkSpTxt) {
    cjkSpTxt.textContent = lang === "en" ? "Add spaces between Chinese & Latin/numbers" : "中西文与数字之间加空格";
  }
  const mechOnBox = inputEl("mechanics-on");
  if (mechOnBox) mechOnBox.checked = state.mechanicsOn;
  const mechOnTxt = $("mechanics-on-setting-text");
  if (mechOnTxt) {
    mechOnTxt.textContent = lang === "en" ? "Show structure buttons" : "显示结构按钮";
  }
  const mechDefaultLabel = $("mechanics-default-label");
  if (mechDefaultLabel) mechDefaultLabel.hidden = !state.mechanicsOn;
  const mechBox = inputEl("mechanics-default-on");
  if (mechBox) mechBox.checked = state.mechanicsDefault;
  const mechTxt = $("mechanics-setting-text");
  if (mechTxt) {
    mechTxt.textContent =
      lang === "en" ? "Expand structured rule breakdowns by default" : "默认展开条目的规则结构拆解";
  }
  const blFuzzyBox = inputEl("backlinks-fuzzy-on");
  if (blFuzzyBox) blFuzzyBox.checked = state.backlinksFuzzy;
  const blFuzzyTxt = $("backlinks-fuzzy-setting-text");
  if (blFuzzyTxt) {
    blFuzzyTxt.textContent = lang === "en" ? "Fuzzy backlink matching" : "反查模糊匹配";
  }
  const blFuzzyNote = $("backlinks-fuzzy-note");
  if (blFuzzyNote) {
    blFuzzyNote.textContent =
      lang === "en"
        ? "Merge references across reprinted editions (especially linking 2014 and 2024 rules)."
        : "开启后合并关联重印版本的引用（尤其用于连通 2014 与 2024 版规则重印条目）。";
  }
  const brandEl = $("brand");
  if (brandEl) {
    const brandTitle = lang === "en" ? "5etools · Adventurer's Hall" : "5e全书 · 返回大厅";
    brandEl.title = brandTitle;
    brandEl.setAttribute("aria-label", brandTitle);
  }
  const showListBtn = $("show-list");
  if (showListBtn) {
    const showTitle = lang === "en" ? "Show list" : "显示列表";
    showListBtn.title = showTitle;
    showListBtn.setAttribute("aria-label", showTitle);
    const showLbl = showListBtn.querySelector(".show-list-label");
    if (showLbl) showLbl.textContent = lang === "en" ? "List" : "列表";
  }
  const hideListBtn = $("hide-list");
  if (hideListBtn) {
    const hideTitle = lang === "en" ? "Collapse list" : "收起列表";
    hideListBtn.title = hideTitle;
    hideListBtn.setAttribute("aria-label", hideTitle);
  }
  const diceOpenBtn = $("dice-open");
  if (diceOpenBtn) {
    const openTitle = lang === "en" ? "Open dice roller" : "打开骰盘";
    diceOpenBtn.title = openTitle;
    diceOpenBtn.setAttribute("aria-label", openTitle);
  }
  const diceCloseBtn = $("dice-close");
  if (diceCloseBtn) {
    const closeTitle = lang === "en" ? "Collapse dice roller" : "收起骰盘";
    diceCloseBtn.title = closeTitle;
    diceCloseBtn.setAttribute("aria-label", closeTitle);
  }
  const imageView = $("image-view");
  if (imageView) {
    imageView.setAttribute("aria-label", lang === "en" ? "Image preview (click or press Esc to close)" : "查看大图（点击或按 Esc 关闭）");
  }
}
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
    document.body.dataset.mobileAutoHidden = "0";
    document.body.classList.toggle("hide-list", !showList);
    showBtn.hidden = showList;
    if (showList) req("list").scrollTop = history.state?.listTop ?? 0;
    else enter(showBtn, {x: -8, ms: 200});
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
    addDiceLine("输入骰式后按回车，例如 1d20+5。/clear 清空记录。");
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
  const manifest = /** @type {CustomEvent<ManifestData>} */ (e).detail;
  const webVer = /** @type {HTMLMetaElement | null} */ (document.querySelector('meta[name="catalog-version"]'))?.content;
  const sig = String(manifest.signature || "");
  req("revision").textContent = webVer
    ? `网页快照 ${webVer} · 索引 ${sig.slice(0, 8)}`
    : `${manifest.version} · ${sig.slice(0, 10)}`;
  const totals = /** @type {{totalPrimaryEntities?: number, bilingual?: number} | undefined} */ (manifest.stats?.totals);
  const countTxt = `共收录 ${totals?.totalPrimaryEntities?.toLocaleString("zh-CN") || ""} 条规则条目（双语 ${totals?.bilingual?.toLocaleString("zh-CN") || ""} 条）`;
  req("status-note").textContent = webVer ? `${countTxt} · 静态只读网页版` : countTxt;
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
  req("count").textContent = "资料读取失败：" + errMsg(err);
});
