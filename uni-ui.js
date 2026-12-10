// @ts-check
// Shared Hardcover Business UI Component Kit (`5etools-uni`)
// Zero-build native ESM; safe to import in headless Node environments.

import {activeBounds, slideSelection, retireDialog} from "./motion.js?v=9704384460ab";
import {el} from "./uni-dom.js?v=9704384460ab";
import {icon} from "./uni-icons.js?v=9704384460ab";
import {createChevron, openActionMenu} from "./uni-select.js?v=9704384460ab";

/** @typedef {import("../types/uni.js").SourceKind} SourceKind */
/** @typedef {import("../types/uni.js").SourcesMap} SourcesMap */
/** @typedef {import("../types/uni.js").SegmentedOption} SegmentedOption */
/** @typedef {import("../types/uni.js").SegmentedOptionInput} SegmentedOptionInput */
/** @typedef {import("../types/uni.js").SegmentedOptions} SegmentedOptions */
/** @typedef {import("../types/uni.js").SegmentedControl} SegmentedControl */
/** @typedef {import("../types/uni.js").ChipOptions} ChipOptions */
/** @typedef {import("../types/uni.js").StepperOptions} StepperOptions */
/** @typedef {import("../types/uni.js").StepperControl} StepperControl */
/** @typedef {import("../types/uni.js").SourceTagOptions} SourceTagOptions */
/** @typedef {import("../types/uni.js").LangBadgeOptions} LangBadgeOptions */
/** @typedef {import("../types/uni.js").TierTagOptions} TierTagOptions */
/** @typedef {import("../types/uni.js").ModalDialogOptions} ModalDialogOptions */
/** @typedef {import("../types/uni.js").ModalDialogHandle} ModalDialogHandle */
/** @typedef {import("../types/uni.js").OverflowNavOptions} OverflowNavOptions */
/** @typedef {import("../types/uni.js").OverflowNavHandle} OverflowNavHandle */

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
    const buttons = /** @type {NodeListOf<HTMLButtonElement>} */ (root.querySelectorAll?.("button") || []);
    for (const b of buttons) {
      const on = b.dataset?.[valueAttr] === current;
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", String(on));
    }
    if (from) slideSelection(root, from, root.querySelector?.(".on"));
  }

  function renderButtons() {
    root.replaceChildren();
    for (const opt of items) {
      const b = document.createElement("button");
      b.type = "button";
      const clsStr = [buttonCls, opt.cls].filter(Boolean).join(" ");
      if (clsStr) b.className = clsStr;
      b.dataset[valueAttr] = opt.value;
      if (opt.title) b.title = opt.title;
      if (opt.disabled) b.disabled = true;
      const isOn = opt.value === current;
      b.classList.toggle("on", isOn);
      b.setAttribute("aria-pressed", String(isOn));
      b.textContent = opt.label;
      if (opt.count != null) {
        b.append(el("b", "uni-seg-count", String(opt.count)));
      }
      b.onclick = () => {
        if (b.disabled) return;
        const prev = current;
        if (typeof onClickOption === "function") {
          const handled = onClickOption(opt.value, prev);
          if (handled === false) return;
        }
        if (opt.value === prev) return;
        syncActive(opt.value, {animate: true});
        onChange?.(opt.value, prev);
      };
      root.append(b);
    }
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

/**
 * @param {ChipOptions} [options]
 * @returns {HTMLButtonElement}
 */
export function createChip({
  label = "",
  pressed = false,
  iconSvgHtml = "",
  rarity = "",
  title = "",
  cls = "",
  dataset = null,
  onClick = null,
} = {}) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = ["chip", cls].filter(Boolean).join(" ");
  b.setAttribute("aria-pressed", String(Boolean(pressed)));
  if (rarity) b.dataset.rarity = rarity;
  if (title) b.title = title;
  if (dataset && typeof dataset === "object") {
    for (const [k, v] of Object.entries(dataset)) {
      if (v != null) b.dataset[k] = String(v);
    }
  }
  if (iconSvgHtml) {
    if (typeof Node !== "undefined" && iconSvgHtml instanceof Node) {
      b.append(iconSvgHtml);
    } else {
      const tpl = document.createElement("template");
      tpl.innerHTML = String(iconSvgHtml);
      if (tpl.content?.firstElementChild) b.append(tpl.content.firstElementChild);
    }
  }
  if (label) b.append(document.createTextNode(String(label)));
  if (typeof onClick === "function") b.onclick = onClick;
  return b;
}

/**
 * @param {StepperOptions} [options]
 * @returns {StepperControl}
 */
export function createStepper({
  value = 0,
  min = -Infinity,
  max = Infinity,
  step = 1,
  shiftStep = 5,
  label = "",
  inputCls = "",
  cls = "",
  onChange = null,
} = {}) {
  /**
   * @param {number | string} n
   * @returns {number}
   */
  const clamp = n => {
    const num = Number(n);
    if (!Number.isFinite(num)) return Math.max(min, Math.min(max, 0));
    return Math.max(min, Math.min(max, num));
  };

  let current = clamp(value);
  const root = el("span", ["uni-stepper", cls].filter(Boolean).join(" "));
  const decBtn = document.createElement("button");
  decBtn.type = "button";
  decBtn.className = "uni-stepper-btn uni-stepper-dec";
  decBtn.textContent = "−";
  decBtn.title = `减少 ${step}（按住 Shift 减少 ${shiftStep}）`;
  decBtn.setAttribute("aria-label", label ? `减少${label}` : "减少");

  const input = document.createElement("input");
  input.type = "number";
  input.className = ["uni-stepper-input", inputCls].filter(Boolean).join(" ");
  input.value = String(current);
  if (Number.isFinite(min)) input.min = String(min);
  if (Number.isFinite(max)) input.max = String(max);
  if (label) input.setAttribute("aria-label", label);

  const incBtn = document.createElement("button");
  incBtn.type = "button";
  incBtn.className = "uni-stepper-btn uni-stepper-inc";
  incBtn.textContent = "+";
  incBtn.title = `增加 ${step}（按住 Shift 增加 ${shiftStep}）`;
  incBtn.setAttribute("aria-label", label ? `增加${label}` : "增加");

  function syncButtons() {
    decBtn.disabled = current <= min;
    incBtn.disabled = current >= max;
  }

  /**
   * @param {number | string} nextVal
   * @param {boolean} [emit]
   */
  function applyValue(nextVal, emit = true) {
    const clamped = clamp(nextVal);
    const changed = clamped !== current;
    current = clamped;
    input.value = String(current);
    syncButtons();
    if (emit && changed) onChange?.(current);
  }

  decBtn.onclick = e => applyValue(current - (e?.shiftKey ? shiftStep : step), true);
  incBtn.onclick = e => applyValue(current + (e?.shiftKey ? shiftStep : step), true);
  input.onchange = () => applyValue(input.value, true);

  syncButtons();
  root.append(decBtn, input, incBtn);

  return {
    root,
    input,
    decBtn,
    incBtn,
    getValue: () => current,
    setValue(v) {
      applyValue(v, false);
    },
  };
}

// -------------------- Domain Tag Renderers --------------------

/**
 * @param {string} srcCode
 * @param {string | null} [oursSrc]
 * @param {SourcesMap | null} [sourcesMap]
 * @param {string} [editionHint]
 * @returns {SourceKind}
 */
export function classifySourceKind(srcCode, oursSrc = null, sourcesMap = null, editionHint = "") {
  if (oursSrc || sourcesMap?.[srcCode]?.ours) return "ours";
  const sm = sourcesMap?.[srcCode];
  if (sourcesMap && !sm?.official) return "3p";
  if (sm?.ua) return "ua";
  const ed = String(editionHint || sm?.edition || "");
  if (ed === "24" || ed === "2024" || ["XPHB", "XDMG", "XMM"].includes(srcCode)) return "off24";
  return "off14";
}

/**
 * @param {SourceTagOptions} [options]
 * @returns {HTMLSpanElement}
 */
export function renderSourceTag({
  srcCode = "",
  oursSrc = null,
  sourcesMap = null,
  editionHint = "",
  abv = "",
  variant = "nt",
} = {}) {
  const kind = classifySourceKind(srcCode, oursSrc, sourcesMap, editionHint);
  const label =
    abv ||
    (oursSrc && sourcesMap?.[oursSrc]?.abv) ||
    sourcesMap?.[srcCode]?.abv ||
    oursSrc ||
    srcCode ||
    "";

  if (variant === "list") {
    const span = el("span", "", label);
    span.style.setProperty("--tag", `var(--v3-k-${kind})`);
    return span;
  }

  const styleKey = kind === "off24" ? "24" : kind === "off14" ? "14" : kind;
  const tag = el("span", `nt-tag nt-tag--${styleKey}`, label);
  tag.style.setProperty("--src", `var(--v3-k-${kind})`);
  return tag;
}

/**
 * @param {string | null | undefined} singleOnly
 * @param {LangBadgeOptions} [options]
 * @returns {HTMLElement | null}
 */
export function renderLangBadge(singleOnly, {lang = "zh", compact = false, fullText = false} = {}) {
  if (singleOnly !== "en" && singleOnly !== "zh") return null;
  const cls = compact ? "uni-row-lang" : "uni-lang-badge";
  let text;
  if (singleOnly === "en") {
    text = lang === "en" ? (compact ? "EN" : fullText ? "English Only" : "EN Only") : fullText ? "仅英文收录" : "仅英文";
  } else {
    text = lang === "en" ? (compact ? "ZH" : fullText ? "Chinese Only" : "ZH Only") : fullText ? "仅中文收录" : "仅中文";
  }
  return el(compact ? "small" : "span", cls, text);
}

/**
 * @param {number | "none" | null | undefined} tierIndex
 * @param {string[]} [tierNames]
 * @param {TierTagOptions} [options]
 * @returns {HTMLSpanElement | null}
 */
export function renderTierTag(tierIndex, tierNames = [], {noneLabel = ""} = {}) {
  if (tierIndex === "none") {
    const tag = el("span", "zp-tier-tag", noneLabel || "未评");
    tag.dataset.none = "";
    return tag;
  }
  if (typeof tierIndex !== "number" || !Number.isInteger(tierIndex) || !tierNames?.[tierIndex]) return null;
  const tag = el("span", "zp-tier-tag", tierNames[tierIndex]);
  tag.dataset.t = String(tierIndex);
  return tag;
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
        selected: t.classList.contains("on"),
        onSelect: () => t.click(),
      })),
      {align: "end", minWidth: 132, label: getMoreLabel()}
    );
  };

  function refresh() {
    if (!tabsEl) return;
    moreLabel.textContent = getMoreLabel();
    if (moreBtn.parentElement === tabsEl && tabsEl.lastElementChild !== moreBtn) {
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
    if (extraTab) {
      const ew = measureW(extraTab);
      if (ew + gap <= budget) {
        budget -= ew + gap;
      } else {
        extraTab.hidden = true;
        overflowTabs.push(extraTab);
      }
    }

    let used = 0;
    /** @type {HTMLElement[]} */
    const shownRegularTabs = [];
    for (const tab of candidates) {
      if (tab === extraTab) continue;
      const w = measureW(tab);
      const need = w + (shownRegularTabs.length > 0 ? gap : 0);
      if (used + need <= budget) {
        used += need;
        shownRegularTabs.push(tab);
      } else {
        tab.hidden = true;
        overflowTabs.push(tab);
      }
    }

    // Post-layout guard against any subpixel or sibling-flex contraction
    const stillOverflows = () => {
      if ((tabsEl.scrollWidth || 0) > (tabsEl.clientWidth || 0) + 1) return true;
      const tr = tabsEl.getBoundingClientRect?.();
      const mr = moreBtn.getBoundingClientRect?.();
      return Boolean(tr?.width && mr?.width && mr.right > tr.right + 0.5);
    };
    while (shownRegularTabs.length > 1 && stillOverflows()) {
      const popped = shownRegularTabs.pop();
      if (!popped) break;
      popped.hidden = true;
      overflowTabs.unshift(popped);
    }

    if (overflowTabs.some(t => t.classList.contains("on"))) {
      moreBtn.classList.add("on");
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
