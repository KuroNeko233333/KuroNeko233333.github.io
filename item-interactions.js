// @ts-check
// Safe Dice Evaluator, Inline Roll Banner, and Entity Hover Previews
import {renderEntityCard} from "./card-renderer.js?v=2e41ee97c5a0";
import {getManifestSync, ensureClassesLookup} from "./data-client.js?v=2e41ee97c5a0";
import {pulse} from "./kit/motion.js?v=2e41ee97c5a0";
import {evaluateDice, inspectDiceVariables} from "./uni-dice.js?v=2e41ee97c5a0";
import {byId, closestEl, el} from "./kit/uni-dom.js?v=2e41ee97c5a0";
import {icon} from "./kit/uni-icons.js?v=2e41ee97c5a0";
import {uniStore} from "./uni-store.js?v=2e41ee97c5a0";
import {createFloatingTipHost} from "./kit/uni-ui.js?v=2e41ee97c5a0";
import {resolveSourceDisplay} from "./uni-source.js?v=2e41ee97c5a0";

/** @typedef {import("../types/uni.js").DiceVariables} DiceVariables */
/** @typedef {import("../types/uni.js").EntityRecord} EntityRecord */
/** @typedef {import("../types/uni.js").SourcesMap} SourcesMap */
/** @typedef {import("../types/uni.js").SourceDisplayInfo} SourceDisplayInfo */
/** @typedef {import("../types/uni.js").UniScopeContext} UniScopeContext */
/**
 * @typedef {{
 *   node: HTMLElement;
 *   html?: string;
 *   id?: string;
 *   page?: string;
 *   hash?: string;
 * }} PreviewTarget
 */
/**
 * @typedef {{
 *   html?: string;
 *   entity?: EntityRecord;
 *   cardNode?: HTMLElement;
 *   page?: string;
 *   outside?: boolean;
 *   scopeState?: UniScopeContext | null;
 * }} PreviewResult
 */

/**
 * @param {string} expression
 * @returns {{total: number; details: string[]}}
 */
export function evaluateRoll(expression) {
  const {total, details} = evaluateDice(expression);
  return {total, details};
}

/**
 * @param {string} label
 * @param {string[]} options
 * @returns {string | null}
 */
function chooseOption(label, options) {
  if (options.length < 2) return options[0] ?? null;
  const raw = window.prompt(`${label}\n${options.map((v, i) => `${i + 1}. ${v}`).join("\n")}`, "1");
  if (raw === null) return null;
  const value = options[Number(raw) - 1];
  if (!value) throw new Error("没有选择有效的骰式");
  return value;
}

/** @param {HTMLElement} el */
function executeElementRoll(el) {
  const output = byId("toast");
  if (!output) return;
  let resultText = "";
  try {
    const entry = /** @type {{prompt?: {entry?: string; options?: Record<string, string>}}} */ (
      JSON.parse(el.dataset.rollEntry || "{}")
    );
    const alternatives = String(el.dataset.roll || "")
      .split(";")
      .map(s => s.trim())
      .filter(Boolean);
    let expr = chooseOption("选择骰式", alternatives);
    if (expr == null) return;
    if (entry.prompt?.options) {
      const k = chooseOption(entry.prompt.entry || "选择等级", Object.keys(entry.prompt.options));
      if (k == null) return;
      if (entry.prompt.options[k]) expr += "+" + entry.prompt.options[k];
    }
    if (expr === "average") throw new Error("原资料只给出平均值，缺少可掷的骰式");

    let cancelled = false;
    const hostCard = /** @type {HTMLElement | null} */ (
      el.closest?.("[data-scaled-pb],[data-scaled-spell-level],[data-scaled-class-level]") || null
    );
    /** @type {Map<string, number>} */
    const promptedVars = new Map();
    /**
     * @param {string} key
     * @param {string} label
     * @param {number} fallback
     * @param {string | undefined} preset
     * @returns {number}
     */
    const resolveVar = (key, label, fallback, preset) => {
      if (preset != null && preset !== "" && Number.isFinite(Number(preset))) {
        return Number(preset);
      }
      const existing = promptedVars.get(key);
      if (existing !== undefined) return existing;
      const v = window.prompt(label, String(fallback));
      if (v == null) {
        cancelled = true;
        return 0;
      }
      if (!/^-?\d+$/.test(v.trim())) throw new Error(`请输入有效的${label}`);
      const num = Number(v);
      promptedVars.set(key, num);
      return num;
    };
    /** @type {DiceVariables} */
    const diceVars = {};
    const varFlags = inspectDiceVariables(expr);
    if (varFlags.hasPb || /@srd5e\.userchar\.pb/i.test(expr)) {
      const val = resolveVar("pb", "角色的熟练加值", 2, hostCard?.dataset?.scaledPb);
      if (cancelled) return;
      diceVars.pb = val;
      expr = expr.replace(/@srd5e\.userchar\.pb/gi, `(${val})`);
    }
    if (varFlags.hasSummonSpellLevel) {
      const val = resolveVar("summonSpellLevel", "法术环阶", 1, hostCard?.dataset?.scaledSpellLevel);
      if (cancelled) return;
      diceVars.summonSpellLevel = val;
    }
    if (varFlags.hasSummonClassLevel) {
      const val = resolveVar("summonClassLevel", "职业等级", 1, hostCard?.dataset?.scaledClassLevel);
      if (cancelled) return;
      diceVars.summonClassLevel = val;
    }
    expr = expr.replace(/@classes\.[a-z]+\.levels/gi, token => {
      if (cancelled) return "0";
      const val = resolveVar(token.toLowerCase(), "角色的职业等级", 1, hostCard?.dataset?.scaledClassLevel);
      return `(${val})`;
    });
    expr = expr.replace(/#\$prompt_number(?::([^$]*))?\$#/gi, (_, metadata = "") => {
      if (cancelled) return "0";
      /** @type {Record<string, string>} */
      const opts = Object.fromEntries(
        String(metadata)
          .split(",")
          .filter(Boolean)
          .map(s => s.trim().split("="))
      );
      const v = window.prompt(opts.title || "请输入数值", opts.default || "0");
      if (v == null) {
        cancelled = true;
        return "0";
      }
      if (v.trim() === "" || !Number.isFinite(+v) || +v < Number(opts.min ?? -Infinity) || +v > Number(opts.max ?? Infinity)) {
        throw new Error("数值超出骰式范围");
      }
      return `(${Number(v)})`;
    });
    if (cancelled) return;

    const {total, details} = evaluateDice(expr, {variables: diceVars});
    let result = `${expr} = ${total}`;
    if (details.length) result += `　${details.join("，")}`;

    const cells = /** @type {NodeListOf<HTMLTableCellElement> | never[]} */ (
      el.closest("th")?.closest("table")?.querySelectorAll("td[data-roll-min]") || []
    );
    for (const cell of cells) {
      const tbody = cell.parentElement?.parentElement;
      if (tbody) {
        for (const r of tbody.querySelectorAll("tr.is-rolled")) {
          r.classList.remove("is-rolled");
        }
      }
      break;
    }
    for (const cell of cells) {
      const min = Number(cell.dataset.rollMin);
      const max = Number(cell.dataset.rollMax);
      if (min <= total && total <= max) {
        const rowEl = /** @type {HTMLTableRowElement | null} */ (cell.parentElement);
        rowEl?.classList.add("is-rolled");
        const rowText = [...(rowEl?.cells || [])]
          .filter(c => c !== cell)
          .map(c => (c.textContent || "").trim())
          .filter(Boolean)
          .join(" · ");
        if (rowText) result += `　${rowText}`;
        break;
      }
    }
    resultText = result;
    document.dispatchEvent(new CustomEvent("catalog-roll", {detail: result}));
  } catch (err) {
    resultText = `${el.dataset.roll} · ${err instanceof Error ? err.message : String(err)}`;
  }
  const textSpan = document.createElement("span");
  textSpan.className = "uni-toast-text";
  textSpan.textContent = resultText;
  const closeLabel = uniStore.getState().lang === "en" ? "Dismiss" : "关闭";
  const close = document.createElement("button");
  close.type = "button";
  close.className = "uni-toast-close";
  close.title = closeLabel;
  close.setAttribute("aria-label", closeLabel);
  close.append(icon("close", {size: 13}));
  close.onclick = () => {
    output.hidden = true;
  };
  const wasOpen = !output.hidden;
  output.replaceChildren(textSpan, close);
  output.hidden = false;
  if (wasOpen) pulse(output);
}

const SOURCE_TIP_DELAY_MS = 120;
const INTERACTIVE_SOURCE_HOST = "a[href], button, label, summary, [role='option'], [data-option]";
const INTERACTIVE_PREVIEW_HOST =
  "a[href], button, label, summary, input, select, textarea, [role='option'], [data-option]";

/**
 * @param {HTMLElement} node
 * @param {SourceDisplayInfo | null} info
 * @returns {boolean}
 */
function hasMeaningfulSourceTip(node, info) {
  if (!info) return false;
  if (info.primaryTitle || info.secondaryTitle || info.kindLabel || info.oursNote) return true;
  const shown = (node.textContent || "").trim();
  return Boolean(info.abv && shown && info.abv !== shown);
}

/**
 * @param {SourceDisplayInfo} info
 * @returns {HTMLElement[]}
 */
function buildSourceTipNodes(info) {
  const titleText = info.primaryTitle || info.abv || info.code;
  const head = el("div", "uni-source-tip__head", [el("strong", "uni-source-tip__title", titleText)]);
  if (info.abv && info.abv !== titleText) head.append(el("span", "uni-source-tip__abv", info.abv));
  const nodes = [head];
  if (info.secondaryTitle) nodes.push(el("div", "uni-source-tip__sub", info.secondaryTitle));
  const yearPart = info.year && (!info.kindLabel || !info.kindLabel.endsWith(info.year)) ? info.year : null;
  const metaParts = [info.kindLabel, yearPart, info.oursNote].filter(Boolean);
  if (metaParts.length) nodes.push(el("div", "uni-source-tip__meta", metaParts.join(" · ")));
  return nodes;
}

/**
 * @param {(target: PreviewTarget) => Promise<PreviewResult | null>} getPreview
 * @param {{getSourcesMap?: () => SourcesMap | null | undefined; sourceTipDelayMs?: number}} [options]
 */
export function attachInteractions(getPreview, {getSourcesMap, sourceTipDelayMs = SOURCE_TIP_DELAY_MS} = {}) {
  const panelEl = byId("preview");
  if (!panelEl) return;
  const panel = panelEl;
  const sourceTip = createFloatingTipHost("source-tip", "uni-source-tip");
  const tipEl = sourceTip.el;
  const resolveSources = () => (typeof getSourcesMap === "function" ? getSourcesMap() : getManifestSync()?.sources || null);

  let serial = 0;
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let timer;
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let closeTimer;
  /** @type {HTMLElement | null} */
  let anchor = null;

  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let tipTimer;
  /** @type {HTMLElement | null} */
  let tipAnchor = null;

  function hideSourceTip() {
    clearTimeout(tipTimer);
    tipAnchor = null;
    sourceTip.hide();
  }

  /**
   * @param {EventTarget | null} target
   * @returns {HTMLElement | null}
   */
  function sourceAnchorOf(target) {
    const node = /** @type {HTMLElement | null} */ (closestEl(target, "[data-source-code]"));
    if (!node || tipEl.contains(node) || node.closest("#tabs")) return null;
    return node;
  }

  /** @param {HTMLElement} node */
  function isStandaloneSourceAnchor(node) {
    return !node.closest(INTERACTIVE_SOURCE_HOST);
  }

  /** @param {HTMLElement} node */
  function paintSourceTip(node) {
    if (!node.isConnected) {
      hideSourceTip();
      return;
    }
    const info = resolveSourceDisplay(node.dataset.sourceCode || "", {
      oursSrc: node.dataset.oursSource || null,
      sourcesMap: resolveSources(),
      lang: uniStore.getState().lang,
    });
    if (!info || !hasMeaningfulSourceTip(node, info)) {
      hideSourceTip();
      return;
    }
    sourceTip.show(node, buildSourceTipNodes(info), `var(--v3-k-${info.kind})`);
  }

  /**
   * @param {HTMLElement} node
   * @param {{immediate?: boolean}} [opts]
   */
  function showSourceTip(node, {immediate = false} = {}) {
    if (tipAnchor === node && !tipEl.hidden) return;
    hideSourceTip();
    tipAnchor = node;
    if (immediate || sourceTipDelayMs <= 0) {
      paintSourceTip(node);
      return;
    }
    tipTimer = setTimeout(() => {
      if (tipAnchor !== node) return;
      paintSourceTip(node);
    }, sourceTipDelayMs);
  }

  function hide() {
    clearTimeout(timer);
    clearTimeout(closeTimer);
    serial++;
    anchor = null;
    panel.hidden = true;
    panel.replaceChildren();
  }

  function place() {
    if (!anchor) return;
    const a = anchor.getBoundingClientRect();
    const p = panel.getBoundingClientRect();
    const vv = typeof window !== "undefined" ? window.visualViewport : null;
    const vw = vv?.width ?? innerWidth;
    const vh = vv?.height ?? innerHeight;
    const vvLeft = vv?.offsetLeft ?? 0;
    const vvTop = vv?.offsetTop ?? 0;
    const edge = 8;
    const minLeft = vvLeft + edge;
    const maxLeft = Math.max(minLeft, vvLeft + vw - p.width - edge);
    const minTop = vvTop + edge;
    const maxTop = Math.max(minTop, vvTop + vh - p.height - edge);
    const left =
      a.right + p.width + 12 <= vvLeft + vw - edge
        ? Math.max(minLeft, a.right + 8)
        : Math.max(minLeft, Math.min(maxLeft, a.left));
    const spaceBelow = vvTop + vh - a.bottom - 5 - edge;
    const spaceAbove = a.top - vvTop - 5 - edge;
    const top =
      a.bottom + p.height + 5 + edge > vvTop + vh && spaceAbove > spaceBelow
        ? Math.max(minTop, Math.min(maxTop, a.top - p.height - 5))
        : Math.max(minTop, Math.min(maxTop, a.bottom + 5));
    panel.style.left = `${left}px`;
    panel.style.top = `${top}px`;
  }

  /** @param {HTMLElement} node */
  function isStandalonePreviewAnchor(node) {
    return !node.closest(INTERACTIVE_PREVIEW_HOST);
  }

  /**
   * @param {EventTarget | null} el
   * @returns {PreviewTarget | null}
   */
  function targetOf(el) {
    const node = /** @type {HTMLElement | null} */ (
      closestEl(el, "[data-hover-html], [data-entity-id], [data-hover-page], .rows a")
    );
    if (!node || panel.contains(node)) return null;
    // Avoid redundantly previewing global-search rows or active nav tabs
    if (node.closest("#tabs") || node.classList.contains("result")) return null;
    if (node.dataset.hoverHtml) return {node, html: node.dataset.hoverHtml};
    if (node.dataset.entityId) {
      return {
        node,
        id: node.dataset.entityId,
        page: node.dataset.hoverPage || "",
      };
    }
    if (node.dataset.hoverPage) {
      return {
        node,
        page: node.dataset.hoverPage,
        hash: node.dataset.hoverHash || "",
      };
    }
    const linkHash = node instanceof HTMLAnchorElement ? node.hash : "";
    return {
      node,
      id: node.dataset.id || "",
      page: (node.dataset.page || "").replace(/\.html$/, ""),
      hash: (linkHash || "").slice(1),
    };
  }

  /**
   * @param {PreviewTarget} target
   * @param {{immediate?: boolean}} [opts]
   */
  function show(target, {immediate = false} = {}) {
    clearTimeout(closeTimer);
    if (target.node === anchor && (!immediate || !panel.hidden)) return;
    hide();
    const ticket = ++serial;
    anchor = target.node;
    timer = setTimeout(async () => {
      try {
        const res = target.html ? {html: target.html} : await getPreview(target);
        if (ticket !== serial || !anchor?.isConnected || !res) {
          if (ticket === serial) hide();
          return;
        }
        const surface = anchor.closest("dialog[open]") || document.body;
        if (panel.parentElement !== surface) surface.append(panel);

        panel.replaceChildren();
        panel.classList.toggle("card-preview", !!res.entity || !!res.cardNode);
        const lang = uniStore.getState().lang;

        if (res.outside) {
          const note = document.createElement("p");
          note.textContent = lang === "en" ? "Out of current scope." : "此条目在当前范围外。";
          panel.append(note);
        }
        if (res.cardNode) {
          panel.append(res.cardNode);
        } else if (res.entity) {
          if (res.entity.kind === "spell") await ensureClassesLookup().catch(() => null);
          if (ticket !== serial || !anchor?.isConnected) return;
          const {table} = renderEntityCard(res.entity, res.page || "", {
            manifest: getManifestSync(),
            preferredLang: lang,
            scopeState: res.scopeState || null,
            preview: true,
          });
          panel.append(table);
        } else if (res.html) {
          const wrap = document.createElement("div");
          wrap.innerHTML = res.html;
          panel.append(wrap);
        } else {
          hide();
          return;
        }
        panel.hidden = false;
        place();
      } catch {
        if (ticket === serial) hide();
      }
    }, immediate ? 0 : 240);
  }

  document.addEventListener("pointerover", e => {
    const tNode = e.target instanceof Node ? e.target : null;
    const inPanel = Boolean(tNode && panel.contains(tNode));
    if (inPanel) clearTimeout(closeTimer);
    if (e.pointerType === "touch") return;

    const srcNode = sourceAnchorOf(e.target);
    if (srcNode) {
      if (!inPanel) hide();
      showSourceTip(srcNode);
      return;
    }
    if (tipAnchor && (!tNode || !tipAnchor.contains(tNode))) hideSourceTip();
    if (inPanel) return;

    const target = targetOf(e.target);
    if (target) show(target);
  });

  document.addEventListener("pointerout", e => {
    const tNode = e.target instanceof Node ? e.target : null;
    const related = e.relatedTarget instanceof Node ? e.relatedTarget : null;
    if (tipAnchor && tipAnchor.contains(tNode) && (!related || !tipAnchor.contains(related))) {
      hideSourceTip();
    }
    if (
      (!anchor?.contains(tNode) && !panel.contains(tNode)) ||
      (related && (anchor?.contains(related) || panel.contains(related)))
    ) {
      return;
    }
    clearTimeout(closeTimer);
    closeTimer = setTimeout(hide, 100);
  });

  document.addEventListener("focusin", e => {
    const tNode = e.target instanceof Node ? e.target : null;
    const srcNode = sourceAnchorOf(e.target);
    if (srcNode && e.target instanceof Element && e.target.matches(":focus-visible")) {
      if (!panel.contains(tNode)) hide();
      showSourceTip(srcNode, {immediate: true});
      return;
    }
    hideSourceTip();
    if (tNode && panel.contains(tNode)) return;
    const target = targetOf(e.target);
    if (target && e.target instanceof Element && e.target.matches(":focus-visible")) show(target);
    else hide();
  });

  document.addEventListener("focusout", e => {
    const tNode = e.target instanceof Node ? e.target : null;
    if (tipAnchor && tipAnchor.contains(tNode)) hideSourceTip();
  });

  document.addEventListener("keydown", e => {
    if (e.key === "Escape") {
      hideSourceTip();
      hide();
      const rr = byId("toast");
      if (rr) rr.hidden = true;
    }
    if (["Enter", " "].includes(e.key) && e.target instanceof HTMLElement && e.target.matches("[data-roll]")) {
      e.preventDefault();
      executeElementRoll(e.target);
    }
  });

  document.addEventListener("click", e => {
    const dice = /** @type {HTMLElement | null} */ (closestEl(e.target, "[data-roll]"));
    if (dice) {
      hideSourceTip();
      e.preventDefault();
      executeElementRoll(dice);
      return;
    }
    const srcNode = sourceAnchorOf(e.target);
    if (srcNode && isStandaloneSourceAnchor(srcNode)) {
      if (tipAnchor === srcNode && !tipEl.hidden) hideSourceTip();
      else {
        if (!panel.contains(srcNode)) hide();
        showSourceTip(srcNode, {immediate: true});
      }
      return;
    }
    hideSourceTip();
    const previewTarget = targetOf(e.target);
    if (previewTarget && isStandalonePreviewAnchor(previewTarget.node)) {
      if (anchor === previewTarget.node && !panel.hidden) hide();
      else show(previewTarget, {immediate: true});
      return;
    }
    if (!(e.target instanceof Node) || !panel.contains(e.target)) {
      hide();
    }
  });

  for (const event of ["scroll", "resize"]) {
    window.addEventListener(
      event,
      e => {
        hideSourceTip();
        if (!(e.target instanceof Node) || !panel.contains(e.target)) hide();
      },
      true
    );
  }
}
