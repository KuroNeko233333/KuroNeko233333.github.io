// @ts-check
// Controls that open, close or switch content. Every page uses these, so the button state, its accessible name,
// the keyboard behaviour and the motion always travel together. Which control to pick: docs/ui-controls.md.

import {enter, foldElement, resizeElement} from "./motion.js?v=b2006b253e6b";
import {captureScroll} from "./uni-dom.js?v=b2006b253e6b";

/** @typedef {import("./types.js?v=b2006b253e6b").DisclosureOptions} DisclosureOptions */
/** @typedef {import("./types.js?v=b2006b253e6b").Disclosure} Disclosure */
/** @typedef {import("./types.js?v=b2006b253e6b").DrawerOptions} DrawerOptions */
/** @typedef {import("./types.js?v=b2006b253e6b").Drawer} Drawer */

/** Panels that have been on screen before; a new one starts folded so that it can unfold. */
const placedPanels = new WeakSet();

/**
 * Fold several panels as one. `onSettled` runs once, when all of them have finished moving the same way.
 *
 * @param {Iterable<HTMLElement | null | undefined>} panels
 * @param {boolean} open
 * @param {{animate?: boolean; onSettled?: (() => void) | null}} [opts]
 */
export function foldPanels(panels, open, {animate = true, onSettled = null} = {}) {
  const list = [...panels].filter(node => node != null);
  if (!list.length) onSettled?.();
  let folding = list.length;
  for (const node of list) {
    if (open && !placedPanels.has(node)) node.hidden = true;
    placedPanels.add(node);
    foldElement(node, open, {
      animate,
      onDone: () => {
        folding--;
        if (!folding) onSettled?.();
      },
    });
  }
}

/**
 * Rebuilding a row of buttons drops the keyboard focus. Remember which button had it, rebuild, then call the returned
 * function to hand the focus on to the same button, matched by its data key or its text.
 *
 * @param {HTMLElement} container
 * @returns {() => void}
 */
export function captureButtonFocus(container) {
  /** @param {HTMLElement} button */
  const nameOf = button => button.dataset.key || button.textContent;
  const focused = /** @type {HTMLElement | null} */ (document.activeElement);
  if (focused?.tagName !== "BUTTON" || !container.contains(focused)) return () => {};
  const name = nameOf(focused);
  return () => {
    if (focused.isConnected) return;
    [...container.querySelectorAll("button")].find(button => nameOf(button) === name)?.focus({preventScroll: true});
  };
}

/** Strips filled before; the first fill belongs to the page load and does not move. */
const filledStrips = new WeakSet();

/**
 * A strip that is there only while it has something to show, such as the summary of active filters. It folds open with
 * its first content and keeps the last content until it has folded shut.
 *
 * @param {HTMLElement} strip
 * @param {Array<Node | string>} content
 */
export function fillStrip(strip, content) {
  const animate = filledStrips.has(strip);
  filledStrips.add(strip);
  const fill = () => strip.replaceChildren(...content);
  if (content.length && !strip.hidden && !strip.inert) {
    if (animate) resizeElement(strip, fill);
    else fill();
    return;
  }
  if (content.length) fill();
  foldElement(strip, content.length > 0, {
    animate,
    onDone: () => {
      if (!content.length) strip.replaceChildren();
    },
  });
}

/**
 * A button that folds one panel (or a few siblings) open and shut.
 *
 * Panels that are expensive to build can be made on demand: pass a function that returns the panels for the state it
 * is given, and drop them in `onSettled(false)`.
 *
 * @param {HTMLElement} trigger
 * @param {HTMLElement | ((open: boolean) => Array<HTMLElement | null | undefined>)} panel
 * @param {DisclosureOptions} [options]
 * @returns {Disclosure}
 */
export function bindDisclosure(trigger, panel, {open = false, labels = null, onToggle = null, onSettled = null} = {}) {
  let isOpen = Boolean(open);
  let currentLabels = labels;
  const panelsFor = typeof panel === "function" ? panel : () => [panel];

  const syncTrigger = () => {
    trigger.setAttribute("aria-expanded", String(isOpen));
    if (!currentLabels) return;
    const label = isOpen ? currentLabels.open : currentLabels.closed;
    trigger.title = label;
    trigger.setAttribute("aria-label", label);
  };

  /**
   * @param {boolean} next
   * @param {{animate?: boolean}} [opts]
   */
  function setOpen(next, {animate = true} = {}) {
    if (next === isOpen) return;
    isOpen = next;
    syncTrigger();
    onToggle?.(isOpen);
    foldPanels(panelsFor(isOpen), isOpen, {animate, onSettled: () => onSettled?.(next)});
  }
  const toggle = () => setOpen(!isOpen);

  syncTrigger();
  for (const node of panelsFor(isOpen)) {
    if (!node) continue;
    node.hidden = !isOpen;
    placedPanels.add(node);
  }
  if (typeof panel !== "function" && panel.id) trigger.setAttribute("aria-controls", panel.id);
  trigger.addEventListener("click", toggle);
  if (trigger.tagName !== "BUTTON") {
    trigger.tabIndex = 0;
    trigger.setAttribute("role", "button");
    trigger.addEventListener("keydown", ev => {
      if (ev.key !== "Enter" && ev.key !== " ") return;
      ev.preventDefault();
      ev.stopPropagation();
      toggle();
    });
  }
  return {
    isOpen: () => isOpen,
    setOpen,
    toggle,
    setLabels(next) {
      currentLabels = next;
      syncTrigger();
    },
  };
}

/**
 * A side panel that slides over the page on narrow screens. The page's CSS decides at which width `openClass` turns
 * the panel into a drawer; this keeps the button state, the scrim, Escape, focus and the panel's scroll in step.
 *
 * @param {HTMLElement} trigger
 * @param {HTMLElement} host
 * @param {HTMLElement} panel
 * @param {DrawerOptions} options
 * @returns {Drawer}
 */
export function bindDrawer(trigger, host, panel, {openClass, signal, scrimCls = "", onOpen = null}) {
  const isOpen = () => host.classList.contains(openClass);
  /** @type {import("./types.js?v=b2006b253e6b").ScrollSnapshot | null} */
  let closedScroll = null;
  /** @param {boolean} next */
  function setOpen(next) {
    if (next === isOpen()) return;
    if (!next) closedScroll = captureScroll(panel);
    host.classList.toggle(openClass, next);
    trigger.setAttribute("aria-expanded", String(next));
    if (!next) return;
    closedScroll?.restore();
    closedScroll = null;
    onOpen?.();
  }
  trigger.setAttribute("aria-expanded", String(isOpen()));
  if (panel.id) trigger.setAttribute("aria-controls", panel.id);
  trigger.addEventListener("click", () => setOpen(!isOpen()));
  const scrim = document.createElement("div");
  scrim.className = scrimCls;
  scrim.setAttribute("aria-hidden", "true");
  scrim.addEventListener("click", () => setOpen(false));
  document.addEventListener(
    "keydown",
    ev => {
      if (ev.key !== "Escape" || !isOpen()) return;
      ev.preventDefault();
      setOpen(false);
      trigger.focus({preventScroll: true});
    },
    {signal}
  );
  return {isOpen, setOpen, scrim};
}

/**
 * Show one of several panels that share the same place on the page.
 *
 * @param {Iterable<HTMLElement>} panels
 * @param {HTMLElement | null | undefined} active
 */
export function switchPanels(panels, active) {
  for (const panel of panels) if (panel !== active) panel.hidden = true;
  if (!active?.hidden) return;
  active.hidden = false;
  // Fade only: a moving panel would throw off the scroll positions the caller restores next.
  enter(active, {ms: 220});
}
