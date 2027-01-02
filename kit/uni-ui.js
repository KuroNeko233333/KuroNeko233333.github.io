// @ts-check
// Shared Hardcover Business UI Component Kit (`5etools-uni`)
// Zero-build native ESM; safe to import in headless Node environments.

import {activeBounds, slideSelection, retireDialog} from "./motion.js?v=2e41ee97c5a0";
import {byId, el} from "./uni-dom.js?v=2e41ee97c5a0";
import {icon} from "./uni-icons.js?v=2e41ee97c5a0";
import {createChevron, openActionMenu} from "./uni-select.js?v=2e41ee97c5a0";

/** @typedef {import("./types.js?v=2e41ee97c5a0").SegmentedOption} SegmentedOption */
/** @typedef {import("./types.js?v=2e41ee97c5a0").SegmentedOptionInput} SegmentedOptionInput */
/** @typedef {import("./types.js?v=2e41ee97c5a0").SegmentedOptions} SegmentedOptions */
/** @typedef {import("./types.js?v=2e41ee97c5a0").SegmentedControl} SegmentedControl */
/** @typedef {import("./types.js?v=2e41ee97c5a0").ModalDialogOptions} ModalDialogOptions */
/** @typedef {import("./types.js?v=2e41ee97c5a0").ModalDialogHandle} ModalDialogHandle */
/** @typedef {import("./types.js?v=2e41ee97c5a0").OverflowNavOptions} OverflowNavOptions */
/** @typedef {import("./types.js?v=2e41ee97c5a0").OverflowNavHandle} OverflowNavHandle */
/** @typedef {import("./types.js?v=2e41ee97c5a0").SearchFieldSize} SearchFieldSize */
/** @typedef {import("./types.js?v=2e41ee97c5a0").SearchFieldOptions} SearchFieldOptions */
/** @typedef {import("./types.js?v=2e41ee97c5a0").UpgradeSearchFieldOptions} UpgradeSearchFieldOptions */
/** @typedef {import("./types.js?v=2e41ee97c5a0").SearchFieldHandle} SearchFieldHandle */

/**
 * @param {SegmentedOptionInput} opt
 * @returns {SegmentedOption}
 */
function normalizeSegOption(opt) {
  if (Array.isArray(opt)) {
    return {value: String(opt[0] ?? ""), label: String(opt[1] ?? ""), title: opt[2] ? String(opt[2]) : ""};
  }
  return {
    value: String(opt?.value ?? ""),
    label: String(opt?.label ?? ""),
    title: opt?.title ? String(opt.title) : "",
    count: opt?.count ?? null,
    disabled: Boolean(opt?.disabled),
    cls: opt?.cls || "",
    icon: opt?.icon || null,
  };
}

/**
 * @param {SegmentedOptions} [options]
 * @returns {SegmentedControl}
 */
export function createSegmented({
  options = [],
  value = "",
  onChange = null,
  onClickOption = null,
  ariaLabel = "",
  cls = "",
  buttonCls = "",
  valueAttr = "val",
  mount = null,
} = {}) {
  const root = mount || el("div");
  const extraCls = ["uni-seg", "motion-segments", cls].filter(Boolean).join(" ").split(/\s+/).filter(Boolean);
  for (const c of extraCls) root.classList?.add(c);
  if (ariaLabel) root.setAttribute("aria-label", ariaLabel);
  if (!root.getAttribute?.("role")) root.setAttribute("role", "group");

  let current = String(value ?? "");
  let items = options.map(normalizeSegOption);
  /** @type {Map<string, HTMLButtonElement>} */
  const buttons = new Map();

  /**
   * @param {string} nextVal
   * @param {{animate?: boolean}} [opts]
   */
  function syncActive(nextVal, {animate = true} = {}) {
    const nextStr = String(nextVal ?? "");
    const oldBtn = /** @type {HTMLButtonElement | null} */ (root.querySelector?.(".on") || null);
    const changed = oldBtn ? oldBtn.dataset?.[valueAttr] !== nextStr : false;
    const from = animate && changed ? activeBounds(root, ".on") : null;
    current = nextStr;
    for (const b of /** @type {NodeListOf<HTMLButtonElement>} */ (root.querySelectorAll?.("button") || [])) {
      const on = b.dataset?.[valueAttr] === current;
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", String(on));
    }
    if (from) slideSelection(root, from, root.querySelector?.(".on"));
  }

  /** @param {string} value */
  function createButton(value) {
    const b = document.createElement("button");
    b.type = "button";
    b.dataset[valueAttr] = value;
    b.onclick = () => {
      if (b.disabled) return;
      const prev = current;
      if (typeof onClickOption === "function") {
        const handled = onClickOption(value, prev);
        if (handled === false) return;
      }
      if (value === prev) return;
      syncActive(value, {animate: true});
      onChange?.(value, prev);
    };
    return b;
  }

  /** Buttons are kept by value, so a repaint with new counts does not drop keyboard focus. */
  function renderButtons() {
    const focused = document.activeElement;
    const next = items.map(opt => {
      const b = buttons.get(opt.value) || createButton(opt.value);
      buttons.set(opt.value, b);
      const isOn = opt.value === current;
      b.className = [buttonCls, opt.cls, isOn && "on"].filter(Boolean).join(" ");
      b.title = opt.title || "";
      b.disabled = Boolean(opt.disabled);
      b.setAttribute("aria-pressed", String(isOn));
      b.replaceChildren(...(opt.icon ? [opt.icon, el("span", "", opt.label)] : [opt.label]));
      if (opt.count != null) b.append(el("b", "uni-seg-count", String(opt.count)));
      return b;
    });
    const shown = [...root.querySelectorAll("button")];
    if (next.length === shown.length && next.every((b, i) => b === shown[i])) return;
    root.replaceChildren(...next);
    next.find(b => b === focused)?.focus({preventScroll: true});
  }

  renderButtons();

  return {
    root,
    getValue: () => current,
    setValue(nextVal, opts = {animate: true}) {
      syncActive(nextVal, opts);
    },
    setOptions(nextOptions, nextVal = current, {animate = false} = {}) {
      const from = animate ? activeBounds(root, ".on") : null;
      items = (nextOptions || []).map(normalizeSegOption);
      current = String(nextVal ?? "");
      renderButtons();
      if (from) slideSelection(root, from, root.querySelector?.(".on"));
    },
  };
}

// -------------------- Hardcover Modal Dialog --------------------

/**
 * @param {ModalDialogOptions} [options]
 * @returns {ModalDialogHandle}
 */
export function openModalDialog({
  title = "",
  cls = "",
  body = null,
  footer = null,
  withFooter = false,
  closable = true,
  closeLabel = "关闭",
  bodyTag = "div",
  host = null,
  onClose = null,
} = {}) {
  const dialog = el("dialog", ["uni-dialog", cls].filter(Boolean).join(" "));
  /** @type {HTMLElement | null} */
  let head = null;

  if (title || closable) {
    head = el("header", "uni-dialog-head");
    if (title) head.append(el("h2", "", title));
    if (closable) {
      const closeBtn = document.createElement("button");
      closeBtn.type = "button";
      closeBtn.className = "uni-dialog-close";
      closeBtn.title = closeLabel;
      closeBtn.setAttribute("aria-label", closeLabel);
      closeBtn.append(icon("close", {size: 14}));
      closeBtn.onclick = () => dialog.close();
      head.append(closeBtn);
    }
    dialog.append(head);
  }

  const bodyEl = el(bodyTag, "uni-dialog-body");
  if (Array.isArray(body)) {
    for (const child of body) {
      if (child != null) bodyEl.append(child);
    }
  } else if (body != null) {
    bodyEl.append(body);
  }
  dialog.append(bodyEl);

  /** @type {HTMLElement | null} */
  let footerEl = null;
  if (withFooter || footer != null) {
    footerEl = el("footer", "uni-dialog-foot");
    if (Array.isArray(footer)) {
      for (const child of footer) {
        if (child != null) footerEl.append(child);
      }
    } else if (footer != null) {
      footerEl.append(footer);
    }
    dialog.append(footerEl);
  }

  let pressOutside = false;
  /** @param {MouseEvent} e */
  const isOutside = e => {
    const r = dialog.getBoundingClientRect?.();
    if (!r) return false;
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  dialog.addEventListener("pointerdown", e => {
    pressOutside = e.target === dialog && !dialog.hasAttribute("data-keep-open") && isOutside(e);
  });
  dialog.addEventListener("click", e => {
    const was = pressOutside;
    pressOutside = false;
    if (was && e.target === dialog && dialog.open && !dialog.hasAttribute("data-keep-open") && isOutside(e)) {
      dialog.close();
    }
  });
  dialog.addEventListener(
    "close",
    () => {
      retireDialog(dialog);
      onClose?.();
    },
    {once: true}
  );

  const targetHost = host || document.body;
  targetHost?.append(dialog);
  if (typeof dialog.showModal === "function") dialog.showModal();
  else dialog.open = true;

  return {
    dialog,
    head,
    body: bodyEl,
    footer: footerEl,
    close: () => dialog.close(),
  };
}

// -------------------- Overflow-Aware Navbar (`#tabs`) --------------------

/**
 * @param {HTMLElement | null | undefined} tabsEl
 * @param {OverflowNavOptions} [options]
 * @returns {OverflowNavHandle}
 */
export function mountOverflowNav(tabsEl, {getMoreLabel = () => "更多", gap = 2} = {}) {
  if (!tabsEl) return {refresh: () => {}, getOverflowTabs: () => [], destroy: () => {}};

  const moreBtn = document.createElement("button");
  moreBtn.type = "button";
  moreBtn.className = "tab uni-tabs-more";
  moreBtn.setAttribute("aria-haspopup", "menu");
  moreBtn.setAttribute("aria-expanded", "false");
  moreBtn.hidden = true;
  const moreLabel = el("span", "uni-tabs-more-label", getMoreLabel());
  moreBtn.append(moreLabel, createChevron());
  tabsEl.append(moreBtn);

  /** @type {HTMLElement[]} */
  let overflowTabs = [];

  moreBtn.onclick = () => {
    if (!overflowTabs.length) return;
    openActionMenu(
      moreBtn,
      overflowTabs.map(t => ({
        label: t.textContent || "",
        href: t.getAttribute?.("href") || "",
        selected: t.classList.contains("on"),
        onSelect: () => t.click(),
      })),
      {align: "end", minWidth: 132, label: getMoreLabel()}
    );
  };

  function refresh() {
    if (!tabsEl) return;
    const baseLabel = getMoreLabel();
    moreLabel.textContent = baseLabel;
    const lastTab = [...tabsEl.children].reverse().find(child => child.classList?.contains("tab")) || null;
    if (moreBtn.parentElement === tabsEl && lastTab && lastTab !== moreBtn) {
      tabsEl.append(moreBtn);
    }

    const allTabs = /** @type {HTMLElement[]} */ (
      [...tabsEl.children].filter(child => child !== moreBtn && child.classList?.contains("tab"))
    );
    /** @type {HTMLElement[]} */
    const candidates = [];
    for (const tab of allTabs) {
      if (tab.dataset?.navHidden === "1") {
        tab.hidden = true;
      } else {
        tab.hidden = false;
        candidates.push(tab);
      }
    }

    moreBtn.hidden = true;
    moreBtn.classList.remove("on");
    overflowTabs = [];

    const avail = Math.floor(tabsEl.clientWidth || 0);
    if (avail <= 0 || !candidates.length) return;

    /** @param {HTMLElement} node */
    const measureW = node => Math.ceil(node.getBoundingClientRect?.().width || node.offsetWidth || 0);

    let total = 0;
    for (let i = 0; i < candidates.length; i++) {
      total += measureW(candidates[i]) + (i > 0 ? gap : 0);
    }
    if (total <= avail) return;

    moreBtn.hidden = false;
    const moreWidth = measureW(moreBtn) || 64;
    let budget = avail - moreWidth - gap - 2;

    const extraTab = candidates.find(t => t.classList.contains("extra-tab")) || null;
    const firstRegular = candidates.find(t => t !== extraTab) || null;
    const minFirstW = firstRegular ? measureW(firstRegular) + gap : 0;
    let extraShown = false;
    let ew = 0;
    if (extraTab) {
      ew = measureW(extraTab);
      if (ew + gap + minFirstW <= budget) {
        budget -= ew + gap;
        extraShown = true;
      } else {
        extraTab.hidden = true;
        overflowTabs.push(extraTab);
      }
    }

    let used = 0;
    /** @type {HTMLElement[]} */
    const shownRegularTabs = [];
    /** @type {number[]} */
    const shownRegularWidths = [];
    for (const tab of candidates) {
      if (tab === extraTab) continue;
      const w = measureW(tab);
      const need = w + (shownRegularTabs.length > 0 ? gap : 0);
      if (used + need <= budget) {
        used += need;
        shownRegularTabs.push(tab);
        shownRegularWidths.push(w);
      } else {
        tab.hidden = true;
        overflowTabs.push(tab);
      }
    }

    const syncMoreActive = () => {
      const activeOverflow = overflowTabs.find(t => t.classList.contains("on"));
      moreBtn.classList.toggle("on", Boolean(activeOverflow));
      const activeText = (activeOverflow?.textContent || "").trim();
      moreLabel.textContent = activeText ? `${baseLabel} · ${activeText}` : baseLabel;
    };
    syncMoreActive();

    // Post-layout guard against active-label widening, subpixel or sibling-flex contraction
    const stillOverflows = () => {
      if ((tabsEl.scrollWidth || 0) > (tabsEl.clientWidth || 0) + 1) return true;
      const tr = tabsEl.getBoundingClientRect?.();
      const mr = moreBtn.getBoundingClientRect?.();
      if (tr?.width && mr?.width && mr.right > tr.right + 0.5) return true;
      const moreFinalW = measureW(moreBtn) || moreWidth;
      const shownCount = shownRegularTabs.length + (extraShown ? 1 : 0);
      const totalUsed = used + (extraShown ? ew + (shownRegularTabs.length > 0 ? gap : 0) : 0);
      return totalUsed + (shownCount > 0 ? gap : 0) + moreFinalW > avail;
    };

    while (shownRegularTabs.length > 1 && stillOverflows()) {
      const popped = shownRegularTabs.pop();
      const poppedW = shownRegularWidths.pop() || 0;
      if (!popped) break;
      used = Math.max(0, used - poppedW - (shownRegularTabs.length > 0 ? gap : 0));
      popped.hidden = true;
      overflowTabs.unshift(popped);
      syncMoreActive();
    }
    if (extraShown && extraTab && stillOverflows()) {
      extraShown = false;
      extraTab.hidden = true;
      overflowTabs.push(extraTab);
      syncMoreActive();
    }
  }

  /** @type {ResizeObserver | null} */
  let ro = null;
  let rafId = 0;
  const scheduleRefresh = () => {
    if (typeof requestAnimationFrame !== "function") {
      refresh();
      return;
    }
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(() => {
      rafId = 0;
      refresh();
    });
  };
  if (typeof ResizeObserver !== "undefined") {
    ro = new ResizeObserver(scheduleRefresh);
    ro.observe(tabsEl);
  }
  if (typeof document !== "undefined" && document.fonts?.ready) {
    document.fonts.ready.then(scheduleRefresh).catch(() => {});
  }

  return {
    refresh,
    getOverflowTabs: () => [...overflowTabs],
    destroy() {
      if (rafId && typeof cancelAnimationFrame === "function") cancelAnimationFrame(rafId);
      ro?.disconnect();
      moreBtn.remove();
    },
  };
}

// -------------------- Keyboard Shortcut & IME Search Input Helpers --------------------

const NON_TEXT_INPUT_TYPES = new Set([
  "checkbox",
  "radio",
  "button",
  "submit",
  "reset",
  "range",
  "color",
  "file",
  "image",
]);

/**
 * Determine whether a keyboard event target sits inside a text-entry control or
 * custom `<select>` popup where single-character global shortcuts (such as `/`) must not fire.
 *
 * @param {EventTarget | null | undefined} target
 * @returns {boolean}
 */
export function isTextEntryTarget(target) {
  /** @type {any} */
  let node = target;
  let editableBlocked = false;
  while (node && typeof node === "object") {
    if (!editableBlocked) {
      if (node.isContentEditable === true) return true;
      if (typeof node.getAttribute === "function") {
        const ce = node.getAttribute("contenteditable");
        if (ce !== null) {
          if (ce.toLowerCase() === "false") editableBlocked = true;
          else return true;
        }
      }
    }
    if (node.classList?.contains?.("uni-menu")) return true;
    const tag = String(node.tagName || "").toUpperCase();
    if (tag === "TEXTAREA" || tag === "SELECT") return true;
    if (tag === "INPUT") {
      const type = String(node.type || node.getAttribute?.("type") || "").toLowerCase();
      return !NON_TEXT_INPUT_TYPES.has(type);
    }
    node = node.parentElement || null;
  }
  return false;
}

/**
 * Position a fixed-position floating tooltip (`#source-tip`, `#backlink-tip`) relative to `anchor`,
 * right-aligning on the right third of the viewport and flipping above when space below is tight.
 *
 * @param {HTMLElement} tip
 * @param {HTMLElement} anchor
 */
export function placeFloatingTip(tip, anchor) {
  const a = anchor.getBoundingClientRect();
  const t = tip.getBoundingClientRect();
  const vw = typeof innerWidth === "number" && innerWidth > 0 ? innerWidth : 1280;
  const vh = typeof innerHeight === "number" && innerHeight > 0 ? innerHeight : 800;
  const gap = 6;
  const pad = 8;

  const preferRightAlign = a.right > vw * 0.65 && a.right - t.width >= pad;
  const rawLeft = preferRightAlign ? a.right - t.width : a.left;
  const left = Math.max(pad, Math.min(vw - t.width - pad, rawLeft));

  const fitsBelow = a.bottom + gap + t.height <= vh - pad;
  const fitsAbove = a.top - gap - t.height >= pad;
  const placeAbove = !fitsBelow && fitsAbove;
  const rawTop = placeAbove ? a.top - t.height - gap : a.bottom + gap;
  const top = Math.max(pad, Math.min(vh - t.height - pad, rawTop));

  tip.dataset.side = placeAbove ? "top" : "bottom";
  tip.style.left = `${left}px`;
  tip.style.top = `${top}px`;
}

/**
 * Shared hardcover floating tooltip host (`#source-tip`, `#backlink-tip`) handling lazy DOM
 * creation, `dialog[open]` reparenting, viewport placement, and `aria-describedby` restoration.
 *
 * @param {string} id
 * @param {string} [cls]
 */
export function createFloatingTipHost(id, cls = "uni-source-tip") {
  const elNode =
    byId(id) ||
    (() => {
      const node = el("div", cls);
      node.id = id;
      node.setAttribute("role", "tooltip");
      node.hidden = true;
      document.body?.append(node);
      return node;
    })();
  /** @type {HTMLElement | null} */
  let described = null;
  /** @type {string | null} */
  let prevDesc = null;

  function clearDesc() {
    if (!described) return;
    if (prevDesc != null) described.setAttribute("aria-describedby", prevDesc);
    else described.removeAttribute("aria-describedby");
    described = null;
    prevDesc = null;
  }

  return {
    el: elNode,
    /**
     * @param {HTMLElement} anchor
     * @param {HTMLElement[]} nodes
     * @param {string} [accent]
     */
    show(anchor, nodes, accent) {
      if (described && described !== anchor) clearDesc();
      const surface = anchor.closest("dialog[open]") || document.body;
      if (elNode.parentElement !== surface) surface?.append(elNode);
      if (accent) elNode.style.setProperty("--src", accent);
      elNode.replaceChildren(...nodes);
      elNode.hidden = false;
      placeFloatingTip(elNode, anchor);
      const cur = anchor.getAttribute("aria-describedby");
      if (cur !== elNode.id) {
        described = anchor;
        prevDesc = cur;
        const tokens = (cur || "").split(/\s+/).filter(Boolean);
        if (!tokens.includes(elNode.id)) tokens.push(elNode.id);
        anchor.setAttribute("aria-describedby", tokens.join(" "));
      }
    },
    hide() {
      clearDesc();
      elNode.hidden = true;
      delete elNode.dataset.side;
      elNode.replaceChildren();
    },
  };
}

/**
 * @param {Element} node
 * @param {HTMLInputElement} input
 * @param {HTMLElement | null} trailing
 */
function isLegacySearchIconNode(node, input, trailing) {
  if (node === input || node === trailing) return false;
  if (node.classList?.contains("uni-search__lead") || node.classList?.contains("uni-search__trail")) return false;
  const tag = node.tagName?.toLowerCase();
  if (tag === "svg") return true;
  if (tag === "span" && (node.classList?.contains("sg-icon") || node.classList?.contains("uni-icon"))) return true;
  return false;
}

/**
 * Bind canonical `.uni-search` structure and slots around an existing `<input>`.
 * @param {HTMLInputElement} input
 * @param {UpgradeSearchFieldOptions} [options]
 * @returns {SearchFieldHandle}
 */
export function upgradeSearchField(input, {fieldEl = null, size = "md", cls = "", leading = "search", trailing = null} = {}) {
  let root = fieldEl || null;
  if (!root) {
    const parent = input.parentElement;
    if (
      parent &&
      (parent.tagName?.toLowerCase() === "label" ||
        parent.classList?.contains("uni-search") ||
        parent.classList?.contains("bk5-search") ||
        parent.classList?.contains("gs-field"))
    ) {
      root = parent;
    } else {
      root = el("div", "uni-search");
      if (parent) {
        parent.insertBefore(root, input);
        root.append(input);
      } else {
        root.append(input);
      }
    }
  }
  root.classList?.add("uni-search");
  if (cls) {
    for (const token of cls.split(/\s+/).filter(Boolean)) root.classList?.add(token);
  }
  input.classList?.add("uni-search__input");
  if (!input.type) input.type = "search";
  root.classList?.toggle("uni-search--sm", size === "sm");
  root.classList?.toggle("uni-search--lg", size === "lg");

  /** @type {HTMLElement | null} */
  let currentTrail = trailing || /** @type {HTMLElement | null} */ (root.querySelector?.(".uni-search__trail") || null);
  /** @type {HTMLElement | null} */
  let currentLead = /** @type {HTMLElement | null} */ (root.querySelector?.(".uni-search__lead") || null);

  /** @param {"search" | HTMLElement | null} nextLead */
  function setLeading(nextLead) {
    for (const child of [...(root?.children || [])]) {
      if (child !== nextLead && isLegacySearchIconNode(child, input, currentTrail)) child.remove();
    }
    if (currentLead && currentLead !== nextLead && currentLead.parentElement === root) {
      currentLead.remove();
    }
    currentLead = null;
    if (nextLead === "search") {
      const span = document.createElement("span");
      span.className = "uni-search__lead";
      span.setAttribute("aria-hidden", "true");
      span.append(icon("search", {size: 14}));
      root?.insertBefore(span, input);
      currentLead = span;
    } else if (nextLead) {
      nextLead.classList?.add("uni-search__lead");
      if (nextLead.parentElement !== root || nextLead.nextElementSibling !== input) {
        root?.insertBefore(nextLead, input);
      }
      currentLead = nextLead;
    }
    root?.classList?.toggle("uni-search--no-lead", !nextLead);
  }

  /** @param {HTMLElement | null} nextTrail */
  function setTrailing(nextTrail) {
    if (currentTrail && currentTrail !== nextTrail && currentTrail.parentElement === root) {
      currentTrail.classList?.remove("uni-search__trail");
      currentTrail.remove();
    }
    currentTrail = nextTrail || null;
    if (currentTrail) {
      currentTrail.classList?.add("uni-search__trail");
      if (currentTrail.parentElement !== root) root?.append(currentTrail);
    }
    root?.classList?.toggle("uni-search--has-trail", Boolean(currentTrail));
  }

  setTrailing(currentTrail);
  if (leading !== undefined) setLeading(leading);

  return {
    root,
    input,
    setLeading,
    setTrailing,
  };
}

/**
 * Create a canonical `.uni-search` field with consistent icon slot, border, height, and focus halo.
 * @param {SearchFieldOptions} [options]
 * @returns {SearchFieldHandle}
 */
export function createSearchField({
  size = "md",
  cls = "",
  inputCls = "",
  id = "",
  name = "",
  value = "",
  placeholder = "",
  ariaLabel = "",
  autocomplete = "off",
  spellcheck = false,
  leading = "search",
  trailing = null,
} = {}) {
  const root = document.createElement("div");
  root.className = ["uni-search", cls].filter(Boolean).join(" ");
  const input = document.createElement("input");
  input.type = "search";
  input.className = ["uni-search__input", inputCls].filter(Boolean).join(" ");
  if (id) input.id = id;
  if (name) input.name = name;
  if (value) input.value = value;
  if (placeholder) input.placeholder = placeholder;
  if (ariaLabel) input.setAttribute("aria-label", ariaLabel);
  if (autocomplete) input.autocomplete = autocomplete;
  input.spellcheck = spellcheck;
  root.append(input);
  return upgradeSearchField(input, {fieldEl: root, size, leading, trailing});
}

export {bindSearchInput} from "./uni-dom.js?v=2e41ee97c5a0";
