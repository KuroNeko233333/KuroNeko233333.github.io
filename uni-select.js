// @ts-check
// Unified Hardcover Dropdown & Popover Menu System (`5etools-uni`)
// Intercepts single-value `<select>` controls site-wide and provides shared
// popover positioning, rounded SVG chevrons, and action menus.

/** @typedef {import("../types/uni.js").PopoverPositionOptions} PopoverPositionOptions */
/** @typedef {import("../types/uni.js").ActionMenuItem} ActionMenuItem */
/** @typedef {import("../types/uni.js").ActionMenuOptions} ActionMenuOptions */
/** @typedef {import("../types/uni.js").MultiSelectMenuOptions} MultiSelectMenuOptions */
/** @typedef {import("../types/uni.js").AnchoredPopoverOptions} AnchoredPopoverOptions */

const SVG_NS = "http://www.w3.org/2000/svg";
const SELECT_SELECTOR = 'select:not([multiple],[size]:not([size="1"]),[data-uni-native])';

export const CHEVRON_SVG =
  '<svg class="uni-chevron" width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m4 6.5 4 4 4-4"/></svg>';

export const CHECK_SVG =
  '<svg class="uni-menu-check" width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3.2 8.2 3 3 6.5-6.8"/></svg>';

/** @returns {SVGSVGElement} */
export function createChevron() {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", "uni-chevron");
  svg.setAttribute("width", "12");
  svg.setAttribute("height", "12");
  svg.setAttribute("viewBox", "0 0 16 16");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.6");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(SVG_NS, "path");
  path.setAttribute("d", "m4 6.5 4 4 4-4");
  svg.append(path);
  return svg;
}

/** @returns {SVGSVGElement} */
export function createCheck() {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", "uni-menu-check");
  svg.setAttribute("width", "13");
  svg.setAttribute("height", "13");
  svg.setAttribute("viewBox", "0 0 16 16");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.9");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(SVG_NS, "path");
  path.setAttribute("d", "m3.2 8.2 3 3 6.5-6.8");
  svg.append(path);
  return svg;
}

/**
 * @param {Element | null | undefined} anchor
 * @returns {Element}
 */
export function popoverHost(anchor) {
  return anchor?.closest?.("dialog[open], :popover-open") || document.body;
}

/**
 * @param {HTMLElement | null | undefined} menu
 * @param {Element | null | undefined} anchor
 * @param {PopoverPositionOptions} [options]
 */
export function positionPopoverMenu(menu, anchor, {align = "start", minWidth = 0, gap = 4} = {}) {
  if (!menu || !anchor) return;
  const rect = anchor.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const pad = 8;

  menu.style.maxHeight = "";
  menu.style.minWidth = `${Math.max(Math.ceil(rect.width), minWidth, 96)}px`;

  // Measure layout dimensions (unaffected by @starting-style transform scale)
  const menuW = menu.offsetWidth;
  const naturalH = menu.offsetHeight;
  const spaceBelow = vh - rect.bottom - gap - pad;
  const spaceAbove = rect.top - gap - pad;
  const placeTop = spaceBelow < naturalH && spaceAbove > spaceBelow;
  const availH = Math.max(88, Math.min(320, Math.floor(placeTop ? spaceAbove : spaceBelow)));

  menu.style.maxHeight = `${availH}px`;
  const menuH = Math.min(naturalH, availH);
  const top = placeTop
    ? Math.max(pad, rect.top - menuH - gap)
    : Math.max(pad, Math.min(vh - menuH - pad, rect.bottom + gap));
  const rawLeft = align === "end" ? rect.right - menuW : rect.left;
  const left = Math.max(pad, Math.min(rawLeft, vw - menuW - pad));

  menu.dataset.side = placeTop ? "top" : "bottom";
  menu.style.left = `${Math.round(left)}px`;
  menu.style.top = `${Math.round(top)}px`;
}

/**
 * @param {ParentNode} menu
 * @returns {HTMLButtonElement[]}
 */
function enabledMenuItems(menu) {
  return /** @type {HTMLButtonElement[]} */ ([...menu.querySelectorAll(".uni-menu-item:not(:disabled)")]);
}

/**
 * @param {ParentNode} menu
 * @param {number} step
 * @param {{edge?: "first" | "last" | null}} [options]
 */
function moveMenuFocus(menu, step, {edge = null} = {}) {
  const items = enabledMenuItems(menu);
  if (!items.length) return;
  /** @type {HTMLButtonElement | undefined} */
  let target;
  if (edge === "first") target = items[0];
  else if (edge === "last") target = items[items.length - 1];
  else {
    const idx = items.indexOf(/** @type {HTMLButtonElement} */ (document.activeElement));
    const next = idx < 0 ? (step > 0 ? 0 : items.length - 1) : (idx + step + items.length) % items.length;
    target = items[next];
  }
  target?.focus({preventScroll: true});
  target?.scrollIntoView({block: "nearest"});
}

// -------------------- Shared Action Menu --------------------

/** @type {HTMLDivElement | null} */
let actionMenu = null;
/** @type {HTMLElement | null} */
let activeActionAnchor = null;
/** @type {HTMLElement | null} */
let justClosedActionAnchor = null;
/** @type {AbortController | null} */
let actionLifecycle = null;

/** @returns {HTMLDivElement} */
function ensureActionMenu() {
  if (actionMenu) return actionMenu;
  const menu = document.createElement("div");
  menu.className = "uni-menu";
  menu.popover = "auto";
  menu.setAttribute("role", "menu");
  menu.addEventListener("toggle", () => {
    if (!menu.matches(":popover-open")) {
      actionLifecycle?.abort();
      actionLifecycle = null;
      if (activeActionAnchor) {
        activeActionAnchor.setAttribute("aria-expanded", "false");
        activeActionAnchor = null;
      }
    }
  });
  actionMenu = menu;
  return menu;
}

/** @param {boolean} [restoreFocus] */
function closeActionMenu(restoreFocus = false) {
  const anchor = activeActionAnchor;
  if (actionMenu?.matches(":popover-open")) actionMenu.hidePopover();
  if (restoreFocus && anchor?.isConnected) anchor.focus({preventScroll: true});
}

/**
 * @param {HTMLElement | null | undefined} anchor
 * @param {Array<ActionMenuItem | null | undefined>} items
 * @param {ActionMenuOptions} [options]
 * @returns {boolean}
 */
export function openActionMenu(anchor, items, {align = "start", minWidth = 128, label = ""} = {}) {
  if (!anchor || typeof document === "undefined") return false;
  if (justClosedActionAnchor === anchor) {
    justClosedActionAnchor = null;
    return false;
  }
  const menu = ensureActionMenu();
  if (activeActionAnchor === anchor && menu.matches(":popover-open")) {
    closeActionMenu(true);
    return false;
  }

  closeSelectMenu(false);
  closeMultiMenu(false);
  if (menu.matches(":popover-open")) menu.hidePopover();

  menu.replaceChildren();
  if (label) menu.setAttribute("aria-label", label);
  else menu.removeAttribute("aria-label");

  /** @type {HTMLButtonElement | null} */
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
    const b = document.createElement("button");
    b.type = "button";
    b.className = "uni-menu-item";
    b.setAttribute("role", "menuitem");
    if (item.disabled) b.disabled = true;
    const textSpan = document.createElement("span");
    textSpan.className = "uni-menu-label";
    textSpan.textContent = item.label ?? "";
    b.append(textSpan);
    if (item.selected) {
      b.setAttribute("aria-selected", "true");
      b.append(createCheck());
      if (!selectedBtn) selectedBtn = b;
    }
    b.onclick = () => {
      closeActionMenu(false);
      item.onSelect?.();
    };
    menu.append(b);
  }

  const host = popoverHost(anchor);
  if (menu.parentElement !== host) host.append(menu);

  activeActionAnchor = anchor;
  anchor.setAttribute("aria-expanded", "true");
  menu.showPopover();
  positionPopoverMenu(menu, anchor, {align, minWidth});

  actionLifecycle?.abort();
  actionLifecycle = new AbortController();
  const {signal} = actionLifecycle;

  document.addEventListener(
    "keydown",
    e => {
      if (!menu.matches(":popover-open")) return;
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        closeActionMenu(true);
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        moveMenuFocus(menu, 1);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        moveMenuFocus(menu, -1);
      } else if (e.key === "Home") {
        e.preventDefault();
        moveMenuFocus(menu, 0, {edge: "first"});
      } else if (e.key === "End") {
        e.preventDefault();
        moveMenuFocus(menu, 0, {edge: "last"});
      } else if (e.key === "Tab") {
        closeActionMenu(false);
      }
    },
    {capture: true, signal}
  );
  window.addEventListener("resize", () => closeActionMenu(false), {signal});
  document.addEventListener(
    "scroll",
    e => {
      if (e.target instanceof Node && menu.contains(e.target)) return;
      closeActionMenu(false);
    },
    {capture: true, signal}
  );

  const initialFocus = selectedBtn && !selectedBtn.disabled ? selectedBtn : enabledMenuItems(menu)[0];
  initialFocus?.focus({preventScroll: true});
  initialFocus?.scrollIntoView({block: "nearest"});
  return true;
}

// -------------------- Shared Multi-Select Popover Menu --------------------

/** @type {HTMLDivElement | null} */
let multiMenu = null;
/** @type {HTMLElement | null} */
let activeMultiAnchor = null;
/** @type {HTMLElement | null} */
let justClosedMultiAnchor = null;
/** @type {AbortController | null} */
let multiLifecycle = null;

/** @returns {HTMLDivElement} */
function ensureMultiMenu() {
  if (multiMenu) return multiMenu;
  const menu = document.createElement("div");
  menu.className = "uni-menu uni-multi-menu";
  menu.popover = "auto";
  menu.setAttribute("role", "menu");
  menu.addEventListener("toggle", () => {
    if (!menu.matches(":popover-open")) {
      multiLifecycle?.abort();
      multiLifecycle = null;
      if (activeMultiAnchor) {
        activeMultiAnchor.setAttribute("aria-expanded", "false");
        activeMultiAnchor = null;
      }
    }
  });
  multiMenu = menu;
  return menu;
}

/** @param {boolean} [restoreFocus] */
function closeMultiMenu(restoreFocus = false) {
  const anchor = activeMultiAnchor;
  if (multiMenu?.matches(":popover-open")) multiMenu.hidePopover();
  if (restoreFocus && anchor?.isConnected) anchor.focus({preventScroll: true});
}

/**
 * @param {HTMLElement | null | undefined} anchor
 * @param {MultiSelectMenuOptions} [options]
 * @returns {boolean}
 */
export function openMultiSelectMenu(
  anchor,
  {items = [], allLabel = "", label = "", minWidth = 168, align = "start", resolveAnchor = null, onToggle = null, onClear = null} = {}
) {
  if (!anchor || typeof document === "undefined") return false;
  if (justClosedMultiAnchor === anchor) {
    justClosedMultiAnchor = null;
    return false;
  }
  const menu = ensureMultiMenu();
  if (activeMultiAnchor === anchor && menu.matches(":popover-open")) {
    closeMultiMenu(true);
    return false;
  }

  closeSelectMenu(false);
  closeActionMenu(false);
  if (menu.matches(":popover-open")) menu.hidePopover();

  const currentItems = items.map(it => ({...it, checked: !!it.checked}));
  const getAnchor = () => (typeof resolveAnchor === "function" ? resolveAnchor() : anchor) || anchor;

  menu.replaceChildren();
  if (label) menu.setAttribute("aria-label", label);
  else menu.removeAttribute("aria-label");

  /** @type {Map<string, HTMLButtonElement>} */
  const rowMap = new Map();
  /** @type {HTMLButtonElement | null} */
  let allBtn = null;

  const syncState = () => {
    const anyOn = currentItems.some(it => it.checked);
    if (allBtn) allBtn.setAttribute("aria-checked", String(!anyOn));
    for (const it of currentItems) {
      rowMap.get(it.value)?.setAttribute("aria-checked", String(it.checked));
    }
    const cur = getAnchor();
    if (cur && menu.matches(":popover-open")) {
      activeMultiAnchor = cur;
      cur.setAttribute("aria-expanded", "true");
      positionPopoverMenu(menu, cur, {align, minWidth});
    }
  };

  if (allLabel) {
    allBtn = document.createElement("button");
    allBtn.type = "button";
    allBtn.className = "uni-menu-item";
    allBtn.setAttribute("role", "menuitemcheckbox");
    allBtn.setAttribute("aria-checked", String(!currentItems.some(it => it.checked)));
    const lbl = document.createElement("span");
    lbl.className = "uni-menu-label";
    lbl.textContent = allLabel;
    allBtn.append(lbl, createCheck());
    allBtn.onclick = () => {
      for (const it of currentItems) it.checked = false;
      onClear?.();
      syncState();
    };
    const sep = document.createElement("div");
    sep.className = "uni-menu-sep";
    sep.setAttribute("role", "separator");
    menu.append(allBtn, sep);
  }

  for (const it of currentItems) {
    const itemBtn = document.createElement("button");
    itemBtn.type = "button";
    itemBtn.className = "uni-menu-item";
    itemBtn.setAttribute("role", "menuitemcheckbox");
    itemBtn.setAttribute("aria-checked", String(it.checked));
    if (it.disabled) itemBtn.disabled = true;
    const box = document.createElement("span");
    box.className = "uni-menu-box";
    box.append(createCheck());
    const lbl = document.createElement("span");
    lbl.className = "uni-menu-label";
    lbl.textContent = it.label ?? "";
    itemBtn.append(box, lbl);
    itemBtn.onclick = () => {
      it.checked = !it.checked;
      onToggle?.(it.value, it.checked);
      syncState();
    };
    rowMap.set(it.value, itemBtn);
    menu.append(itemBtn);
  }

  const host = popoverHost(anchor);
  if (menu.parentElement !== host) host.append(menu);

  activeMultiAnchor = anchor;
  anchor.setAttribute("aria-expanded", "true");
  menu.showPopover();
  positionPopoverMenu(menu, anchor, {align, minWidth});

  multiLifecycle?.abort();
  multiLifecycle = new AbortController();
  const {signal} = multiLifecycle;

  document.addEventListener(
    "keydown",
    e => {
      if (!menu.matches(":popover-open")) return;
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        closeMultiMenu(true);
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        moveMenuFocus(menu, 1);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        moveMenuFocus(menu, -1);
      } else if (e.key === "Home") {
        e.preventDefault();
        moveMenuFocus(menu, 0, {edge: "first"});
      } else if (e.key === "End") {
        e.preventDefault();
        moveMenuFocus(menu, 0, {edge: "last"});
      } else if (e.key === "Tab") {
        closeMultiMenu(false);
      }
    },
    {capture: true, signal}
  );
  window.addEventListener("resize", () => closeMultiMenu(false), {signal});
  document.addEventListener(
    "scroll",
    e => {
      if (e.target instanceof Node && menu.contains(e.target)) return;
      closeMultiMenu(false);
    },
    {capture: true, signal}
  );

  const firstChecked = /** @type {HTMLElement | null} */ (
    menu.querySelector('.uni-menu-item[aria-checked="true"]:not(:disabled)')
  );
  const firstFocus = firstChecked || enabledMenuItems(menu)[0];
  firstFocus?.focus({preventScroll: true});
  firstFocus?.scrollIntoView({block: "nearest"});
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
    justClosed = !!(
      popoverEl.matches(":popover-open") &&
      e.target instanceof Node &&
      (e.target === opener || opener.contains(e.target))
    );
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
  opener.addEventListener("click", onClick);
  return () => {
    document.removeEventListener("pointerdown", onPointerDown, true);
    opener.removeEventListener("click", onClick);
  };
}

// -------------------- Site-Wide Native `<select>` Interceptor --------------------

/** @type {HTMLDivElement | null} */
let selectMenu = null;
/** @type {HTMLSelectElement | null} */
let activeSelect = null;
/** @type {HTMLSelectElement | null} */
let justClosedSelect = null;
/** @type {HTMLSelectElement | null} */
let suppressClickSelect = null;
/** @type {AbortController | null} */
let selectLifecycle = null;
let initialized = false;
let typeBuffer = "";
let typeTimer = 0;

/**
 * @param {EventTarget | null} node
 * @returns {HTMLSelectElement | null}
 */
function matchSelect(node) {
  if (!(node instanceof Element)) return null;
  const sel = node.closest(SELECT_SELECTOR);
  return sel instanceof HTMLSelectElement ? sel : null;
}

/** @returns {HTMLDivElement} */
function ensureSelectMenu() {
  if (selectMenu) return selectMenu;
  const menu = document.createElement("div");
  menu.className = "uni-menu uni-select-menu";
  menu.popover = "auto";
  menu.setAttribute("role", "listbox");
  menu.addEventListener("toggle", () => {
    if (!menu.matches(":popover-open")) {
      selectLifecycle?.abort();
      selectLifecycle = null;
      if (activeSelect) {
        activeSelect.removeAttribute("data-uni-open");
        activeSelect = null;
      }
    }
  });
  selectMenu = menu;
  return menu;
}

/** @param {boolean} [restoreFocus] */
function closeSelectMenu(restoreFocus = false) {
  const sel = activeSelect;
  justClosedSelect = null;
  suppressClickSelect = null;
  if (selectMenu?.matches(":popover-open")) selectMenu.hidePopover();
  if (restoreFocus && sel?.isConnected) sel.focus({preventScroll: true});
}

/**
 * @param {HTMLSelectElement} select
 * @param {number} optIndex
 */
function chooseOption(select, optIndex) {
  const prevIndex = select.selectedIndex;
  const opt = select.options[optIndex];
  closeSelectMenu(false);
  if (opt && !opt.disabled && prevIndex !== optIndex) {
    select.selectedIndex = optIndex;
    select.value = opt.value;
    select.dispatchEvent(new Event("input", {bubbles: true}));
    select.dispatchEvent(new Event("change", {bubbles: true}));
  }
  if (select.isConnected) select.focus({preventScroll: true});
}

/** @param {HTMLSelectElement | null | undefined} select */
function openSelectMenu(select) {
  if (!select || select.disabled || !select.isConnected) return;
  closeActionMenu(false);
  closeMultiMenu(false);
  const menu = ensureSelectMenu();
  if (menu.matches(":popover-open")) menu.hidePopover();

  menu.replaceChildren();
  const ariaLabel = select.getAttribute("aria-label") || select.title || "";
  if (ariaLabel) menu.setAttribute("aria-label", ariaLabel);
  else menu.removeAttribute("aria-label");

  /** @type {HTMLButtonElement | null} */
  let selectedBtn = null;
  /**
   * @param {HTMLOptionElement} opt
   * @param {boolean} [groupDisabled]
   * @returns {HTMLButtonElement | undefined}
   */
  const addOptionButton = (opt, groupDisabled = false) => {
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
    const label = document.createElement("span");
    label.className = "uni-menu-label";
    label.textContent = opt.textContent || opt.label || "";
    b.append(label);
    if (isSelected) b.append(createCheck());
    b.onclick = () => chooseOption(select, opt.index);
    menu.append(b);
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
      menu.append(heading);
      for (const opt of visibleOpts) selectedBtn = addOptionButton(opt, grp.disabled) || selectedBtn;
    } else if (child.tagName === "OPTION") {
      selectedBtn = addOptionButton(/** @type {HTMLOptionElement} */ (child), false) || selectedBtn;
    }
  }

  if (!menu.childElementCount) return;

  const host = popoverHost(select);
  if (menu.parentElement !== host) host.append(menu);

  activeSelect = select;
  select.dataset.uniOpen = "1";
  menu.showPopover();
  positionPopoverMenu(menu, select);

  selectLifecycle?.abort();
  selectLifecycle = new AbortController();
  const {signal} = selectLifecycle;

  document.addEventListener(
    "keydown",
    e => {
      if (!menu.matches(":popover-open")) return;
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        closeSelectMenu(true);
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        moveMenuFocus(menu, 1);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        moveMenuFocus(menu, -1);
      } else if (e.key === "Home") {
        e.preventDefault();
        moveMenuFocus(menu, 0, {edge: "first"});
      } else if (e.key === "End") {
        e.preventDefault();
        moveMenuFocus(menu, 0, {edge: "last"});
      } else if (e.key === "Tab") {
        closeSelectMenu(false);
      } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        typeBuffer += e.key.toLowerCase();
        window.clearTimeout(typeTimer);
        typeTimer = window.setTimeout(() => {
          typeBuffer = "";
        }, 500);
        const match = enabledMenuItems(menu).find(btn =>
          (btn.textContent || "").trim().toLowerCase().startsWith(typeBuffer)
        );
        if (match) {
          match.focus({preventScroll: true});
          match.scrollIntoView({block: "nearest"});
        }
      }
    },
    {capture: true, signal}
  );
  window.addEventListener("resize", () => closeSelectMenu(false), {signal});
  document.addEventListener(
    "scroll",
    e => {
      if (e.target instanceof Node && menu.contains(e.target)) return;
      closeSelectMenu(false);
    },
    {capture: true, signal}
  );

  const initialFocus = selectedBtn && !selectedBtn.disabled ? selectedBtn : enabledMenuItems(menu)[0];
  initialFocus?.focus({preventScroll: true});
  initialFocus?.scrollIntoView({block: "nearest"});
}

export function initUniSelects() {
  if (initialized || typeof document === "undefined" || typeof document.addEventListener !== "function") return;
  initialized = true;

  document.addEventListener(
    "pointerdown",
    e => {
      const target = e.target instanceof Element ? e.target : null;
      const lblControl = target?.closest("label")?.control || null;
      if (
        activeSelect &&
        selectMenu?.matches(":popover-open") &&
        (target === activeSelect || activeSelect.contains(target) || lblControl === activeSelect)
      ) {
        justClosedSelect = activeSelect;
      } else {
        justClosedSelect = null;
      }

      if (
        activeActionAnchor &&
        actionMenu?.matches(":popover-open") &&
        target &&
        (target === activeActionAnchor || activeActionAnchor.contains(target))
      ) {
        justClosedActionAnchor = activeActionAnchor;
      } else {
        justClosedActionAnchor = null;
      }

      if (
        activeMultiAnchor &&
        multiMenu?.matches(":popover-open") &&
        target &&
        (target === activeMultiAnchor || activeMultiAnchor.contains(target))
      ) {
        justClosedMultiAnchor = activeMultiAnchor;
      } else {
        justClosedMultiAnchor = null;
      }
    },
    true
  );

  document.addEventListener(
    "mousedown",
    e => {
      if (e.button !== 0) return;
      const select = matchSelect(e.target);
      if (!select || select.disabled) return;
      e.preventDefault();
      select.focus({preventScroll: true});
      suppressClickSelect = select;
      setTimeout(() => {
        if (suppressClickSelect === select) suppressClickSelect = null;
      }, 0);
      if (justClosedSelect === select) {
        justClosedSelect = null;
        return;
      }
      if (activeSelect === select && selectMenu?.matches(":popover-open")) {
        closeSelectMenu(true);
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
      if (justClosedSelect === select) {
        justClosedSelect = null;
        return;
      }
      if (activeSelect === select && selectMenu?.matches(":popover-open")) {
        closeSelectMenu(true);
        return;
      }
      select.focus({preventScroll: true});
      openSelectMenu(select);
    },
    true
  );

  document.addEventListener(
    "keydown",
    e => {
      const select = matchSelect(e.target);
      if (!select || select.disabled) return;
      if (selectMenu?.matches(":popover-open") && activeSelect === select) return;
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
