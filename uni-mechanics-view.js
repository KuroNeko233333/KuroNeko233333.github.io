// @ts-check
// Single-Card 4-Layer Lossless Rule Blueprint v2.2 Renderer (`5etools-uni`)
// Mounts & unmounts structured mechanics in-place onto rendered cards (`#detail` & `classes.html`)
// without replacing Layer 1 panels, Layer 4 footers, `chnote` translator notes, CR scalers, or `.zp-mark` highlights.

import {formatCjkSpacingInDom} from "./ast-renderer.js?v=2e41ee97c5a0";
import {enter} from "./kit/motion.js?v=2e41ee97c5a0";
import {bindDisclosure} from "./kit/uni-controls.js?v=2e41ee97c5a0";
import {closestEl, copyTextWithFeedback, el} from "./kit/uni-dom.js?v=2e41ee97c5a0";
import {uniStore} from "./uni-store.js?v=2e41ee97c5a0";
import {
  L,
  READINESS_LABELS,
  assertExhausted,
  humanizeToken,
  omitFields,
  pickText,
  renderPrerequisite,
} from "./uni-mechanics-format.js?v=2e41ee97c5a0";
import {
  renderActivityCard,
  renderChoiceGroupRow,
  renderCommonTermRow,
  renderEffectCard,
  renderGrantRow,
  renderHookCard,
  renderPoolRow,
  renderRepeatabilityRow,
  renderScaleValueRow,
  renderUnmodeledBox,
} from "./uni-mechanics-nodes.js?v=2e41ee97c5a0";

export {READINESS_LABELS};

/** @typedef {import("../types/uni.js").UniLang} UniLang */
/** @typedef {import("../types/uni.js").EntityRecord} EntityRecord */
/** @typedef {import("../types/uni.js").EmbeddedEntityMechanics} EmbeddedEntityMechanics */
/** @typedef {import("../types/uni.js").MechanicsMountOptions} MechanicsMountOptions */
/** @typedef {import("./uni-mechanics-format.js?v=2e41ee97c5a0").MechCtx} MechCtx */
/** @typedef {import("../types/mechanics.js").ActivityNode} ActivityNode */
/** @typedef {import("../types/mechanics.js").BlueprintBuild} BlueprintBuild */
/** @typedef {import("../types/mechanics.js").EffectNode} EffectNode */
/** @typedef {import("../types/mechanics.js").GrantNode} GrantNode */
/** @typedef {import("../types/mechanics.js").HookNode} HookNode */
/** @typedef {import("../types/mechanics.js").NarrativeItemNode} NarrativeItemNode */
/** @typedef {import("../types/mechanics.js").OpNode} OpNode */
/** @typedef {import("../types/mechanics.js").RuleBlueprintV2} RuleBlueprintV2 */
/** @typedef {import("../types/mechanics.js").UnmodeledItemNode} UnmodeledItemNode */

const STATBLOCK_MIRROR_DOMAINS = new Set(["monster", "object", "vehicle"]);
const STATBLOCK_MIRROR_GRANT_KINDS = new Set([
  "size_grant",
  "creature_type_grant",
  "speed_grant",
  "sense_grant",
  "ac_formula",
  "ac_bonus",
  "damage_resistance",
  "damage_immunity",
  "damage_vulnerability",
  "condition_immunity",
  "proficiency",
  "expertise",
  "language_grant",
]);

/** @type {WeakMap<HTMLElement, AbortController>} */
const highlightControllers = new WeakMap();

/**
 * @param {EntityRecord | null | undefined} entity
 * @returns {boolean}
 */
export function hasEntityMechanics(entity) {
  return Boolean(entity?.mechanics?.blueprint);
}

/**
 * Check if a grant is a pure Layer-1 statblock mirror on monster/object/vehicle cards.
 * @param {GrantNode} g
 * @param {string} bpKind
 * @returns {boolean}
 */
function isStatblockMirrorGrant(g, bpKind) {
  if (!STATBLOCK_MIRROR_DOMAINS.has(bpKind)) return false;
  if (!STATBLOCK_MIRROR_GRANT_KINDS.has(g.kind)) return false;
  if (g.fidelity !== "auto") return false;
  return g.basisRefs.length > 0 && g.basisRefs.every(r => r.startsWith("stats:"));
}

/**
 * Count how many nodes inside a blueprint require reviewer attention (`conditional_prompt`, `manual`, or `unmodeled`).
 * @param {RuleBlueprintV2} bp
 * @returns {number}
 */
function countAttentionNodes(bp) {
  let n = bp.unmodeled?.length || 0;
  for (const g of bp.build.grants || []) {
    if (g.fidelity !== "auto") n++;
  }
  for (const a of bp.activities || []) {
    if (a.fidelity !== "auto") n++;
  }
  for (const e of bp.effects || []) {
    if (e.fidelity !== "auto") n++;
  }
  for (const h of bp.hooks || []) {
    if (h.fidelity !== "auto") n++;
  }
  return n;
}

/**
 * Check whether an element or its descendants contain any non-`auto` fidelity node.
 * @param {HTMLElement} node
 * @returns {boolean}
 */
function hasAttentionDescendant(node) {
  const f = node.dataset?.fidelity;
  if (f && f !== "auto") return true;
  for (const ch of /** @type {NodeListOf<HTMLElement>} */ (node.querySelectorAll("[data-fidelity]"))) {
    const cf = ch.dataset?.fidelity;
    if (cf && cf !== "auto") return true;
  }
  return false;
}

/**
 * Mark attention status on direct card items so `.is-mech-focus-only` can cleanly filter out pure-`auto` blocks.
 * @param {HTMLElement} root
 */
function annotateAttentionItems(root) {
  const selectors = ".uni-mech-row, .uni-mech-card-item, .uni-mech-effect-card, .uni-mech-clause-drawer";
  for (const node of /** @type {NodeListOf<HTMLElement>} */ (root.querySelectorAll(selectors))) {
    node.dataset.mechAttention = hasAttentionDescendant(node) ? "1" : "0";
  }
}

/**
 * Attach delegated bidirectional highlight (`[data-mech-refs]` <-> `[data-span-id]` / `[data-stat]`) inside `root`.
 * @param {HTMLElement} root
 */
function attachBidirectionalHighlight(root) {
  const prev = highlightControllers.get(root);
  prev?.abort();
  if (typeof root.addEventListener !== "function") return;

  const ctrl = new AbortController();
  highlightControllers.set(root, ctrl);
  const {signal} = ctrl;

  /** @type {HTMLElement[]} */
  let activeEls = [];

  const clearFocus = () => {
    for (const n of activeEls) n.classList.remove("is-mech-focus");
    activeEls = [];
  };

  /**
   * @param {string[]} refs
   * @param {boolean} scrollFirst
   */
  const focusSpansByRefs = (refs, scrollFirst) => {
    clearFocus();
    if (!refs.length) return;
    const refSet = new Set(refs);
    /** @type {HTMLElement | null} */
    let firstTarget = null;
    for (const sp of /** @type {NodeListOf<HTMLElement>} */ (root.querySelectorAll("[data-span-id], [data-stat]"))) {
      const ownerInlined = sp.closest?.("[data-inlined-entity-id]");
      if (ownerInlined && ownerInlined !== root) continue;
      const sid = sp.dataset?.spanId || sp.dataset?.stat || "";
      if (sid && refSet.has(sid)) {
        sp.classList.add("is-mech-focus");
        activeEls.push(sp);
        if (!firstTarget) firstTarget = sp;
      }
    }
    if (scrollFirst && firstTarget && typeof firstTarget.scrollIntoView === "function") {
      firstTarget.scrollIntoView({behavior: "smooth", block: "nearest"});
    }
  };

  /**
   * @param {string} targetRef
   * @param {boolean} scrollFirst
   */
  const focusNodesByRef = (targetRef, scrollFirst) => {
    clearFocus();
    if (!targetRef) return;
    /** @type {HTMLElement | null} */
    let firstNode = null;
    for (const mn of /** @type {NodeListOf<HTMLElement>} */ (root.querySelectorAll("[data-mech-refs]"))) {
      const refs = (mn.dataset?.mechRefs || "").split(/\s+/);
      if (!refs.includes(targetRef)) continue;
      if (scrollFirst) {
        const det = mn.closest?.("details");
        if (det && "open" in det) det.open = true;
      }
      mn.classList.add("is-mech-focus");
      activeEls.push(mn);
      if (!firstNode) firstNode = mn;
    }
    if (scrollFirst && firstNode && typeof firstNode.scrollIntoView === "function") {
      firstNode.scrollIntoView({behavior: "smooth", block: "nearest"});
    }
  };

  root.addEventListener(
    "mouseover",
    ev => {
      const target = ev.target;
      const mechNode = /** @type {HTMLElement | null} */ (closestEl(target, "[data-mech-refs]"));
      if (mechNode && root.contains(mechNode)) {
        const refs = (mechNode.dataset?.mechRefs || "").split(/\s+/).filter(Boolean);
        focusSpansByRefs(refs, false);
        mechNode.classList.add("is-mech-focus");
        activeEls.push(mechNode);
        return;
      }
      const spanNode = /** @type {HTMLElement | null} */ (closestEl(target, "[data-span-id].is-mech-anchored, [data-stat]"));
      if (spanNode && root.contains(spanNode)) {
        const refId = spanNode.dataset?.spanId || spanNode.dataset?.stat || "";
        if (refId) {
          focusNodesByRef(refId, false);
          spanNode.classList.add("is-mech-focus");
          activeEls.push(spanNode);
        }
      }
    },
    {signal}
  );

  root.addEventListener(
    "mouseout",
    ev => {
      const related = /** @type {Node | null} */ (ev.relatedTarget);
      if (!related || !root.contains(related)) {
        clearFocus();
        return;
      }
      const fromMech = closestEl(ev.target, "[data-mech-refs]");
      const toMech = closestEl(related, "[data-mech-refs]");
      const fromSpan = closestEl(ev.target, "[data-span-id].is-mech-anchored, [data-stat]");
      const toSpan = closestEl(related, "[data-span-id].is-mech-anchored, [data-stat]");
      if (fromMech !== toMech || fromSpan !== toSpan) clearFocus();
    },
    {signal}
  );

  root.addEventListener(
    "click",
    ev => {
      const target = ev.target;
      if (closestEl(target, "a, button, summary, [data-roll-entry]")) return;
      const spanNode = /** @type {HTMLElement | null} */ (closestEl(target, "[data-span-id].is-mech-anchored, [data-stat]"));
      if (spanNode && root.contains(spanNode)) {
        const refId = spanNode.dataset?.spanId || spanNode.dataset?.stat || "";
        if (refId) {
          focusNodesByRef(refId, true);
          spanNode.classList.add("is-mech-focus");
          activeEls.push(spanNode);
        }
        return;
      }
      const mechNode = /** @type {HTMLElement | null} */ (closestEl(target, "[data-mech-refs]"));
      if (mechNode && root.contains(mechNode)) {
        const refs = (mechNode.dataset?.mechRefs || "").split(/\s+/).filter(Boolean);
        focusSpansByRefs(refs, true);
        mechNode.classList.add("is-mech-focus");
        activeEls.push(mechNode);
      }
    },
    {signal}
  );
}

/**
 * Create a `MechCtx` bound to the current blueprint & mount container.
 * @param {EmbeddedEntityMechanics} mech
 * @param {UniLang} lang
 * @param {HTMLElement} jumpRoot
 * @returns {MechCtx}
 */
function createMechCtx(mech, lang, jumpRoot) {
  const bp = mech.blueprint;
  const effectsById = Object.fromEntries((bp.effects || []).map(e => [e.id, e]));
  const poolsById = Object.fromEntries((bp.pools || []).map(p => [p.id, p]));
  const choicesById = Object.fromEntries((bp.choiceGroups || []).map(cg => [cg.id, cg]));
  const activitiesById = Object.fromEntries((bp.activities || []).map(a => [a.id, a]));
  return {
    lang,
    resolvedRefs: mech.resolvedRefs || {},
    effectsById,
    poolsById,
    choicesById,
    activitiesById,
    blueprintEdition: bp.edition || "2024",
    onJumpEffect(effectId) {
      const esc = typeof CSS !== "undefined" && typeof CSS.escape === "function" ? CSS.escape(effectId) : effectId;
      const target = /** @type {HTMLElement | null} */ (
        jumpRoot.querySelector(`[data-mech-effect-id="${esc}"]`)
      );
      if (!target) return;
      target.classList.remove("is-mech-flash");
      void target.offsetWidth;
      target.classList.add("is-mech-flash");
      if (typeof target.scrollIntoView === "function") {
        target.scrollIntoView({behavior: "smooth", block: "nearest"});
      }
    },
  };
}

/**
 * Build Layer 2 (`data-uni-mech="layer2"`) entity-level rule blueprint summary & sections.
 * Exhaustively consumes every top-level property of `RuleBlueprintV2` & `BlueprintBuild`.
 * @param {EmbeddedEntityMechanics} mech
 * @param {MechCtx} ctx
 * @param {{isPrimaryTrack: boolean, isScaledMonster: boolean, toggleTarget: HTMLElement, spanMatchedIds: Set<string>}} opts
 * @returns {HTMLElement}
 */
function buildLayer2Element(mech, ctx, opts) {
  const bp = mech.blueprint;
  const {
    id,
    kind,
    schemaVersion,
    edition,
    reviewStatus,
    basis,
    commonTerms,
    choiceGroups,
    build,
    pools,
    activities,
    effects,
    hooks,
    narrative,
    unmodeled,
    ...bpRest
  } = bp;
  assertExhausted(bpRest);
  const {entryDigest, primaryTrack, fragments, ...basisRest} = basis;
  assertExhausted(basisRest);
  // Hashes (`entryDigest`, `fragments`) and constant machine tags (`schemaVersion`, `reviewStatus`) are intentionally omitted from the reviewer UI.
  omitFields(id, schemaVersion, reviewStatus, entryDigest, fragments, narrative);

  const {prerequisites, repeatability, grants, scaleValues, ...buildRest} = /** @type {BlueprintBuild} */ (build);
  assertExhausted(buildRest);

  const root = el("div", "uni-mech-layer2");
  root.dataset.uniMech = "layer2";

  // 1. Compact Reviewer Summary Bar
  const bar = el("div", "uni-mech-bar");
  const rInfo = READINESS_LABELS[mech.readiness] || READINESS_LABELS.partial_manual;
  const pill = el("span", "uni-mech-pill", ctx.lang === "en" ? rInfo.en : rInfo.zh);
  pill.dataset.readiness = mech.readiness;
  bar.append(pill);

  const c = mech.counts;
  /** @type {string[]} */
  const statBits = [];
  if (c.clauses > 0) {
    const cov = [
      c.modeledClauses ? L(`${c.modeledClauses} 规则`, `${c.modeledClauses} rule`, ctx) : "",
      c.narrativeClauses ? L(`${c.narrativeClauses} 风味`, `${c.narrativeClauses} flavor`, ctx) : "",
      c.unmodeledClauses ? L(`${c.unmodeledClauses} 未建模`, `${c.unmodeledClauses} unmodeled`, ctx) : "",
    ]
      .filter(Boolean)
      .join(" · ");
    statBits.push(L(`${c.clauses} 句${cov ? `（${cov}）` : ""}`, `${c.clauses} clauses${cov ? ` (${cov})` : ""}`, ctx));
  } else {
    statBits.push(
      kind === "class" || kind === "subclass"
        ? L("职业面板与成长表", "Class traits & progression", ctx)
        : L("面板属性与词条", "Stats & traits", ctx)
    );
  }
  const comps = [
    [c.grants, "授予", "Grants"],
    [c.pools, "资源", "Pools"],
    [c.activities, "动作", "Actions"],
    [c.effects, "效果", "Effects"],
    [c.hooks, "触发", "Hooks"],
  ]
    .filter(([n]) => Number(n) > 0)
    .map(([n, zh, en]) => (ctx.lang === "en" ? `${en} ${n}` : `${zh} ${n}`));
  if (comps.length) statBits.push(comps.join(" · "));
  bar.append(el("span", "uni-mech-stats", statBits.join(" | ")));
  bar.append(el("span", "uni-mech-tag", edition === "2014" ? "5e (2014)" : "5.5e (2024)"));

  // Reviewer Controls: Focus Attention, Hide Flavor, Raw JSON
  const ctrlWrap = el("span", "uni-mech-bar-actions");

  const attnCount = countAttentionNodes(bp);
  if (attnCount > 0) {
    const focusBtn = /** @type {HTMLButtonElement} */ (
      el("button", "uni-mech-toggle", L(`仅看需关注 (${attnCount})`, `Focus Review (${attnCount})`, ctx))
    );
    focusBtn.type = "button";
    focusBtn.dataset.mechAction = "focus-attention";
    focusBtn.setAttribute("aria-pressed", "false");
    focusBtn.onclick = () => {
      const on = opts.toggleTarget.classList.toggle("is-mech-focus-only");
      focusBtn.setAttribute("aria-pressed", String(on));
      enter(opts.toggleTarget, {ms: 180, from: 0.4});
    };
    ctrlWrap.append(focusBtn);
  }

  if (c.narrativeClauses > 0 && opts.isPrimaryTrack) {
    const hideBtn = /** @type {HTMLButtonElement} */ (
      el("button", "uni-mech-toggle", L("隐藏背景描述", "Hide Flavor", ctx))
    );
    hideBtn.type = "button";
    hideBtn.dataset.mechAction = "hide-narrative";
    hideBtn.setAttribute("aria-pressed", "false");
    hideBtn.onclick = () => {
      const hidden = opts.toggleTarget.classList.toggle("is-hide-narrative");
      hideBtn.setAttribute("aria-pressed", String(hidden));
      enter(opts.toggleTarget, {ms: 200, from: 0.35});
      hideBtn.textContent = hidden ? L("显示背景描述", "Show Flavor", ctx) : L("隐藏背景描述", "Hide Flavor", ctx);
    };
    ctrlWrap.append(hideBtn);
  }

  /** @type {HTMLElement | null} */
  let jsonWrap = null;
  const jsonBtn = /** @type {HTMLButtonElement} */ (el("button", "uni-mech-toggle uni-mech-toggle--json", "JSON"));
  jsonBtn.type = "button";
  jsonBtn.dataset.mechAction = "toggle-json";
  bindDisclosure(
    jsonBtn,
    open => {
      if (open && !jsonWrap) {
        jsonWrap = el("div", "uni-mech-json-wrap");
        const jHead = el("div", "uni-mech-json-head");
        jHead.append(el("span", "", `${bp.id} · v${bp.schemaVersion}`));
        const copyLabel = L("复制 JSON", "Copy JSON", ctx);
        const copiedLabel = L("已复制", "Copied", ctx);
        const copyBtn = /** @type {HTMLButtonElement} */ (el("button", "uni-mech-toggle", copyLabel));
        copyBtn.type = "button";
        const jsonText = JSON.stringify(bp, null, 2);
        copyBtn.onclick = () => {
          void copyTextWithFeedback(copyBtn, jsonText, {
            copiedLabel,
            idleLabel: copyLabel,
            copiedIcon: copiedLabel,
            restoreIcon: copyLabel,
            fallbackPrompt: copyLabel,
          });
        };
        jHead.append(copyBtn);
        const pre = el("pre", "uni-mech-json-pre", jsonText);
        jsonWrap.append(jHead, pre);
        bar.after(jsonWrap);
      }
      return jsonWrap ? [jsonWrap] : [];
    },
    {
      labels: {
        closed: L("展开原始规则蓝图 JSON", "Show raw Rule Blueprint JSON", ctx),
        open: L("收起原始规则蓝图 JSON", "Hide raw Rule Blueprint JSON", ctx),
      },
      onSettled(open) {
        if (!open && jsonWrap) {
          jsonWrap.remove();
          jsonWrap = null;
        }
      },
    }
  );
  ctrlWrap.append(jsonBtn);
  bar.append(ctrlWrap);
  root.append(bar);

  // 2. Monster CR-Scaling Baseline Banner
  if (opts.isScaledMonster) {
    root.append(
      el(
        "div",
        "uni-mech-scale-notice",
        L(
          "上方数据卡当前已按挑战等级调整；此处规则拆解仍显示怪物原始数值与公式。",
          "Statblock above is adjusted by CR/level; structured rules below show unscaled base values.",
          ctx
        )
      )
    );
  }

  // 3. Non-primary track notice (`E` English flip on ZH-anchored blueprint, or `zhAlt`)
  if (!opts.isPrimaryTrack && c.clauses > 0) {
    const baseTrackLbl = primaryTrack === "zh" ? L("中文首选译本", "primary Chinese text", ctx) : L("英文原文", "English text", ctx);
    root.append(
      el(
        "div",
        "uni-mech-track-note",
        L(
          `当前视图与蓝图主审阅轨（${baseTrackLbl}）不同，所有规则节点统一汇总于此处，下方正文保持连贯阅读。`,
          `Viewing alternate text track (blueprint anchored to ${baseTrackLbl}); all structured nodes are summarized here while text below stays uninterrupted.`,
          ctx
        )
      )
    );
  }

  // 4. Build, Choices, Scales, Pools & Grants
  const buildSec = el("div", "uni-mech-sec");
  const buildItems = el("div", "uni-mech-list");

  if (prerequisites) {
    const row = el("div", "uni-mech-row");
    const preRefs = "basisRefs" in prerequisites ? prerequisites.basisRefs : null;
    if (preRefs?.length) row.dataset.mechRefs = preRefs.join(" ");
    row.append(el("span", "uni-mech-badge uni-mech-badge--prereq", L("先决条件", "Prereq", ctx)));
    const body = el("div", "uni-mech-row__body");
    body.append(renderPrerequisite(prerequisites, ctx));
    row.append(body);
    buildItems.append(row);
  }
  if (repeatability) {
    const repRow = renderRepeatabilityRow(repeatability, ctx);
    if (repRow) buildItems.append(repRow);
  }
  for (const cg of choiceGroups || []) {
    buildItems.append(renderChoiceGroupRow(cg, ctx));
  }
  for (const sv of scaleValues || []) {
    buildItems.append(renderScaleValueRow(sv, ctx));
  }
  for (const pool of pools || []) {
    buildItems.append(renderPoolRow(pool, ctx));
  }

  /** @type {GrantNode[]} */
  const regularGrants = [];
  /** @type {GrantNode[]} */
  const mirrorGrants = [];
  for (const g of grants || []) {
    if (isStatblockMirrorGrant(g, kind)) mirrorGrants.push(g);
    else regularGrants.push(g);
  }
  for (const g of regularGrants) {
    buildItems.append(renderGrantRow(g, ctx));
  }
  if (mirrorGrants.length) {
    const det = el("details", "uni-mech-mirror-grants");
    det.append(
      el(
        "summary",
        "",
        L(
          `面板基础映射（${mirrorGrants.length} 项：体型 / 速度 / 感官 / 熟练 / 抗性等，已与上方数据卡对应）`,
          `Statblock Mirror Grants (${mirrorGrants.length}: size, speed, senses, proficiencies, defenses)`,
          ctx
        )
      )
    );
    const mList = el("div", "uni-mech-list");
    for (const mg of mirrorGrants) mList.append(renderGrantRow(mg, ctx));
    det.append(mList);
    buildItems.append(det);
  }
  if (buildItems.childElementCount) {
    buildSec.append(buildItems);
    root.append(buildSec);
  }

  // 5. Common Terms (`commonTerms`)
  if (commonTerms?.length) {
    const ctSec = el("div", "uni-mech-sec");
    ctSec.append(el("h4", "uni-mech-sec-h", L("公共词条与通则引用", "Common Rules & Templates", ctx)));
    const ctList = el("div", "uni-mech-list");
    for (const term of commonTerms) ctList.append(renderCommonTermRow(term, ctx));
    ctSec.append(ctList);
    root.append(ctSec);
  }

  // 6. Ongoing Effects State Machines (`effects`)
  if (effects?.length) {
    const effSec = el("div", "uni-mech-sec");
    effSec.append(el("h4", "uni-mech-sec-h", L("状态与持续效果", "Ongoing Effects & Conditions", ctx)));
    for (const eff of effects) effSec.append(renderEffectCard(eff, ctx));
    root.append(effSec);
  }

  // 7. Unanchored Activities / Hooks / Unmodeled (or ALL when on non-primary track)
  const isUnanchoredInDom = (/** @type {{basisRefs?: string[]}} */ node) => {
    if (!opts.isPrimaryTrack) return true;
    const refs = node.basisRefs || [];
    return !refs.some(r => opts.spanMatchedIds.has(r));
  };
  const layer2Acts = (activities || []).filter(isUnanchoredInDom);
  const layer2Hooks = (hooks || []).filter(isUnanchoredInDom);
  const layer2Unmodeled = (unmodeled || []).filter(isUnanchoredInDom);

  if (layer2Acts.length || layer2Hooks.length || layer2Unmodeled.length) {
    const actSec = el("div", "uni-mech-sec");
    actSec.append(
      el(
        "h4",
        "uni-mech-sec-h",
        opts.isPrimaryTrack
          ? L("面板动作与触发效果", "Actions & Triggers from Stats / Traits", ctx)
          : L("全部动作、触发与未建模规则", "All Actions, Triggers & Unmodeled Rules", ctx)
      )
    );
    for (const act of layer2Acts) actSec.append(renderActivityCard(act, ctx));
    for (const hk of layer2Hooks) actSec.append(renderHookCard(hk, ctx));
    for (const unm of layer2Unmodeled) actSec.append(renderUnmodeledBox(unm, ctx));
    root.append(actSec);
  }

  return root;
}

/**
 * Mount inline Layer 3 anchors & concise drawers onto existing `[data-span-id]` anchors inside `root`.
 * Only spawns block drawers for concrete `activities` / `hooks` / `unmodeled` — never injects
 * spammy `已汇总于上方` or `背景说明` boxes (those sentences stay clean inline with hover/click linking!).
 * @param {HTMLElement} root
 * @param {EmbeddedEntityMechanics} mech
 * @param {MechCtx} ctx
 * @returns {Set<string>} Set of spanIds successfully anchored in the DOM
 */
function mountLayer3InlineDrawers(root, mech, ctx) {
  const bp = mech.blueprint;
  const clauseScopes = mech.clauseScopes || {};

  /** @type {Map<string, HTMLElement>} */
  const spanMap = new Map();
  for (const node of /** @type {NodeListOf<HTMLElement>} */ (root.querySelectorAll("[data-span-id]"))) {
    if (node.closest?.("[data-uni-mech]")) continue;
    const ownerInlined = node.closest?.("[data-inlined-entity-id]");
    if (ownerInlined && ownerInlined !== root) continue;
    const sid = node.dataset?.spanId;
    if (sid && !spanMap.has(sid)) spanMap.set(sid, node);
  }

  /**
   * @typedef {{
   *   acts: ActivityNode[];
   *   hooks: HookNode[];
   *   unmodeled: UnmodeledItemNode[];
   *   narrativeNotes: string[];
   *   l2Tags: string[];
   *   hasAnyRule: boolean;
   * }} SpanBucket
   */
  /** @type {Map<string, SpanBucket>} */
  const bySpan = new Map();
  const ensureBucket = (/** @type {string} */ sid) => {
    let b = bySpan.get(sid);
    if (!b) {
      b = {acts: [], hooks: [], unmodeled: [], narrativeNotes: [], l2Tags: [], hasAnyRule: false};
      bySpan.set(sid, b);
    }
    return b;
  };

  /** @type {Set<string>} */
  const matchedSpanIds = new Set();

  // Anchor inline Activities, Hooks, Unmodeled onto their first matched span,
  // while marking ALL of their spans as `hasAnyRule = true` so every referenced sentence lights up cleanly.
  for (const act of bp.activities || []) {
    const refs = act.basisRefs || [];
    const firstMatched = refs.find(r => spanMap.has(r));
    if (!firstMatched) continue;
    ensureBucket(firstMatched).acts.push(act);
    for (const r of refs) {
      if (spanMap.has(r)) {
        ensureBucket(r).hasAnyRule = true;
        matchedSpanIds.add(r);
      }
    }
  }
  for (const hk of bp.hooks || []) {
    const refs = hk.basisRefs || [];
    const firstMatched = refs.find(r => spanMap.has(r));
    if (!firstMatched) continue;
    ensureBucket(firstMatched).hooks.push(hk);
    for (const r of refs) {
      if (spanMap.has(r)) {
        ensureBucket(r).hasAnyRule = true;
        matchedSpanIds.add(r);
      }
    }
  }
  for (const unm of bp.unmodeled || []) {
    const refs = unm.basisRefs || [];
    const firstMatched = refs.find(r => spanMap.has(r));
    if (!firstMatched) continue;
    ensureBucket(firstMatched).unmodeled.push(unm);
    for (const r of refs) {
      if (spanMap.has(r)) {
        matchedSpanIds.add(r);
      }
    }
  }
  for (const nar of /** @type {NarrativeItemNode[]} */ (bp.narrative || [])) {
    const {basisRefs, isExampleOrFlavor, note, ...nRest} = nar;
    assertExhausted(nRest);
    omitFields(isExampleOrFlavor);
    const noteLbl = pickText(note, ctx) || L("背景与风味描写", "Flavor & Context", ctx);
    for (const r of basisRefs || []) {
      if (spanMap.has(r)) {
        const b = ensureBucket(r);
        if (noteLbl && !b.narrativeNotes.includes(noteLbl)) b.narrativeNotes.push(noteLbl);
        matchedSpanIds.add(r);
      }
    }
  }

  // Track ALL Layer-2-backed spans (including prerequisites, repeatability, scaleValues, commonTerms, grants, pools, effects, choiceGroups)
  /** @param {string[] | null | undefined} refs @param {string} tag */
  const markL2Refs = (refs, tag) => {
    for (const r of refs || []) {
      if (spanMap.has(r)) {
        const b = ensureBucket(r);
        b.hasAnyRule = true;
        if (tag && !b.l2Tags.includes(tag)) b.l2Tags.push(tag);
        matchedSpanIds.add(r);
      }
    }
  };
  if (bp.build.prerequisites && "basisRefs" in bp.build.prerequisites) {
    markL2Refs(bp.build.prerequisites.basisRefs, L("先决条件", "Prerequisite", ctx));
  }
  if (bp.build.repeatability) {
    markL2Refs(bp.build.repeatability.basisRefs, L("可重复选取", "Repeatable", ctx));
  }
  for (const sv of bp.build.scaleValues || []) {
    const lbl = pickText(sv.label, ctx);
    markL2Refs(sv.basisRefs, `${L("成长值", "Scale", ctx)}${lbl ? `：${lbl}` : ""}`);
  }
  for (const ct of bp.commonTerms || []) {
    markL2Refs(ct.basisRefs, L("公共词条", "Common Rule", ctx));
  }
  for (const g of bp.build.grants || []) {
    const lbl = pickText(g.label, ctx).replace(/[:：]\s*$/, "");
    markL2Refs(g.basisRefs, `${L("授予", "Grant", ctx)}${lbl ? `：${lbl}` : ""}`);
  }
  for (const p of bp.pools || []) {
    const lbl = pickText(p.label, ctx).replace(/[:：]\s*$/, "");
    markL2Refs(p.basisRefs, `${L("资源", "Resource", ctx)}${lbl ? `：${lbl}` : ""}`);
  }
  for (const e of bp.effects || []) {
    const lbl = pickText(e.label, ctx).replace(/[:：]\s*$/, "");
    markL2Refs(e.basisRefs, `${L("效果", "Effect", ctx)}${lbl ? `：${lbl}` : ""}`);
  }
  for (const cg of bp.choiceGroups || []) {
    const lbl = pickText(cg.label, ctx).replace(/[:：]\s*$/, "");
    markL2Refs(cg.basisRefs, `${L("选项", "Choice", ctx)}${lbl ? `：${lbl}` : ""}`);
  }

  /** @type {Map<HTMLElement, Array<{spanId: string; bucket: SpanBucket}>>} */
  const byHostBlock = new Map();
  for (const [sid, bucket] of bySpan.entries()) {
    const spanEl = spanMap.get(sid);
    if (!spanEl) continue;

    const isUnmodeled = bucket.unmodeled.length > 0;
    const isPureNarrative =
      bucket.narrativeNotes.length > 0 &&
      !bucket.hasAnyRule &&
      !isUnmodeled;
    const tone = isUnmodeled ? "unmodeled" : isPureNarrative ? "narrative" : "modeled";
    spanEl.classList.add("is-mech-anchored");
    spanEl.dataset.mechTone = tone;

    // Lightweight hover tooltip for narrative & Layer-2-linked sentences (zero prose interruption)
    if (isPureNarrative) {
      spanEl.dataset.mechPrevTitle = spanEl.title || "";
      spanEl.title = `${L("背景说明：", "Flavor: ", ctx)}${bucket.narrativeNotes.join(" · ")}`;
    } else if (bucket.l2Tags.length && !bucket.acts.length && !bucket.hooks.length && !bucket.unmodeled.length) {
      spanEl.dataset.mechPrevTitle = spanEl.title || "";
      spanEl.title = `${L("对应上方结构：", "Mapped above: ", ctx)}${bucket.l2Tags.join(" · ")}`;
    }

    // Only spawn an inline drawer if this span has concrete inline Activity / Hook / Unmodeled cards
    if (!bucket.acts.length && !bucket.hooks.length && !bucket.unmodeled.length) continue;

    let host = spanEl;
    const tag = String(spanEl.tagName || "").toUpperCase();
    if (tag === "TR") {
      host = /** @type {HTMLElement} */ (spanEl.closest?.(".ve-rd__table-wrap") || spanEl.closest?.("table") || spanEl.parentElement || spanEl);
    } else if (tag === "TABLE") {
      host = /** @type {HTMLElement} */ (spanEl.closest?.(".ve-rd__table-wrap") || spanEl);
    } else if (tag !== "P" && tag !== "LI") {
      const cell = spanEl.closest?.("td, th");
      if (cell?.closest?.(".ve-rd__table")) {
        host = /** @type {HTMLElement} */ (cell.closest?.(".ve-rd__table-wrap") || cell.closest?.("table") || spanEl.parentElement || spanEl);
      } else {
        host = /** @type {HTMLElement} */ (spanEl.closest?.("p, li, table") || spanEl.parentElement || spanEl);
      }
    } else if (spanEl.closest?.("td, th")?.closest?.(".ve-rd__table")) {
      host = /** @type {HTMLElement} */ (spanEl.closest?.(".ve-rd__table-wrap") || spanEl.closest?.("table") || spanEl.parentElement || spanEl);
    }

    let arr = byHostBlock.get(host);
    if (!arr) {
      arr = [];
      byHostBlock.set(host, arr);
    }
    arr.push({spanId: sid, bucket});
  }

  for (const [host, entries] of byHostBlock.entries()) {
    const drawer = el("div", "uni-mech-clause-drawer");
    drawer.dataset.uniMech = "clause-drawer";
    const anyUnmodeled = entries.some(e => e.bucket.unmodeled.length > 0);
    drawer.dataset.tone = anyUnmodeled ? "unmodeled" : "modeled";

    /** @type {Set<string>} */
    const seenScopes = new Set();

    for (const {spanId, bucket} of entries) {
      const sc = clauseScopes[spanId] || clauseScopes[spanId.replace(/^span:/, "")];
      if (sc && (sc.phase || sc.referent || sc.guard || sc.choiceGroup)) {
        const scKey = JSON.stringify([sc.phase, sc.referent, sc.choiceGroup, sc.guard]);
        if (!seenScopes.has(scKey)) {
          seenScopes.add(scKey);
          const scBar = el("div", "uni-mech-scope-bar");
          if (sc.phase) scBar.append(el("span", "uni-mech-scope-pill", humanizeToken(sc.phase, null, ctx)));
          if (sc.referent) scBar.append(el("span", "uni-mech-scope-pill", humanizeToken(sc.referent, null, ctx)));
          if (sc.choiceGroup) {
            const cg = ctx.choicesById[sc.choiceGroup];
            const cgTxt = cg
              ? pickText(cg.label, ctx, humanizeToken(sc.choiceGroup, null, ctx))
              : humanizeToken(sc.choiceGroup, null, ctx);
            scBar.append(el("span", "uni-mech-scope-pill", cgTxt.replace(/[:：]\s*$/, "")));
          }
          if (sc.guard) scBar.append(el("span", "uni-mech-scope-pill", humanizeToken(String(sc.guard), null, ctx)));
          if (scBar.childElementCount) drawer.append(scBar);
        }
      }
      for (const act of bucket.acts) drawer.append(renderActivityCard(act, ctx));
      for (const hk of bucket.hooks) drawer.append(renderHookCard(hk, ctx));
      for (const unm of bucket.unmodeled) drawer.append(renderUnmodeledBox(unm, ctx));
    }

    const hostTag = String(host.tagName || "").toUpperCase();
    if (hostTag === "LI" || hostTag === "TD") {
      host.append(drawer);
    } else if (typeof host.after === "function") {
      host.after(drawer);
    } else if (host.parentElement) {
      host.parentElement.append(drawer);
    }
  }

  return matchedSpanIds;
}

/**
 * Cleanly remove all mounted structure layers & highlight bindings without altering prose, `chnote`, or `.zp-mark`.
 * @param {HTMLElement | null | undefined} root
 */
export function unmountCardMechanics(root) {
  if (!root) return;
  highlightControllers.get(root)?.abort();
  highlightControllers.delete(root);

  delete root.dataset.structureOpen;
  root.classList.remove("is-hide-narrative", "is-mech-focus-only");
  for (const node of [...root.querySelectorAll("[data-uni-mech]")]) {
    node.remove();
  }
  for (const sp of /** @type {NodeListOf<HTMLElement>} */ (root.querySelectorAll("[data-span-id].is-mech-anchored"))) {
    sp.classList.remove("is-mech-anchored", "is-mech-focus");
    delete sp.dataset.mechTone;
    if ("mechPrevTitle" in sp.dataset) {
      if (sp.dataset.mechPrevTitle) sp.title = sp.dataset.mechPrevTitle;
      else sp.removeAttribute("title");
      delete sp.dataset.mechPrevTitle;
    }
  }
  for (const f of /** @type {NodeListOf<HTMLElement>} */ (root.querySelectorAll(".is-mech-focus, .is-mech-flash"))) {
    f.classList.remove("is-mech-focus", "is-mech-flash");
  }
  for (const inl of /** @type {NodeListOf<HTMLElement>} */ (root.querySelectorAll("[data-inlined-entity-id]"))) {
    highlightControllers.get(inl)?.abort();
    highlightControllers.delete(inl);
    delete inl.dataset.structureOpen;
    inl.classList.remove("is-hide-narrative", "is-mech-focus-only");
  }
}

/**
 * Mount the 4-layer lossless Rule Blueprint structure projection IN-PLACE onto a rendered `renderEntityCard` table.
 * @param {HTMLTableElement | null | undefined} cardTable
 * @param {EntityRecord | null | undefined} entity
 * @param {MechanicsMountOptions} [opts]
 * @returns {boolean}
 */
export function mountCardMechanics(cardTable, entity, opts = {}) {
  if (!cardTable || !entity?.mechanics?.blueprint) return false;
  unmountCardMechanics(cardTable);

  const mech = entity.mechanics;
  const lang = opts.lang === "en" ? "en" : "zh";
  const isPrimaryTrack = opts.isPrimaryTrack ?? lang === (mech.blueprint.basis?.primaryTrack || "zh");
  const isScaledMonster = Boolean(opts.isScaledMonster);
  const ctx = createMechCtx(mech, lang, cardTable);

  cardTable.dataset.structureOpen = "1";

  const matchedSpanIds = isPrimaryTrack ? mountLayer3InlineDrawers(cardTable, mech, ctx) : new Set();

  const layer2El = buildLayer2Element(mech, ctx, {
    isPrimaryTrack,
    isScaledMonster,
    toggleTarget: cardTable,
    spanMatchedIds: matchedSpanIds,
  });

  const tbody = cardTable.querySelector("tbody") || cardTable;
  const rows = [...tbody.children].filter(n => String(n.tagName || "").toUpperCase() === "TR");
  const isPanelRow = (/** @type {Element} */ tr) => {
    if (tr.querySelector("th")) return true;
    return tr.classList?.contains("bk-card-props-tr") ?? false;
  };
  let insertBeforeRow = null;
  for (let i = 1; i < rows.length; i++) {
    if (!isPanelRow(rows[i])) {
      insertBeforeRow = rows[i];
      break;
    }
  }

  const l2Tr = document.createElement("tr");
  l2Tr.className = "uni-mech-l2-tr";
  l2Tr.dataset.uniMech = "layer2-row";
  delete layer2El.dataset.uniMech;
  const l2Td = document.createElement("td");
  l2Td.colSpan = 6;
  l2Td.append(layer2El);
  l2Tr.append(l2Td);

  if (insertBeforeRow && typeof insertBeforeRow.before === "function") {
    insertBeforeRow.before(l2Tr);
  } else {
    tbody.append(l2Tr);
  }

  annotateAttentionItems(cardTable);
  attachBidirectionalHighlight(cardTable);

  const spacingOn = opts.cjkSpacing ?? uniStore.getState().cjkSpacing;
  for (const mNode of cardTable.querySelectorAll("[data-uni-mech]")) {
    formatCjkSpacingInDom(mNode, spacingOn);
  }
  return true;
}

/**
 * Mount the lossless 4-layer Rule Blueprint structure IN-PLACE onto a class/subclass feature host on `classes.html`.
 * @param {HTMLElement | null | undefined} hostEl
 * @param {EntityRecord | null | undefined} featureEntity
 * @param {MechanicsMountOptions} [opts]
 * @returns {boolean}
 */
export function mountInlineFeatureMechanics(hostEl, featureEntity, opts = {}) {
  if (!hostEl || !featureEntity?.mechanics?.blueprint) return false;
  unmountCardMechanics(hostEl);

  const mech = featureEntity.mechanics;
  const lang = opts.lang === "en" ? "en" : "zh";
  const isPrimaryTrack = opts.isPrimaryTrack ?? lang === (mech.blueprint.basis?.primaryTrack || "zh");
  const ctx = createMechCtx(mech, lang, hostEl);

  hostEl.dataset.structureOpen = "1";
  const matchedSpanIds = isPrimaryTrack ? mountLayer3InlineDrawers(hostEl, mech, ctx) : new Set();
  const layer2El = buildLayer2Element(mech, ctx, {
    isPrimaryTrack,
    isScaledMonster: false,
    toggleTarget: hostEl,
    spanMatchedIds: matchedSpanIds,
  });

  const firstChild = /** @type {HTMLElement | undefined} */ (hostEl.children?.[0]);
  const isRunInLead =
    firstChild?.tagName === "P" && Boolean(firstChild.children?.[0]?.classList?.contains("ve-rd__h"));
  if (hostEl.dataset?.inlinedEntityId && firstChild && (/^H[1-6]$/.test(firstChild.tagName) || isRunInLead)) {
    firstChild.after(layer2El);
  } else {
    hostEl.prepend(layer2El);
  }

  annotateAttentionItems(hostEl);
  attachBidirectionalHighlight(hostEl);

  const spacingOn = opts.cjkSpacing ?? uniStore.getState().cjkSpacing;
  for (const mNode of hostEl.querySelectorAll("[data-uni-mech]")) {
    formatCjkSpacingInDom(mNode, spacingOn);
  }
  return true;
}

/**
 * Mount structured mechanics onto a top-level class/subclass feature host AND all nested `[data-inlined-entity-id]` sub-feature blocks.
 * @param {HTMLElement | null | undefined} hostEl
 * @param {EntityRecord | null | undefined} featureEntity
 * @param {(id: string) => EntityRecord | null | undefined} resolveEntityById
 * @param {MechanicsMountOptions} [opts]
 * @returns {boolean}
 */
export function mountFeatureTreeMechanics(hostEl, featureEntity, resolveEntityById, opts = {}) {
  if (!hostEl) return false;
  unmountCardMechanics(hostEl);

  const lang = opts.lang === "en" ? "en" : "zh";
  const allowPrimary = opts.isPrimaryTrack !== false;
  let mountedAny = false;

  if (hasEntityMechanics(featureEntity) && featureEntity?.mechanics?.blueprint) {
    const primaryTrack = featureEntity.mechanics.blueprint.basis?.primaryTrack || "zh";
    if (
      mountInlineFeatureMechanics(hostEl, featureEntity, {
        ...opts,
        lang,
        isPrimaryTrack: allowPrimary && lang === primaryTrack,
      })
    ) {
      mountedAny = true;
    }
  }

  for (const inlEl of /** @type {NodeListOf<HTMLElement>} */ (hostEl.querySelectorAll("[data-inlined-entity-id]"))) {
    const childId = inlEl.dataset?.inlinedEntityId;
    if (!childId) continue;
    const childEntity = resolveEntityById(childId);
    if (!hasEntityMechanics(childEntity) || !childEntity?.mechanics?.blueprint) continue;
    const childPrimary = childEntity.mechanics.blueprint.basis?.primaryTrack || "zh";
    if (
      mountInlineFeatureMechanics(inlEl, childEntity, {
        ...opts,
        lang,
        isPrimaryTrack: allowPrimary && lang === childPrimary,
      })
    ) {
      mountedAny = true;
    }
  }

  return mountedAny;
}

export const unmountInlineFeatureMechanics = unmountCardMechanics;

/**
 * The structure panels mounted under `root`, as boxes that can fold (a table row itself cannot).
 * @param {HTMLElement} root
 * @returns {HTMLElement[]}
 */
export function mechanicsPanels(root) {
  return /** @type {HTMLElement[]} */ ([...root.querySelectorAll("[data-uni-mech]")]).flatMap(node => {
    if (node.parentElement?.closest("[data-uni-mech]")) return [];
    if (node.tagName !== "TR") return [node];
    const box = /** @type {HTMLElement | null} */ (node.querySelector(".uni-mech-layer2"));
    return box ? [box] : [];
  });
}
