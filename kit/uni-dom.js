// @ts-check
// Shared Zero-Build DOM Primitives & Interaction Helpers (`5etools-uni`)
// Safe to import in headless Node environments without eager DOM access.

/** @typedef {import("./types.js?v=b2006b253e6b").DomChild} DomChild */
/** @typedef {import("./types.js?v=b2006b253e6b").BtnOptions} BtnOptions */
/** @typedef {import("./types.js?v=b2006b253e6b").CopyFeedbackOptions} CopyFeedbackOptions */
/** @typedef {import("./types.js?v=b2006b253e6b").ScrollTarget} ScrollTarget */
/** @typedef {import("./types.js?v=b2006b253e6b").ScrollSnapshot} ScrollSnapshot */
/** @typedef {import("./types.js?v=b2006b253e6b").SearchInputOptions} SearchInputOptions */
/** @typedef {import("./types.js?v=b2006b253e6b").SearchInputHandle} SearchInputHandle */

/**
 * @param {string} id
 * @returns {HTMLElement | null}
 */
export const byId = id => (typeof document !== "undefined" ? document.getElementById(id) : null);

/**
 * Safely resolve `Element.closest(selector)` from any `EventTarget | null | undefined`.
 * @template {Element} [E=Element]
 * @param {EventTarget | null | undefined} target
 * @param {string} selector
 * @returns {E | null}
 */
export function closestEl(target, selector) {
  const node =
    typeof Element !== "undefined" && target instanceof Element
      ? target
      : typeof Node !== "undefined" && target instanceof Node
      ? target.parentElement
      : null;
  return node ? /** @type {E | null} */ (node.closest(selector)) : null;
}

/**
 * @template {string} K
 * @param {K} tag
 * @param {string | null} [className]
 * @param {DomChild} [textOrChildren]
 * @returns {K extends keyof HTMLElementTagNameMap ? HTMLElementTagNameMap[K] : HTMLElement}
 */
export function el(tag, className = "", textOrChildren = null) {
  const node = /** @type {K extends keyof HTMLElementTagNameMap ? HTMLElementTagNameMap[K] : HTMLElement} */ (
    document.createElement(tag)
  );
  if (className) node.className = className;
  if (Array.isArray(textOrChildren)) {
    for (const child of textOrChildren) {
      if (child != null && child !== false && child !== "") {
        node.append(typeof child === "object" ? /** @type {Node} */ (child) : String(child));
      }
    }
  } else if (typeof Node !== "undefined" && textOrChildren instanceof Node) {
    node.append(textOrChildren);
  } else if (textOrChildren != null) {
    node.textContent = String(textOrChildren);
  }
  return node;
}

/**
 * @param {string | number | null} label
 * @param {((ev: MouseEvent) => void) | null} [onClick]
 * @param {BtnOptions} [options]
 * @returns {HTMLButtonElement}
 */
export function btn(label, onClick = null, {cls = "", title = "", ariaLabel = "", icon = null, pressed = undefined, disabled = false, dataset = null} = {}) {
  const node = document.createElement("button");
  node.type = "button";
  if (cls) node.className = cls;
  if (disabled) node.disabled = true;
  if (pressed !== undefined) node.setAttribute("aria-pressed", String(Boolean(pressed)));
  if (dataset && typeof dataset === "object") {
    for (const [k, v] of Object.entries(dataset)) {
      if (v != null) node.dataset[k] = String(v);
    }
  }
  const hasIcon = typeof Node !== "undefined" && icon instanceof Node;
  if (hasIcon && icon) {
    node.append(icon);
    const labelStr = label != null ? String(label) : "";
    if (title || labelStr) node.title = title || labelStr;
    if (ariaLabel || labelStr) node.setAttribute("aria-label", ariaLabel || labelStr);
  } else {
    if (label != null) node.textContent = String(label);
    if (title) node.title = title;
    if (ariaLabel) node.setAttribute("aria-label", ariaLabel);
  }
  if (typeof onClick === "function") node.onclick = onClick;
  return node;
}

/** @type {WeakMap<HTMLElement, ReturnType<typeof setTimeout>>} */
const copyTimers = new WeakMap();

/**
 * @param {HTMLElement | null | undefined} buttonEl
 * @param {string | number} text
 * @param {CopyFeedbackOptions} [options]
 * @returns {Promise<boolean>}
 */
export async function copyTextWithFeedback(
  buttonEl,
  text,
  {
    copiedLabel = "已复制链接",
    idleLabel = "",
    restoreIcon = null,
    copiedIcon = null,
    resetMs = 1400,
    fallbackPrompt = "复制链接",
  } = {}
) {
  const prevTitle = idleLabel || buttonEl?.title || "";
  try {
    await navigator.clipboard.writeText(String(text));
    if (buttonEl) {
      const prior = copyTimers.get(buttonEl);
      if (prior) clearTimeout(prior);
      buttonEl.dataset.copied = "1";
      if (copiedLabel) buttonEl.title = copiedLabel;
      const iconHost = /** @type {HTMLElement} */ (buttonEl.querySelector?.(":scope > .glyph") || buttonEl);
      if (copiedIcon) {
        if (typeof copiedIcon === "string") iconHost.innerHTML = copiedIcon;
        else iconHost.replaceChildren(copiedIcon.cloneNode(true));
      }
      const timer = setTimeout(() => {
        delete buttonEl.dataset.copied;
        if (prevTitle) buttonEl.title = prevTitle;
        if (restoreIcon) {
          if (typeof restoreIcon === "string") iconHost.innerHTML = restoreIcon;
          else iconHost.replaceChildren(restoreIcon.cloneNode(true));
        }
        copyTimers.delete(buttonEl);
      }, resetMs);
      copyTimers.set(buttonEl, timer);
    }
    return true;
  } catch {
    if (typeof window !== "undefined" && typeof window.prompt === "function") {
      window.prompt(fallbackPrompt, String(text));
    }
    return false;
  }
}

/**
 * Trigger a browser download of a formatted JSON file.
 * @param {string} filename
 * @param {unknown} data
 */
export function downloadJson(filename, data) {
  const name = filename.endsWith(".json") ? filename : `${filename}.json`;
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], {type: "application/json"}));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * @param {ScrollTarget} target
 * @returns {HTMLElement[]}
 */
const scrollRoots = target =>
  (Array.isArray(target) ? target : [target]).filter(/** @returns {n is HTMLElement} */ n => Boolean(n));

/**
 * @param {HTMLElement[]} roots
 * @param {(node: HTMLElement, key: string) => void} visit
 */
function visitPreserved(roots, visit) {
  for (const root of roots) {
    if (root.dataset.scrollPreserve) visit(root, root.dataset.scrollPreserve);
    for (const node of root.querySelectorAll("[data-scroll-preserve]")) {
      const elNode = /** @type {HTMLElement} */ (node);
      if (elNode.dataset.scrollPreserve) visit(elNode, elNode.dataset.scrollPreserve);
    }
  }
}

/**
 * Snapshot `scrollTop` / `scrollLeft` on `target` and keyed `[data-scroll-preserve]` descendants.
 * @param {ScrollTarget} target
 * @param {{includeRoot?: boolean}} [options]
 * @returns {ScrollSnapshot}
 */
export function captureScroll(target, {includeRoot = true} = {}) {
  const roots = scrollRoots(target);
  const direct = includeRoot ? roots.map(el => ({el, top: el.scrollTop, left: el.scrollLeft})) : [];
  /** @type {Map<string, {top: number; left: number}>} */
  const keyed = new Map();
  visitPreserved(roots, (node, key) => {
    if (!keyed.has(key)) keyed.set(key, {top: node.scrollTop, left: node.scrollLeft});
  });

  /** @param {HTMLElement} node @param {{top: number; left: number}} saved */
  const apply = (node, saved) => {
    if (node.scrollTop !== saved.top) node.scrollTop = saved.top;
    if (node.scrollLeft !== saved.left) node.scrollLeft = saved.left;
  };

  return {
    restore(nextTarget = target) {
      const nextRoots = nextTarget === target ? roots : scrollRoots(nextTarget);
      if (includeRoot) {
        for (let i = 0; i < Math.min(direct.length, nextRoots.length); i++) {
          apply(nextTarget === target ? direct[i].el : nextRoots[i], direct[i]);
        }
      }
      if (keyed.size) {
        visitPreserved(nextRoots, (node, key) => {
          const saved = keyed.get(key);
          if (saved) apply(node, saved);
        });
      }
    },
    follow(host) {
      /** @param {Event} ev */
      const update = ({target: node}) => {
        if (!(node instanceof HTMLElement)) return;
        const now = {top: node.scrollTop, left: node.scrollLeft};
        const root = direct.find(saved => saved.el === node);
        if (root) Object.assign(root, now);
        const key = node.dataset.scrollPreserve;
        if (key && keyed.has(key)) keyed.set(key, now);
      };
      host.addEventListener("scroll", update, {capture: true, passive: true});
      return () => host.removeEventListener("scroll", update, {capture: true});
    },
  };
}

/**
 * Scroll position of a pane that narrow screens hide: a hidden pane reads 0, so keep what was known of it.
 * @param {HTMLElement | null | undefined} pane
 * @param {number | undefined} known
 */
export const paneScrollTop = (pane, known) => (pane?.getClientRects().length ? pane.scrollTop : known ?? 0);

/**
 * Execute `fn` while preserving scroll positions on `target` and `[data-scroll-preserve]` descendants.
 * @template T
 * @param {ScrollTarget} target
 * @param {() => T} fn
 * @param {{includeRoot?: boolean}} [options]
 * @returns {T}
 */
export function preserveScroll(target, fn, options) {
  const snap = captureScroll(target, options);
  try {
    return fn();
  } finally {
    snap.restore();
  }
}

/** By then the changes a click makes on the spot, folds included, have settled. */
const HOLD_MS = 500;

/**
 * Keep `target` at its current height inside `list` while the list changes. Restoring a `scrollTop` cannot do this: once
 * something above the row grows or shrinks, the same number shows other rows.
 * @param {HTMLElement} list
 * @param {HTMLElement} target
 * @returns {() => void} stop holding
 */
function holdRow(list, target) {
  const row = /** @type {HTMLElement | null} */ (closestEl(target, "[data-key],[data-id]"));
  const inList = row && list.contains(row) ? row : null;
  const rowSelector = inList?.dataset.key
    ? `[data-key="${CSS.escape(inList.dataset.key)}"]`
    : inList?.dataset.id
    ? `[data-id="${CSS.escape(inList.dataset.id)}"]`
    : "";
  const partSelector = target.tagName.toLowerCase() + (target.classList[0] ? `.${CSS.escape(target.classList[0])}` : "");
  /** The clicked element, or its successor when the row was rebuilt. */
  const current = () => {
    if (target.isConnected) return target;
    const next = rowSelector ? list.querySelector(rowSelector) : null;
    return target === inList ? next : next?.querySelector(partSelector) || null;
  };
  /** @param {Element} node */
  const offsetOf = node => node.getBoundingClientRect().top - list.getBoundingClientRect().top;
  let offset = offsetOf(target);
  let until = 0;
  let frame = 0;
  const observer = new MutationObserver(wake);
  const stop = () => {
    observer.disconnect();
    cancelAnimationFrame(frame);
    frame = 0;
  };
  const keep = () => {
    frame = 0;
    const node = list.isConnected ? current() : null;
    if (!node) return stop();
    const drift = node.getClientRects().length ? offsetOf(node) - offset : 0;
    if (Math.abs(drift) >= 1) {
      const {scrollTop} = list;
      list.scrollTop = scrollTop + drift;
      // A heading pinned to the top does not move with the list: put the list back and accept where it is pinned.
      if (Math.abs(offsetOf(node) - offset) > Math.abs(drift) - 1) {
        list.scrollTop = scrollTop;
        offset = offsetOf(node);
      }
    }
    if (performance.now() < until) frame = requestAnimationFrame(keep);
  };
  function wake() {
    until = performance.now() + HOLD_MS;
    frame ||= requestAnimationFrame(keep);
  }
  observer.observe(list, {childList: true, subtree: true});
  wake();
  return stop;
}

/**
 * In every scroll box marked `[data-scroll-preserve]`, whatever the reader clicks stays under the pointer until their
 * next input, no matter what folds, reloads or is rebuilt around it.
 */
export function holdClickedRows() {
  let release = () => {};
  document.addEventListener(
    "click",
    ev => {
      release();
      const target = /** @type {HTMLElement | null} */ (closestEl(ev.target, "a,button,input,select,summary,label,[role=option]"));
      const list = /** @type {HTMLElement | null} */ (closestEl(target, "[data-scroll-preserve]"));
      release = target && list ? holdRow(list, target) : () => {};
    },
    {capture: true}
  );
  for (const type of ["pointerdown", "wheel", "touchmove", "keydown"]) {
    document.addEventListener(type, () => release(), {capture: true, passive: true});
  }
  window.addEventListener("popstate", () => release(), {capture: true});
}

/**
 * Attach an IME-composition-safe input listener to a search field so intermediate
 * phonetic keystrokes (such as Chinese Pinyin) do not trigger redundant queries,
 * history updates, or DOM churn before characters are committed.
 *
 * @param {HTMLInputElement | HTMLTextAreaElement | null | undefined} input
 * @param {(value: string) => void} onCommit
 * @param {SearchInputOptions} [options]
 * @returns {SearchInputHandle}
 */
export function bindSearchInput(input, onCommit, {trim = false, signal = undefined} = {}) {
  if (!input) return {isComposing: () => false, reset: () => {}};
  let composing = false;
  /** @type {string | null} */
  let justEndedValue = null;
  const readVal = () => (trim ? String(input.value || "").trim() : String(input.value || ""));
  const listenerOpts = signal ? {signal} : undefined;

  input.addEventListener?.(
    "compositionstart",
    () => {
      composing = true;
      justEndedValue = null;
    },
    listenerOpts
  );
  input.addEventListener?.(
    "compositionend",
    () => {
      composing = false;
      const val = readVal();
      justEndedValue = val;
      queueMicrotask(() => {
        if (justEndedValue === val) justEndedValue = null;
      });
      onCommit(val);
    },
    listenerOpts
  );
  input.oninput = e => {
    if (composing || (e && typeof e === "object" && "isComposing" in e && e.isComposing)) return;
    const val = readVal();
    if (justEndedValue !== null && val === justEndedValue) {
      justEndedValue = null;
      return;
    }
    justEndedValue = null;
    onCommit(val);
  };
  if (signal) {
    signal.addEventListener?.(
      "abort",
      () => {
        composing = false;
        justEndedValue = null;
      },
      {once: true}
    );
  }
  return {
    isComposing: () => composing,
    reset() {
      composing = false;
      justEndedValue = null;
    },
  };
}
