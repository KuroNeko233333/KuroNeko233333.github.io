// @ts-check
// Shared Zero-Build DOM Primitives & Interaction Helpers (`5etools-uni`)
// Safe to import in headless Node environments without eager DOM access.

/** @typedef {import("../types/uni.js").DomChild} DomChild */
/** @typedef {import("../types/uni.js").BtnOptions} BtnOptions */
/** @typedef {import("../types/uni.js").CopyFeedbackOptions} CopyFeedbackOptions */

/**
 * @param {string} id
 * @returns {HTMLElement | null}
 */
export const byId = id => (typeof document !== "undefined" ? document.getElementById(id) : null);

/**
 * @template {string} K
 * @param {K} tag
 * @param {string} [className]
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

const BOOL_PROPS = new Set(["disabled", "hidden", "checked", "readOnly", "open", "inert", "multiple", "required", "autofocus"]);

/**
 * @param {Element} parent
 * @param {DomChild} child
 */
function appendChildValue(parent, child) {
  if (child == null || child === false || child === "") return;
  if (Array.isArray(child)) {
    for (const item of child) appendChildValue(parent, item);
  } else {
    parent.append(typeof child === "object" ? child : String(child));
  }
}

/**
 * @template {string} K
 * @param {K} tag
 * @param {Record<string, unknown> | null} [attrs]
 * @param {...DomChild} children
 * @returns {K extends keyof HTMLElementTagNameMap ? HTMLElementTagNameMap[K] : HTMLElement}
 */
export function h(tag, attrs = null, ...children) {
  const node = /** @type {K extends keyof HTMLElementTagNameMap ? HTMLElementTagNameMap[K] : HTMLElement} */ (
    document.createElement(tag)
  );
  if (attrs && typeof attrs === "object") {
    for (const [key, val] of Object.entries(attrs)) {
      if (val == null || val === false) continue;
      if (key === "class" || key === "className") {
        if (val) node.className = String(val);
      } else if (key === "dataset" && typeof val === "object") {
        for (const [dk, dv] of Object.entries(/** @type {Record<string, unknown>} */ (val))) {
          if (dv != null && dv !== false) node.dataset[dk] = String(dv);
        }
      } else if (key === "style") {
        if (typeof val === "string") node.style.cssText = val;
        else if (typeof val === "object") {
          for (const [sk, sv] of Object.entries(/** @type {Record<string, unknown>} */ (val))) {
            if (sv == null) continue;
            if (sk.startsWith("--")) node.style.setProperty(sk, String(sv));
            else /** @type {any} */ (node.style)[sk] = String(sv);
          }
        }
      } else if (key.startsWith("on") && key.length > 2 && typeof val === "function") {
        node.addEventListener(key.slice(2).toLowerCase(), /** @type {EventListener} */ (val));
      } else if (BOOL_PROPS.has(key)) {
        /** @type {any} */ (node)[key] = Boolean(val);
      } else if (key === "value" || key === "type" || key === "name" || key === "id" || key === "title" || key === "href" || key === "placeholder" || key === "tabIndex") {
        /** @type {any} */ (node)[key] = val;
      } else {
        node.setAttribute(key, val === true ? "" : String(val));
      }
    }
  }
  appendChildValue(node, children);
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
      if (copiedIcon) {
        if (typeof copiedIcon === "string") buttonEl.innerHTML = copiedIcon;
        else buttonEl.replaceChildren(copiedIcon.cloneNode(true));
      }
      const timer = setTimeout(() => {
        delete buttonEl.dataset.copied;
        if (prevTitle) buttonEl.title = prevTitle;
        if (restoreIcon) {
          if (typeof restoreIcon === "string") buttonEl.innerHTML = restoreIcon;
          else buttonEl.replaceChildren(restoreIcon.cloneNode(true));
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
