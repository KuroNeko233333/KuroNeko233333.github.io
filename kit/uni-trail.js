// @ts-check
// Browsing trail under the top bar (`#footsteps`): one step back, one step forward and the list of what this tab has shown.
// The page tells it how an address maps to a step (`resolve`) and what the labels say (`text`).

import {enter} from "./motion.js?v=b2006b253e6b";

/** @typedef {import("./types.js?v=b2006b253e6b").TrailOptions} TrailOptions */
/** @typedef {import("./types.js?v=b2006b253e6b").TrailController} TrailController */
/** @typedef {{key: string; url: string | null; index: number}} NavHistoryEntryLike */
/** @typedef {{currentEntry: NavHistoryEntryLike | null; entries: () => NavHistoryEntryLike[]; traverseTo: (key: string) => {finished: Promise<unknown>}; addEventListener: (type: string, fn: () => void) => void}} NavigationApiLike */
/** @typedef {{key: string; page?: string; name?: string; english?: string; category?: string; url: string | null}} TrailSavedItem */
/** @typedef {{key: string; label: string; name: string; english: string; first: number; last: number; target: string}} TrailGroup */

/** @type {NavigationApiLike | null} */
const navigationApi = typeof window !== "undefined" ? /** @type {any} */ (window).navigation || null : null;

// Throttle scroll-driven `history.replaceState` (~200 history mutations / 10s browser limit)
// so clicking navbar links (`pushState`) is never silently dropped after fast scrolling.
/** @type {Set<() => void>} */
const pendingMemos = new Set();
/**
 * @param {() => void} write
 * @param {number} [wait]
 * @returns {() => void}
 */
export function scrollMemo(write, wait = 250) {
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let timer;
  let url = "";
  const run = () => {
    clearTimeout(timer);
    timer = undefined;
    pendingMemos.delete(run);
    if (location.href === url) write();
  };
  return () => {
    url = location.href;
    if (!timer) {
      timer = setTimeout(run, wait);
      pendingMemos.add(run);
    }
  };
}

// Flush pending scroll-position writes immediately before pushing a new history entry.
export function flushScrollMemos() {
  for (const run of [...pendingMemos]) run();
}

/**
 * @param {TrailOptions} options
 * @returns {TrailController}
 */
export function createTrail({storageKey, resolve, text}) {
  const parentPath = typeof location !== "undefined" ? location.pathname.replace(/[^/]*$/, "") : "/";
  /** @type {Record<string, TrailSavedItem>} */
  let data;
  let syncPending = false, signature = "";
  /** @type {(() => [number, number]) | undefined} */
  let steps;
  /** @type {HTMLElement | null} */
  let bar = null;
  /** @type {HTMLButtonElement | null} */
  let back = null;
  /** @type {HTMLButtonElement | null} */
  let forward = null;
  /** @type {HTMLButtonElement | null} */
  let more = null;
  /** @type {HTMLElement | null} */
  let menu = null;
  try { data = JSON.parse(sessionStorage.getItem(storageKey) || "null") || {}; } catch { data = {}; }

  function stateKey() {
    return history.state?.uniTrailFollow || resolve(location.href).key;
  }

  function same() {
    return {uniTrailFollow: stateKey()};
  }
  /**
   * @param {string} page
   * @param {string} name
   * @param {string} [english]
   * @param {string} [identity]
   * @param {string} [category]
   */
  function describe(page, name, english = "", identity = "", category = "") {
    if (!navigationApi || !bar) return;
    const entry = navigationApi.currentEntry;
    if (!entry || resolve(location.href).page !== page) return;
    const key = history.state?.uniTrailFollow || identity || resolve(location.href).key;
    /** @type {TrailSavedItem} */
    const next = {key, page, name, english, category, url: entry.url};
    const prev = data[entry.key];
    if (prev && (/** @type {Array<keyof TrailSavedItem>} */ (Object.keys(next))).every(prop => next[prop] === prev[prop])) return;
    data[entry.key] = next;
    persist();
    queuePaint();
  }
  function persist() {
    if (!navigationApi) return;
    const keys = new Set(navigationApi.entries().map(entry => entry.key));
    for (const key in data) if (!keys.has(key)) delete data[key];
    try { sessionStorage.setItem(storageKey, JSON.stringify(data)); } catch {}
  }
  /** @returns {() => [number, number]} */
  function fallback() {
    const key = "uniTrailPosition", endKey = storageKey + "End";
    const push = history.pushState.bind(history), replace = history.replaceState.bind(history);
    let end = 0;
    try { if (history.state?.[key] != null) end = Number(sessionStorage.getItem(endKey)) || 0; } catch {}
    if (history.state?.[key] == null) replace({...history.state, [key]: 0}, "");
    history.pushState = (state, ...args) => {
      const position = (history.state?.[key] || 0) + 1;
      push({...state, [key]: position}, ...args);
      end = position;
      try { sessionStorage.setItem(endKey, String(end)); } catch {}
      queuePaint();
    };
    history.replaceState = (state, ...args) => replace({...state, [key]: history.state?.[key] || 0}, ...args);
    addEventListener("popstate", queuePaint);
    return () => [history.state?.[key] || 0, end];
  }
  function queuePaint() {
    if (syncPending || !bar) return;
    syncPending = true;
    queueMicrotask(() => { syncPending = false; paint(); });
  }
  /** @param {NavHistoryEntryLike} entry */
  function here(entry) {
    return Boolean(entry.url && new URL(entry.url).pathname.startsWith(parentPath));
  }
  /**
   * @param {NavHistoryEntryLike[]} entries
   * @returns {TrailGroup[]}
   */
  function mergeEntries(entries) {
    /** @type {TrailGroup[]} */
    const footprints = [];
    for (const entry of entries) {
      if (!entry.url) continue;
      const candidate = resolve(entry.url), saved = data[entry.key];
      const key = saved?.url === entry.url ? saved.key : candidate.key;
      const label = (saved?.url === entry.url && saved.category) || candidate.label;
      /** @type {TrailGroup} */
      const item = {
        key,
        label,
        name: saved?.name || candidate.name || label,
        english: saved?.english || "",
        first: entry.index,
        last: entry.index,
        target: entry.key,
      };
      const previous = footprints.at(-1);
      if (previous?.key === key) Object.assign(previous, {name: item.name, english: item.english, last: item.last, target: item.target});
      else footprints.push(item);
    }
    return footprints;
  }
  /**
   * @param {HTMLElement} target
   * @param {TrailGroup} group
   */
  function label(target, group) {
    const to = target.querySelector(".trail-to");
    const t = text();
    const cat = document.createElement("small");
    cat.textContent = group.label;
    to?.replaceChildren(...(group.label !== group.name ? [cat] : []), document.createTextNode(group.name));
    const prefix = target === back ? t.backTo : t.forwardTo;
    const fullTip = prefix + group.label + " · " + group.name + (group.english ? "（" + group.english + "）" : "");
    target.title = fullTip;
    target.setAttribute("aria-label", fullTip);
  }
  /**
   * @param {TrailGroup} group
   * @param {TrailGroup} active
   */
  function row(group, active) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "trail-step";
    button.dataset.trailKey = group.target;
    if (group === active) { button.classList.add("current"); button.setAttribute("aria-current", "true"); }
    if (group.first > active.first) { button.classList.add("future"); button.dataset.future = ""; }
    button.title = group.label + (group.english ? " · " + group.english : "");
    const cat = document.createElement("small");
    cat.textContent = group.label;
    const name = document.createElement("span");
    name.className = "trail-name";
    name.textContent = group.name;
    button.append(cat, name);
    if (group === active) { const tag = document.createElement("em"); tag.textContent = text().current; button.append(tag); }
    button.onclick = () => {
      if (menu?.matches(":popover-open")) menu.hidePopover();
      go(group);
    };
    return button;
  }
  /** @param {TrailGroup | undefined} group */
  function go(group) {
    if (group && navigationApi?.currentEntry && navigationApi.currentEntry.key !== group.target) {
      navigationApi.traverseTo(group.target).finished.catch(() => {});
    }
  }
  /** @type {TrailGroup | undefined} */
  let backGroup;
  /** @type {TrailGroup | undefined} */
  let forwardGroup;
  /** @type {string | undefined} */
  let shownBack;
  /** @type {number | undefined} */
  let oldPosition;
  function paint() {
    if (!bar || !back || !forward) return;
    if (!navigationApi) {
      if (!steps) return;
      const t = text();
      const [position, end] = steps();
      back.hidden = false;
      back.disabled = position === 0;
      forward.hidden = false;
      forward.disabled = position >= end;
      const backTxt = back.querySelector(".trail-to");
      if (backTxt && !backTxt.textContent) backTxt.textContent = t.back;
      const fwdTxt = forward.querySelector(".trail-to");
      if (fwdTxt && !fwdTxt.textContent) fwdTxt.textContent = t.forward;
      return;
    }
    const all = navigationApi.entries(), current = navigationApi.currentEntry;
    if (!current || !here(current)) return;
    let start = current.index, end = current.index;
    while (start > 0 && here(all[start - 1])) start--;
    while (end + 1 < all.length && here(all[end + 1])) end++;
    const groups = mergeEntries(all.slice(start, end + 1));
    const at = groups.findIndex(group => group.first <= current.index && current.index <= group.last);
    if (at < 0) return;
    const active = groups[at];
    oldPosition = active.first;
    backGroup = groups[at - 1];
    forwardGroup = groups[at + 1];
    const id = JSON.stringify([groups, current.index]);
    if (signature === id) return;
    signature = id;
    back.hidden = !backGroup;
    forward.hidden = !forwardGroup;
    if (backGroup) label(back, backGroup);
    if (forwardGroup) label(forward, forwardGroup);
    if (more) {
      const t = text();
      more.hidden = false;
      const moreLbl = more.querySelector(".trail-more-label");
      if (moreLbl) moreLbl.textContent = t.more;
      more.title = t.moreTitle;
      const sm = more.querySelector("small");
      if (sm) sm.textContent = String(groups.length);
    }
    menu?.replaceChildren(...groups.slice().reverse().map(group => row(group, active)));
    const backId = backGroup?.target || "";
    if (shownBack !== undefined && shownBack !== backId && backGroup) enter(back, {x: -10, ms: 280});
    shownBack = backId;
  }

  function setup() {
    bar = document.getElementById("footsteps");
    back = /** @type {HTMLButtonElement | null} */ (document.getElementById("trail-back"));
    forward = /** @type {HTMLButtonElement | null} */ (document.getElementById("trail-forward"));
    more = /** @type {HTMLButtonElement | null} */ (document.getElementById("trail-more"));
    menu = document.getElementById("trail-menu");
    if (!bar || !back || !forward) return;
    if (!navigationApi) {
      back.onclick = () => history.back();
      forward.onclick = () => history.forward();
      steps = fallback();
      paint();
      return;
    }
    back.onclick = () => go(backGroup);
    forward.onclick = () => go(forwardGroup);
    /** @type {string | undefined} */
    let last;
    navigationApi.addEventListener("currententrychange", () => {
      const cur = navigationApi.currentEntry, stay = history.state?.uniTrailFollow;
      if (!cur) return;
      const key = cur.key + "|" + cur.url + "|" + (stay || "");
      if (last === key) return;
      last = key;
      const previous = data[cur.key];
      if (stay && (!previous || previous.url !== cur.url)) {
        const prevKey = oldPosition == null ? "" : navigationApi.entries()[cur.index - 1]?.key || "";
        const source = previous || data[prevKey];
        data[cur.key] = {...source, key: stay, url: cur.url};
      }
      queuePaint();
    });
    paint();
  }

  return {setup, describe, same};
}
