// @ts-check
// Unified Hardcover Dropdown & Popover Menu System (`5etools-uni`)
// Intercepts single-value `<select>` controls site-wide and provides shared
// popover positioning, rounded SVG chevrons, and action/multi-select menus.

import {bindSearchInput, el, preserveScroll} from "./uni-dom.js?v=b2006b253e6b";
import {icon, iconSvg} from "./uni-icons.js?v=b2006b253e6b";

/** @typedef {import("./types.js?v=b2006b253e6b").PopoverPositionOptions} PopoverPositionOptions */
/** @typedef {import("./types.js?v=b2006b253e6b").ActionMenuItem} ActionMenuItem */
/** @typedef {import("./types.js?v=b2006b253e6b").ActionMenuOptions} ActionMenuOptions */
/** @typedef {import("./types.js?v=b2006b253e6b").MultiSelectMenuOptions} MultiSelectMenuOptions */
/** @typedef {import("./types.js?v=b2006b253e6b").AnchoredPopoverOptions} AnchoredPopoverOptions */

const SELECT_SELECTOR = 'select:not([multiple],[size]:not([size="1"]),[data-uni-native])';

export const CHEVRON_SVG = iconSvg("chevron", {size: 12, cls: "uni-chevron"});

/** @returns {Element} */
export function createChevron() {
  return icon("chevron", {size: 12, cls: "uni-chevron"});
}

/** @returns {Element} */
function createCheck() {
  return icon("check", {size: 13, cls: "uni-menu-check"});
}

/**
 * @param {Element | null | undefined} anchor
 * @returns {Element}
 */
export function popoverHost(anchor) {
  return anchor?.closest?.("dialog[open], :popover-open") || document.body;
}

/** @returns {boolean} */
const isCoarsePointer = () => Boolean(typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)")?.matches);

/**
 * @param {HTMLElement | null | undefined} menu
 * @param {Element | null | undefined} anchor
 * @param {PopoverPositionOptions} [options]
 */
export function positionPopoverMenu(
  menu,
  anchor,
  {align = "start", minWidth = 0, gap = 4, minTop = 0, maxHeight = 320, matchTriggerWidth = true} = {}
) {
  if (!menu || !anchor) return;
  preserveScroll(menu, () => {
    const rect = anchor.getBoundingClientRect();
    const vv = typeof window !== "undefined" ? window.visualViewport : null;
    const vw = window.innerWidth;
    const vh = vv ? vv.height : window.innerHeight;
    const vTop = vv ? vv.offsetTop : 0;
    const vBottom = vTop + vh;
    const pad = 8;

    menu.style.maxHeight = "";
    if (matchTriggerWidth || minWidth > 0) {
      const wantedMin = Math.max(matchTriggerWidth ? Math.ceil(rect.width) : 0, minWidth, matchTriggerWidth ? 96 : 0);
      menu.style.minWidth = `${Math.min(wantedMin, Math.max(96, vw - pad * 2))}px`;
    } else {
      menu.style.minWidth = "";
    }

    // Measure layout dimensions (unaffected by @starting-style transform scale)
    const menuW = menu.offsetWidth;
    const naturalH = menu.offsetHeight;
    const downTop = Math.max(rect.bottom + gap, minTop, vTop + pad);
    const spaceBelow = vBottom - downTop - pad;
    const spaceAbove = rect.top - gap - (vTop + pad);
    const placeTop = spaceBelow < naturalH && spaceAbove > spaceBelow;
    const capH = maxHeight > 0 ? maxHeight : Math.max(120, vh - pad * 2);
    const availH = Math.max(88, Math.min(capH, Math.floor(placeTop ? spaceAbove : spaceBelow)));

    menu.style.maxHeight = `${availH}px`;
    const menuH = Math.min(naturalH, availH);
    const top = placeTop
      ? Math.max(vTop + pad, rect.top - menuH - gap)
      : Math.max(vTop + pad, Math.min(vBottom - menuH - pad, downTop));
    const rawLeft = align === "end" ? rect.right - menuW : rect.left;
    const maxLeft = Math.max(pad, vw - menuW - pad);
    const left = Math.max(pad, Math.min(rawLeft, maxLeft));

    menu.dataset.side = placeTop ? "top" : "bottom";
    menu.style.left = `${Math.round(left)}px`;
    menu.style.top = `${Math.round(top)}px`;
  });
}

/** @type {"pointer" | "keyboard"} */
let lastModality = "keyboard";

/** @param {HTMLElement} menu */
function bindMenuPointerFocus(menu) {
  menu.tabIndex = -1;
  menu.addEventListener("pointermove", e => {
    const item = e.target instanceof Element ? e.target.closest(".uni-menu-item:not(:disabled)") : null;
    if (item instanceof HTMLElement && document.activeElement !== item) {
      item.focus({preventScroll: true});
    }
  });
  menu.addEventListener("pointerleave", () => {
    const active = document.activeElement;
    const isInputActive = active instanceof HTMLElement && (active.tagName === "INPUT" || active.tagName === "TEXTAREA");
    if (menu.matches(":popover-open") && menu.contains(active) && active !== menu && !isInputActive) {
      menu.focus({preventScroll: true});
    }
  });
}

/**
 * @param {ParentNode} menu
 * @returns {HTMLElement[]}
 */
function enabledMenuItems(menu) {
  return /** @type {HTMLElement[]} */ ([
    ...menu.querySelectorAll(".uni-menu-item:not(:disabled), .uni-menu-chip:not(:disabled)"),
  ]).filter(b => !b.hidden);
}

/**
 * @param {ParentNode} menu
 * @param {number} step
 * @param {{edge?: "first" | "last" | null}} [options]
 */
function moveMenuFocus(menu, step, {edge = null} = {}) {
  const items = enabledMenuItems(menu);
  if (!items.length) return;
  /** @type {HTMLElement | undefined} */
  let target;
  if (edge === "first") target = items[0];
  else if (edge === "last") target = items[items.length - 1];
  else {
    const idx = items.indexOf(/** @type {HTMLElement} */ (document.activeElement));
    const next = idx < 0 ? (step > 0 ? 0 : items.length - 1) : (idx + step + items.length) % items.length;
    target = items[next];
  }
  target?.focus({preventScroll: true});
  target?.scrollIntoView({block: "nearest"});
}

// -------------------- Shared Popover Menu Session Lifecycle --------------------

/**
 * @typedef {{
 *   cls: string,
 *   role: string,
 *   menu: HTMLDivElement | null,
 *   activeAnchor: HTMLElement | null,
 *   justClosedAnchor: HTMLElement | null,
 *   lifecycle: AbortController | null,
 *   markOpen: (el: HTMLElement) => void,
 *   markClosed: (el: HTMLElement) => void,
 *   onBeforeClose?: () => void,
 *   matchesAnchorPointer?: (anchor: HTMLElement, target: Element | null, lblControl: HTMLElement | null) => boolean,
 * }} PopoverMenuSession
 */

/** @type {PopoverMenuSession[]} */
const ALL_MENU_SESSIONS = [];

/**
 * @param {{
 *   cls: string,
 *   role: string,
 *   markOpen?: (el: HTMLElement) => void,
 *   markClosed?: (el: HTMLElement) => void,
 *   onBeforeClose?: () => void,
 *   matchesAnchorPointer?: (anchor: HTMLElement, target: Element | null, lblControl: HTMLElement | null) => boolean,
 * }} config
 * @returns {PopoverMenuSession}
 */
function createPopoverMenuSession({
  cls,
  role,
  markOpen = el => el.setAttribute("aria-expanded", "true"),
  markClosed = el => el.setAttribute("aria-expanded", "false"),
  onBeforeClose,
  matchesAnchorPointer,
}) {
  /** @type {PopoverMenuSession} */
  const session = {
    cls,
    role,
    menu: null,
    activeAnchor: null,
    justClosedAnchor: null,
    lifecycle: null,
    markOpen,
    markClosed,
    onBeforeClose,
    matchesAnchorPointer,
  };
  ALL_MENU_SESSIONS.push(session);
  return session;
}

/**
 * @param {Event} e
 * @param {Element} container
 * @param {Element | null} anchor
 */
const isRelevantScroll = (e, container, anchor) => {
  const t = e.target;
  if (t instanceof Node && container.contains(t)) return false;
  if ((t === document || t === document.documentElement) && container.contains(document.activeElement)) return false;
  return !(t instanceof Element && anchor && !t.contains(anchor));
};

/**
 * @param {PopoverMenuSession} session
 * @returns {HTMLDivElement}
 */
function ensureSessionMenu(session) {
  if (session.menu) return session.menu;
  const menu = document.createElement("div");
  menu.className = session.cls;
  menu.popover = "auto";
  menu.setAttribute("role", session.role);
  bindMenuPointerFocus(menu);
  menu.addEventListener("toggle", () => {
    if (!menu.matches(":popover-open")) {
      session.lifecycle?.abort();
      session.lifecycle = null;
      if (session.activeAnchor) {
        session.markClosed(session.activeAnchor);
        session.activeAnchor = null;
      }
    }
  });
  session.menu = menu;
  return menu;
}

/**
 * @param {PopoverMenuSession} session
 * @param {boolean} [restoreFocus]
 */
function closeMenuSession(session, restoreFocus = false) {
  const anchor = session.activeAnchor;
  session.justClosedAnchor = null;
  session.onBeforeClose?.();
  if (anchor) {
    session.markClosed(anchor);
    session.activeAnchor = null;
  }
  if (session.menu?.matches(":popover-open")) session.menu.hidePopover();
  if (restoreFocus && anchor?.isConnected) anchor.focus({preventScroll: true});
}

/** @param {PopoverMenuSession} except */
function closeOtherMenuSessions(except) {
  for (const s of ALL_MENU_SESSIONS) {
    if (s !== except) closeMenuSession(s, false);
  }
}

/**
 * @param {PopoverMenuSession} session
 * @param {{
 *   anchor: HTMLElement,
 *   menu: HTMLDivElement,
 *   positionOptions?: PopoverPositionOptions,
 *   getInitialFocus?: () => HTMLElement | null | undefined,
 *   focusInitial?: boolean,
 *   scrollTarget?: HTMLElement | null,
 *   onExtraKeyDown?: (e: KeyboardEvent, menu: HTMLDivElement) => void,
 * }} opts
 */
function mountPopoverMenuSession(
  session,
  {anchor, menu, positionOptions, getInitialFocus, focusInitial = false, scrollTarget = null, onExtraKeyDown}
) {
  const host = popoverHost(anchor);
  if (menu.parentElement !== host) host.append(menu);

  session.activeAnchor = anchor;
  session.markOpen(anchor);
  menu.showPopover();
  positionPopoverMenu(menu, anchor, positionOptions);

  session.lifecycle?.abort();
  session.lifecycle = new AbortController();
  const {signal} = session.lifecycle;

  document.addEventListener(
    "keydown",
    e => {
      if (!menu.matches(":popover-open")) return;
      const activeTag = document.activeElement instanceof HTMLElement ? document.activeElement.tagName : "";
      const typingInField = activeTag === "INPUT" || activeTag === "TEXTAREA";
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        closeMenuSession(session, true);
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        moveMenuFocus(menu, 1);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        moveMenuFocus(menu, -1);
      } else if (e.key === "Home" && !typingInField) {
        e.preventDefault();
        moveMenuFocus(menu, 0, {edge: "first"});
      } else if (e.key === "End" && !typingInField) {
        e.preventDefault();
        moveMenuFocus(menu, 0, {edge: "last"});
      } else if (e.key === "Tab") {
        closeMenuSession(session, false);
      } else {
        onExtraKeyDown?.(e, menu);
      }
    },
    {capture: true, signal}
  );
  const openVw = window.innerWidth;
  const handleViewportChange = () => {
    if (!menu.matches(":popover-open")) return;
    if (Math.abs(window.innerWidth - openVw) >= 12) closeMenuSession(session, false);
    else positionPopoverMenu(menu, anchor, positionOptions);
  };
  window.addEventListener("resize", handleViewportChange, {signal});
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", handleViewportChange, {signal});
    window.visualViewport.addEventListener("scroll", handleViewportChange, {signal});
  }
  document.addEventListener(
    "scroll",
    e => {
      if (isRelevantScroll(e, menu, session.activeAnchor)) closeMenuSession(session, false);
      else if (menu.matches(":popover-open") && (e.target === document || e.target === document.documentElement)) {
        positionPopoverMenu(menu, anchor, positionOptions);
      }
    },
    {capture: true, signal}
  );

  if (focusInitial || lastModality === "keyboard") {
    const initialFocus = getInitialFocus?.() || enabledMenuItems(menu)[0];
    initialFocus?.focus({preventScroll: true});
    scrollTarget?.scrollIntoView({block: "nearest"});
    if (!scrollTarget || scrollTarget === initialFocus) initialFocus?.scrollIntoView({block: "nearest"});
  } else {
    menu.focus({preventScroll: true});
    scrollTarget?.scrollIntoView({block: "nearest"});
  }
}

// -------------------- Shared Action Menu --------------------

const actionSession = createPopoverMenuSession({cls: "uni-menu", role: "menu"});

/**
 * @param {HTMLElement | null | undefined} anchor
 * @param {Array<ActionMenuItem | null | undefined>} items
 * @param {ActionMenuOptions} [options]
 * @returns {boolean}
 */
export function openActionMenu(anchor, items, {align = "start", minWidth = 128, label = ""} = {}) {
  if (!anchor || typeof document === "undefined") return false;
  if (actionSession.justClosedAnchor === anchor) {
    actionSession.justClosedAnchor = null;
    return false;
  }
  const menu = ensureSessionMenu(actionSession);
  if (actionSession.activeAnchor === anchor && menu.matches(":popover-open")) {
    closeMenuSession(actionSession, true);
    return false;
  }
  if (actionSession.activeAnchor && actionSession.activeAnchor !== anchor) {
    actionSession.markClosed(actionSession.activeAnchor);
    actionSession.activeAnchor = null;
  }

  closeOtherMenuSessions(actionSession);
  if (menu.matches(":popover-open")) menu.hidePopover();

  menu.replaceChildren();
  if (label) menu.setAttribute("aria-label", label);
  else menu.removeAttribute("aria-label");

  /** @type {HTMLElement | null} */
  let selectedBtn = null;
  for (const item of items) {
    if (!item) continue;
    if (item.sep) {
      const sep = document.createElement("div");
      sep.className = "uni-menu-sep";
      sep.setAttribute("role", "separator");
      menu.append(sep);
      continue;
    }
    const isLink = Boolean(item.href && !item.disabled);
    const b = isLink ? document.createElement("a") : document.createElement("button");
    if (b instanceof HTMLButtonElement) {
      b.type = "button";
      if (item.disabled) b.disabled = true;
    } else if (item.href) {
      b.href = item.href;
    }
    b.className = "uni-menu-item";
    b.setAttribute("role", "menuitem");
    const textSpan = document.createElement("span");
    textSpan.className = "uni-menu-label";
    textSpan.textContent = item.label ?? "";
    b.append(textSpan);
    if (item.selected) {
      b.setAttribute("aria-selected", "true");
      b.append(createCheck());
      if (!selectedBtn) selectedBtn = b;
    }
    b.onclick = e => {
      closeMenuSession(actionSession, false);
      if (isLink) {
        if (e.button === 0 && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey && item.onSelect) {
          e.preventDefault();
          item.onSelect();
        }
        return;
      }
      item.onSelect?.();
    };
    menu.append(b);
  }

  mountPopoverMenuSession(actionSession, {
    anchor,
    menu,
    positionOptions: {align, minWidth},
    getInitialFocus: () =>
      selectedBtn && !(selectedBtn instanceof HTMLButtonElement && selectedBtn.disabled) ? selectedBtn : null,
    scrollTarget: selectedBtn,
    onExtraKeyDown: (e, m) => {
      if (e.key === " " && document.activeElement instanceof HTMLAnchorElement && m.contains(document.activeElement)) {
        e.preventDefault();
        document.activeElement.click();
      }
    },
  });
  return true;
}

/**
 * @param {HTMLElement} menu
 * @param {{placeholder: string; ariaLabel: string; preserveKey: string}} opts
 * @returns {{searchInput: HTMLInputElement; listHost: HTMLDivElement}}
 */
function createMenuSearchShell(menu, {placeholder, ariaLabel, preserveKey}) {
  const searchInput = el("input", "uni-menu-search__input");
  searchInput.type = "search";
  searchInput.autocomplete = "off";
  searchInput.spellcheck = false;
  searchInput.placeholder = placeholder;
  searchInput.setAttribute("aria-label", ariaLabel);
  const listHost = el("div", "uni-menu-list");
  listHost.dataset.scrollPreserve = preserveKey;
  menu.append(el("div", "uni-menu-search", [icon("search", {size: 13, cls: "uni-menu-search__icon"}), searchInput]), listHost);
  return {searchInput, listHost};
}

/**
 * @param {{
 *   listHost: HTMLElement;
 *   searchInput: HTMLInputElement;
 *   emptyText: string;
 *   rows: Array<{btn: HTMLButtonElement; hay: string}>;
 *   groups: Array<{heading: HTMLDivElement; grid?: HTMLDivElement; btns: HTMLButtonElement[]}>;
 *   onFiltered?: (filtering: boolean) => void;
 * }} opts
 */
function bindMenuSearchFilter({listHost, searchInput, emptyText, rows, groups, onFiltered}) {
  const emptyEl = el("div", "uni-menu-empty", emptyText || "—");
  emptyEl.hidden = true;
  listHost.append(emptyEl);
  bindSearchInput(searchInput, rawQuery => {
    const terms = rawQuery.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const filtering = terms.length > 0;
    let visibleCount = 0;
    for (const row of rows) {
      const hit = !filtering || terms.every(t => row.hay.includes(t));
      row.btn.hidden = !hit;
      if (hit) visibleCount++;
    }
    for (const rec of groups) {
      const emptyGroup = !rec.btns.some(b => !b.hidden);
      rec.heading.hidden = emptyGroup;
      if (rec.grid) rec.grid.hidden = emptyGroup;
    }
    emptyEl.hidden = visibleCount > 0;
    onFiltered?.(filtering);
  });
}

// -------------------- Shared Multi-Select Popover Menu --------------------

const multiSession = createPopoverMenuSession({cls: "uni-menu uni-multi-menu", role: "dialog"});

/**
 * @param {HTMLElement | null | undefined} anchor
 * @param {MultiSelectMenuOptions} [options]
 * @returns {boolean}
 */
export function openMultiSelectMenu(
  anchor,
  {
    items = [],
    allLabel = "",
    extraToggles = [],
    label = "",
    minWidth = 168,
    align = "start",
    searchable = false,
    searchPlaceholder = "",
    emptyLabel = "",
    resolveAnchor = null,
    onToggle = null,
    onClear = null,
  } = {}
) {
  if (!anchor || typeof document === "undefined") return false;
  if (multiSession.justClosedAnchor === anchor) {
    multiSession.justClosedAnchor = null;
    return false;
  }
  const menu = ensureSessionMenu(multiSession);
  if (multiSession.activeAnchor === anchor && menu.matches(":popover-open")) {
    closeMenuSession(multiSession, true);
    return false;
  }
  if (multiSession.activeAnchor && multiSession.activeAnchor !== anchor) {
    multiSession.markClosed(multiSession.activeAnchor);
    multiSession.activeAnchor = null;
  }

  closeOtherMenuSessions(multiSession);
  if (menu.matches(":popover-open")) menu.hidePopover();

  const currentItems = items.map(it => ({...it, checked: !!it.checked}));
  const getAnchor = () => (typeof resolveAnchor === "function" ? resolveAnchor() : anchor) || anchor;

  menu.replaceChildren();
  menu.classList.toggle("uni-multi-menu--searchable", Boolean(searchable));
  if (label) menu.setAttribute("aria-label", label);
  else menu.removeAttribute("aria-label");

  /** @type {HTMLElement} */
  let listHost = menu;
  /** @type {HTMLInputElement | null} */
  let searchInput = null;
  if (searchable) {
    ({searchInput, listHost} = createMenuSearchShell(menu, {
      placeholder: searchPlaceholder,
      ariaLabel: searchPlaceholder || label,
      preserveKey: "multi-menu",
    }));
  }

  /** @type {Map<string, HTMLButtonElement>} */
  const rowMap = new Map();
  /** @type {Array<{btn: HTMLButtonElement; hay: string}>} */
  const searchableRows = [];
  /** @type {Array<{heading: HTMLDivElement; grid: HTMLDivElement; btns: HTMLButtonElement[]}>} */
  const groupRecords = [];
  /** @type {HTMLButtonElement | null} */
  let allBtn = null;
  /** @type {HTMLDivElement | null} */
  let allWrap = null;

  const posOpts = {align, minWidth: 0, matchTriggerWidth: false};
  const repositionMenu = () => {
    const cur = getAnchor();
    if (cur && menu.matches(":popover-open")) {
      if (multiSession.activeAnchor && multiSession.activeAnchor !== cur) {
        multiSession.markClosed(multiSession.activeAnchor);
      }
      multiSession.activeAnchor = cur;
      multiSession.markOpen(cur);
      positionPopoverMenu(menu, cur, posOpts);
    }
  };
  const syncState = () => {
    const anyOn = currentItems.some(it => it.checked);
    if (allBtn) allBtn.setAttribute("aria-pressed", String(!anyOn));
    for (const it of currentItems) {
      rowMap.get(it.value)?.setAttribute("aria-pressed", String(it.checked));
    }
    repositionMenu();
  };

  const hasGroups = currentItems.some(it => typeof it.group === "string" && it.group.length > 0);
  const toggleStates = extraToggles.map(t => ({...t, checked: !!t.checked}));
  /** @type {HTMLElement[]} */
  const topBtns = [];
  /** @type {HTMLDivElement | null} */
  let ungroupedGrid = null;

  if (allLabel || toggleStates.length) {
    if (allLabel) {
      allBtn = el("button", "chip uni-menu-chip", allLabel);
      allBtn.type = "button";
      allBtn.dataset.allChip = "1";
      allBtn.setAttribute("aria-pressed", String(!currentItems.some(it => it.checked)));
      allBtn.onclick = () => {
        for (const it of currentItems) it.checked = false;
        onClear?.();
        syncState();
      };
      topBtns.push(allBtn);
    }
    for (const t of toggleStates) {
      const tb = el("button", "chip uni-menu-chip", t.label);
      tb.type = "button";
      tb.dataset.extraToggle = "1";
      tb.setAttribute("aria-pressed", String(t.checked));
      if (t.title) tb.title = t.title;
      tb.onclick = () => {
        t.checked = !t.checked;
        tb.setAttribute("aria-pressed", String(t.checked));
        t.onToggle(t.checked);
        repositionMenu();
      };
      topBtns.push(tb);
    }
    if (hasGroups || toggleStates.length) {
      allWrap = el("div", "uni-chip-grid uni-chip-grid--all", topBtns);
      listHost.append(allWrap);
    } else {
      ungroupedGrid = el("div", "uni-chip-grid", topBtns);
      listHost.append(ungroupedGrid);
    }
  }

  let lastGroup = "";
  /** @type {{heading: HTMLDivElement; grid: HTMLDivElement; btns: HTMLButtonElement[]} | null} */
  let curGroupRec = null;
  for (const it of currentItems) {
    const grp = typeof it.group === "string" ? it.group : "";
    /** @type {HTMLDivElement} */
    let targetGrid;
    if (grp) {
      if (grp !== lastGroup || !curGroupRec) {
        const heading = el("div", "uni-menu-group", grp);
        heading.setAttribute("role", "presentation");
        const grid = el("div", "uni-chip-grid");
        listHost.append(heading, grid);
        curGroupRec = {heading, grid, btns: []};
        groupRecords.push(curGroupRec);
        lastGroup = grp;
      }
      targetGrid = curGroupRec.grid;
    } else {
      lastGroup = "";
      curGroupRec = null;
      if (!ungroupedGrid) {
        ungroupedGrid = el("div", "uni-chip-grid");
        listHost.append(ungroupedGrid);
      }
      targetGrid = ungroupedGrid;
    }
    const itemBtn = el("button", "chip uni-menu-chip", it.label ?? "");
    itemBtn.type = "button";
    itemBtn.setAttribute("aria-pressed", String(it.checked));
    if (it.disabled) itemBtn.disabled = true;
    itemBtn.onclick = () => {
      it.checked = !it.checked;
      onToggle?.(it.value, it.checked);
      syncState();
    };
    rowMap.set(it.value, itemBtn);
    if (curGroupRec) curGroupRec.btns.push(itemBtn);
    searchableRows.push({
      btn: itemBtn,
      hay: `${it.label || ""} ${it.searchText || ""}`.toLowerCase(),
    });
    targetGrid.append(itemBtn);
  }

  if (searchable && searchInput) {
    bindMenuSearchFilter({
      listHost,
      searchInput,
      emptyText: emptyLabel,
      rows: searchableRows,
      groups: groupRecords,
      onFiltered: filtering => {
        if (allWrap) allWrap.hidden = filtering;
        for (const b of topBtns) b.hidden = filtering;
        repositionMenu();
      },
    });
  }

  const firstChecked = /** @type {HTMLElement | null} */ (
    listHost.querySelector('.uni-menu-chip[aria-pressed="true"]:not([data-all-chip]):not([data-extra-toggle]):not(:disabled)')
  );
  mountPopoverMenuSession(multiSession, {
    anchor,
    menu,
    positionOptions: posOpts,
    getInitialFocus: () => searchInput || firstChecked,
    focusInitial: Boolean(searchInput) && !isCoarsePointer(),
    scrollTarget: firstChecked,
    onExtraKeyDown: (e, m) => {
      const activeTag = document.activeElement instanceof HTMLElement ? document.activeElement.tagName : "";
      if (activeTag === "INPUT" || activeTag === "TEXTAREA") return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        moveMenuFocus(m, 1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        moveMenuFocus(m, -1);
      }
    },
  });
  return true;
}

/**
 * @param {HTMLElement | null | undefined} opener
 * @param {HTMLElement | null | undefined} popoverEl
 * @param {AnchoredPopoverOptions} [options]
 * @returns {() => void}
 */
export function bindAnchoredPopover(opener, popoverEl, {align = "start", minWidth = 0, gap = 4, onBeforeOpen = null} = {}) {
  if (!opener || !popoverEl) return () => {};
  let justClosed = false;
  /** @param {PointerEvent} e */
  const onPointerDown = e => {
    const primary = e.button === 0 || e.pointerType !== "mouse";
    justClosed = Boolean(
      primary &&
        popoverEl.matches(":popover-open") &&
        e.target instanceof Node &&
        (e.target === opener || opener.contains(e.target))
    );
  };
  const clearJustClosedSoon = () => {
    if (!justClosed) return;
    setTimeout(() => {
      justClosed = false;
    }, 0);
  };
  const onToggle = () => {
    const open = popoverEl.matches(":popover-open");
    opener.setAttribute("aria-expanded", String(open));
  };
  const onResize = () => {
    if (popoverEl.matches(":popover-open")) {
      positionPopoverMenu(popoverEl, opener, {align, minWidth, gap});
    }
  };
  /** @param {Event} e */
  const onScroll = e => {
    if (popoverEl.matches(":popover-open") && isRelevantScroll(e, popoverEl, opener)) popoverEl.hidePopover();
  };
  const onClick = () => {
    if (justClosed) {
      justClosed = false;
      return;
    }
    if (popoverEl.matches(":popover-open")) {
      popoverEl.hidePopover();
      return;
    }
    onBeforeOpen?.();
    popoverEl.showPopover();
    positionPopoverMenu(popoverEl, opener, {align, minWidth, gap});
  };
  document.addEventListener("pointerdown", onPointerDown, true);
  document.addEventListener("pointerup", clearJustClosedSoon, true);
  document.addEventListener("pointercancel", clearJustClosedSoon, true);
  document.addEventListener("scroll", onScroll, true);
  popoverEl.addEventListener("toggle", onToggle);
  window.addEventListener("resize", onResize);
  opener.addEventListener("click", onClick);
  return () => {
    document.removeEventListener("pointerdown", onPointerDown, true);
    document.removeEventListener("pointerup", clearJustClosedSoon, true);
    document.removeEventListener("pointercancel", clearJustClosedSoon, true);
    document.removeEventListener("scroll", onScroll, true);
    popoverEl.removeEventListener("toggle", onToggle);
    window.removeEventListener("resize", onResize);
    opener.removeEventListener("click", onClick);
  };
}

// -------------------- Site-Wide Native `<select>` Interceptor --------------------

/** @type {HTMLSelectElement | null} */
let suppressClickSelect = null;
let initialized = false;
let typeBuffer = "";
let typeTimer = 0;

const selectSession = createPopoverMenuSession({
  cls: "uni-menu uni-select-menu",
  role: "listbox",
  markOpen: el => {
    el.dataset.uniOpen = "1";
  },
  markClosed: el => {
    el.removeAttribute("data-uni-open");
  },
  onBeforeClose: () => {
    suppressClickSelect = null;
  },
  matchesAnchorPointer: (anchor, target, lblControl) =>
    Boolean(target && (target === anchor || anchor.contains(target))) || lblControl === anchor,
});

/**
 * @param {EventTarget | null} node
 * @returns {HTMLSelectElement | null}
 */
function matchSelect(node) {
  if (!(node instanceof Element)) return null;
  const sel = node.closest(SELECT_SELECTOR);
  return sel instanceof HTMLSelectElement ? sel : null;
}

/**
 * @param {HTMLSelectElement} select
 * @param {number} optIndex
 */
function chooseOption(select, optIndex) {
  const prevIndex = select.selectedIndex;
  const opt = select.options[optIndex];
  closeMenuSession(selectSession, false);
  if (opt && !opt.disabled && prevIndex !== optIndex) {
    select.selectedIndex = optIndex;
    select.value = opt.value;
    select.dispatchEvent(new Event("input", {bubbles: true}));
    select.dispatchEvent(new Event("change", {bubbles: true}));
  }
  if (select.isConnected && !isCoarsePointer()) select.focus({preventScroll: true});
}

/** @param {HTMLSelectElement | null | undefined} select */
function openSelectMenu(select) {
  if (!select || select.disabled || !select.isConnected) return;
  closeOtherMenuSessions(selectSession);
  const menu = ensureSessionMenu(selectSession);
  if (menu.matches(":popover-open")) menu.hidePopover();

  const isSearchable = select.options.length > 18;
  menu.replaceChildren();
  menu.classList.toggle("uni-select-menu--searchable", isSearchable);
  const ariaLabel = select.getAttribute("aria-label") || select.title || "";
  if (ariaLabel) menu.setAttribute("aria-label", ariaLabel);
  else menu.removeAttribute("aria-label");

  /** @type {HTMLElement} */
  let listHost = menu;
  /** @type {HTMLInputElement | null} */
  let searchInput = null;
  const isEn = typeof document !== "undefined" && document.documentElement?.lang?.startsWith("en");
  if (isSearchable) {
    const placeholder = isEn ? "Search options…" : "检索选项…";
    ({searchInput, listHost} = createMenuSearchShell(menu, {
      placeholder,
      ariaLabel: placeholder,
      preserveKey: "select-menu",
    }));
  }

  /** @type {HTMLButtonElement | null} */
  let selectedBtn = null;
  /** @type {Array<{btn: HTMLButtonElement; hay: string}>} */
  const searchableRows = [];
  /** @type {Array<{heading: HTMLDivElement; btns: HTMLButtonElement[]}>} */
  const groupRecords = [];
  /**
   * @param {HTMLOptionElement} opt
   * @param {boolean} [groupDisabled]
   * @param {string} [grpLabel]
   * @returns {HTMLButtonElement | undefined}
   */
  const addOptionButton = (opt, groupDisabled = false, grpLabel = "") => {
    if (opt.hidden) return;
    const isDisabled = groupDisabled || opt.disabled;
    const isSelected = opt.index === select.selectedIndex;
    const b = document.createElement("button");
    b.type = "button";
    b.className = "uni-menu-item";
    b.setAttribute("role", "option");
    b.setAttribute("aria-selected", String(isSelected));
    b.dataset.optIndex = String(opt.index);
    if (isDisabled) b.disabled = true;
    const labelText = opt.textContent || opt.label || "";
    const label = document.createElement("span");
    label.className = "uni-menu-label";
    label.textContent = labelText;
    b.append(label);
    if (isSelected) b.append(createCheck());
    b.onclick = () => chooseOption(select, opt.index);
    listHost.append(b);
    searchableRows.push({
      btn: b,
      hay: `${labelText} ${opt.dataset.search || ""} ${grpLabel}`.toLowerCase(),
    });
    return isSelected ? b : undefined;
  };

  for (const child of select.children) {
    if (child.tagName === "OPTGROUP") {
      const grp = /** @type {HTMLOptGroupElement} */ (child);
      if (grp.hidden) continue;
      const visibleOpts = /** @type {HTMLOptionElement[]} */ (
        [...grp.children].filter(o => o.tagName === "OPTION" && !/** @type {HTMLOptionElement} */ (o).hidden)
      );
      if (!visibleOpts.length) continue;
      const heading = document.createElement("div");
      heading.className = "uni-menu-group";
      heading.setAttribute("role", "presentation");
      heading.textContent = grp.label || "";
      listHost.append(heading);
      /** @type {HTMLButtonElement[]} */
      const grpBtns = [];
      for (const opt of visibleOpts) {
        const prevLen = searchableRows.length;
        selectedBtn = addOptionButton(opt, grp.disabled, grp.label || "") || selectedBtn;
        if (searchableRows.length > prevLen) grpBtns.push(searchableRows[searchableRows.length - 1].btn);
      }
      groupRecords.push({heading, btns: grpBtns});
    } else if (child.tagName === "OPTION") {
      selectedBtn = addOptionButton(/** @type {HTMLOptionElement} */ (child), false, "") || selectedBtn;
    }
  }

  if (!searchableRows.length) return;

  const posOpts = isSearchable ? {minWidth: Math.max(240, Math.ceil(select.getBoundingClientRect().width)), matchTriggerWidth: false} : undefined;
  if (isSearchable && searchInput) {
    bindMenuSearchFilter({
      listHost,
      searchInput,
      emptyText: isEn ? "No matches" : "无匹配项",
      rows: searchableRows,
      groups: groupRecords,
      onFiltered: () => {
        if (menu.matches(":popover-open")) positionPopoverMenu(menu, select, posOpts);
      },
    });
  }

  mountPopoverMenuSession(selectSession, {
    anchor: select,
    menu,
    positionOptions: posOpts,
    getInitialFocus: () => searchInput || (selectedBtn && !selectedBtn.disabled ? selectedBtn : null),
    focusInitial: Boolean(searchInput) && !isCoarsePointer(),
    scrollTarget: selectedBtn,
    onExtraKeyDown: (e, m) => {
      const activeTag = document.activeElement instanceof HTMLElement ? document.activeElement.tagName : "";
      if (activeTag === "INPUT" || activeTag === "TEXTAREA") return;
      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        typeBuffer += e.key.toLowerCase();
        window.clearTimeout(typeTimer);
        typeTimer = window.setTimeout(() => {
          typeBuffer = "";
        }, 500);
        const match = enabledMenuItems(m).find(btn =>
          (btn.textContent || "").trim().toLowerCase().startsWith(typeBuffer)
        );
        if (match) {
          match.focus({preventScroll: true});
          match.scrollIntoView({block: "nearest"});
        }
      }
    },
  });
}

export function initUniSelects() {
  if (initialized || typeof document === "undefined" || typeof document.addEventListener !== "function") return;
  initialized = true;

  const clearJustClosedSoon = () => {
    if (!suppressClickSelect && !ALL_MENU_SESSIONS.some(s => s.justClosedAnchor)) return;
    setTimeout(() => {
      suppressClickSelect = null;
      for (const s of ALL_MENU_SESSIONS) s.justClosedAnchor = null;
    }, 0);
  };

  document.addEventListener(
    "pointerdown",
    e => {
      lastModality = "pointer";
      const primary = e.button === 0 || e.pointerType !== "mouse";
      const target = e.target instanceof Element ? e.target : null;
      const lblControl = target?.closest("label")?.control || null;
      for (const s of ALL_MENU_SESSIONS) {
        const hit =
          primary &&
          s.activeAnchor &&
          s.menu?.matches(":popover-open") &&
          (s.matchesAnchorPointer
            ? s.matchesAnchorPointer(s.activeAnchor, target, lblControl)
            : Boolean(target && (target === s.activeAnchor || s.activeAnchor.contains(target))));
        s.justClosedAnchor = hit ? s.activeAnchor : null;
      }
      if (e.pointerType === "touch" || e.pointerType === "pen") {
        const select = matchSelect(e.target);
        if (select && !select.disabled) {
          e.preventDefault();
          suppressClickSelect = select;
          if (selectSession.justClosedAnchor === select) {
            selectSession.justClosedAnchor = null;
            return;
          }
          if (selectSession.activeAnchor === select && selectSession.menu?.matches(":popover-open")) {
            closeMenuSession(selectSession, false);
            return;
          }
          openSelectMenu(select);
        }
      }
    },
    true
  );
  document.addEventListener("pointerup", clearJustClosedSoon, true);
  document.addEventListener("pointercancel", clearJustClosedSoon, true);

  document.addEventListener(
    "mousedown",
    e => {
      if (e.button !== 0) return;
      const select = matchSelect(e.target);
      if (!select || select.disabled) return;
      e.preventDefault();
      if (suppressClickSelect === select) return;
      if (!isCoarsePointer()) select.focus({preventScroll: true});
      suppressClickSelect = select;
      if (selectSession.justClosedAnchor === select) {
        selectSession.justClosedAnchor = null;
        return;
      }
      if (selectSession.activeAnchor === select && selectSession.menu?.matches(":popover-open")) {
        closeMenuSession(selectSession, !isCoarsePointer());
        return;
      }
      openSelectMenu(select);
    },
    true
  );

  document.addEventListener(
    "click",
    e => {
      const select = matchSelect(e.target);
      if (!select || select.disabled) return;
      e.preventDefault();
      if (suppressClickSelect === select) {
        suppressClickSelect = null;
        return;
      }
      if (selectSession.justClosedAnchor === select) {
        selectSession.justClosedAnchor = null;
        return;
      }
      if (selectSession.activeAnchor === select && selectSession.menu?.matches(":popover-open")) {
        closeMenuSession(selectSession, !isCoarsePointer());
        return;
      }
      if (!isCoarsePointer()) select.focus({preventScroll: true});
      openSelectMenu(select);
    },
    true
  );

  document.addEventListener(
    "keydown",
    e => {
      if (!["Meta", "Control", "Alt", "Shift"].includes(e.key)) lastModality = "keyboard";
      const select = matchSelect(e.target);
      if (!select || select.disabled) return;
      if (selectSession.menu?.matches(":popover-open") && selectSession.activeAnchor === select) return;
      if (
        e.key === " " ||
        e.key === "Enter" ||
        e.key === "ArrowDown" ||
        e.key === "ArrowUp" ||
        e.key === "F4"
      ) {
        e.preventDefault();
        openSelectMenu(select);
      }
    },
    true
  );
}
