// @ts-check
import {captureScroll} from "./uni-dom.js?v=b2006b253e6b";

/** @typedef {import("./types.js?v=b2006b253e6b").OpenImageLightboxOptions} OpenImageLightboxOptions */
/** @typedef {import("./types.js?v=b2006b253e6b").ScrollSnapshot} ScrollSnapshot */

const getRoot = () => (typeof document !== "undefined" ? document.documentElement : null);
/** @type {Set<Animation>} */
const live = new Set();
/** @type {WeakMap<Element, Animation | null>} */
const fades = new WeakMap();
/** @type {WeakMap<Element, {token: number; axis: "x" | "y"; fullSize: number; gridAnim: Animation | null; paneAnim: Animation | null}>} */
const paneFolds = new WeakMap();
/** @type {WeakMap<Element, ScrollSnapshot>} */
const foldedPaneScrolls = new WeakMap();
let paneFoldSeq = 0;
/** @type {WeakMap<Element, {animation: Animation; overlay: HTMLSpanElement; target: Element}>} */
const selections = new WeakMap();
// Enter: fast start, long soft landing. Leave: short and accelerating, so it gets out of the way.
const ease = "cubic-bezier(.16,1,.3,1)";
const leave = "cubic-bezier(.4,0,1,1)";

/** @returns {boolean} */
export const motionOn = () => {
  const r = getRoot();
  return Boolean(r) && r?.dataset?.motion !== "off";
};

/**
 * @param {boolean} on
 */
export function setMotion(on) {
  const r = getRoot();
  if (r) r.dataset.motion = on ? "on" : "off";
  if (on) return;
  for (const animation of live) animation.cancel();
  themeTransition?.skipTransition();
}

/**
 * @param {Element | null | undefined} node
 * @param {Keyframe[] | PropertyIndexedKeyframes} frames
 * @param {KeyframeAnimationOptions} [options]
 * @returns {Animation | null}
 */
function play(node, frames, options) {
  if (!node || !motionOn() || typeof node.animate !== "function") return null;
  const animation = node.animate(frames, {easing: ease, ...options});
  live.add(animation);
  animation.finished.catch(() => {}).finally(() => live.delete(animation));
  return animation;
}

/**
 * @param {Element | null | undefined} node
 * @param {{x?: number; y?: number; ms?: number; from?: number}} [opts]
 */
export function enter(node, {x = 0, y = 0, ms = 260, from = 0} = {}) {
  if (!node || !motionOn()) return;
  fades.get(node)?.cancel();
  if ("inert" in node) /** @type {HTMLElement} */ (node).inert = false;
  const animation = play(node, [{opacity: from, transform: "translate(" + x + "px," + y + "px)"}, {opacity: 1, transform: "none"}], {duration: ms});
  fades.set(node, animation);
}

/**
 * @param {HTMLElement | null | undefined} node
 */
export function hidePanel(node) {
  if (!node) return;
  fades.get(node)?.cancel();
  if (!motionOn()) {
    node.inert = false;
    node.hidden = true;
    return;
  }
  node.inert = true;
  const animation = play(node, [{opacity: 1, transform: "none"}, {opacity: 0, transform: "translateY(8px)"}], {duration: 130, easing: leave});
  if (!animation) {
    node.inert = false;
    node.hidden = true;
    return;
  }
  fades.set(node, animation);
  animation.finished.catch(() => {}).finally(() => {
    if (fades.get(node) !== animation) return;
    fades.delete(node);
    node.inert = false;
    node.hidden = true;
  });
}

/**
 * @param {Element | null | undefined} node
 */
export function pulse(node) {
  if (!node || !motionOn()) return;
  play(node, [{transform: "scale(1)"}, {transform: "scale(1.035)", offset: 0.38}, {transform: "none"}], {duration: 160});
}

/**
 * @param {Element | null | undefined} node
 */
export function entryBlocks(node) {
  if (!node || !motionOn()) return;
  const host = node.querySelector?.(":scope > .book-part") || node;
  /** @type {Element[]} */
  const blocks = [];
  for (const el of host.children) {
    if (blocks.length >= 6) break;
    if (/** @type {HTMLElement} */ (el).hidden || el.matches?.("script,style,[hidden],.ve-hidden")) continue;
    blocks.push(el);
  }
  blocks.forEach((el, i) =>
    play(el, [{opacity: 0, transform: "translateY(6px)"}, {opacity: 1, transform: "none"}], {
      delay: i * 18,
      duration: 220,
      fill: "backwards",
    })
  );
}

/**
 * @param {Element | null | undefined} parent
 * @param {string} selector
 * @returns {DOMRect | null}
 */
export function activeBounds(parent, selector) {
  if (!parent || !motionOn()) return null;
  const inFlight = selections.get(parent);
  if (inFlight?.overlay?.isConnected) return inFlight.overlay.getBoundingClientRect();
  return parent.querySelector?.(selector)?.getBoundingClientRect?.() || null;
}

/**
 * @param {Element | null | undefined} parent
 * @param {DOMRect | null | undefined} from
 * @param {Element | null | undefined} to
 */
export function slideSelection(parent, from, to) {
  if (!from || !to || !parent?.isConnected || !motionOn()) return;
  const prior = selections.get(parent);
  if (prior) {
    selections.delete(parent);
    prior.animation?.cancel();
    prior.overlay?.remove();
    prior.target?.classList.remove("motion-sliding");
  }
  const bounds = parent.getBoundingClientRect();
  const target = to.getBoundingClientRect();
  const dx = from.x - target.x;
  const dy = from.y - target.y;
  if (!target.width || !from.width || Math.abs(dx) + Math.abs(dy) + Math.abs(from.width - target.width) < 1) return;
  const overlay = document.createElement("span");
  overlay.className = "motion-selection";
  overlay.style.cssText =
    "left:" +
    (target.left - bounds.left + (parent.scrollLeft || 0)) +
    "px;top:" +
    (target.top - bounds.top + (parent.scrollTop || 0)) +
    "px;width:" +
    target.width +
    "px;height:" +
    target.height +
    "px";
  const style = getComputedStyle(to);
  overlay.style.background = style.backgroundColor;
  overlay.style.borderRadius = style.borderRadius;
  overlay.style.boxShadow = style.boxShadow;
  if (style.backgroundColor === "rgba(0, 0, 0, 0)" && style.boxShadow === "none") return;
  parent.append(overlay);
  to.classList.add("motion-sliding");
  const animation = play(
    overlay,
    [{transform: "translate(" + dx + "px," + dy + "px) scaleX(" + from.width / target.width + ")"}, {transform: "none"}],
    {duration: 240}
  );
  if (!animation) {
    overlay.remove();
    to.classList.remove("motion-sliding");
    return;
  }
  const entry = {animation, overlay, target: to};
  selections.set(parent, entry);
  animation.finished.catch(() => {}).finally(() => {
    overlay.remove();
    if (selections.get(parent) === entry) {
      selections.delete(parent);
      to.classList.remove("motion-sliding");
    }
  });
}

/**
 * Same as `slideSelection`, for segmented controls that are rebuilt together with the content around them.
 * Controls are matched by `data-seg`; call the returned function once the new ones are in place.
 *
 * @param {Element | null | undefined} root
 * @param {string} [active]
 * @returns {() => void}
 */
export function captureSelections(root, active = ".on") {
  if (!root || !motionOn()) return () => {};
  /** @type {Map<string, DOMRect | null>} */
  const before = new Map();
  for (const seg of /** @type {NodeListOf<HTMLElement>} */ (root.querySelectorAll("[data-seg]"))) {
    before.set(seg.dataset.seg || "", activeBounds(seg, active));
  }
  return () => {
    for (const seg of /** @type {NodeListOf<HTMLElement>} */ (root.querySelectorAll("[data-seg]"))) {
      slideSelection(seg, before.get(seg.dataset.seg || ""), seg.querySelector(active));
    }
  };
}

/**
 * The part of a container that is on screen: rows outside it are neither measured nor animated.
 * @param {Element} container
 */
function visibleBand(container) {
  const {top, bottom} = container.getBoundingClientRect();
  const height = typeof innerHeight === "number" ? innerHeight : bottom;
  return {top: Math.max(top, 0), bottom: Math.min(bottom, height)};
}

/**
 * Remember where the items of a list are, repaint it any way you like, then call the returned function: items that
 * moved travel to their new place, changed ones and new ones fade in. Items are matched by their data key, so the
 * repaint may rebuild every node. Call it after scroll positions are restored.
 *
 * @param {Element | null | undefined} container
 * @param {string} selector
 * @returns {() => void}
 */
export function captureListMotion(container, selector) {
  if (!container || !motionOn()) return () => {};
  /** @param {HTMLElement} node */
  const keyOf = ({tagName, dataset}) => {
    const key = dataset.key || dataset.scrollId || dataset.id || dataset.itemGroup;
    return key ? `${tagName}:${key}` : "";
  };
  /** @param {(key: string, node: HTMLElement, box: DOMRect) => void} visit */
  const eachVisible = visit => {
    const band = visibleBand(container);
    for (const node of /** @type {NodeListOf<HTMLElement>} */ (container.querySelectorAll(selector))) {
      const key = keyOf(node);
      if (!key) continue;
      const box = node.getBoundingClientRect();
      if (box.height && box.top <= band.bottom && box.bottom >= band.top) visit(key, node, box);
    }
  };
  /** @type {Map<string, {x: number; y: number; text: string | null}>} */
  const before = new Map();
  eachVisible((key, node, box) => before.set(key, {x: box.left, y: box.top, text: node.textContent}));
  return () => {
    eachVisible((key, node, box) => {
      const old = before.get(key);
      if (!old) {
        enter(node, {y: 8});
        return;
      }
      const dx = old.x - box.left;
      const dy = old.y - box.top;
      if (Math.max(Math.abs(dx), Math.abs(dy)) > 300) enter(node, {y: 8});
      else if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
        play(node, [{transform: `translate(${dx}px,${dy}px)`}, {transform: "none"}], {duration: 300});
      } else if (old.text !== node.textContent) enter(node, {ms: 200, from: 0.35});
    });
  };
}

/**
 * @param {Element | null | undefined} node
 * @param {boolean} open
 */
export function turnDisclosure(node, open) {
  if (!node || !motionOn()) return;
  try {
    play(node, [{transform: open ? "rotate(0deg)" : "rotate(90deg)"}, {transform: open ? "rotate(90deg)" : "rotate(0deg)"}], {
      duration: 240,
      pseudoElement: "::before",
    });
  } catch {}
}

/**
 * Where the content after a folding box starts, or the end of its parent when it comes last.
 * @param {HTMLElement} node
 */
function edgeAfter(node) {
  let next = node.nextElementSibling;
  while (next && !next.getClientRects().length) next = next.nextElementSibling;
  return next ? next.getBoundingClientRect().top : node.parentElement?.getBoundingClientRect().bottom ?? 0;
}

/**
 * A box of zero height still takes some room: the gap of a flex or grid parent, or neighbouring margins that stop
 * collapsing through it. Pull the zero-height end of a fold in by that much, so nothing snaps when the box appears or
 * goes away.
 *
 * @param {HTMLElement} node
 * @param {Animation} animation
 * @param {Keyframe[]} frames
 * @param {number | null} edgeWhenHidden where the following content is without the box; `null` measures it here
 */
function closeFoldSeam(node, animation, frames, edgeWhenHidden) {
  if (typeof KeyframeEffect === "undefined" || !(animation.effect instanceof KeyframeEffect)) return;
  const closing = edgeWhenHidden == null;
  /** @type {Array<[HTMLElement, number]>} */
  const scrolled = [];
  if (closing) {
    // Shrinking the box to measure can clamp the scroll position of its containers.
    for (let up = node.parentElement; up; up = up.parentElement) if (up.scrollTop) scrolled.push([up, up.scrollTop]);
    animation.currentTime = Number(animation.effect.getComputedTiming().endTime) - 0.01;
  } else animation.currentTime = 0;
  const edgeWhenShut = edgeAfter(node);
  if (closing) {
    node.hidden = true;
    edgeWhenHidden = edgeAfter(node);
    node.hidden = false;
    animation.currentTime = 0;
  }
  const seam = edgeWhenShut - Number(edgeWhenHidden);
  if (Math.abs(seam) >= 1) {
    const shut = frames[closing ? 1 : 0];
    shut.marginBottom = parseFloat(String(shut.marginBottom)) - seam + "px";
    animation.effect.setKeyframes(frames);
  }
  for (const [up, top] of scrolled) up.scrollTop = top;
}

/**
 * Vertically expand or collapse any `[hidden]`-controlled list, filter block, or panel.
 * Safe under rapid toggling, reduced motion (`data-motion="off"`), and headless DOM stubs.
 *
 * @param {HTMLElement | null | undefined} node
 * @param {boolean} open
 * @param {{animate?: boolean; onDone?: (() => void) | null}} [opts]
 */
export function foldElement(node, open, {animate = true, onDone = null} = {}) {
  if (!node) {
    onDone?.();
    return;
  }
  const canAnimate = animate && motionOn() && typeof node.animate === "function";
  const wasHidden = node.hidden;
  const before = wasHidden ? 0 : node.getBoundingClientRect().height;
  const csBefore = canAnimate && !wasHidden && typeof getComputedStyle === "function" ? getComputedStyle(node) : null;
  const fromOpacity = csBefore ? Number(csBefore.opacity) : open ? 0 : 1;
  const fromPadTop = csBefore ? csBefore.paddingTop : "0px";
  const fromPadBottom = csBefore ? csBefore.paddingBottom : "0px";
  const fromMarginTop = csBefore ? csBefore.marginTop : "0px";
  const fromMarginBottom = csBefore ? csBefore.marginBottom : "0px";

  const prior = fades.get(node);
  if (prior) {
    fades.delete(node);
    prior.cancel();
  }

  if (!canAnimate) {
    node.hidden = !open;
    node.inert = false;
    node.style.removeProperty("overflow");
    onDone?.();
    return;
  }

  const edgeWhenHidden = open && wasHidden ? edgeAfter(node) : null;
  if (open) node.hidden = false;
  const after = open ? node.getBoundingClientRect().height : 0;
  const csAfter = open && typeof getComputedStyle === "function" ? getComputedStyle(node) : null;
  if (Math.abs(before - after) < 0.5) {
    node.hidden = !open;
    node.inert = false;
    node.style.removeProperty("overflow");
    onDone?.();
    return;
  }

  node.inert = !open;
  node.style.overflow = "clip";
  const frames = [
    {
      height: before + "px",
      opacity: Number.isFinite(fromOpacity) ? fromOpacity : open ? 0 : 1,
      paddingTop: fromPadTop,
      paddingBottom: fromPadBottom,
      marginTop: fromMarginTop,
      marginBottom: fromMarginBottom,
    },
    {
      height: after + "px",
      opacity: open ? 1 : 0,
      paddingTop: csAfter ? csAfter.paddingTop : "0px",
      paddingBottom: csAfter ? csAfter.paddingBottom : "0px",
      marginTop: csAfter ? csAfter.marginTop : "0px",
      marginBottom: csAfter ? csAfter.marginBottom : "0px",
    },
  ];
  const animation = play(node, frames, {duration: open ? 260 : 190, easing: open ? ease : leave});
  if (!animation) {
    node.hidden = !open;
    node.inert = false;
    node.style.removeProperty("overflow");
    onDone?.();
    return;
  }
  if (!open || edgeWhenHidden != null) closeFoldSeam(node, animation, frames, edgeWhenHidden);
  fades.set(node, animation);
  animation.finished.catch(() => {}).finally(() => {
    if (fades.get(node) !== animation) return;
    fades.delete(node);
    node.hidden = !open;
    node.inert = false;
    node.style.removeProperty("overflow");
    onDone?.();
  });
}

/**
 * Swap what a box contains and let its height follow, so the content below slides instead of jumping. When the change
 * rebuilds the box itself, return the new one from it.
 *
 * @param {HTMLElement | null | undefined} node
 * @param {() => HTMLElement | null | void} change
 */
export function resizeElement(node, change) {
  if (!node?.isConnected || node.inert || !motionOn() || typeof node.animate !== "function") {
    change();
    return;
  }
  const before = node.getBoundingClientRect().height;
  fades.get(node)?.cancel();
  const box = change() || node;
  const after = box.getBoundingClientRect().height;
  if (Math.abs(before - after) < 1) return;
  box.style.overflow = "clip";
  const animation = play(box, [{height: before + "px"}, {height: after + "px"}], {duration: 260});
  fades.set(box, animation);
  animation?.finished.catch(() => {}).finally(() => {
    if (fades.get(box) !== animation) return;
    fades.delete(box);
    box.style.removeProperty("overflow");
  });
}

/** @param {HTMLElement} pane */
function clearPaneFoldStyle(pane) {
  pane.classList.remove("uni-pane-folding-x", "uni-pane-folding-y");
  pane.style.removeProperty("--uni-fold-size");
  pane.inert = false;
}

/** @param {HTMLElement} pane */
function cancelPaneFold(pane) {
  const prior = paneFolds.get(pane);
  if (!prior) return null;
  paneFolds.delete(pane);
  prior.gridAnim?.cancel();
  prior.paneAnim?.cancel();
  clearPaneFoldStyle(pane);
  return prior;
}

/**
 * Smoothly expand or collapse a CSS Grid split-pane sidebar/list (such as `.catalog` in `<main>`).
 * Auto-detects horizontal vs vertical layout axis, locks child flow to prevent text/chip reflow,
 * supports mid-flight reversal on rapid clicks, and falls back cleanly when motion is off.
 *
 * @param {HTMLElement | null | undefined} grid
 * @param {HTMLElement | null | undefined} pane
 * @param {boolean} open
 * @param {{
 *   classHost?: HTMLElement | null;
 *   collapsedClass?: string;
 *   animate?: boolean;
 *   onToggle?: ((open: boolean) => void) | null;
 *   onDone?: ((open: boolean) => void) | null;
 * }} [opts]
 */
export function foldGridPane(
  grid,
  pane,
  open,
  {classHost = null, collapsedClass = "", animate = true, onToggle = null, onDone = null} = {}
) {
  const applyClass = (/** @type {boolean} */ collapsed) => {
    if (classHost && collapsedClass) classHost.classList.toggle(collapsedClass, collapsed);
  };
  if (!grid || !pane) {
    applyClass(!open);
    onToggle?.(open);
    onDone?.(open);
    return;
  }

  const saveFoldScroll = () => {
    if (!foldedPaneScrolls.has(pane)) foldedPaneScrolls.set(pane, captureScroll(pane));
  };
  const restoreFoldScroll = () => {
    foldedPaneScrolls.get(pane)?.restore();
    foldedPaneScrolls.delete(pane);
  };
  const canAnimate = animate && motionOn() && typeof grid.animate === "function" && typeof pane.animate === "function";
  if (!canAnimate) {
    cancelPaneFold(pane);
    if (!open) saveFoldScroll();
    applyClass(!open);
    if (open) restoreFoldScroll();
    onToggle?.(open);
    onDone?.(open);
    return;
  }

  const isCollapsedClass = Boolean(collapsedClass && classHost?.classList.contains(collapsedClass));

  if (!open) {
    if (isCollapsedClass && !paneFolds.has(pane)) {
      onToggle?.(false);
      onDone?.(false);
      return;
    }
    saveFoldScroll();
    const gridRect = grid.getBoundingClientRect();
    const paneRect = pane.getBoundingClientRect();
    const gridStyle = typeof getComputedStyle === "function" ? getComputedStyle(grid) : null;
    const liveOpacity = typeof getComputedStyle === "function" ? Number(getComputedStyle(pane).opacity) : 1;
    const existing = paneFolds.get(pane);
    const axis = existing?.axis || (gridRect.width > 0 && paneRect.width >= gridRect.width - 8 ? "y" : "x");
    const fromSize = axis === "y" ? paneRect.height : paneRect.width;
    const fullSize = existing?.fullSize || fromSize;
    const fromOpacity = Number.isFinite(liveOpacity) ? liveOpacity : 1;
    const gapProp = axis === "y" ? "rowGap" : "columnGap";
    const fromGap = gridStyle?.[gapProp] && gridStyle[gapProp] !== "normal" ? gridStyle[gapProp] : "0px";

    cancelPaneFold(pane);
    if (fromSize <= 0.5) {
      applyClass(true);
      onToggle?.(false);
      onDone?.(false);
      return;
    }

    pane.inert = true;
    pane.classList.add(axis === "y" ? "uni-pane-folding-y" : "uni-pane-folding-x");
    pane.style.setProperty("--uni-fold-size", fullSize + "px");
    onToggle?.(false);

    const trackProp = axis === "y" ? "gridTemplateRows" : "gridTemplateColumns";
    const gridAnim = play(
      grid,
      [
        {[trackProp]: `${fromSize}px minmax(0, 1fr)`, [gapProp]: fromGap},
        {[trackProp]: "0px minmax(0, 1fr)", [gapProp]: "0px"},
      ],
      {duration: 240, easing: ease}
    );
    const paneAnim = play(
      pane,
      [
        {opacity: fromOpacity, transform: "none"},
        {opacity: 0, transform: axis === "y" ? "translateY(-10px)" : "translateX(-16px)"},
      ],
      {duration: 200, easing: ease}
    );
    if (!gridAnim) {
      paneAnim?.cancel();
      clearPaneFoldStyle(pane);
      applyClass(true);
      onDone?.(false);
      return;
    }

    const token = ++paneFoldSeq;
    paneFolds.set(pane, {token, axis, fullSize, gridAnim, paneAnim});
    gridAnim.finished.catch(() => {}).finally(() => {
      if (paneFolds.get(pane)?.token !== token) return;
      paneFolds.delete(pane);
      clearPaneFoldStyle(pane);
      applyClass(true);
      onDone?.(false);
    });
    return;
  }

  if (!isCollapsedClass && !paneFolds.has(pane)) {
    onToggle?.(true);
    onDone?.(true);
    return;
  }

  const existing = paneFolds.get(pane);
  const priorRect = existing ? pane.getBoundingClientRect() : null;
  const priorOpacity = existing && typeof getComputedStyle === "function" ? Number(getComputedStyle(pane).opacity) : 0;
  const priorAxis = existing?.axis || null;

  cancelPaneFold(pane);
  applyClass(false);
  restoreFoldScroll();

  const gridRect = grid.getBoundingClientRect();
  const targetRect = pane.getBoundingClientRect();
  const gridStyle = typeof getComputedStyle === "function" ? getComputedStyle(grid) : null;
  const axis = priorAxis || (gridRect.width > 0 && targetRect.width >= gridRect.width - 8 ? "y" : "x");
  const targetSize = axis === "y" ? targetRect.height : targetRect.width;
  const fromSize = priorRect ? (axis === "y" ? priorRect.height : priorRect.width) : 0;
  const fromOpacity = Number.isFinite(priorOpacity) ? priorOpacity : 0;
  const gapProp = axis === "y" ? "rowGap" : "columnGap";
  const targetGap = gridStyle?.[gapProp] && gridStyle[gapProp] !== "normal" ? gridStyle[gapProp] : "0px";

  onToggle?.(true);
  if (targetSize <= 0.5) {
    onDone?.(true);
    return;
  }

  pane.inert = false;
  pane.classList.add(axis === "y" ? "uni-pane-folding-y" : "uni-pane-folding-x");
  pane.style.setProperty("--uni-fold-size", targetSize + "px");

  const trackProp = axis === "y" ? "gridTemplateRows" : "gridTemplateColumns";
  const gridAnim = play(
    grid,
    [
      {[trackProp]: `${fromSize}px minmax(0, 1fr)`, [gapProp]: "0px"},
      {[trackProp]: `${targetSize}px minmax(0, 1fr)`, [gapProp]: targetGap},
    ],
    {duration: 280, easing: ease}
  );
  const paneAnim = play(
    pane,
    [
      {opacity: fromOpacity, transform: axis === "y" ? "translateY(-10px)" : "translateX(-16px)"},
      {opacity: 1, transform: "none"},
    ],
    {duration: 250, easing: ease}
  );
  if (!gridAnim) {
    paneAnim?.cancel();
    clearPaneFoldStyle(pane);
    onDone?.(true);
    return;
  }

  const token = ++paneFoldSeq;
  paneFolds.set(pane, {token, axis, fullSize: targetSize, gridAnim, paneAnim});
  gridAnim.finished.catch(() => {}).finally(() => {
    if (paneFolds.get(pane)?.token !== token) return;
    paneFolds.delete(pane);
    clearPaneFoldStyle(pane);
    onDone?.(true);
  });
}

/** @type {ViewTransition | null} */
let themeTransition = null;

/**
 * @param {() => void} update
 */
export function changeTheme(update) {
  if (!motionOn() || typeof document.startViewTransition !== "function") {
    update();
    return;
  }
  themeTransition?.skipTransition();
  const t = document.startViewTransition(update);
  themeTransition = t;
  t.finished.catch(() => {}).finally(() => {
    if (themeTransition === t) themeTransition = null;
  });
}

/**
 * @param {HTMLDialogElement} dialog
 */
export function retireDialog(dialog) {
  if (dialog.open || dialog.matches?.(":popover-open")) return;
  if (!motionOn() || typeof dialog.getAnimations !== "function") {
    dialog.remove();
    return;
  }
  const animations = dialog.getAnimations();
  if (!animations.length) {
    dialog.remove();
    return;
  }
  Promise.allSettled(animations.map(a => a.finished)).then(() => {
    if (!dialog.open && !dialog.matches?.(":popover-open")) dialog.remove();
  });
}

/**
 * @param {HTMLElement | null | undefined} node
 */
export function exitLayer(node) {
  if (!node || node.inert) return;
  if (!motionOn()) {
    node.remove();
    return;
  }
  node.inert = true;
  const animation = play(node, [{opacity: 1, scale: 1}, {opacity: 0, scale: 0.97}], {duration: 160, easing: leave});
  if (!animation) {
    node.remove();
    return;
  }
  animation.finished.catch(() => {}).finally(() => node.remove());
}

/**
 * @param {HTMLDialogElement} dialog
 * @param {Element | null | undefined} [thumbnail]
 */
export function showImageDialog(dialog, thumbnail) {
  const start = motionOn() ? thumbnail?.getBoundingClientRect() : null;
  dialog.showModal();
  if (!motionOn()) return;
  const goal = dialog.getBoundingClientRect();
  if (!start?.width || !goal.width || !goal.height) {
    enter(dialog, {y: 10, ms: 220, from: 0});
    return;
  }
  const dx = start.x + start.width / 2 - (goal.x + goal.width / 2);
  const dy = start.y + start.height / 2 - (goal.y + goal.height / 2);
  const scale = Math.max(0.12, Math.min(start.width / goal.width, start.height / goal.height));
  play(dialog, [{opacity: 0.35, transform: "translate(" + dx + "px," + dy + "px) scale(" + scale + ")"}, {opacity: 1, transform: "none"}], {
    duration: 260,
  });
}

/**
 * @param {HTMLImageElement | null | undefined} img
 * @param {OpenImageLightboxOptions} [options]
 * @returns {boolean}
 */
export function openImageLightbox(img, {src, alt = "", fallback} = {}) {
  const dlg = /** @type {HTMLDialogElement | null} */ (
    typeof document !== "undefined" ? document.getElementById("image-view") : null
  );
  if (!dlg) {
    fallback?.();
    return false;
  }
  if (!dlg.dataset.uniLightboxBound) {
    dlg.dataset.uniLightboxBound = "1";
    dlg.addEventListener("click", () => {
      if (dlg.open) dlg.close();
    });
  }
  const large = dlg.querySelector("img");
  if (large) {
    large.src = src || img?.currentSrc || img?.src || "";
    large.alt = alt || img?.alt || "";
  }
  showImageDialog(dlg, img);
  return true;
}
