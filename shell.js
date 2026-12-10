import {activeBounds, slideSelection, setMotion, changeTheme} from "./motion.js?v=9704384460ab";
import {initUniSelects} from "./uni-select.js?v=9704384460ab";
import {createSegmented, mountOverflowNav} from "./uni-ui.js?v=9704384460ab";
import {NAV_TABS} from "./uni-routes.js?v=9704384460ab";
import {uniStore, MODE_OPTIONS, EDITION_OPTIONS, LANG_OPTIONS} from "./uni-store.js?v=9704384460ab";
import {setupTrail, sameTrail} from "./trail.js?v=9704384460ab";
import {scopeNotes, editionNotes, languageNotes} from "./manual-sources.js?v=9704384460ab";
import {evaluateRoll} from "./item-interactions.js?v=9704384460ab";
import {getManifest, displayNames, siteDataUrl, SITE_ROOT_URL} from "./data-client.js?v=9704384460ab";
import {startRouter, currentKind, followPage, ownedPage, searchScopeSettings} from "./router.js?v=9704384460ab";

const $ = id => document.getElementById(id);
const isApplePlatform = /Mac|iPhone|iPad|iPod/i.test(navigator.userAgentData?.platform || navigator.platform || "");
if (isApplePlatform) {
  const sb = $("sbsearch");
  if (sb) {
    sb.title = "全站搜索（⌘K）";
    const kbd = sb.querySelector("kbd");
    if (kbd) kbd.textContent = "⌘K";
  }
}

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
  $("tabs").append(a);
}

const navOverflow = mountOverflowNav($("tabs"), {
  getMoreLabel: () => (uniStore.getState().lang === "en" ? "More" : "更多"),
});

function openManual() {
  $("manual").hidden = false;
  $("manual").open = true;
  if (!$("settings-panel").matches(":popover-open")) $("settings-panel").showPopover();
}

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
        uniStore.setMode(val);
        if (val === "manual") openManual();
      } else if (key === "edition") {
        uniStore.setEdition(val);
      } else if (key === "lang") {
        uniStore.setLang(val);
      }
    },
  });
}

initUniSelects();

const segTracks = [
  ["mode", buildSegmentedTrack("switch", "mode", MODE_OPTIONS, "mode", "seg", scopeNotes)],
  ["edition", buildSegmentedTrack("edsw", "edition", EDITION_OPTIONS, "ed", "eds", editionNotes)],
  ["mode", buildSegmentedTrack("settings-switch", "mode", MODE_OPTIONS, "mode", "seg", scopeNotes)],
  ["edition", buildSegmentedTrack("settings-edsw", "edition", EDITION_OPTIONS, "ed", "eds", editionNotes)],
  ["lang", buildSegmentedTrack("settings-langsw", "lang", LANG_OPTIONS, "lang", "langs", languageNotes)],
];

const topPopovers = ["range-panel", "settings-panel", "trail-menu"].map(id => $(id)).filter(Boolean);
for (const panel of topPopovers) {
  panel.addEventListener("beforetoggle", e => {
    if (e.newState !== "open") return;
    for (const other of topPopovers) {
      if (other !== panel && other.matches(":popover-open")) other.hidePopover();
    }
  });
}

let paintedTab;
function paintControls() {
  const page = currentKind();
  const state = uniStore.getState();
  const {lang, mode, edition, reviewsOn, zhAltsOn} = state;
  const tabs = $("tabs");

  for (const [slug, zhL, enL] of NAV_TABS) {
    const el = tabs.querySelector(`.tab[data-page="${slug}"]`);
    if (!el) continue;
    el.textContent = lang === "en" ? enL : zhL;
    if (slug === "board") {
      el.dataset.navHidden = reviewsOn ? "0" : "1";
      el.hidden = !reviewsOn;
    }
  }

  let extra = tabs.querySelector(".extra-tab");
  const switched = paintedTab !== page;
  const before = switched && paintedTab ? activeBounds(tabs, ".tab.on") : null;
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
  for (const a of tabs.querySelectorAll(".tab:not(.uni-tabs-more)")) {
    const active = a.dataset.page === page;
    a.classList.toggle("on", active);
    if (active) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
  navOverflow.refresh();
  if (switched) {
    paintedTab = page;
    const activeTab = tabs.querySelector(".tab.on:not([hidden])");
    if (activeTab) slideSelection(tabs, before, activeTab);
  }

  for (const [key, track] of segTracks) {
    track.setValue(state[key], {animate: true});
  }
  for (const title of document.querySelectorAll("#settings-panel .range-title[data-title-en]")) {
    if (!title.dataset.titleZh) title.dataset.titleZh = title.textContent;
    title.textContent = lang === "en" ? title.dataset.titleEn : title.dataset.titleZh;
  }

  $("scope-note").textContent = $("range-note").textContent = scopeNotes[mode] || "";
  if ($("ed-note")) $("ed-note").textContent = editionNotes[edition] || "";
  if ($("range-label")) $("range-label").textContent = lang === "en" ? "Scope" : "收录";
  $("range-mode").textContent = $("switch").querySelector(".on")?.textContent || "";
  $("range-ed").textContent = $("edsw").querySelector(".on")?.textContent || "";
  const settingsBtn = $("settings");
  if (settingsBtn) {
    const settingsTitle = lang === "en" ? "Language, translation variants & settings" : "语言、译本与资料设置";
    settingsBtn.title = settingsTitle;
    settingsBtn.setAttribute("aria-label", settingsTitle);
  }
  const zhAltsBox = $("zh-alts-on");
  if (zhAltsBox) zhAltsBox.checked = zhAltsOn;
  const zhAltsTxt = $("zh-alts-setting-text");
  if (zhAltsTxt) zhAltsTxt.textContent = lang === "en" ? "Show translation variant switchers" : "显示不同译本切换";
  const sbSpan = $("sbsearch")?.querySelector("span");
  if (sbSpan) sbSpan.textContent = lang === "en" ? "Search spells, monsters, items…" : "搜索法术、怪物、物品…";
}
document.addEventListener("catalog-controls", paintControls);
uniStore.subscribe(["mode", "edition", "lang", "reviewsOn", "zhAltsOn"], paintControls);

function applyThemeButton(theme) {
  uniStore.setTheme(theme, {silent: true});
  $("theme").innerHTML =
    '<svg width="17" height="17" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    (theme === "day"
      ? '<circle cx="8" cy="8" r="3"/><path d="M8 1.5v1.5M8 13v1.5M1.5 8H3M13 8h1.5M3.4 3.4l1 1M11.6 11.6l1 1M3.4 12.6l1-1M11.6 4.4l1-1"/>'
      : '<path d="M13 9.6A5.6 5.6 0 0 1 6.4 3a5.6 5.6 0 1 0 6.6 6.6z"/>') +
    "</svg>";
  $("theme").title = theme === "day" ? "现在是日间，点一下换成夜间" : "现在是夜间，点一下换成日间";
  $("theme").dataset.theme = theme;
}
applyThemeButton(uniStore.getState().theme);

// Settings toggles (reactive in-place via `uniStore`, zero full-page reloads)
{
  const box = $("plain");
  if (box) {
    box.checked = uniStore.getState().plain;
    box.onchange = () => uniStore.setPlain(box.checked);
  }
}
{
  const box = $("motion");
  if (box) {
    box.checked = uniStore.getState().motion;
    setMotion(box.checked);
    box.onchange = () => {
      uniStore.setMotionPref(box.checked);
      setMotion(box.checked);
    };
  }
}
{
  const box = $("reviews-on");
  if (box) {
    box.checked = uniStore.getState().reviewsOn;
    box.onchange = () => uniStore.setReviewsOn(box.checked);
  }
}
{
  const box = $("zh-alts-on");
  if (box) {
    box.checked = uniStore.getState().zhAltsOn;
    box.onchange = () => uniStore.setZhAltsOn(box.checked);
  }
}

$("theme").onclick = () => {
  const old = uniStore.getState().theme;
  history.replaceState({...history.state, theme: old}, "");
  const theme = old === "night" ? "day" : "night";
  history.pushState({...history.state, ...sameTrail(), theme}, "", location.href);
  changeTheme(() => applyThemeButton(theme));
};
$("reset-list").onclick = () => {
  $("search").value = "";
  $("reset").click();
};
$("hide-list").onclick = () => {
  document.body.classList.add("hide-list");
  $("show-list").hidden = false;
};
$("show-list").onclick = () => {
  document.body.classList.remove("hide-list");
  $("show-list").hidden = true;
};

// Dice Roller
function toggleDice(show) {
  $("dice-box").hidden = !show;
  $("dice-open").hidden = show;
  $("dice-open").setAttribute("aria-expanded", String(show));
  if (show) $("dice-input").focus();
  else $("dice-open").focus();
}
function addDiceLine(text) {
  const p = document.createElement("p");
  p.textContent = text;
  $("dice-log").append(p);
  $("dice-log").scrollTop = $("dice-log").scrollHeight;
}
$("dice-open").onclick = () => toggleDice(true);
$("dice-close").onclick = () => toggleDice(false);
document.addEventListener("catalog-roll", e => addDiceLine(e.detail));
$("dice-form").onsubmit = e => {
  e.preventDefault();
  const input = $("dice-input");
  const expr = input.value.trim();
  if (!expr) return;
  input.value = "";
  if (expr === "/clear") {
    $("dice-log").replaceChildren();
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
    addDiceLine(expr + " · " + err.message);
  }
};

// Global Search Worker Client
let searchWorker = null;
let workerReqId = 0;
const workerTasks = new Map();

function callSearchWorker(cmd, query = "", options = {}, indexUrl = "") {
  if (!searchWorker) {
    searchWorker = new Worker(new URL("./search-worker.js?v=9704384460ab", import.meta.url));
    searchWorker.onmessage = ({data: {id, result, error}}) => {
      const task = workerTasks.get(id);
      if (!task) return;
      workerTasks.delete(id);
      if (error) task.reject(new Error(error));
      else task.resolve(result);
    };
    searchWorker.onerror = ev => {
      for (const task of workerTasks.values()) task.reject(new Error(ev.message || "搜索服务异常"));
      workerTasks.clear();
    };
  }
  return new Promise((resolve, reject) => {
    const id = ++workerReqId;
    workerTasks.set(id, {resolve, reject});
    searchWorker.postMessage({id, cmd, indexUrl, query, options});
  });
}

let manifest = null;
let searchTicket = 0;
let searchOffset = 0;
let searchSelected = -1;
let searchRelaxed = false;
let buttonsInResults = [];
const PAGE_SIZE = 30;
const dialog = $("global-search");
const queryInput = $("global-query");
const resultsBox = $("global-results");
const statusBox = $("global-status");

function searchIndexUrl(m) {
  return siteDataUrl(m.search, {useGzip: m.objectEncoding === "gzip"});
}

document.addEventListener("catalog-manifest", e => {
  manifest = e.detail;
  const webVer = document.querySelector('meta[name="catalog-version"]')?.content;
  $("revision").textContent = webVer
    ? `网页快照 ${webVer} · 索引 ${manifest.signature.slice(0, 8)}`
    : `${manifest.version} · ${manifest.signature.slice(0, 10)}`;
  const countTxt = `共收录 ${manifest.stats.totals.totalPrimaryEntities?.toLocaleString("zh-CN") || ""} 条规则条目（双语 ${manifest.stats.totals.bilingual?.toLocaleString("zh-CN") || ""} 条）`;
  $("status-note").textContent = webVer ? `${countTxt} · 静态只读网页版` : countTxt;
  callSearchWorker("warm", "", {}, searchIndexUrl(manifest)).catch(() => {});
  if (dialog.open && queryInput.value.trim()) runGlobalSearch();
});

function setSelected(index, scroll = false) {
  buttonsInResults[searchSelected]?.setAttribute("aria-selected", "false");
  searchSelected = index;
  const row = buttonsInResults[searchSelected];
  queryInput.setAttribute("aria-expanded", String(!!row));
  if (!row) {
    queryInput.removeAttribute("aria-activedescendant");
    return;
  }
  row.setAttribute("aria-selected", "true");
  queryInput.setAttribute("aria-activedescendant", row.id);
  if (scroll) row.scrollIntoView({block: "nearest"});
}

function span(cls, text) {
  const el = document.createElement("span");
  el.className = cls;
  el.textContent = text;
  return el;
}

function formatSearchDetail(doc, lang) {
  const tr = doc.tr || [];
  if (doc.p === "bestiary") {
    const tp = lang === "en" ? tr[2] || tr[0] : tr[0];
    return tp ? `${tp} · CR ${tr[1] || "?"}` : "";
  }
  if (doc.p === "spells") {
    const lvl = tr[0];
    const sch = lang === "en" ? tr[2] || tr[1] : tr[1];
    const lvlStr = lang === "en" ? (lvl === 0 ? "Cantrip" : `Level ${lvl}`) : lvl === 0 ? "戏法" : `${lvl} 环`;
    return [lvlStr, sch].filter(Boolean).join(" · ");
  }
  if (doc.p === "items") {
    const r = lang === "en" ? tr[2] || tr[0] : tr[1] || tr[0];
    return r ? (lang === "en" ? `Rarity: ${r}` : `稀有度：${r}`) : "";
  }
  return (lang === "en" ? tr[1] || tr[0] : tr[0]) || "";
}

function buildResultHref(doc) {
  const u = new URL(doc.p + ".html", SITE_ROOT_URL);
  if (doc.p === "classes") {
    if (doc.clsId && doc.kEn === "Subclass") {
      u.hash = `${encodeURIComponent(doc.clsId)},sub:${encodeURIComponent(doc.id)}`;
    } else if (doc.clsId && doc.kEn === "Class Feature") {
      u.hash = `${encodeURIComponent(doc.clsId)},feat:${encodeURIComponent(doc.id)}`;
    } else if (doc.subId && doc.kEn === "Subclass Feature") {
      const parts = doc.subId.split(":");
      const clsSlug = parts[2] || "";
      const clsSrc = parts[3] || doc.s.toLowerCase();
      u.hash = `${encodeURIComponent(`class:${clsSrc}:${clsSlug}`)},sub:${encodeURIComponent(doc.subId)},feat:${encodeURIComponent(doc.id)}`;
    } else {
      u.hash = encodeURIComponent(doc.id);
    }
  } else if (doc.p === "book" || doc.p === "adventure") {
    u.hash = doc.id.split(":")[1] || doc.id;
  } else {
    u.hash = encodeURIComponent(doc.id);
  }
  return u.href;
}

function renderResultRow(doc, index, lang) {
  const a = document.createElement("a");
  a.className = "result";
  a.href = buildResultHref(doc);
  a.id = "global-result-" + index;
  a.setAttribute("role", "option");
  a.setAttribute("aria-selected", "false");
  a.dataset.entityId = doc.id;
  a.dataset.hoverPage = doc.p;

  const {primary, secondary} = displayNames(doc, lang);
  const content = span("result-content", "");
  const heading = span("result-heading", "");
  heading.append(span("result-kind", lang === "en" ? doc.kEn : doc.kZh), span("result-name", primary));
  if (secondary) heading.append(span("result-english", secondary));
  content.append(heading);
  const detail = formatSearchDetail(doc, lang);
  if (detail) content.append(span("result-detail", detail));

  const tail = span("result-tail", "");
  if (doc._outside) tail.append(span("outside", lang === "en" ? "Out of scope" : "当前范围外"));
  const abv = manifest?.sources?.[doc.s]?.abv || doc.s;
  tail.append(span("result-source", [abv, doc.pg && "p. " + doc.pg].filter(Boolean).join(" · ")));
  const enter = span("result-enter", "↵");
  enter.setAttribute("aria-hidden", "true");
  a.append(content, tail, enter);
  a.addEventListener("pointermove", () => setSelected(buttonsInResults.indexOf(a)));
  a.addEventListener("focus", () => setSelected(buttonsInResults.indexOf(a)));
  return a;
}

async function runGlobalSearch() {
  const n = ++searchTicket;
  const text = queryInput.value.trim();
  buttonsInResults = [];
  setSelected(-1);
  resultsBox.replaceChildren();
  resultsBox.scrollTop = 0;
  resultsBox.removeAttribute("role");
  if (!text) {
    statusBox.textContent = "";
    return;
  }
  statusBox.textContent = "搜索中…";
  try {
    const m = manifest || (await getManifest());
    if (n !== searchTicket) return;
    const {lang, mode, edition} = uniStore.getState();
    const opts = {
      mode,
      edition,
      relaxed: searchRelaxed,
      currentPage: currentKind(),
      sources: m.sources,
      offset: searchOffset,
      size: PAGE_SIZE,
      ...searchScopeSettings(),
    };
    const matches = await callSearchWorker("search", text, opts, searchIndexUrl(m));
    if (n !== searchTicket) return;
    if (!matches.total) {
      statusBox.textContent = `没找到「${text}」`;
      const tips = document.createElement("div");
      tips.className = "search-tips";
      tips.append(span("", "试试中英文名称、`in:法术` 或 `source:XPHB`。"));
      if (!searchRelaxed) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.textContent = "在全部资料范围、两个版本里再搜一次";
        btn.onclick = () => {
          searchRelaxed = true;
          searchOffset = 0;
          queryInput.focus();
          runGlobalSearch();
        };
        tips.append(btn);
      }
      resultsBox.replaceChildren(tips);
      return;
    }

    statusBox.textContent =
      (matches.outside === matches.total ? "当前范围内没有，下面是范围外的结果。 " : "") + `${matches.total} 条结果`;
    if (matches.total > PAGE_SIZE) {
      const mkBtn = (label, pos, enabled) => {
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = label;
        b.disabled = !enabled;
        b.onclick = () => {
          searchOffset = pos;
          queryInput.focus();
          runGlobalSearch();
        };
        return b;
      };
      statusBox.append(
        "　",
        mkBtn("上一页", Math.max(0, searchOffset - PAGE_SIZE), searchOffset > 0),
        `　${Math.floor(searchOffset / PAGE_SIZE) + 1} / ${Math.ceil(matches.total / PAGE_SIZE)}　`,
        mkBtn("下一页", searchOffset + PAGE_SIZE, searchOffset + PAGE_SIZE < matches.total)
      );
    }

    let markedOutside = false;
    let markedFuzzy = false;
    const frag = document.createDocumentFragment();
    matches.items.forEach(({doc}, i) => {
      if (doc._outside && !markedOutside) {
        const sep = document.createElement("div");
        sep.className = "search-outside";
        sep.textContent = `以下 ${matches.outside} 条不在当前资料范围或版本内`;
        frag.append(sep);
        markedOutside = true;
      }
      if (doc._fuzzy && !markedFuzzy) {
        const sep = document.createElement("div");
        sep.className = "search-outside";
        sep.textContent = "近似拼写结果";
        frag.append(sep);
        markedFuzzy = true;
      }
      const row = renderResultRow(doc, i, lang);
      buttonsInResults.push(row);
      frag.append(row);
    });
    resultsBox.setAttribute("role", "listbox");
    resultsBox.replaceChildren(frag);
    setSelected(0);
  } catch (err) {
    if (n === searchTicket) statusBox.textContent = "搜索资料读取失败：" + err.message;
  }
}

function openSearch() {
  if (!dialog.open) dialog.showModal();
  searchRelaxed = false;
  searchOffset = 0;
  queryInput.focus();
  queryInput.select();
  if (queryInput.value.trim()) runGlobalSearch();
}
$("sbsearch").onclick = openSearch;
queryInput.oninput = () => {
  searchOffset = 0;
  searchRelaxed = false;
  runGlobalSearch();
};
dialog.addEventListener("close", () => {
  searchTicket++;
  setSelected(-1);
});

document.addEventListener("keydown", e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    openSearch();
    return;
  }
  if (!dialog.open || e.isComposing || e.keyCode === 229 || (e.target !== queryInput && !resultsBox.contains(e.target))) return;
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    if (!buttonsInResults.length) return;
    e.preventDefault();
    const delta = e.key === "ArrowDown" ? 1 : -1;
    setSelected(Math.max(0, Math.min(buttonsInResults.length - 1, searchSelected + delta)), true);
  } else if (e.key === "Enter" && (e.target === queryInput || e.target.classList.contains("result"))) {
    e.preventDefault();
    buttonsInResults[searchSelected]?.click();
  }
});

// Close modal dialog when both press & release land outside its bounds
let pressOutside = null;
const outsideOf = (d, e) => {
  const r = d.getBoundingClientRect();
  return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
};
document.addEventListener(
  "pointerdown",
  e => {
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
  const theme = history.state?.theme || uniStore.getState().theme || "day";
  if (theme !== document.documentElement.dataset.uniTheme) changeTheme(() => applyThemeButton(theme));
});

// SPA link interception across all owned pages
document.addEventListener(
  "click",
  e => {
    if (e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest("a[href]");
    if (!a || a.target === "_blank") return;
    const u = new URL(a.href, location.href);
    if (u.origin !== location.origin) return;
    const name = (u.pathname.split("/").at(-1) || "index.html").replace(/\.html$/, "") || "index";
    if (!ownedPage(name)) return;
    const isTab = a.classList.contains("tab");
    if (!isTab && name === currentKind() && !dialog.contains(a) && u.search === location.search) {
      // Same-page hash navigation handled by router hashchange / click listener
      return;
    }
    e.preventDefault();
    if (dialog.open) dialog.close();
    if (isTab && name === currentKind()) return;
    followPage(name, isTab ? null : u).catch(err => {
      $("count").textContent = err.message;
    });
  },
  true
);

setupTrail();
startRouter().catch(err => {
  $("count").textContent = "资料读取失败：" + err.message;
});
