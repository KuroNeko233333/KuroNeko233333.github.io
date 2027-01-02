// @ts-check
// Exhaustive Node Card Renderers for Rule Blueprint v2.2 (`5etools-uni`).
// Uses compile-time `VariantHandlers` + `assertExhausted(rest)` + `noUnusedLocals` across all:
// 37 Grants, 43 Modifiers, 36 Ops, Activities, Effects (incl. periodicTrigger.ops & objectStats),
// Hooks, Pools (incl. modifiesPool, conditionalMax, minRoll), ChoiceGroups, ScaleValues,
// CommonTerms, Repeatability & Unmodeled clauses.

import {el} from "./kit/uni-dom.js?v=2e41ee97c5a0";
import {parseFragmentUri} from "./uni-routes.js?v=2e41ee97c5a0";
import {
  ABILITY_LABELS,
  ACTIVATION_LABELS,
  BRANCH_LABELS,
  CARRIER_LABELS,
  CJK_RE,
  DAMAGE_LABELS,
  EQUIP_MODE_LABELS,
  GRANT_LABELS,
  HOOK_EVENT_LABELS,
  INTERVENTION_LABELS,
  L,
  MACRO_TERM_SPECS,
  MASTERY_NAME_LABELS,
  MASTERY_SUMMARIES,
  MODIFIER_LABELS,
  OP_LABELS,
  PROPERTY_CODE_MAP,
  PROPERTY_LABELS,
  RESET_LABELS,
  RESTRICTION_LABELS,
  SHAPE_LABELS,
  TARGET_LABELS,
  UNMODELED_CATEGORY_LABELS,
  UNIT_LABELS,
  assertExhausted,
  createPartList,
  formatConditionNode,
  formatCurrencyMap,
  formatDexCapOverride,
  formatDistanceBound,
  formatFrequency,
  formatIntRange,
  formatMovementExtraCost,
  formatSenseBlockedBy,
  formatSpeedMap,
  formatWeaponPropertyItem,
  humanizeFormula,
  humanizeToken,
  joinRefLinks,
  joinTokens,
  omitFields,
  pickText,
  renderChoiceRefTag,
  renderClosedValue,
  renderConsumptionList,
  renderEffectRef,
  renderEndCondition,
  renderFidelityBadge,
  renderFilterOrCondition,
  renderFormula,
  renderGate,
  renderGuardBadge,
  renderHookFilter,
  renderLifecycleDuration,
  renderModifySpellMutations,
  renderObjectStats,
  renderRefLink,
  renderRollCondition,
  renderScalingSpec,
  renderTargeting,
} from "./uni-mechanics-format.js?v=2e41ee97c5a0";

/** @typedef {import("./uni-mechanics-format.js?v=2e41ee97c5a0").MechCtx} MechCtx */
/** @typedef {import("../types/mechanics.js").ActionCostDetailNode} ActionCostDetailNode */
/** @typedef {import("../types/mechanics.js").ActionReplacementNode} ActionReplacementNode */
/** @typedef {import("../types/mechanics.js").ActionReplacementOptionNode} ActionReplacementOptionNode */
/** @typedef {import("../types/mechanics.js").ActivationNode} ActivationNode */
/** @typedef {import("../types/mechanics.js").ActivityNode} ActivityNode */
/** @typedef {import("../types/mechanics.js").ChoiceGroupNode} ChoiceGroupNode */
/** @typedef {import("../types/mechanics.js").ChoiceOptionNode} ChoiceOptionNode */
/** @typedef {import("../types/mechanics.js").CommonTermRef} CommonTermRef */
/** @typedef {import("../types/mechanics.js").EffectNode} EffectNode */
/** @typedef {import("../types/mechanics.js").EquipmentItemGrantNode} EquipmentItemGrantNode */
/** @typedef {import("../types/mechanics.js").FeatConfigNode} FeatConfigNode */
/** @typedef {import("../types/mechanics.js").GrantNode} GrantNode */
/** @typedef {import("../types/mechanics.js").HookNode} HookNode */
/** @typedef {import("../types/mechanics.js").LifecycleNode} LifecycleNode */
/** @typedef {import("../types/mechanics.js").MechanicsFidelityLevel} MechanicsFidelityLevel */
/** @typedef {import("../types/mechanics.js").ModifierNode} ModifierNode */
/** @typedef {import("../types/mechanics.js").OpNode} OpNode */
/** @typedef {import("../types/mechanics.js").PeriodicTriggerNode} PeriodicTriggerNode */
/** @typedef {import("../types/mechanics.js").PoolConditionalMaxNode} PoolConditionalMaxNode */
/** @typedef {import("../types/mechanics.js").PoolModifiesNode} PoolModifiesNode */
/** @typedef {import("../types/mechanics.js").PoolNode} PoolNode */
/** @typedef {import("../types/mechanics.js").PoolRecoveryNode} PoolRecoveryNode */
/** @typedef {import("../types/mechanics.js").RepeatSaveNode} RepeatSaveNode */
/** @typedef {import("../types/mechanics.js").RepeatabilityNode} RepeatabilityNode */
/** @typedef {import("../types/mechanics.js").RollTableRowNode} RollTableRowNode */
/** @typedef {import("../types/mechanics.js").RollingExtensionNode} RollingExtensionNode */
/** @typedef {import("../types/mechanics.js").ScaleProgressionStepNode} ScaleProgressionStepNode */
/** @typedef {import("../types/mechanics.js").ScaleValueNode} ScaleValueNode */
/** @typedef {import("../types/mechanics.js").StackingNode} StackingNode */
/** @typedef {import("../types/mechanics.js").UnmodeledItemNode} UnmodeledItemNode */

/**
 * Attach `data-mech-refs` (and optional `data-fidelity`) for bidirectional highlight & focus filtering.
 * @param {HTMLElement} node
 * @param {string[] | null | undefined} refs
 * @param {MechanicsFidelityLevel | null | undefined} [fidelity]
 */
function tagNodeMeta(node, refs, fidelity) {
  if (refs?.length) {
    node.dataset.mechRefs = [...new Set(refs.filter(Boolean))].join(" ");
  }
  if (fidelity) {
    node.dataset.fidelity = fidelity;
  }
}

/**
 * @param {string} val
 * @param {boolean} signedBonus
 * @param {boolean} signedPenalty
 * @returns {string}
 */
function withSign(val, signedBonus, signedPenalty) {
  const s = val.trim();
  if (!s || /^[+-]/.test(s)) return s;
  if (signedBonus) return `+${s}`;
  if (signedPenalty) return `-${s}`;
  return s;
}

// ---------------------------------------------------------------------------
// Layer 2 Build / Choice / Scale / Pool / CommonTerm Renderers
// ---------------------------------------------------------------------------

/**
 * @param {RepeatabilityNode} rep
 * @param {MechCtx} ctx
 * @returns {HTMLElement | null}
 */
export function renderRepeatabilityRow(rep, ctx) {
  const {repeatable, distinctChoiceGroup, allowDuplicateChoices, label, basisRefs, ...rest} = rep;
  assertExhausted(rest);
  if (!repeatable) {
    omitFields(distinctChoiceGroup, allowDuplicateChoices, label, basisRefs);
    return null;
  }
  const row = el("div", "uni-mech-row");
  tagNodeMeta(row, basisRefs);
  row.append(el("span", "uni-mech-badge uni-mech-badge--prereq", L("可重复选取", "Repeatable", ctx)));
  const body = el("div", "uni-mech-row__body");
  const list = createPartList(ctx);
  const rLbl = pickText(label, ctx);
  if (rLbl) list.push(rLbl);
  if (distinctChoiceGroup) {
    const cg = ctx.choicesById[distinctChoiceGroup];
    const cgLbl = (cg ? pickText(cg.label, ctx, humanizeToken(distinctChoiceGroup, null, ctx)) : humanizeToken(distinctChoiceGroup, null, ctx)).replace(/[:：]\s*$/, "");
    list.push(L(`每次须选不同「${cgLbl}」`, `Distinct choice: ${cgLbl}`, ctx));
  }
  list.bool(allowDuplicateChoices, "允许重复同项", "Duplicates allowed");
  body.append(list.length ? list.toFragment() : L("可重复选取", "Repeatable", ctx));
  row.append(body);
  return row;
}

/**
 * @param {ChoiceOptionNode} opt
 * @param {MechCtx} ctx
 * @returns {HTMLElement}
 */
function renderChoiceOption(opt, ctx) {
  const {id, label, entityId, value, ...rest} = opt;
  assertExhausted(rest);
  const span = el("span", "uni-mech-choice-opt");
  const rawLbl = pickText(label, ctx, "");
  const cleanLbl = rawLbl && rawLbl !== id ? rawLbl : humanizeToken(id, null, ctx);
  if (entityId) {
    span.append(renderRefLink(entityId, ctx, cleanLbl));
  } else {
    span.append(cleanLbl || id);
  }
  if (value != null) {
    const vNode =
      typeof value === "object" && "unit" in value
        ? renderLifecycleDuration(value, ctx)
        : renderClosedValue(value, ctx);
    const vTxt = (vNode.textContent || "").trim();
    if (vTxt && vTxt !== cleanLbl) {
      span.append(" (", vNode, ")");
    }
  }
  return span;
}

/**
 * Exhaustive `ChoiceGroupNode` renderer (consumes all 15 fields, handles `{min, max}` pick without `[object Object]`).
 * @param {ChoiceGroupNode} cg
 * @param {MechCtx} ctx
 * @returns {HTMLElement}
 */
export function renderChoiceGroupRow(cg, ctx) {
  const {
    id,
    mode,
    pick,
    label,
    options,
    optionSource,
    repeatable,
    mustBeDistinctPerTake,
    distinct,
    optional,
    reselectableOn,
    filter,
    recommendedIds,
    extendsEntityId,
    basisRefs,
    ...rest
  } = cg;
  assertExhausted(rest);

  const row = el("div", "uni-mech-row");
  tagNodeMeta(row, basisRefs);
  row.append(el("span", "uni-mech-badge uni-mech-badge--choice", L("可选项", "Choice", ctx)));
  const body = el("div", "uni-mech-row__body");

  const cgLbl = pickText(label, ctx, humanizeToken(id, null, ctx)).replace(/[:：]\s*$/, "");
  const head = el("div", "uni-mech-inline-head");
  if (cgLbl) head.append(el("strong", "uni-mech-title", cgLbl));

  const metaBits = [humanizeToken(mode, null, ctx)];
  if (pick != null) {
    const pTxt =
      typeof pick === "object"
        ? formatIntRange(pick, ctx)
        : typeof pick === "string" && pick.includes("@")
        ? humanizeFormula(pick, ctx)
        : String(pick);
    if (pTxt) metaBits.push(L(`选 ${pTxt} 项`, `Pick ${pTxt}`, ctx));
  }
  if (optional) metaBits.push(L("可选", "Optional", ctx));
  if (distinct) metaBits.push(L("不可重复", "Distinct", ctx));
  if (repeatable) metaBits.push(L("可重复选", "Repeatable", ctx));
  if (mustBeDistinctPerTake) metaBits.push(L("每次须不同", "Distinct per take", ctx));
  if (reselectableOn) {
    const rs = Array.isArray(reselectableOn)
      ? joinTokens(reselectableOn, RESET_LABELS, ctx)
      : humanizeToken(reselectableOn, RESET_LABELS, ctx);
    metaBits.push(L(`重选：${rs}`, `Reselect: ${rs}`, ctx));
  }
  const metaStr = metaBits.filter(Boolean).join(" · ");
  if (metaStr) head.append(" ", el("span", "uni-mech-tag", metaStr));
  body.append(head);

  if (options?.length) {
    const optList = el("div", "uni-mech-choice-opts");
    options.forEach((o, i) => {
      if (i) optList.append(" · ");
      optList.append(renderChoiceOption(o, ctx));
    });
    body.append(optList);
  }

  const sub = createPartList(ctx);
  if (optionSource) {
    sub.kv(
      "选项池",
      "Pool",
      ctx.resolvedRefs[optionSource] ? renderRefLink(optionSource, ctx) : humanizeToken(optionSource, null, ctx)
    );
  }
  if (extendsEntityId) sub.kv("扩展自", "Extends", renderRefLink(extendsEntityId, ctx));
  if (recommendedIds?.length) sub.kv("推荐", "Recommended", joinRefLinks(recommendedIds, ctx));
  if (filter) sub.kv("筛选", "Filter", renderClosedValue(filter, ctx));
  if (sub.length) {
    const qWrap = el("div", "uni-mech-choice-query");
    qWrap.append(sub.toFragment());
    body.append(qWrap);
  }

  row.append(body);
  return row;
}

/**
 * Exhaustive `ScaleValueNode` renderer (handles both Record and `ScaleProgressionStepNode[]`).
 * @param {ScaleValueNode} sv
 * @param {MechCtx} ctx
 * @returns {HTMLElement}
 */
export function renderScaleValueRow(sv, ctx) {
  const {id, label, progression, basisRefs, ...rest} = sv;
  assertExhausted(rest);

  const row = el("div", "uni-mech-row");
  tagNodeMeta(row, basisRefs);
  row.append(el("span", "uni-mech-badge uni-mech-badge--scale", L("成长值", "Scale", ctx)));
  const body = el("div", "uni-mech-row__body");
  const svLbl = pickText(label, ctx, humanizeToken(id, null, ctx));
  if (svLbl) body.append(el("strong", "uni-mech-title", svLbl), " ");
  if (progression) {
    let progText = "";
    if (Array.isArray(progression)) {
      progText = progression
        .map(step => {
          const {level, value, ...sRest} = /** @type {ScaleProgressionStepNode} */ (step);
          assertExhausted(sRest);
          return `Lv${level}: ${humanizeFormula(value, ctx)}`;
        })
        .join(" / ");
    } else {
      progText = Object.entries(progression)
        .map(([lv, v]) => {
          const vTxt =
            v == null
              ? "—"
              : Array.isArray(v)
              ? v.join("/")
              : typeof v === "object"
              ? Object.entries(v).map(([k, n]) => `${k}:${n}`).join(",")
              : typeof v === "boolean"
              ? L(v ? "是" : "否", v ? "Yes" : "No", ctx)
              : humanizeFormula(v, ctx);
          return `Lv${lv}: ${vTxt}`;
        })
        .join(" / ");
    }
    if (progText) body.append(el("code", "uni-mech-formula", progText));
  }
  row.append(body);
  return row;
}

/**
 * Exhaustive `PoolRecoveryNode` formatter (now renders `minRoll`, e.g., Recharge 5–6!).
 * @param {PoolRecoveryNode} r
 * @param {MechCtx} ctx
 * @returns {string}
 */
function formatPoolRecovery(r, ctx) {
  const {period, amount, minRoll, ...rest} = r;
  assertExhausted(rest);
  const per = humanizeToken(period, RESET_LABELS, ctx);
  const roll = minRoll != null ? (minRoll >= 6 ? " 6" : ` ${minRoll}–6`) : "";
  const amt =
    amount != null && amount !== "all" && amount !== "none"
      ? ` (+${humanizeFormula(amount, ctx)})`
      : "";
  return `${per}${roll}${amt}`;
}

/**
 * Exhaustive `PoolModifiesNode` renderer.
 * @param {PoolModifiesNode} mp
 * @param {MechCtx} ctx
 * @returns {DocumentFragment}
 */
function renderPoolModifies(mp, ctx) {
  const {targetEntityId, poolId, mode, value, delta, dieSize, ...rest} = mp;
  assertExhausted(rest);
  const list = createPartList(ctx);
  const f = document.createDocumentFragment();
  f.append(L("修改资源池：", "Modifies pool: ", ctx), renderRefLink(targetEntityId, ctx));
  if (poolId) f.append(` · ${humanizeToken(poolId, null, ctx)}`);
  list.push(f);
  list.push(humanizeToken(mode, null, ctx));
  if (value != null) list.push(`= ${humanizeFormula(value, ctx)}`);
  if (delta != null) list.push(`${Number(delta) >= 0 && !String(delta).startsWith("+") ? "+" : ""}${humanizeFormula(delta, ctx)}`);
  if (dieSize != null) list.kv("骰面", "Die", renderFormula(dieSize, ctx));
  return list.toFragment();
}

/**
 * Exhaustive `PoolNode` renderer (consumes all 14 fields).
 * @param {PoolNode} pool
 * @param {MechCtx} ctx
 * @returns {HTMLElement}
 */
export function renderPoolRow(pool, ctx) {
  const {
    id,
    label,
    max,
    recovery,
    modifiesPool,
    choiceRef,
    optionId,
    guard,
    dieSize,
    turnScope,
    batchSize,
    stackableBatches,
    conditionalMax,
    basisRefs,
    ...rest
  } = pool;
  assertExhausted(rest);

  const row = el("div", "uni-mech-row");
  tagNodeMeta(row, basisRefs);
  row.append(el("span", "uni-mech-badge uni-mech-badge--pool", L("资源", "Resource", ctx)));
  const body = el("div", "uni-mech-row__body");

  const pLbl = pickText(label, ctx, humanizeToken(id, null, ctx));
  if (pLbl) body.append(el("strong", "uni-mech-title", pLbl), " ");

  const list = createPartList(ctx);
  if (max != null) list.kv("上限", "Max", renderFormula(max, ctx));
  if (dieSize != null) list.kv("骰面", "Die", renderFormula(dieSize, ctx));
  if (recovery?.length) {
    list.push(el("span", "uni-mech-tag", recovery.map(r => formatPoolRecovery(r, ctx)).join(" / ")));
  }
  if (modifiesPool) list.push(renderPoolModifies(modifiesPool, ctx));
  if (conditionalMax?.length) {
    const cmTxts = conditionalMax.map(cm => {
      const {guard: cmGuard, max: cmMax, ...cmRest} = /** @type {PoolConditionalMaxNode} */ (cm);
      assertExhausted(cmRest);
      return `${formatConditionNode(cmGuard, ctx)} → ${humanizeFormula(cmMax, ctx)}`;
    });
    list.kv("条件上限", "Cond. Max", cmTxts.join("；"));
  }
  if (turnScope) list.kv("周期范围", "Scope", humanizeToken(turnScope, RESET_LABELS, ctx));
  if (batchSize != null) list.kv("批次", "Batch", humanizeFormula(batchSize, ctx));
  list.bool(stackableBatches, "批次可叠加", "Stackable batches");
  list.push(renderGuardBadge(guard, ctx));
  list.push(renderChoiceRefTag(choiceRef, optionId, ctx));
  body.append(list.toFragment());
  row.append(body);
  return row;
}

/**
 * Exhaustive `CommonTermRef` (`ExtTermRef | MacroTemplateRef`) renderer.
 * @param {CommonTermRef} term
 * @param {MechCtx} ctx
 * @returns {HTMLElement}
 */
export function renderCommonTermRow(term, ctx) {
  const row = el("div", "uni-mech-row");
  const body = el("div", "uni-mech-row__body");
  if (term.kind === "ext") {
    const {kind, uri, editionOverride, basisRefs, ...rest} = term;
    assertExhausted(rest);
    omitFields(kind);
    tagNodeMeta(row, basisRefs);
    row.append(el("span", "uni-mech-badge uni-mech-badge--grant", L("公共词条", "Common Rule", ctx)));
    const parsed = parseFragmentUri(uri);
    if (parsed && parsed.kind === "ext") {
      const parts = parsed.targetId.split(":");
      if (parts[0] === "item-mastery" && parts[2]) {
        const slug = parts[2].toLowerCase();
        const mHit = MASTERY_NAME_LABELS[slug];
        const mSum = MASTERY_SUMMARIES[slug];
        body.append(el("strong", "uni-mech-title", mHit ? (ctx.lang === "en" ? mHit[1] : mHit[0]) : slug));
        if (mSum) body.append(" — ", ctx.lang === "en" ? mSum[1] : mSum[0]);
      } else if (parts[0] === "item-property" && parts[2]) {
        const canon = PROPERTY_CODE_MAP[parts[2].toLowerCase()] || parts[2].toLowerCase();
        const pHit = PROPERTY_LABELS[canon];
        body.append(el("strong", "uni-mech-title", pHit ? (ctx.lang === "en" ? pHit[1] : pHit[0]) : canon));
      } else {
        body.append(renderRefLink(parsed.targetId, ctx));
      }
    } else {
      body.append(document.createTextNode(uri));
    }
    if (editionOverride) {
      body.append(" ", el("span", "uni-mech-tag", editionOverride === "2014" ? "5e (2014)" : "5.5e (2024)"));
    }
  } else {
    const {kind, templateId, equipMode, editionOverride, basisRefs, ...rest} = term;
    assertExhausted(rest);
    omitFields(kind);
    tagNodeMeta(row, basisRefs);
    const effEd = editionOverride || ctx.blueprintEdition || "2024";
    row.append(el("span", "uni-mech-badge uni-mech-badge--prereq", L("规则模板", "Template", ctx)));
    const spec = MACRO_TERM_SPECS[templateId];
    if (spec) {
      body.append(el("strong", "uni-mech-title", ctx.lang === "en" ? spec.title[1] : spec.title[0]));
      if (equipMode && EQUIP_MODE_LABELS[equipMode]) {
        body.append(" ", el("span", "uni-mech-tag", ctx.lang === "en" ? EQUIP_MODE_LABELS[equipMode][1] : EQUIP_MODE_LABELS[equipMode][0]));
      }
      const sum = effEd === "2014" ? spec.summary2014 : spec.summary2024;
      body.append(" — ", ctx.lang === "en" ? sum[1] : sum[0]);
    } else {
      body.append(humanizeToken(templateId, null, ctx));
    }
    if (editionOverride) {
      body.append(" ", el("span", "uni-mech-tag", editionOverride === "2014" ? "5e (2014)" : "5.5e (2024)"));
    }
  }
  row.append(body);
  return row;
}

// ---------------------------------------------------------------------------
// Exhaustive `GrantNode` Renderer (All 37 Variants)
// ---------------------------------------------------------------------------

/**
 * @param {EquipmentItemGrantNode} item
 * @param {MechCtx} ctx
 * @returns {DocumentFragment}
 */
function renderEquipmentItem(item, ctx) {
  const {entityId, quantity, variant, label, matchesChoiceGroup, chooseAnyFromGroup, choiceFrom, special, ...rest} = item;
  assertExhausted(rest);
  const frag = document.createDocumentFragment();
  const itemLbl = pickText(label, ctx);
  if (entityId) {
    const refNode = renderRefLink(entityId, ctx, itemLbl);
    if (ctx.lang === "zh" && itemLbl && itemLbl.length > (refNode.textContent || "").length) {
      if (refNode instanceof Element && refNode.tagName === "A") {
        refNode.textContent = itemLbl;
        frag.append(refNode);
      } else {
        frag.append(itemLbl);
      }
    } else {
      frag.append(refNode);
      if (variant && !(ctx.lang === "en" && CJK_RE.test(variant))) {
        frag.append(` (${humanizeToken(variant, null, ctx)})`);
      }
    }
  } else if (itemLbl) {
    frag.append(itemLbl);
  }
  if (special) {
    const spTxt = pickText(special, ctx);
    if (spTxt) frag.append(frag.childNodes.length ? ` (${spTxt})` : spTxt);
  }
  if (choiceFrom?.length) {
    const cf = joinRefLinks(choiceFrom, ctx);
    if (cf) frag.append(frag.childNodes.length ? " · " : "", L("任选：", "Choose: ", ctx), cf);
  }
  if (matchesChoiceGroup) frag.append(" ", renderChoiceRefTag(matchesChoiceGroup, null, ctx) || "");
  if (chooseAnyFromGroup) frag.append(L("（组内任选）", " (any from group)", ctx));
  if (quantity != null && quantity !== 1) frag.append(` ×${humanizeFormula(quantity, ctx)}`);
  return frag;
}

/** @type {import("../types/mechanics.js").VariantHandlers<GrantNode, "kind", (ctx: MechCtx) => ReturnType<typeof createPartList>>} */
const GRANT_BODY_RENDERERS = {
  proficiency: g => ctx => {
    const {id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind, category, values, entityIds, chooseFrom, count, distinct, allSkills, abilityFilter, fromChoice, bonus, ...rest} = g;
    assertExhausted(rest);
    omitFields(id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind);
    const list = createPartList(ctx);
    if (category) list.push(humanizeToken(category, null, ctx));
    if (allSkills) list.push(L("全部技能", "All Skills", ctx));
    if (entityIds?.length) list.push(joinRefLinks(entityIds, ctx));
    if (values?.length) list.push(joinTokens(values, null, ctx));
    if (chooseFrom) {
      list.kv("可选", "From", Array.isArray(chooseFrom) ? joinTokens(chooseFrom, null, ctx) : humanizeToken(chooseFrom, null, ctx));
    }
    if (count != null) list.push(L(`任选 ${humanizeFormula(count, ctx)} 项`, `Choose ${humanizeFormula(count, ctx)}`, ctx));
    if (abilityFilter) list.kv("限定属性", "Ability", humanizeToken(abilityFilter, ABILITY_LABELS, ctx));
    if (fromChoice) list.push(renderChoiceRefTag(fromChoice, null, ctx));
    if (bonus != null) {
      list.kv("加值", "Bonus", typeof bonus === "object" ? renderClosedValue(bonus, ctx) : renderFormula(bonus, ctx));
    }
    list.bool(distinct, "不可重复", "Distinct");
    return list;
  },
  expertise: g => ctx => {
    const {id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind, category, values, count, requireProficiency, requireLacksExpertise, fromChoice, multiplier, ...rest} = g;
    assertExhausted(rest);
    omitFields(id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind);
    const list = createPartList(ctx);
    if (category) list.push(humanizeToken(category, null, ctx));
    if (values?.length) list.push(joinTokens(values, null, ctx));
    if (count != null) list.push(L(`任选 ${humanizeFormula(count, ctx)} 项`, `Choose ${humanizeFormula(count, ctx)}`, ctx));
    if (fromChoice) list.push(renderChoiceRefTag(fromChoice, null, ctx));
    if (multiplier != null) list.push(`×${multiplier}`);
    list.bool(requireProficiency, "须已熟练", "Requires proficiency");
    list.bool(requireLacksExpertise, "须尚未专精", "Must lack expertise");
    return list;
  },
  ability_score_bonus: g => ctx => {
    const {id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind, abilities, amount, weights, maxCap, chooseFrom, count, distinct, ...rest} = g;
    assertExhausted(rest);
    omitFields(id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind);
    const list = createPartList(ctx);
    if (abilities?.length) list.push(joinTokens(abilities, ABILITY_LABELS, ctx));
    if (chooseFrom?.length) list.kv("可选", "From", joinTokens(chooseFrom, ABILITY_LABELS, ctx));
    if (count != null) list.push(L(`选 ${count} 项`, `Choose ${count}`, ctx));
    if (weights?.length) list.push(weights.map(w => `+${w}`).join(" / "));
    else if (amount != null) list.push(`+${amount}`);
    if (maxCap != null) list.push(L(`上限 ${maxCap}`, `Max ${maxCap}`, ctx));
    list.bool(distinct, "不可重复", "Distinct");
    return list;
  },
  ability_score_cap: g => ctx => {
    const {id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind, abilities, maxCap, ...rest} = g;
    assertExhausted(rest);
    omitFields(id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind);
    const list = createPartList(ctx);
    if (abilities?.length) list.push(joinTokens(abilities, ABILITY_LABELS, ctx));
    list.push(L(`上限 ${maxCap}`, `Max ${maxCap}`, ctx));
    return list;
  },
  ability_score_set: g => ctx => {
    const {id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind, abilities, value, formula, mode, ...rest} = g;
    assertExhausted(rest);
    omitFields(id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind);
    const list = createPartList(ctx);
    if (abilities?.length) list.push(joinTokens(abilities, ABILITY_LABELS, ctx));
    const v = formula != null ? renderFormula(formula, ctx) : value != null ? String(value) : null;
    if (v) {
      const f = document.createDocumentFragment();
      f.append("= ", v);
      list.push(f);
    }
    if (mode) list.push(humanizeToken(mode, null, ctx));
    return list;
  },
  spell_grant: g => ctx => {
    const {
      id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind,
      spellIds, recommendedSpellIds, spellList, spellLevel, schools, count, acquisition,
      castingAbility, castingAbilityFromChoice, atWill, ritualOnly, withoutSpellSlot,
      canCastWithSpellSlots, freeCastPool, noMaterialComponents, selfOnly, alwaysPrepared,
      countsAsClassSpell, saveDc, attackBonus, casterLevel, slotsByLevel, spellOverrides,
      requiredTags, excludeAlreadyPrepared, growsWithProficiencyBonus, frequency,
      ...rest
    } = g;
    assertExhausted(rest);
    omitFields(id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind);
    const list = createPartList(ctx);
    if (spellIds?.length) list.push(joinRefLinks(spellIds, ctx));
    if (spellList) list.kv("法术表", "List", Array.isArray(spellList) ? joinTokens(spellList, null, ctx) : humanizeToken(spellList, null, ctx));
    if (spellLevel != null) list.push(spellLevel === 0 ? L("戏法", "Cantrip", ctx) : L(`${spellLevel} 环`, `Lv ${spellLevel}`, ctx));
    if (schools?.length) list.kv("学派", "Schools", joinTokens(schools, null, ctx));
    if (count != null) list.push(L(`数量 ${humanizeFormula(count, ctx)}`, `Count ${humanizeFormula(count, ctx)}`, ctx));
    if (acquisition) list.push(humanizeToken(acquisition, null, ctx));
    if (castingAbility) list.kv("施法属性", "Ability", humanizeToken(castingAbility, ABILITY_LABELS, ctx));
    if (castingAbilityFromChoice) list.push(renderChoiceRefTag(castingAbilityFromChoice, null, ctx));
    if (saveDc != null) list.kv("豁免 DC", "DC", renderFormula(saveDc, ctx));
    if (attackBonus != null) list.kv("攻击加值", "Atk", renderFormula(attackBonus, ctx));
    if (casterLevel != null) list.kv("施法者等级", "Caster Lv", humanizeFormula(casterLevel, ctx));
    list.bool(alwaysPrepared, "常驻准备", "Always Prepared");
    list.bool(atWill, "随意施放", "At Will");
    list.bool(ritualOnly, "仅仪式", "Ritual Only");
    list.bool(withoutSpellSlot, "免法术位", "No Slot");
    list.bool(canCastWithSpellSlots, "亦可用法术位施放", "Castable with slots");
    list.bool(noMaterialComponents, "免材料成分", "No M");
    list.bool(selfOnly, "仅限自身", "Self Only");
    list.bool(excludeAlreadyPrepared, "不含已准备", "Excl. prepared");
    list.bool(growsWithProficiencyBonus, "随熟练加值成长", "Scales with PB");
    if (freeCastPool) {
      const p = ctx.poolsById[freeCastPool];
      list.kv("免费次数池", "Free Pool", p ? pickText(p.label, ctx, freeCastPool) : humanizeToken(freeCastPool, null, ctx));
    }
    if (frequency) list.push(formatFrequency(frequency, ctx));
    if (countsAsClassSpell) list.kv("视为职业法术", "Counts as", humanizeToken(countsAsClassSpell, null, ctx));
    if (recommendedSpellIds?.length) list.kv("推荐", "Recommended", joinRefLinks(recommendedSpellIds, ctx));
    if (requiredTags?.length) list.kv("限定标签", "Tags", joinTokens(requiredTags, null, ctx));
    if (slotsByLevel) list.kv("法术位表", "Slots", renderClosedValue(slotsByLevel, ctx));
    if (spellOverrides) list.kv("施法覆写", "Overrides", renderClosedValue(spellOverrides, ctx));
    return list;
  },
  feat_grant: g => ctx => {
    const {id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind, featIds, featCategory, count, recommendedFeatId, featConfig, ...rest} = g;
    assertExhausted(rest);
    omitFields(id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind);
    const list = createPartList(ctx);
    if (featIds?.length) list.push(joinRefLinks(featIds, ctx));
    if (featCategory) list.push(humanizeToken(featCategory, null, ctx));
    if (count != null) list.push(L(`选 ${count} 项`, `Choose ${count}`, ctx));
    if (recommendedFeatId) list.kv("推荐", "Recommended", renderRefLink(recommendedFeatId, ctx));
    if (featConfig) {
      const {spellList, choiceRef: fcChoice, ...fcRest} = /** @type {FeatConfigNode} */ (featConfig);
      assertExhausted(fcRest);
      if (spellList) list.kv("法术表", "Spell List", humanizeToken(spellList, null, ctx));
      if (fcChoice) list.push(renderChoiceRefTag(fcChoice, null, ctx));
    }
    return list;
  },
  option_grant: g => ctx => {
    const {id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind, entityIds, extendsSpellId, ...rest} = g;
    assertExhausted(rest);
    omitFields(id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind);
    const list = createPartList(ctx);
    if (entityIds?.length) list.push(joinRefLinks(entityIds, ctx));
    if (extendsSpellId) list.kv("扩展法术", "Extends Spell", renderRefLink(extendsSpellId, ctx));
    return list;
  },
  speed_grant: g => ctx => {
    const {id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind, movementType, speedFt, formula, speeds, mode, ...rest} = g;
    assertExhausted(rest);
    omitFields(id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind);
    const list = createPartList(ctx);
    if (movementType) list.push(humanizeToken(movementType, null, ctx));
    if (speedFt != null) list.push(`${speedFt} ${L("尺", "ft.", ctx)}`);
    if (formula != null) list.push(renderFormula(formula, ctx));
    if (speeds) list.push(Array.isArray(speeds) ? joinTokens(speeds, null, ctx) : formatSpeedMap(speeds, ctx));
    if (mode) list.push(humanizeToken(mode, null, ctx));
    return list;
  },
  speed_bonus: g => ctx => {
    const {id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind, movementTypes, bonusFt, formula, ...rest} = g;
    assertExhausted(rest);
    omitFields(id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind);
    const list = createPartList(ctx);
    if (movementTypes?.length) list.push(joinTokens(movementTypes, null, ctx));
    const v = formula ?? bonusFt;
    if (v != null) list.push(`${withSign(humanizeFormula(v, ctx), true, false)} ${L("尺", "ft.", ctx)}`);
    return list;
  },
  sense_grant: g => ctx => {
    const {id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind, sense, rangeFt, mode, seesThroughMagicalDarkness, seesNormallyInDimLight, seesNormallyInDarkness, ...rest} = g;
    assertExhausted(rest);
    omitFields(id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind);
    const list = createPartList(ctx);
    if (sense) list.push(humanizeToken(sense, null, ctx));
    if (rangeFt != null) list.push(`${humanizeFormula(rangeFt, ctx)} ${L("尺", "ft.", ctx)}`);
    if (mode) list.push(humanizeToken(mode, null, ctx));
    list.bool(seesThroughMagicalDarkness, "可穿透魔法黑暗", "Sees through magical darkness");
    list.bool(seesNormallyInDimLight, "微光视作明亮", "Normal vision in dim light");
    list.bool(seesNormallyInDarkness, "黑暗中正常视物", "Normal vision in darkness");
    return list;
  },
  damage_resistance: g => ctx => {
    const {id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind, damageTypes, chooseFrom, count, selectionMode, ...rest} = g;
    assertExhausted(rest);
    omitFields(id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind);
    const list = createPartList(ctx);
    if (damageTypes?.length) list.push(joinTokens(damageTypes, DAMAGE_LABELS, ctx));
    if (chooseFrom?.length) list.kv("可选", "From", joinTokens(chooseFrom, DAMAGE_LABELS, ctx));
    if (count != null) list.push(L(`选 ${count} 项`, `Choose ${count}`, ctx));
    if (selectionMode) list.push(humanizeToken(selectionMode, null, ctx));
    return list;
  },
  damage_immunity: g => ctx => {
    const {id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind, damageTypes, chooseFrom, count, selectionMode, ...rest} = g;
    assertExhausted(rest);
    omitFields(id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind);
    const list = createPartList(ctx);
    if (damageTypes?.length) list.push(joinTokens(damageTypes, DAMAGE_LABELS, ctx));
    if (chooseFrom?.length) list.kv("可选", "From", joinTokens(chooseFrom, DAMAGE_LABELS, ctx));
    if (count != null) list.push(L(`选 ${count} 项`, `Choose ${count}`, ctx));
    if (selectionMode) list.push(humanizeToken(selectionMode, null, ctx));
    return list;
  },
  damage_vulnerability: g => ctx => {
    const {id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind, damageTypes, chooseFrom, count, selectionMode, ...rest} = g;
    assertExhausted(rest);
    omitFields(id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind);
    const list = createPartList(ctx);
    if (damageTypes?.length) list.push(joinTokens(damageTypes, DAMAGE_LABELS, ctx));
    if (chooseFrom?.length) list.kv("可选", "From", joinTokens(chooseFrom, DAMAGE_LABELS, ctx));
    if (count != null) list.push(L(`选 ${count} 项`, `Choose ${count}`, ctx));
    if (selectionMode) list.push(humanizeToken(selectionMode, null, ctx));
    return list;
  },
  damage_reduction: g => ctx => {
    const {id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind, formula, damageTypes, excludedDamageTypes, ...rest} = g;
    assertExhausted(rest);
    omitFields(id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind);
    const list = createPartList(ctx);
    if (formula != null) list.push(renderFormula(formula, ctx));
    if (damageTypes?.length) list.push(joinTokens(damageTypes, DAMAGE_LABELS, ctx));
    if (excludedDamageTypes?.length) list.kv("不含", "Excl.", joinTokens(excludedDamageTypes, DAMAGE_LABELS, ctx));
    return list;
  },
  condition_immunity: g => ctx => {
    const {id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind, conditions, ...rest} = g;
    assertExhausted(rest);
    omitFields(id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind);
    const list = createPartList(ctx);
    if (conditions?.length) list.push(joinRefLinks(conditions, ctx));
    return list;
  },
  roll_bonus: g => ctx => {
    const {id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind, rollType, attackKinds, abilities, formula, ...rest} = g;
    assertExhausted(rest);
    omitFields(id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind);
    const list = createPartList(ctx);
    if (formula != null) list.push(renderFormula(withSign(String(formula), true, false), ctx));
    if (rollType) list.push(humanizeToken(rollType, null, ctx));
    if (attackKinds?.length) list.push(joinTokens(attackKinds, null, ctx));
    if (abilities?.length) list.push(joinTokens(abilities, ABILITY_LABELS, ctx));
    return list;
  },
  advantage: g => ctx => {
    const {id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind, rollType, abilities, skills, againstConditions, attackKinds, targetFilter, scope, actionEntityId, ...rest} = g;
    assertExhausted(rest);
    omitFields(id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind);
    const list = createPartList(ctx);
    if (rollType) list.push(humanizeToken(rollType, null, ctx));
    if (abilities?.length) list.push(joinTokens(abilities, ABILITY_LABELS, ctx));
    if (skills?.length) list.push(joinTokens(skills, null, ctx));
    if (attackKinds?.length) list.push(joinTokens(attackKinds, null, ctx));
    if (againstConditions?.length) list.kv("对抗状态", "Against", joinRefLinks(againstConditions, ctx));
    if (actionEntityId) list.kv("动作", "Action", renderRefLink(actionEntityId, ctx));
    if (scope) list.push(humanizeToken(scope, null, ctx));
    if (targetFilter) list.kv("目标", "Target", renderFilterOrCondition(targetFilter, ctx));
    return list;
  },
  disadvantage: g => ctx => {
    const {id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind, rollType, abilities, skills, againstConditions, attackKinds, targetFilter, scope, actionEntityId, ...rest} = g;
    assertExhausted(rest);
    omitFields(id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind);
    const list = createPartList(ctx);
    if (rollType) list.push(humanizeToken(rollType, null, ctx));
    if (abilities?.length) list.push(joinTokens(abilities, ABILITY_LABELS, ctx));
    if (skills?.length) list.push(joinTokens(skills, null, ctx));
    if (attackKinds?.length) list.push(joinTokens(attackKinds, null, ctx));
    if (againstConditions?.length) list.kv("对抗状态", "Against", joinRefLinks(againstConditions, ctx));
    if (actionEntityId) list.kv("动作", "Action", renderRefLink(actionEntityId, ctx));
    if (scope) list.push(humanizeToken(scope, null, ctx));
    if (targetFilter) list.kv("目标", "Target", renderFilterOrCondition(targetFilter, ctx));
    return list;
  },
  hp_max_bonus: g => ctx => {
    const {id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind, formula, perLevel, retroactive, ...rest} = g;
    assertExhausted(rest);
    omitFields(id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind);
    const list = createPartList(ctx);
    if (formula != null) list.push(renderFormula(withSign(String(formula), true, false), ctx));
    if (perLevel != null) list.push(L(`每级 +${perLevel}`, `+${perLevel}/level`, ctx));
    list.bool(retroactive, "溯及既往等级", "Retroactive");
    return list;
  },
  ac_formula: g => ctx => {
    const {id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind, formula, baseAc, note, ...rest} = g;
    assertExhausted(rest);
    omitFields(id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind);
    const list = createPartList(ctx);
    if (formula != null) list.push(renderFormula(formula, ctx));
    if (baseAc != null) list.kv("基础 AC", "Base AC", String(baseAc));
    if (note) list.push(pickText(note, ctx) || humanizeToken(note, null, ctx));
    return list;
  },
  ac_bonus: g => ctx => {
    const {id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind, formula, ...rest} = g;
    assertExhausted(rest);
    omitFields(id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind);
    const list = createPartList(ctx);
    list.push(renderFormula(withSign(String(formula), true, false), ctx));
    return list;
  },
  initiative_bonus: g => ctx => {
    const {id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind, formula, optional, ...rest} = g;
    assertExhausted(rest);
    omitFields(id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind);
    const list = createPartList(ctx);
    list.push(renderFormula(withSign(String(formula), true, false), ctx));
    list.bool(optional, "可选", "Optional");
    return list;
  },
  extra_attack: g => ctx => {
    const {id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind, totalAttacks, additionalAttacks, upgradesEntityId, weaponRestriction, ...rest} = g;
    assertExhausted(rest);
    omitFields(id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind);
    const list = createPartList(ctx);
    if (totalAttacks != null) list.push(L(`共 ${totalAttacks} 次攻击`, `${totalAttacks} attacks total`, ctx));
    if (additionalAttacks != null) list.push(L(`+${additionalAttacks} 次攻击`, `+${additionalAttacks} attack(s)`, ctx));
    if (weaponRestriction) list.kv("武器限定", "Weapon", humanizeToken(weaponRestriction, null, ctx));
    if (upgradesEntityId) list.kv("升级自", "Upgrades", renderRefLink(upgradesEntityId, ctx));
    return list;
  },
  extra_reaction: g => ctx => {
    const {id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind, value, ...rest} = g;
    assertExhausted(rest);
    omitFields(id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind);
    const list = createPartList(ctx);
    if (value != null) list.push(`+${value}`);
    return list;
  },
  crit_threshold: g => ctx => {
    const {id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind, value, appliesTo, ...rest} = g;
    assertExhausted(rest);
    omitFields(id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind);
    const list = createPartList(ctx);
    if (value != null) list.push(`${value}–20`);
    if (appliesTo) list.push(Array.isArray(appliesTo) ? joinTokens(appliesTo, null, ctx) : humanizeToken(appliesTo, null, ctx));
    return list;
  },
  weapon_mastery: g => ctx => {
    const {id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind, mastery, weaponCategories, properties, count, requiresProficiency, ...rest} = g;
    assertExhausted(rest);
    omitFields(id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind);
    const list = createPartList(ctx);
    if (mastery) list.push(humanizeToken(mastery, MASTERY_NAME_LABELS, ctx));
    if (count != null) list.push(L(`掌握 ${humanizeFormula(count, ctx)} 种武器`, `${humanizeFormula(count, ctx)} weapon(s)`, ctx));
    if (weaponCategories?.length) list.kv("类别", "Category", joinTokens(weaponCategories, null, ctx));
    if (properties?.length) list.kv("词条", "Properties", properties.map(p => formatWeaponPropertyItem(p, ctx)).join(ctx.lang === "en" ? ", " : "、"));
    list.bool(requiresProficiency, "须熟练该武器", "Requires proficiency");
    return list;
  },
  equipment_grant: g => ctx => {
    const {id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind, items, entityIds, currency, ...rest} = g;
    assertExhausted(rest);
    omitFields(id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind);
    const list = createPartList(ctx);
    if (items?.length) {
      const f = document.createDocumentFragment();
      items.forEach((it, i) => {
        if (i) f.append(ctx.lang === "en" ? ", " : "、");
        f.append(renderEquipmentItem(it, ctx));
      });
      list.push(f);
    }
    if (entityIds?.length) list.push(joinRefLinks(entityIds, ctx));
    if (currency) list.push(formatCurrencyMap(currency));
    return list;
  },
  language_grant: g => ctx => {
    const {id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind, languages, anyCount, communicationMode, rangeFt, sightRequired, requiresSharedKnownLanguage, oneWay, canSpeak, ...rest} = g;
    assertExhausted(rest);
    omitFields(id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind);
    const list = createPartList(ctx);
    if (languages?.length) list.push(joinTokens(languages, null, ctx));
    if (anyCount != null) list.push(L(`任选 ${anyCount} 门`, `Choose ${anyCount}`, ctx));
    if (communicationMode) list.push(humanizeToken(communicationMode, null, ctx));
    if (rangeFt != null) list.push(`${rangeFt} ${L("尺", "ft.", ctx)}`);
    list.bool(canSpeak, "可口语", "Can speak", "无法说话", "Cannot speak");
    list.bool(sightRequired, "须可见", "Sight required");
    list.bool(requiresSharedKnownLanguage, "须有共同语言", "Requires shared language");
    list.bool(oneWay, "单向", "One-way");
    return list;
  },
  size_grant: g => ctx => {
    const {id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind, sizes, ...rest} = g;
    assertExhausted(rest);
    omitFields(id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind);
    const list = createPartList(ctx);
    if (sizes?.length) list.push(joinTokens(sizes, null, ctx, " / "));
    return list;
  },
  creature_type_grant: g => ctx => {
    const {id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind, creatureTypes, tags, ...rest} = g;
    assertExhausted(rest);
    omitFields(id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind);
    const list = createPartList(ctx);
    if (creatureTypes?.length) list.push(joinTokens(creatureTypes, null, ctx));
    if (tags?.length) list.kv("标签", "Tags", joinTokens(tags, null, ctx));
    return list;
  },
  attack_enchantment: g => ctx => {
    const {id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind, magical, attackBonus, damageBonus, grantProficiency, spellcastingFocus, appliesTo, scaling, ...rest} = g;
    assertExhausted(rest);
    omitFields(id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind);
    const list = createPartList(ctx);
    list.bool(magical, "视作魔法", "Magical");
    if (attackBonus != null) list.kv("攻击", "Atk", renderFormula(withSign(String(attackBonus), true, false), ctx));
    if (damageBonus != null) list.kv("伤害", "Dmg", renderFormula(withSign(String(damageBonus), true, false), ctx));
    list.bool(grantProficiency, "授予熟练", "Grants proficiency");
    if (spellcastingFocus === true) list.push(L("可作法器", "Spellcasting Focus", ctx));
    else if (typeof spellcastingFocus === "string") list.kv("法器", "Focus", humanizeToken(spellcastingFocus, null, ctx));
    if (appliesTo) list.kv("适用", "Applies", Array.isArray(appliesTo) ? joinTokens(appliesTo, null, ctx) : humanizeToken(appliesTo, null, ctx));
    if (scaling) list.kv("成长", "Scaling", renderScalingSpec(scaling, ctx));
    return list;
  },
  ignore_cover: g => ctx => {
    const {id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind, attackKinds, coverLevels, ...rest} = g;
    assertExhausted(rest);
    omitFields(id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind);
    const list = createPartList(ctx);
    if (coverLevels?.length) list.push(joinTokens(coverLevels, null, ctx));
    if (attackKinds?.length) list.push(joinTokens(attackKinds, null, ctx));
    return list;
  },
  ignore_difficult_terrain: g => ctx => {
    const {id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind, movementTypes, scope, ...rest} = g;
    assertExhausted(rest);
    omitFields(id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind);
    const list = createPartList(ctx);
    if (movementTypes?.length) list.push(joinTokens(movementTypes, null, ctx));
    if (scope) list.push(humanizeToken(scope, null, ctx));
    return list;
  },
  weapon_range_bonus: g => ctx => {
    const {id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind, normalBonusFt, longBonusFt, weaponFilter, ...rest} = g;
    assertExhausted(rest);
    omitFields(id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind);
    const list = createPartList(ctx);
    if (normalBonusFt != null) list.push(L(`常规射程 +${normalBonusFt} 尺`, `Normal +${normalBonusFt} ft.`, ctx));
    if (longBonusFt != null) list.push(L(`长射程 +${longBonusFt} 尺`, `Long +${longBonusFt} ft.`, ctx));
    if (weaponFilter) list.kv("武器", "Weapon", renderClosedValue(weaponFilter, ctx));
    return list;
  },
  attack_ability_override: g => ctx => {
    const {id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind, abilities, weaponFilter, optional, ...rest} = g;
    assertExhausted(rest);
    omitFields(id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind);
    const list = createPartList(ctx);
    if (abilities?.length) list.push(joinTokens(abilities, ABILITY_LABELS, ctx, " / "));
    list.bool(optional, "可选", "Optional");
    if (weaponFilter) list.kv("武器", "Weapon", renderClosedValue(weaponFilter, ctx));
    return list;
  },
  save_dc_override: g => ctx => {
    const {id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind, formula, scope, targetEntity, ...rest} = g;
    assertExhausted(rest);
    omitFields(id, label, choiceRef, optionId, guard, fidelity, basisRefs, kind);
    const list = createPartList(ctx);
    list.push(renderFormula(formula, ctx));
    if (scope) list.push(humanizeToken(scope, null, ctx));
    if (targetEntity) list.push(humanizeToken(targetEntity, TARGET_LABELS, ctx));
    return list;
  },
};

/**
 * Exhaustive `GrantNode` row renderer.
 * @param {GrantNode} g
 * @param {MechCtx} ctx
 * @returns {HTMLElement}
 */
export function renderGrantRow(g, ctx) {
  const row = el("div", "uni-mech-row");
  row.dataset.cat = "grant";
  tagNodeMeta(row, g.basisRefs, g.fidelity);
  const kindLbl = humanizeToken(g.kind, GRANT_LABELS, ctx);
  row.append(el("span", "uni-mech-badge uni-mech-badge--grant", kindLbl));

  const body = el("div", "uni-mech-row__body");
  const title = pickText(g.label, ctx);
  const parts = GRANT_BODY_RENDERERS[g.kind](/** @type {never} */ (g))(ctx);

  if (title) body.append(el("strong", "uni-mech-title", title), parts.length ? " — " : "");
  if (parts.length) body.append(parts.toFragment());
  else if (!title) body.append(kindLbl);

  const fidEl = renderFidelityBadge(g.fidelity, ctx);
  if (fidEl) body.append(" ", fidEl);
  const guardEl = renderGuardBadge(g.guard, ctx);
  if (guardEl) body.append(" ", guardEl);
  const choiceEl = renderChoiceRefTag(g.choiceRef, g.optionId, ctx);
  if (choiceEl) body.append(" ", choiceEl);
  row.append(body);
  return row;
}

// ---------------------------------------------------------------------------
// Exhaustive `ModifierNode` Renderer (All 43 Variants)
// ---------------------------------------------------------------------------

/** @type {import("../types/mechanics.js").VariantHandlers<ModifierNode, "kind", (ctx: MechCtx) => ReturnType<typeof createPartList>>} */
const MODIFIER_BODY_RENDERERS = {
  ac_bonus: m => ctx => {
    const {guard, choiceRef, optionId, basisRefs, kind, formula, againstAttackKinds, retroactiveToTrigger, replacesMediumArmorDexCap, optional, rollOnceOnApply, ...rest} = m;
    assertExhausted(rest);
    omitFields(guard, choiceRef, optionId, basisRefs, kind);
    const list = createPartList(ctx);
    list.push(renderFormula(withSign(String(formula), true, false), ctx));
    if (againstAttackKinds?.length) list.kv("对抗", "Vs", joinTokens(againstAttackKinds, null, ctx));
    if (replacesMediumArmorDexCap) list.push(formatDexCapOverride(replacesMediumArmorDexCap, ctx));
    list.bool(retroactiveToTrigger, "溯及触发本次攻击", "Retroactive to trigger");
    list.bool(optional, "可选", "Optional");
    list.bool(rollOnceOnApply, "施加时掷一次", "Roll once on apply");
    return list;
  },
  ac_formula: m => ctx => {
    const {guard, choiceRef, optionId, basisRefs, kind, formula, baseAc, ...rest} = m;
    assertExhausted(rest);
    omitFields(guard, choiceRef, optionId, basisRefs, kind);
    const list = createPartList(ctx);
    if (formula != null) list.push(renderFormula(formula, ctx));
    if (baseAc != null) list.kv("基础 AC", "Base AC", String(baseAc));
    return list;
  },
  ac_min: m => ctx => {
    const {guard, choiceRef, optionId, basisRefs, kind, value, ...rest} = m;
    assertExhausted(rest);
    omitFields(guard, choiceRef, optionId, basisRefs, kind);
    const list = createPartList(ctx);
    list.push(`≥${humanizeFormula(value, ctx)}`);
    return list;
  },
  speed_bonus: m => ctx => {
    const {guard, choiceRef, optionId, basisRefs, kind, movementTypes, bonusFt, formula, scope, afterModifiers, speedFromChoice, ...rest} = m;
    assertExhausted(rest);
    omitFields(guard, choiceRef, optionId, basisRefs, kind);
    const list = createPartList(ctx);
    if (movementTypes?.length) list.push(joinTokens(movementTypes, null, ctx));
    const v = formula ?? bonusFt;
    if (v != null) list.push(`${withSign(humanizeFormula(v, ctx), true, false)} ${L("尺", "ft.", ctx)}`);
    if (speedFromChoice) list.push(renderChoiceRefTag(speedFromChoice, null, ctx));
    if (scope) list.push(humanizeToken(scope, null, ctx));
    list.bool(afterModifiers, "修正后结算", "After modifiers");
    return list;
  },
  speed_grant: m => ctx => {
    const {guard, choiceRef, optionId, basisRefs, kind, movementType, speedFt, formula, ...rest} = m;
    assertExhausted(rest);
    omitFields(guard, choiceRef, optionId, basisRefs, kind);
    const list = createPartList(ctx);
    if (movementType) list.push(humanizeToken(movementType, null, ctx));
    const v = formula ?? speedFt;
    if (v != null) list.push(`${humanizeFormula(v, ctx)} ${L("尺", "ft.", ctx)}`);
    return list;
  },
  speed_multiply: m => ctx => {
    const {guard, choiceRef, optionId, basisRefs, kind, multiplier, movementTypes, ...rest} = m;
    assertExhausted(rest);
    omitFields(guard, choiceRef, optionId, basisRefs, kind);
    const list = createPartList(ctx);
    list.push(`×${multiplier}`);
    if (movementTypes?.length) list.push(joinTokens(movementTypes, null, ctx));
    return list;
  },
  speed_penalty: m => ctx => {
    const {guard, choiceRef, optionId, basisRefs, kind, speeds, formula, unit, minSpeed, timing, ...rest} = m;
    assertExhausted(rest);
    omitFields(guard, choiceRef, optionId, basisRefs, kind);
    const list = createPartList(ctx);
    if (formula != null) list.push(renderFormula(withSign(String(formula), false, true), ctx));
    if (unit) list.push(humanizeToken(unit, UNIT_LABELS, ctx));
    if (speeds) list.push(Array.isArray(speeds) ? joinTokens(speeds, null, ctx) : formatSpeedMap(speeds, ctx));
    if (minSpeed != null) list.kv("下限", "Min", `${minSpeed} ${L("尺", "ft.", ctx)}`);
    if (timing) list.kv("时点", "Timing", humanizeToken(timing, RESET_LABELS, ctx));
    return list;
  },
  speed_set: m => ctx => {
    const {guard, choiceRef, optionId, basisRefs, kind, value, speeds, cannotIncrease, ...rest} = m;
    assertExhausted(rest);
    omitFields(guard, choiceRef, optionId, basisRefs, kind);
    const list = createPartList(ctx);
    if (value != null) list.push(`= ${humanizeFormula(value, ctx)} ${L("尺", "ft.", ctx)}`);
    if (speeds) list.push(Array.isArray(speeds) ? joinTokens(speeds, null, ctx) : formatSpeedMap(speeds, ctx));
    list.bool(cannotIncrease, "不可提升", "Cannot increase");
    return list;
  },
  sense_grant: m => ctx => {
    const {guard, choiceRef, optionId, basisRefs, kind, sense, rangeFt, blockedBy, ...rest} = m;
    assertExhausted(rest);
    omitFields(guard, choiceRef, optionId, basisRefs, kind);
    const list = createPartList(ctx);
    if (sense) list.push(humanizeToken(sense, null, ctx));
    if (rangeFt != null) list.push(`${humanizeFormula(rangeFt, ctx)} ${L("尺", "ft.", ctx)}`);
    if (blockedBy) {
      list.kv("受阻于", "Blocked by", Array.isArray(blockedBy) ? joinTokens(blockedBy, null, ctx) : formatSenseBlockedBy(blockedBy, ctx));
    }
    return list;
  },
  sense_restriction: m => ctx => {
    const {guard, choiceRef, optionId, basisRefs, kind, senses, ...rest} = m;
    assertExhausted(rest);
    omitFields(guard, choiceRef, optionId, basisRefs, kind);
    const list = createPartList(ctx);
    if (senses?.length) list.push(joinTokens(senses, null, ctx));
    return list;
  },
  damage_resistance: m => ctx => {
    const {guard, choiceRef, optionId, basisRefs, kind, damageTypes, excludedDamageTypes, selectionMode, ...rest} = m;
    assertExhausted(rest);
    omitFields(guard, choiceRef, optionId, basisRefs, kind);
    const list = createPartList(ctx);
    if (damageTypes?.length) list.push(joinTokens(damageTypes, DAMAGE_LABELS, ctx));
    if (excludedDamageTypes?.length) list.kv("不含", "Excl.", joinTokens(excludedDamageTypes, DAMAGE_LABELS, ctx));
    if (selectionMode) list.push(humanizeToken(selectionMode, null, ctx));
    return list;
  },
  damage_immunity: m => ctx => {
    const {guard, choiceRef, optionId, basisRefs, kind, damageTypes, selectionMode, ...rest} = m;
    assertExhausted(rest);
    omitFields(guard, choiceRef, optionId, basisRefs, kind);
    const list = createPartList(ctx);
    if (damageTypes?.length) list.push(joinTokens(damageTypes, DAMAGE_LABELS, ctx));
    if (selectionMode) list.push(humanizeToken(selectionMode, null, ctx));
    return list;
  },
  damage_vulnerability: m => ctx => {
    const {guard, choiceRef, optionId, basisRefs, kind, damageTypes, selectionMode, ...rest} = m;
    assertExhausted(rest);
    omitFields(guard, choiceRef, optionId, basisRefs, kind);
    const list = createPartList(ctx);
    if (damageTypes?.length) list.push(joinTokens(damageTypes, DAMAGE_LABELS, ctx));
    if (selectionMode) list.push(humanizeToken(selectionMode, null, ctx));
    return list;
  },
  damage_reduction: m => ctx => {
    const {guard, choiceRef, optionId, basisRefs, kind, formula, damageTypes, sourceFilter, ...rest} = m;
    assertExhausted(rest);
    omitFields(guard, choiceRef, optionId, basisRefs, kind);
    const list = createPartList(ctx);
    if (formula != null) list.push(renderFormula(formula, ctx));
    if (damageTypes?.length) list.push(joinTokens(damageTypes, DAMAGE_LABELS, ctx));
    if (sourceFilter) list.kv("来源", "Source", humanizeToken(sourceFilter, null, ctx));
    return list;
  },
  condition_immunity: m => ctx => {
    const {guard, choiceRef, optionId, basisRefs, kind, conditions, ...rest} = m;
    assertExhausted(rest);
    omitFields(guard, choiceRef, optionId, basisRefs, kind);
    const list = createPartList(ctx);
    if (conditions?.length) list.push(joinRefLinks(conditions, ctx));
    return list;
  },
  healing_restriction: m => ctx => {
    const {guard, choiceRef, optionId, basisRefs, kind, cannotRegainHp, cannotReduceExhaustion, until, ...rest} = m;
    assertExhausted(rest);
    omitFields(guard, choiceRef, optionId, basisRefs, kind);
    const list = createPartList(ctx);
    list.bool(cannotRegainHp, "无法恢复生命值", "Cannot regain HP");
    list.bool(cannotReduceExhaustion, "无法降低力竭", "Cannot reduce Exhaustion");
    if (until) list.kv("直至", "Until", humanizeToken(until, null, ctx));
    return list;
  },
  light_emission: m => ctx => {
    const {guard, choiceRef, optionId, basisRefs, kind, brightFt, dimFt, ...rest} = m;
    assertExhausted(rest);
    omitFields(guard, choiceRef, optionId, basisRefs, kind);
    const list = createPartList(ctx);
    if (brightFt != null) list.push(L(`明亮 ${brightFt} 尺`, `Bright ${brightFt} ft.`, ctx));
    if (dimFt != null) list.push(L(`微光 ${dimFt} 尺`, `Dim ${dimFt} ft.`, ctx));
    return list;
  },
  apply_condition: m => ctx => {
    const {guard, choiceRef, optionId, basisRefs, kind, condition, conditionEntityId, source, ...rest} = m;
    assertExhausted(rest);
    omitFields(guard, choiceRef, optionId, basisRefs, kind);
    const list = createPartList(ctx);
    const cid = conditionEntityId || condition;
    if (cid) list.push(renderRefLink(cid, ctx));
    if (source) list.kv("来源", "Source", humanizeToken(source, TARGET_LABELS, ctx));
    return list;
  },
  advantage: m => ctx => {
    const {guard, choiceRef, optionId, basisRefs, kind, rollType, abilities, skills, target, actor, attackerFilter, targetFilter, attackerDistance, context, exception, scope, uses, consumeAfterCount, actionEntityId, label, ...rest} = m;
    assertExhausted(rest);
    omitFields(guard, choiceRef, optionId, basisRefs, kind);
    const list = createPartList(ctx);
    if (label) list.push(pickText(label, ctx));
    if (rollType) list.push(humanizeToken(rollType, null, ctx));
    if (abilities?.length) list.push(joinTokens(abilities, ABILITY_LABELS, ctx));
    if (skills?.length) list.push(joinTokens(skills, null, ctx));
    if (actor) list.kv("执行者", "Actor", humanizeToken(actor, TARGET_LABELS, ctx));
    if (target) list.kv("目标", "Target", humanizeToken(target, TARGET_LABELS, ctx));
    if (actionEntityId) list.kv("动作", "Action", renderRefLink(actionEntityId, ctx));
    if (attackerDistance) list.kv("攻击者距离", "Attacker Dist", formatDistanceBound(attackerDistance, ctx));
    if (attackerFilter) list.kv("攻击者", "Attacker", renderFilterOrCondition(attackerFilter, ctx));
    if (targetFilter) list.kv("目标筛选", "Target Filter", renderFilterOrCondition(targetFilter, ctx));
    if (context) list.push(humanizeToken(context, null, ctx));
    if (scope) list.push(humanizeToken(scope, null, ctx));
    if (exception) list.kv("例外", "Except", humanizeToken(exception, null, ctx));
    if (uses != null) list.push(L(`限 ${uses} 次`, `${uses} use(s)`, ctx));
    if (consumeAfterCount != null) list.push(L(`${consumeAfterCount} 次后消耗`, `Consumed after ${consumeAfterCount}`, ctx));
    return list;
  },
  disadvantage: m => ctx => {
    const {guard, choiceRef, optionId, basisRefs, kind, rollType, abilities, skills, target, actor, attackerFilter, targetFilter, attackerDistance, context, exception, scope, condition, label, ...rest} = m;
    assertExhausted(rest);
    omitFields(guard, choiceRef, optionId, basisRefs, kind);
    const list = createPartList(ctx);
    if (label) list.push(pickText(label, ctx));
    if (rollType) list.push(humanizeToken(rollType, null, ctx));
    if (abilities?.length) list.push(joinTokens(abilities, ABILITY_LABELS, ctx));
    if (skills?.length) list.push(joinTokens(skills, null, ctx));
    if (actor) list.kv("执行者", "Actor", humanizeToken(actor, TARGET_LABELS, ctx));
    if (target) list.kv("目标", "Target", humanizeToken(target, TARGET_LABELS, ctx));
    if (attackerDistance) list.kv("攻击者距离", "Attacker Dist", formatDistanceBound(attackerDistance, ctx));
    if (attackerFilter) list.kv("攻击者", "Attacker", renderFilterOrCondition(attackerFilter, ctx));
    if (targetFilter) list.kv("目标筛选", "Target Filter", renderFilterOrCondition(targetFilter, ctx));
    if (condition) list.kv("状态", "Condition", renderRefLink(condition, ctx));
    if (context) list.push(humanizeToken(context, null, ctx));
    if (scope) list.push(humanizeToken(scope, null, ctx));
    if (exception) list.kv("例外", "Except", humanizeToken(exception, null, ctx));
    return list;
  },
  roll_bonus: m => ctx => {
    const {guard, choiceRef, optionId, basisRefs, kind, formula, appliesTo, abilities, ...rest} = m;
    assertExhausted(rest);
    omitFields(guard, choiceRef, optionId, basisRefs, kind);
    const list = createPartList(ctx);
    list.push(renderFormula(withSign(String(formula), true, false), ctx));
    if (appliesTo) list.push(Array.isArray(appliesTo) ? joinTokens(appliesTo, null, ctx) : humanizeToken(appliesTo, null, ctx));
    if (abilities?.length) list.push(joinTokens(abilities, ABILITY_LABELS, ctx));
    return list;
  },
  roll_penalty: m => ctx => {
    const {guard, choiceRef, optionId, basisRefs, kind, formula, appliesTo, abilities, ...rest} = m;
    assertExhausted(rest);
    omitFields(guard, choiceRef, optionId, basisRefs, kind);
    const list = createPartList(ctx);
    list.push(renderFormula(withSign(String(formula), false, true), ctx));
    if (appliesTo) list.push(Array.isArray(appliesTo) ? joinTokens(appliesTo, null, ctx) : humanizeToken(appliesTo, null, ctx));
    if (abilities?.length) list.push(joinTokens(abilities, ABILITY_LABELS, ctx));
    return list;
  },
  auto_fail: m => ctx => {
    const {guard, choiceRef, optionId, basisRefs, kind, rollType, abilities, condition, ...rest} = m;
    assertExhausted(rest);
    omitFields(guard, choiceRef, optionId, basisRefs, kind);
    const list = createPartList(ctx);
    if (rollType) list.push(humanizeToken(rollType, null, ctx));
    if (abilities?.length) list.push(joinTokens(abilities, ABILITY_LABELS, ctx));
    if (condition) list.kv("状态", "Condition", renderRefLink(condition, ctx));
    return list;
  },
  auto_crit_received: m => ctx => {
    const {guard, choiceRef, optionId, basisRefs, kind, maxDistanceFt, ...rest} = m;
    assertExhausted(rest);
    omitFields(guard, choiceRef, optionId, basisRefs, kind);
    const list = createPartList(ctx);
    if (maxDistanceFt != null) list.push(L(`攻击者在 ${maxDistanceFt} 尺内`, `Attacker within ${maxDistanceFt} ft.`, ctx));
    return list;
  },
  crit_threshold: m => ctx => {
    const {guard, choiceRef, optionId, basisRefs, kind, value, appliesTo, ...rest} = m;
    assertExhausted(rest);
    omitFields(guard, choiceRef, optionId, basisRefs, kind);
    const list = createPartList(ctx);
    if (value != null) list.push(`${value}–20`);
    if (appliesTo) list.push(Array.isArray(appliesTo) ? joinTokens(appliesTo, null, ctx) : humanizeToken(appliesTo, null, ctx));
    return list;
  },
  attack_enchantment: m => ctx => {
    const {guard, choiceRef, optionId, basisRefs, kind, magical, attackBonus, damageBonus, grantProficiency, spellcastingFocus, appliesTo, scaling, ...rest} = m;
    assertExhausted(rest);
    omitFields(guard, choiceRef, optionId, basisRefs, kind);
    const list = createPartList(ctx);
    list.bool(magical, "视作魔法", "Magical");
    if (attackBonus != null) list.kv("攻击", "Atk", renderFormula(withSign(String(attackBonus), true, false), ctx));
    if (damageBonus != null) list.kv("伤害", "Dmg", renderFormula(withSign(String(damageBonus), true, false), ctx));
    list.bool(grantProficiency, "授予熟练", "Grants proficiency");
    if (spellcastingFocus === true) list.push(L("可作法器", "Spellcasting Focus", ctx));
    else if (typeof spellcastingFocus === "string") list.kv("法器", "Focus", humanizeToken(spellcastingFocus, null, ctx));
    if (appliesTo) list.push(Array.isArray(appliesTo) ? joinTokens(appliesTo, null, ctx) : humanizeToken(appliesTo, null, ctx));
    if (scaling) list.kv("成长", "Scaling", renderScalingSpec(scaling, ctx));
    return list;
  },
  extra_attack: m => ctx => {
    const {guard, choiceRef, optionId, basisRefs, kind, totalAttacks, additionalAttacks, ...rest} = m;
    assertExhausted(rest);
    omitFields(guard, choiceRef, optionId, basisRefs, kind);
    const list = createPartList(ctx);
    if (totalAttacks != null) list.push(L(`共 ${totalAttacks} 次攻击`, `${totalAttacks} attacks total`, ctx));
    if (additionalAttacks != null) list.push(L(`+${additionalAttacks} 次攻击`, `+${additionalAttacks} attack(s)`, ctx));
    return list;
  },
  extra_reaction: m => ctx => {
    const {guard, choiceRef, optionId, basisRefs, kind, value, ...rest} = m;
    assertExhausted(rest);
    omitFields(guard, choiceRef, optionId, basisRefs, kind);
    const list = createPartList(ctx);
    if (value != null) list.push(`+${value}`);
    return list;
  },
  ability_score_bonus: m => ctx => {
    const {guard, choiceRef, optionId, basisRefs, kind, abilities, amount, maxCap, ...rest} = m;
    assertExhausted(rest);
    omitFields(guard, choiceRef, optionId, basisRefs, kind);
    const list = createPartList(ctx);
    if (abilities?.length) list.push(joinTokens(abilities, ABILITY_LABELS, ctx));
    if (amount != null) list.push(renderFormula(withSign(String(amount), true, false), ctx));
    if (maxCap != null) list.push(L(`上限 ${maxCap}`, `Max ${maxCap}`, ctx));
    return list;
  },
  ability_score_cap: m => ctx => {
    const {guard, choiceRef, optionId, basisRefs, kind, abilities, maxCap, ...rest} = m;
    assertExhausted(rest);
    omitFields(guard, choiceRef, optionId, basisRefs, kind);
    const list = createPartList(ctx);
    if (abilities?.length) list.push(joinTokens(abilities, ABILITY_LABELS, ctx));
    list.push(L(`上限 ${maxCap}`, `Max ${maxCap}`, ctx));
    return list;
  },
  ability_score_set: m => ctx => {
    const {guard, choiceRef, optionId, basisRefs, kind, abilities, value, formula, mode, ...rest} = m;
    assertExhausted(rest);
    omitFields(guard, choiceRef, optionId, basisRefs, kind);
    const list = createPartList(ctx);
    if (abilities?.length) list.push(joinTokens(abilities, ABILITY_LABELS, ctx));
    const v = formula != null ? renderFormula(formula, ctx) : value != null ? String(value) : null;
    if (v) {
      const f = document.createDocumentFragment();
      f.append("= ", v);
      list.push(f);
    }
    if (mode) list.push(humanizeToken(mode, null, ctx));
    return list;
  },
  hp_max_bonus: m => ctx => {
    const {guard, choiceRef, optionId, basisRefs, kind, formula, ...rest} = m;
    assertExhausted(rest);
    omitFields(guard, choiceRef, optionId, basisRefs, kind);
    const list = createPartList(ctx);
    list.push(renderFormula(withSign(String(formula), true, false), ctx));
    return list;
  },
  initiative_bonus: m => ctx => {
    const {guard, choiceRef, optionId, basisRefs, kind, formula, optional, ...rest} = m;
    assertExhausted(rest);
    omitFields(guard, choiceRef, optionId, basisRefs, kind);
    const list = createPartList(ctx);
    list.push(renderFormula(withSign(String(formula), true, false), ctx));
    list.bool(optional, "可选", "Optional");
    return list;
  },
  action_restriction: m => ctx => {
    const {guard, choiceRef, optionId, basisRefs, kind, restrictionCode, detail, breaksExistingConcentration, prohibitedActivationTypes, minSpellLevel, delta, minAttacks, actionEntityId, ...rest} = m;
    assertExhausted(rest);
    omitFields(guard, choiceRef, optionId, basisRefs, kind);
    const list = createPartList(ctx);
    if (restrictionCode && restrictionCode !== "custom") list.push(humanizeToken(restrictionCode, RESTRICTION_LABELS, ctx));
    if (detail) list.push(pickText(detail, ctx));
    if (!list.length && restrictionCode) list.push(humanizeToken(restrictionCode, RESTRICTION_LABELS, ctx));
    list.bool(breaksExistingConcentration, "打断已有专注", "Breaks Concentration");
    if (prohibitedActivationTypes?.length) list.kv("禁用动作", "Prohibited", joinTokens(prohibitedActivationTypes, ACTIVATION_LABELS, ctx));
    if (minSpellLevel != null) list.kv("最低法术环阶", "Min Spell Lv", String(minSpellLevel));
    if (delta != null) list.kv("增减", "Delta", `${delta >= 0 ? "+" : ""}${delta}`);
    if (minAttacks != null) list.kv("最少攻击", "Min Attacks", String(minAttacks));
    if (actionEntityId) list.kv("关联动作", "Action", renderRefLink(actionEntityId, ctx));
    return list;
  },
  speech_restriction: m => ctx => {
    const {guard, choiceRef, optionId, basisRefs, kind, restrictionCode, detail, ...rest} = m;
    assertExhausted(rest);
    omitFields(guard, choiceRef, optionId, basisRefs, kind);
    const list = createPartList(ctx);
    if (restrictionCode && restrictionCode !== "custom") list.push(humanizeToken(restrictionCode, RESTRICTION_LABELS, ctx));
    if (detail) list.push(pickText(detail, ctx));
    if (!list.length && restrictionCode) list.push(humanizeToken(restrictionCode, RESTRICTION_LABELS, ctx));
    return list;
  },
  movement_restriction: m => ctx => {
    const {guard, choiceRef, optionId, basisRefs, kind, restrictionCode, detail, relativeTo, standUpMovementCost, cannotStandIfSpeedZero, anchor, zoneEffectId, extraCost, ...rest} = m;
    assertExhausted(rest);
    omitFields(guard, choiceRef, optionId, basisRefs, kind);
    const list = createPartList(ctx);
    if (restrictionCode && restrictionCode !== "custom") list.push(humanizeToken(restrictionCode, RESTRICTION_LABELS, ctx));
    if (detail) list.push(pickText(detail, ctx));
    if (!list.length && restrictionCode) list.push(humanizeToken(restrictionCode, RESTRICTION_LABELS, ctx));
    if (relativeTo) list.kv("相对", "Relative to", humanizeToken(relativeTo, TARGET_LABELS, ctx));
    if (anchor) list.kv("锚点", "Anchor", humanizeToken(anchor, TARGET_LABELS, ctx));
    if (zoneEffectId) list.kv("区域", "Zone", renderEffectRef(zoneEffectId, ctx));
    if (standUpMovementCost) list.kv("起身消耗", "Stand Up", humanizeToken(standUpMovementCost, null, ctx));
    list.bool(cannotStandIfSpeedZero, "速度为 0 无法起身", "Cannot stand if Speed 0");
    if (extraCost != null) {
      list.kv("额外移动消耗", "Extra Cost", typeof extraCost === "object" ? formatMovementExtraCost(extraCost, ctx) : humanizeFormula(extraCost, ctx));
    }
    return list;
  },
  targeting_restriction: m => ctx => {
    const {guard, choiceRef, optionId, basisRefs, kind, restrictionCode, detail, prohibitedSource, prohibitedTarget, prohibitedScopes, exception, ...rest} = m;
    assertExhausted(rest);
    omitFields(guard, choiceRef, optionId, basisRefs, kind);
    const list = createPartList(ctx);
    if (restrictionCode && restrictionCode !== "custom") list.push(humanizeToken(restrictionCode, RESTRICTION_LABELS, ctx));
    if (detail) list.push(pickText(detail, ctx));
    if (!list.length && restrictionCode) list.push(humanizeToken(restrictionCode, RESTRICTION_LABELS, ctx));
    if (prohibitedSource) list.kv("禁用来源", "Prohibited Source", humanizeToken(prohibitedSource, TARGET_LABELS, ctx));
    if (prohibitedTarget) list.kv("禁用目标", "Prohibited Target", humanizeToken(prohibitedTarget, TARGET_LABELS, ctx));
    if (prohibitedScopes?.length) list.kv("禁用范围", "Prohibited Scopes", joinTokens(prohibitedScopes, null, ctx));
    if (exception) list.kv("例外", "Except", humanizeToken(exception, null, ctx));
    return list;
  },
  visibility_state: m => ctx => {
    const {guard, choiceRef, optionId, basisRefs, kind, state, cannotSee, concealsWornAndCarriedEquipment, bypassedBySensesThatSeeYou, relativeTo, ...rest} = m;
    assertExhausted(rest);
    omitFields(guard, choiceRef, optionId, basisRefs, kind);
    const list = createPartList(ctx);
    if (state) list.push(humanizeToken(state, null, ctx));
    if (relativeTo) list.kv("相对", "Relative to", humanizeToken(relativeTo, TARGET_LABELS, ctx));
    list.bool(cannotSee, "无法视物", "Cannot see");
    list.bool(concealsWornAndCarriedEquipment, "连同穿戴携带装备一并隐藏", "Conceals worn/carried gear");
    if (bypassedBySensesThatSeeYou === true) list.push(L("可被看穿隐形感官绕过", "Bypassed by senses that see you", ctx));
    else if (Array.isArray(bypassedBySensesThatSeeYou) && bypassedBySensesThatSeeYou.length) {
      list.kv("可被感官识破", "Bypassed by", joinTokens(bypassedBySensesThatSeeYou, null, ctx));
    }
    return list;
  },
  ignore_cover: m => ctx => {
    const {guard, choiceRef, optionId, basisRefs, kind, attackKinds, coverLevels, ...rest} = m;
    assertExhausted(rest);
    omitFields(guard, choiceRef, optionId, basisRefs, kind);
    const list = createPartList(ctx);
    if (coverLevels?.length) list.push(joinTokens(coverLevels, null, ctx));
    if (attackKinds?.length) list.push(joinTokens(attackKinds, null, ctx));
    return list;
  },
  ignore_difficult_terrain: m => ctx => {
    const {guard, choiceRef, optionId, basisRefs, kind, movementTypes, scope, ...rest} = m;
    assertExhausted(rest);
    omitFields(guard, choiceRef, optionId, basisRefs, kind);
    const list = createPartList(ctx);
    if (movementTypes?.length) list.push(joinTokens(movementTypes, null, ctx));
    if (scope) list.push(humanizeToken(scope, null, ctx));
    return list;
  },
  weapon_range_bonus: m => ctx => {
    const {guard, choiceRef, optionId, basisRefs, kind, normalBonusFt, longBonusFt, weaponFilter, ...rest} = m;
    assertExhausted(rest);
    omitFields(guard, choiceRef, optionId, basisRefs, kind);
    const list = createPartList(ctx);
    if (normalBonusFt != null) list.push(L(`常规射程 +${normalBonusFt} 尺`, `Normal +${normalBonusFt} ft.`, ctx));
    if (longBonusFt != null) list.push(L(`长射程 +${longBonusFt} 尺`, `Long +${longBonusFt} ft.`, ctx));
    if (weaponFilter) list.kv("武器", "Weapon", renderClosedValue(weaponFilter, ctx));
    return list;
  },
  attack_ability_override: m => ctx => {
    const {guard, choiceRef, optionId, basisRefs, kind, abilities, weaponFilter, optional, ...rest} = m;
    assertExhausted(rest);
    omitFields(guard, choiceRef, optionId, basisRefs, kind);
    const list = createPartList(ctx);
    if (abilities?.length) list.push(joinTokens(abilities, ABILITY_LABELS, ctx, " / "));
    list.bool(optional, "可选", "Optional");
    if (weaponFilter) list.kv("武器", "Weapon", renderClosedValue(weaponFilter, ctx));
    return list;
  },
  save_dc_override: m => ctx => {
    const {guard, choiceRef, optionId, basisRefs, kind, formula, scope, targetEntity, ...rest} = m;
    assertExhausted(rest);
    omitFields(guard, choiceRef, optionId, basisRefs, kind);
    const list = createPartList(ctx);
    list.push(renderFormula(formula, ctx));
    if (scope) list.push(humanizeToken(scope, null, ctx));
    if (targetEntity) list.push(humanizeToken(targetEntity, TARGET_LABELS, ctx));
    return list;
  },
};

/**
 * Exhaustive `ModifierNode` list-item renderer (now renders `choiceRef` / `optionId` & full `guard`!).
 * @param {ModifierNode} m
 * @param {MechCtx} ctx
 * @returns {HTMLElement}
 */
export function renderModifierRow(m, ctx) {
  const li = el("li", "uni-mech-mod");
  tagNodeMeta(li, m.basisRefs);
  const kLbl = humanizeToken(m.kind, MODIFIER_LABELS, ctx);
  li.append(el("span", "uni-mech-mod__k", kLbl));

  const parts = MODIFIER_BODY_RENDERERS[m.kind](/** @type {never} */ (m))(ctx);
  parts.push(renderGuardBadge(m.guard, ctx));
  parts.push(renderChoiceRefTag(m.choiceRef, m.optionId, ctx));
  if (parts.length) li.append(" ", parts.toFragment());
  return li;
}

// ---------------------------------------------------------------------------
// Exhaustive `OpNode` Renderer (All 36 Variants + Nested Trees)
// ---------------------------------------------------------------------------

/**
 * @param {ActionReplacementNode} ar
 * @param {MechCtx} ctx
 * @returns {DocumentFragment}
 */
function renderActionReplacement(ar, ctx) {
  const {replaceCount, withActivityRef, withActivityRefs, maxReplacements, spellId, castAtLevel, upTo, options, chooseOneFrom, ...rest} = ar;
  assertExhausted(rest);
  const list = createPartList(ctx);
  if (replaceCount != null) list.push(L(`可替换 ${upTo ? "至多 " : ""}${replaceCount} 次`, `Replace ${upTo ? "up to " : ""}${replaceCount}`, ctx));
  if (maxReplacements != null) list.push(L(`最多替换 ${maxReplacements} 次`, `Max ${maxReplacements} replacements`, ctx));
  if (withActivityRef) list.push(humanizeToken(withActivityRef, null, ctx));
  if (withActivityRefs?.length) list.push(joinTokens(withActivityRefs, null, ctx, " / "));
  if (spellId) list.push(renderRefLink(spellId, ctx));
  if (castAtLevel != null) list.push(L(`${castAtLevel} 环`, `Lv ${castAtLevel}`, ctx));
  /** @param {string | ActionReplacementOptionNode} o */
  const fmtOpt = o => {
    if (typeof o === "string") {
      const f = document.createDocumentFragment();
      f.append(ctx.resolvedRefs[o] ? renderRefLink(o, ctx) : humanizeToken(o, null, ctx));
      return f;
    }
    const {withActivityRef: wa, spellId: sid, castAtLevel: cal, ...oRest} = o;
    assertExhausted(oRest);
    const f = document.createDocumentFragment();
    if (sid) f.append(renderRefLink(sid, ctx));
    else if (wa) f.append(humanizeToken(wa, null, ctx));
    if (cal != null) f.append(L(` (${cal}环)`, ` (Lv ${cal})`, ctx));
    return f;
  };
  if (options?.length) {
    const f = document.createDocumentFragment();
    options.forEach((o, i) => {
      if (i) f.append(" / ");
      f.append(fmtOpt(o));
    });
    list.push(f);
  }
  if (chooseOneFrom?.length) {
    const f = document.createDocumentFragment();
    chooseOneFrom.forEach((o, i) => {
      if (i) f.append(" / ");
      f.append(fmtOpt(o));
    });
    list.kv("任选其一", "Choose one", f);
  }
  return list.toFragment();
}

/** @type {import("../types/mechanics.js").VariantHandlers<OpNode, "op", (ctx: MechCtx) => {parts: ReturnType<typeof createPartList>; sub?: HTMLElement | null}>} */
const OP_RENDERERS = {
  damage: op => ctx => {
    const {
      target, guard, choiceOption, optional, fidelity, basisRefs, op: opKind,
      formula, damageTypes, mode, average, scaling, addAbilityMod, omitPositiveAbilityMod,
      suppressRiders, selectionMode, isWeaponDamage, dieOverride, baseFormula, maxFormula, perHit,
      ...rest
    } = op;
    assertExhausted(rest);
    omitFields(target, guard, choiceOption, optional, fidelity, basisRefs, opKind);
    const list = createPartList(ctx);
    if (formula != null) list.push(renderFormula(formula, ctx));
    if (baseFormula != null) list.kv("基础", "Base", renderFormula(baseFormula, ctx));
    if (maxFormula != null) list.kv("上限", "Max", renderFormula(maxFormula, ctx));
    if (damageTypes?.length) list.push(joinTokens(damageTypes, DAMAGE_LABELS, ctx));
    if (mode && mode !== "normal") list.push(humanizeToken(mode, null, ctx));
    if (average != null) list.push(el("span", "uni-mech-muted", `(${L("均值", "avg", ctx)} ${average})`));
    if (dieOverride) list.kv("骰面覆写", "Die", renderFormula(dieOverride, ctx));
    if (selectionMode) list.push(humanizeToken(selectionMode, null, ctx));
    if (typeof addAbilityMod === "string") list.push(`+${humanizeToken(addAbilityMod, ABILITY_LABELS, ctx)}${L("调整值", " Mod", ctx)}`);
    else list.bool(addAbilityMod, "+属性调整值", "+Ability Mod", "不加属性调整值", "No Ability Mod");
    list.bool(omitPositiveAbilityMod, "不加正值属性调整值", "No positive Ability Mod");
    list.bool(suppressRiders, "忽略附伤", "Suppress riders");
    list.bool(isWeaponDamage, "武器伤害", "Weapon damage");
    list.bool(perHit, "每次命中", "Per hit");
    if (scaling) list.push(el("span", "uni-mech-tag", [L("升环/成长：", "Scaling: ", ctx), renderScalingSpec(scaling, ctx)]));
    return {parts: list};
  },
  damage_modifier: op => ctx => {
    const {target, guard, choiceOption, optional, fidelity, basisRefs, op: opKind, mode, amount, damageTypes, appliesTo, minimum, scaling, dieSource, abilityChoice, ...rest} = op;
    assertExhausted(rest);
    omitFields(target, guard, choiceOption, optional, fidelity, basisRefs, opKind);
    const list = createPartList(ctx);
    list.push(humanizeToken(mode, null, ctx));
    if (amount != null) list.push(renderFormula(amount, ctx));
    if (damageTypes?.length) list.push(joinTokens(damageTypes, DAMAGE_LABELS, ctx));
    if (appliesTo) list.push(Array.isArray(appliesTo) ? joinTokens(appliesTo, null, ctx) : humanizeToken(appliesTo, null, ctx));
    if (minimum != null) list.kv("下限", "Min", String(minimum));
    if (dieSource) list.kv("骰来源", "Die", humanizeToken(dieSource, null, ctx));
    if (abilityChoice?.length) list.kv("可选属性", "Ability Choice", joinTokens(abilityChoice, ABILITY_LABELS, ctx, " / "));
    if (scaling) list.kv("成长", "Scaling", renderScalingSpec(scaling, ctx));
    return {parts: list};
  },
  heal: op => ctx => {
    const {target, guard, choiceOption, optional, fidelity, basisRefs, op: opKind, formula, healKind, scaling, duration, rolledBy, requiresSpendHitDie, requiresConsumption, addConMod, ...rest} = op;
    assertExhausted(rest);
    omitFields(target, guard, choiceOption, optional, fidelity, basisRefs, opKind);
    const list = createPartList(ctx);
    if (formula != null) list.push(renderFormula(formula, ctx));
    if (healKind) list.push(humanizeToken(healKind, null, ctx));
    if (duration) list.kv("持续", "Duration", typeof duration === "string" ? humanizeToken(duration, UNIT_LABELS, ctx) : renderLifecycleDuration(duration, ctx));
    if (rolledBy) list.kv("掷骰者", "Rolled by", humanizeToken(rolledBy, TARGET_LABELS, ctx));
    list.bool(requiresSpendHitDie, "须消耗生命骰", "Requires Hit Die");
    if (typeof requiresConsumption === "string") list.kv("消耗要求", "Requires", humanizeToken(requiresConsumption, null, ctx));
    else list.bool(requiresConsumption, "须消耗资源", "Requires consumption");
    list.bool(addConMod, "+体质调整值", "+CON Mod");
    if (scaling) list.push(el("span", "uni-mech-tag", [L("升环/成长：", "Scaling: ", ctx), renderScalingSpec(scaling, ctx)]));
    return {parts: list};
  },
  apply_effect: op => ctx => {
    const {target, guard, choiceOption, optional, fidelity, basisRefs, op: opKind, effectId, retroactiveToTrigger, targetFilter, linkedTarget, maxCrBase, maxCrScaling, ...rest} = op;
    assertExhausted(rest);
    omitFields(target, guard, choiceOption, optional, fidelity, basisRefs, opKind);
    const list = createPartList(ctx);
    list.push(renderEffectRef(effectId, ctx));
    list.bool(retroactiveToTrigger, "溯及触发本次攻击", "Retroactive to trigger");
    if (linkedTarget) list.kv("关联目标", "Linked", humanizeToken(linkedTarget, TARGET_LABELS, ctx));
    if (maxCrBase != null) list.kv("基础最大 CR", "Max CR", humanizeFormula(maxCrBase, ctx));
    if (maxCrScaling) list.kv("CR 成长", "CR Scaling", renderScalingSpec(maxCrScaling, ctx));
    if (targetFilter) list.kv("目标筛选", "Filter", renderFilterOrCondition(targetFilter, ctx));
    return {parts: list};
  },
  extend_effect: op => ctx => {
    const {target, guard, choiceOption, optional, fidelity, basisRefs, op: opKind, effectId, refreshTo, ...rest} = op;
    assertExhausted(rest);
    omitFields(target, guard, choiceOption, optional, fidelity, basisRefs, opKind);
    const list = createPartList(ctx);
    if (effectId) list.push(renderEffectRef(effectId, ctx));
    if (refreshTo) list.kv("刷新至", "Refresh to", typeof refreshTo === "string" ? humanizeToken(refreshTo, UNIT_LABELS, ctx) : renderLifecycleDuration(refreshTo, ctx));
    return {parts: list};
  },
  remove_effect: op => ctx => {
    const {target, guard, choiceOption, optional, fidelity, basisRefs, op: opKind, effectId, endsLinkedEffects, scope, ...rest} = op;
    assertExhausted(rest);
    omitFields(target, guard, choiceOption, optional, fidelity, basisRefs, opKind);
    const list = createPartList(ctx);
    if (effectId) list.push(renderEffectRef(effectId, ctx));
    list.bool(endsLinkedEffects, "同时终止关联效果", "Ends linked effects");
    if (scope) list.push(humanizeToken(scope, null, ctx));
    return {parts: list};
  },
  transfer_effect: op => ctx => {
    const {target, guard, choiceOption, optional, fidelity, basisRefs, op: opKind, effectId, to, ...rest} = op;
    assertExhausted(rest);
    omitFields(target, guard, choiceOption, optional, fidelity, basisRefs, opKind);
    const list = createPartList(ctx);
    if (effectId) list.push(renderEffectRef(effectId, ctx));
    if (to) list.kv("转移至", "To", humanizeToken(to, TARGET_LABELS, ctx));
    return {parts: list};
  },
  apply_condition: op => ctx => {
    const {target, guard, choiceOption, optional, fidelity, basisRefs, op: opKind, condition, conditionEntityId, persistsAfterSourceEnds, source, ...rest} = op;
    assertExhausted(rest);
    omitFields(target, guard, choiceOption, optional, fidelity, basisRefs, opKind);
    const list = createPartList(ctx);
    const cid = conditionEntityId || condition;
    if (cid) list.push(renderRefLink(cid, ctx));
    if (source) list.kv("来源", "Source", humanizeToken(source, TARGET_LABELS, ctx));
    list.bool(persistsAfterSourceEnds, "源效果结束后仍保留", "Persists after source ends");
    return {parts: list};
  },
  remove_condition: op => ctx => {
    const {target, guard, choiceOption, optional, fidelity, basisRefs, op: opKind, conditions, endsLinkedEffects, levels, endWhenZero, alsoCuresDisease, selectionMode, perTarget, ...rest} = op;
    assertExhausted(rest);
    omitFields(target, guard, choiceOption, optional, fidelity, basisRefs, opKind);
    const list = createPartList(ctx);
    if (conditions?.length) list.push(joinRefLinks(conditions, ctx));
    if (levels != null) list.push(L(`降低 ${humanizeFormula(levels, ctx)} 级`, `-${humanizeFormula(levels, ctx)} level(s)`, ctx));
    list.bool(endWhenZero, "归零时结束", "Ends at 0");
    list.bool(alsoCuresDisease, "同时治愈疾病", "Also cures disease");
    list.bool(endsLinkedEffects, "终止关联效果", "Ends linked effects");
    if (selectionMode) list.push(humanizeToken(selectionMode, null, ctx));
    if (perTarget != null) list.push(L(`每目标 ${perTarget} 项`, `${perTarget}/target`, ctx));
    return {parts: list};
  },
  forced_move: op => ctx => {
    const {target, guard, choiceOption, optional, fidelity, basisRefs, op: opKind, direction, distanceFt, upTo, destination, maxSizeStepsLarger, targetMaxSize, filter, provokesOpportunityAttacks, requiresUnobstructedPath, destinationOnSurface, arrivalTiming, scaling, ...rest} = op;
    assertExhausted(rest);
    omitFields(target, guard, choiceOption, optional, fidelity, basisRefs, opKind);
    const list = createPartList(ctx);
    if (direction) list.push(humanizeToken(direction, null, ctx));
    if (distanceFt != null) list.push(`${upTo ? L("至多 ", "up to ", ctx) : ""}${humanizeFormula(distanceFt, ctx)} ${L("尺", "ft.", ctx)}`);
    else if (upTo) list.push(L("至多", "Up to", ctx));
    if (destination) list.kv("落点", "To", humanizeToken(destination, TARGET_LABELS, ctx));
    if (targetMaxSize) list.kv("最大体型", "Max Size", humanizeToken(targetMaxSize, null, ctx));
    if (maxSizeStepsLarger != null) list.push(L(`体型差 ≤+${maxSizeStepsLarger}`, `≤+${maxSizeStepsLarger} size steps`, ctx));
    list.bool(provokesOpportunityAttacks, "触发借机", "Provokes OA", "不触发借机", "No OA");
    list.bool(requiresUnobstructedPath, "须无阻路径", "Unobstructed path");
    list.bool(destinationOnSurface, "须落于表面", "On surface");
    if (arrivalTiming) list.kv("到达时机", "Arrival", humanizeToken(arrivalTiming, RESET_LABELS, ctx));
    if (scaling) list.kv("成长", "Scaling", renderScalingSpec(scaling, ctx));
    if (filter) list.kv("筛选", "Filter", renderFilterOrCondition(filter, ctx));
    return {parts: list};
  },
  voluntary_move: op => ctx => {
    const {target, guard, choiceOption, optional, fidelity, basisRefs, op: opKind, moveKind, distanceFt, maxDistanceFt, destination, provokesOpportunityAttacks, exemptOpportunityAttackSources, costMovementFt, usesTargetReaction, magical, requiresSight, requiresUnoccupied, passesThroughObjects, blockedBy, disembarkRadiusFt, targetFilter, ...rest} = op;
    assertExhausted(rest);
    omitFields(target, guard, choiceOption, optional, fidelity, basisRefs, opKind);
    const list = createPartList(ctx);
    if (moveKind) list.push(humanizeToken(moveKind, null, ctx));
    if (distanceFt != null) list.push(`${humanizeFormula(distanceFt, ctx)} ${L("尺", "ft.", ctx)}`);
    if (maxDistanceFt != null) list.push(L(`至多 ${humanizeFormula(maxDistanceFt, ctx)} 尺`, `up to ${humanizeFormula(maxDistanceFt, ctx)} ft.`, ctx));
    if (destination) list.kv("落点", "To", humanizeToken(destination, TARGET_LABELS, ctx));
    if (costMovementFt != null) list.kv("耗移动力", "Move Cost", `${humanizeFormula(costMovementFt, ctx)} ${L("尺", "ft.", ctx)}`);
    list.bool(magical, "魔法位移", "Magical");
    list.bool(usesTargetReaction, "消耗目标反应", "Uses target Reaction");
    if (provokesOpportunityAttacks === false) list.push(L("不触发借机", "No OA", ctx));
    else if (provokesOpportunityAttacks === true) list.push(L("触发借机", "Provokes OA", ctx));
    else if (typeof provokesOpportunityAttacks === "string") list.kv("借机", "OA", humanizeToken(provokesOpportunityAttacks, null, ctx));
    if (exemptOpportunityAttackSources?.length) list.kv("免借机来源", "No OA from", joinTokens(exemptOpportunityAttackSources, TARGET_LABELS, ctx));
    list.bool(requiresSight, "须可见落点", "Requires sight");
    list.bool(requiresUnoccupied, "须未被占据", "Unoccupied");
    list.bool(passesThroughObjects, "可穿物件", "Passes through objects");
    if (blockedBy?.length) list.kv("受阻于", "Blocked by", joinTokens(blockedBy, null, ctx));
    if (disembarkRadiusFt != null) list.kv("下船半径", "Disembark", `${disembarkRadiusFt} ${L("尺", "ft.", ctx)}`);
    if (targetFilter) list.kv("目标", "Target", renderFilterOrCondition(targetFilter, ctx));
    return {parts: list};
  },
  swap_positions: op => ctx => {
    const {target, guard, choiceOption, optional, fidelity, basisRefs, op: opKind, withTarget, moveKind, costMovementFt, maxDistanceFt, magical, willingOnly, provokesOpportunityAttacks, ...rest} = op;
    assertExhausted(rest);
    omitFields(target, guard, choiceOption, optional, fidelity, basisRefs, opKind);
    const list = createPartList(ctx);
    if (withTarget) list.kv("交换对象", "With", humanizeToken(withTarget, TARGET_LABELS, ctx));
    if (moveKind) list.push(humanizeToken(moveKind, null, ctx));
    if (maxDistanceFt != null) list.push(L(`最远 ${humanizeFormula(maxDistanceFt, ctx)} 尺`, `up to ${humanizeFormula(maxDistanceFt, ctx)} ft.`, ctx));
    if (costMovementFt != null) list.push(L(`耗 ${humanizeFormula(costMovementFt, ctx)} 尺移动`, `costs ${humanizeFormula(costMovementFt, ctx)} ft. move`, ctx));
    list.bool(magical, "魔法", "Magical");
    list.bool(willingOnly, "须自愿", "Willing only");
    list.bool(provokesOpportunityAttacks, "触发借机", "Provokes OA", "不触发借机", "No OA");
    return {parts: list};
  },
  redirect_attack: op => ctx => {
    const {target, guard, choiceOption, optional, fidelity, basisRefs, op: opKind, fromTarget, toTarget, preserveRoll, recheckAc, rangeFt, ...rest} = op;
    assertExhausted(rest);
    omitFields(target, guard, choiceOption, optional, fidelity, basisRefs, opKind);
    const list = createPartList(ctx);
    if (fromTarget || toTarget) {
      list.push(`${fromTarget ? humanizeToken(fromTarget, TARGET_LABELS, ctx) : "?"} → ${toTarget ? humanizeToken(toTarget, TARGET_LABELS, ctx) : "?"}`);
    }
    if (rangeFt != null) list.push(`${humanizeFormula(rangeFt, ctx)} ${L("尺", "ft.", ctx)}`);
    list.bool(preserveRoll, "沿用原攻击检定", "Preserve roll");
    list.bool(recheckAc, "重比新目标 AC", "Recheck AC");
    return {parts: list};
  },
  cast_spell: op => ctx => {
    const {
      target, guard, choiceOption, optional, fidelity, basisRefs, op: opKind,
      spellId, spellFromGrant, spellFilter, withoutSpellSlot, requiresSpellSlot, atWill,
      castAtLevel, maxSpellLevel, requiredCastingTime, useRegularCastingTime,
      ignoreRitualTimeExtension, withoutComponents, noMaterialComponents, ability,
      castingAbilityFromChoice, saveDc, attackBonus, spellOverrides,
      ...rest
    } = op;
    assertExhausted(rest);
    omitFields(target, guard, choiceOption, optional, fidelity, basisRefs, opKind);
    const list = createPartList(ctx);
    if (spellId) list.push(renderRefLink(spellId, ctx));
    if (spellFromGrant) list.kv("授予法术", "From Grant", humanizeToken(spellFromGrant, null, ctx));
    if (castAtLevel != null) list.push(L(`${humanizeFormula(castAtLevel, ctx)} 环施放`, `Lv ${humanizeFormula(castAtLevel, ctx)}`, ctx));
    if (maxSpellLevel != null) list.push(L(`最高 ${humanizeFormula(maxSpellLevel, ctx)} 环`, `Max Lv ${humanizeFormula(maxSpellLevel, ctx)}`, ctx));
    if (ability) list.kv("施法属性", "Ability", humanizeToken(ability, ABILITY_LABELS, ctx));
    if (castingAbilityFromChoice) list.push(renderChoiceRefTag(castingAbilityFromChoice, null, ctx));
    if (saveDc != null) list.kv("豁免 DC", "DC", renderFormula(saveDc, ctx));
    if (attackBonus != null) list.kv("法术攻击", "Atk", renderFormula(attackBonus, ctx));
    list.bool(withoutSpellSlot, "免法术位", "No Slot");
    list.bool(requiresSpellSlot, "须消耗法术位", "Uses Slot");
    list.bool(atWill, "随意", "At Will");
    if (Array.isArray(withoutComponents)) list.kv("免除成分", "No Components", joinTokens(withoutComponents, null, ctx));
    else list.bool(withoutComponents, "免全部成分", "No Components");
    list.bool(noMaterialComponents, "免材料成分", "No M");
    list.bool(useRegularCastingTime, "按原施法时间", "Normal Casting Time");
    list.bool(ignoreRitualTimeExtension, "免仪式加时", "No ritual extra time");
    if (requiredCastingTime) list.kv("限定施法时间", "Req. Cast Time", humanizeToken(requiredCastingTime, ACTIVATION_LABELS, ctx));
    if (spellFilter) list.kv("法术筛选", "Filter", renderClosedValue(spellFilter, ctx));
    if (spellOverrides) list.kv("覆写", "Overrides", renderClosedValue(spellOverrides, ctx));
    return {parts: list};
  },
  modify_spell_cast: op => ctx => {
    const {target, guard, choiceOption, optional, fidelity, basisRefs, op: opKind, mutations, ...rest} = op;
    assertExhausted(rest);
    omitFields(target, guard, choiceOption, optional, fidelity, basisRefs, opKind);
    const list = createPartList(ctx);
    list.push(renderModifySpellMutations(mutations, ctx));
    return {parts: list};
  },
  replace_oa_with_spell_cast: op => ctx => {
    const {target, guard, choiceOption, optional, fidelity, basisRefs, op: opKind, castingTime, singleTargetOnly, ...rest} = op;
    assertExhausted(rest);
    omitFields(target, guard, choiceOption, optional, fidelity, basisRefs, opKind);
    const list = createPartList(ctx);
    if (castingTime) list.kv("限定施法时间", "Cast Time", humanizeToken(castingTime, ACTIVATION_LABELS, ctx));
    list.bool(singleTargetOnly, "仅限单目标法术", "Single-target only");
    return {parts: list};
  },
  spell_save_exemption: op => ctx => {
    const {target, guard, choiceOption, optional, fidelity, basisRefs, op: opKind, maxTargets, autoSucceedSave, halfDamageOnSuccessBecomesZero, ...rest} = op;
    assertExhausted(rest);
    omitFields(target, guard, choiceOption, optional, fidelity, basisRefs, opKind);
    const list = createPartList(ctx);
    if (maxTargets != null) list.kv("保护目标数", "Max Targets", renderFormula(maxTargets, ctx));
    list.bool(autoSucceedSave, "自动豁免成功", "Auto-succeed save");
    list.bool(halfDamageOnSuccessBecomesZero, "豁免半伤改免伤", "Half damage → 0");
    return {parts: list};
  },
  summon: op => ctx => {
    const {target, guard, choiceOption, optional, fidelity, basisRefs, op: opKind, entityId, count, duration, filter, ...rest} = op;
    assertExhausted(rest);
    omitFields(target, guard, choiceOption, optional, fidelity, basisRefs, opKind);
    const list = createPartList(ctx);
    if (entityId) list.push(renderRefLink(entityId, ctx));
    if (count != null) list.push(`×${humanizeFormula(count, ctx)}`);
    if (duration) list.kv("持续", "Duration", typeof duration === "string" ? humanizeToken(duration, UNIT_LABELS, ctx) : renderLifecycleDuration(duration, ctx));
    if (filter) list.kv("配置", "Config", renderClosedValue(filter, ctx));
    return {parts: list};
  },
  follow_up_gate: op => ctx => {
    const {target, guard, choiceOption, optional, fidelity, basisRefs, op: opKind, gate, branches, targeting, stopsMovementForTurn, ...rest} = op;
    assertExhausted(rest);
    omitFields(target, guard, choiceOption, optional, fidelity, basisRefs, opKind);
    const list = createPartList(ctx);
    list.push(renderGate(gate, ctx));
    if (targeting) list.kv("目标", "Target", renderTargeting(targeting, ctx));
    list.bool(stopsMovementForTurn, "本回合停止移动", "Stops movement this turn");
    const sub = renderBranchesWrap(branches, ctx);
    return {parts: list, sub};
  },
  conditional_branch: op => ctx => {
    const {target, guard, choiceOption, optional, fidelity, basisRefs, op: opKind, condition, label, rollFormula, equals, min, max, thenOps, elseOps, ...rest} = op;
    assertExhausted(rest);
    omitFields(target, guard, choiceOption, optional, fidelity, basisRefs, opKind);
    const list = createPartList(ctx);
    const cLbl = pickText(label, ctx) || formatConditionNode(condition, ctx);
    if (cLbl) list.push(cLbl);
    if (rollFormula != null) {
      const rf = document.createDocumentFragment();
      rf.append(renderFormula(rollFormula, ctx));
      if (equals != null) rf.append(` = ${humanizeFormula(equals, ctx)}`);
      if (min != null) rf.append(` ≥ ${humanizeFormula(min, ctx)}`);
      if (max != null) rf.append(` ≤ ${humanizeFormula(max, ctx)}`);
      list.push(rf);
    }
    const subWrap = el("div", "uni-mech-subbranches");
    if (thenOps?.length) subWrap.append(renderOpBranchBlock(L("满足条件", "Then", ctx), thenOps, ctx));
    if (elseOps?.length) subWrap.append(renderOpBranchBlock(L("否则", "Else", ctx), elseOps, ctx));
    return {parts: list, sub: subWrap.childElementCount ? subWrap : null};
  },
  roll_table_dispatch: op => ctx => {
    const {target, guard, choiceOption, optional, fidelity, basisRefs, op: opKind, die, mode, choiceRef, tableEntityId, label, perTarget, rerollValues, selectableRange, rollModifier, rows, scaling, ...rest} = op;
    assertExhausted(rest);
    omitFields(target, guard, choiceOption, optional, fidelity, basisRefs, opKind);
    const list = createPartList(ctx);
    if (mode === "choose_row") list.push(L("自选表格行", "Choose Table Row", ctx));
    else if (die) list.push(renderFormula(die, ctx));
    else if (mode) list.push(humanizeToken(mode, null, ctx));
    if (label) list.push(pickText(label, ctx));
    if (tableEntityId) list.push(renderRefLink(tableEntityId, ctx));
    if (choiceRef) list.push(renderChoiceRefTag(choiceRef, null, ctx));
    if (selectableRange?.length === 2) list.push(L(`可选行 ${selectableRange[0]}–${selectableRange[1]}`, `Rows ${selectableRange[0]}–${selectableRange[1]}`, ctx));
    if (rerollValues?.length) list.kv("重掷值", "Reroll", rerollValues.join("/"));
    if (rollModifier != null) list.kv("掷骰修正", "Roll Mod", renderFormula(rollModifier, ctx));
    list.bool(perTarget, "逐目标独立掷骰", "Per Target");
    if (scaling) list.kv("成长", "Scaling", renderScalingSpec(scaling, ctx));

    const subWrap = el("div", "uni-mech-subbranches");
    for (const row of rows || []) {
      const {min, max, label: rLabel, ops: rOps, rerollCount, ignoreValueOnReroll, basisRefs: rRefs, ...rRest} = /** @type {RollTableRowNode} */ (row);
      assertExhausted(rRest);
      const bDiv = el("div", "uni-mech-branch");
      tagNodeMeta(bDiv, rRefs);
      const rangeLbl = min === max ? String(min) : `${min}–${max}`;
      const rl = pickText(rLabel, ctx);
      bDiv.append(el("span", "uni-mech-branch__lbl", rl ? `${rangeLbl} · ${rl}` : rangeLbl));
      const ul = el("ul", "uni-mech-op-list");
      for (const sop of rOps || []) ul.append(renderOpItem(sop, ctx));
      if (rerollCount != null) {
        const ign = ignoreValueOnReroll?.length ? L(`（忽略 ${ignoreValueOnReroll.join("/")}）`, ` (rerolling ${ignoreValueOnReroll.join("/")})`, ctx) : "";
        ul.append(el("li", "uni-mech-op", L(`重骰 ${rerollCount} 次${ign}`, `Roll ${rerollCount} times${ign}`, ctx)));
      }
      if (ul.childElementCount) bDiv.append(ul);
      subWrap.append(bDiv);
    }
    return {parts: list, sub: subWrap.childElementCount ? subWrap : null};
  },
  resource_change: op => ctx => {
    const {target, guard, choiceOption, optional, fidelity, basisRefs, op: opKind, pool, mode, amount, max, slotLevel, maxSlotLevel, temporary, scope, rollCondition, variantRuleEntityId, ...rest} = op;
    assertExhausted(rest);
    omitFields(target, guard, choiceOption, optional, fidelity, basisRefs, opKind);
    const list = createPartList(ctx);
    if (pool) {
      const pObj = ctx.poolsById[pool];
      list.push(pObj ? pickText(pObj.label, ctx, pool) : humanizeToken(pool, null, ctx));
    }
    if (mode) list.push(humanizeToken(mode, null, ctx));
    if (amount != null && typeof amount !== "boolean") list.push(renderFormula(amount, ctx));
    if (max != null) list.kv("上限", "Max", renderFormula(max, ctx));
    if (slotLevel != null) list.kv("法术位环阶", "Slot Lv", humanizeFormula(slotLevel, ctx));
    if (maxSlotLevel != null) list.kv("最高环阶", "Max Slot Lv", humanizeFormula(maxSlotLevel, ctx));
    list.bool(temporary, "临时", "Temporary");
    if (scope) list.push(humanizeToken(scope, null, ctx));
    if (rollCondition) list.kv("掷骰条件", "Roll Cond", renderRollCondition(rollCondition, ctx));
    if (variantRuleEntityId) list.push(renderRefLink(variantRuleEntityId, ctx));
    return {parts: list};
  },
  roll_modifier: op => ctx => {
    const {target, guard, choiceOption, optional, fidelity, basisRefs, op: opKind, mode, appliesTo, formula, mustUseNew, canFlipOutcome, recheckHit, replaceValuesAtMost, treatAs, rerollValues, dieCount, maxDice, targetCount, die, triggerDieValue, signFromChoice, outcomeOverride, damageTypeSelection, label, ...rest} = op;
    assertExhausted(rest);
    omitFields(target, guard, choiceOption, optional, fidelity, basisRefs, opKind);
    const list = createPartList(ctx);
    if (label) list.push(pickText(label, ctx));
    list.push(humanizeToken(mode, null, ctx));
    if (formula != null) list.push(renderFormula(formula, ctx));
    if (die) list.push(renderFormula(die, ctx));
    if (appliesTo) list.push(Array.isArray(appliesTo) ? joinTokens(appliesTo, null, ctx) : humanizeToken(appliesTo, null, ctx));
    if (outcomeOverride) list.kv("改判为", "Outcome", humanizeToken(outcomeOverride, null, ctx));
    if (rerollValues?.length) list.kv("重掷值", "Reroll", rerollValues.join("/"));
    if (replaceValuesAtMost != null) list.kv("替换 ≤", "Replace ≤", String(replaceValuesAtMost));
    if (treatAs != null) list.kv("视作", "Treat as", String(treatAs));
    if (triggerDieValue != null) list.kv("触发骰值", "Trigger die", String(triggerDieValue));
    if (dieCount != null) list.kv("骰数", "Dice", humanizeFormula(dieCount, ctx));
    if (maxDice != null) list.kv("最多骰数", "Max Dice", humanizeFormula(maxDice, ctx));
    if (targetCount != null) list.kv("目标数", "Targets", String(targetCount));
    if (signFromChoice) list.push(renderChoiceRefTag(signFromChoice, null, ctx));
    if (damageTypeSelection) {
      list.kv(
        "伤害选择",
        "Dmg Select",
        Array.isArray(damageTypeSelection) ? joinTokens(damageTypeSelection, DAMAGE_LABELS, ctx, " / ") : humanizeToken(damageTypeSelection, DAMAGE_LABELS, ctx)
      );
    }
    list.bool(mustUseNew, "须采用新结果", "Must use new roll");
    list.bool(canFlipOutcome, "可逆转判定", "Can flip outcome");
    list.bool(recheckHit, "重判命中", "Recheck hit");
    return {parts: list};
  },
  override_outcome: op => ctx => {
    const {target, guard, choiceOption, optional, fidelity, basisRefs, op: opKind, from, to, ...rest} = op;
    assertExhausted(rest);
    omitFields(target, guard, choiceOption, optional, fidelity, basisRefs, opKind);
    const list = createPartList(ctx);
    const f = from ? humanizeToken(from, null, ctx) : "";
    const t = to ? humanizeToken(to, null, ctx) : "";
    list.push(f ? `${f} → ${t}` : t);
    return {parts: list};
  },
  swap_initiative: op => ctx => {
    const {target, guard, choiceOption, optional, fidelity, basisRefs, op: opKind, ...rest} = op;
    assertExhausted(rest);
    omitFields(target, guard, choiceOption, optional, fidelity, basisRefs, opKind);
    const list = createPartList(ctx);
    list.push(L("与目标交换先攻顺位", "Swap initiative order with target", ctx));
    return {parts: list};
  },
  ac_modifier: op => ctx => {
    const {target, guard, choiceOption, optional, fidelity, basisRefs, op: opKind, formula, mode, ...rest} = op;
    assertExhausted(rest);
    omitFields(target, guard, choiceOption, optional, fidelity, basisRefs, opKind);
    const list = createPartList(ctx);
    if (mode) list.push(humanizeToken(mode, null, ctx));
    list.push(renderFormula(formula, ctx));
    return {parts: list};
  },
  grant_action: op => ctx => {
    const {target, guard, choiceOption, optional, fidelity, basisRefs, op: opKind, actionType, actionEntityId, allowedActionIds, excludedActionIds, activityRef, count, cost, timing, attackKind, weaponFilter, omitPositiveAbilityMod, ordering, isOpportunityAttack, consumesTargetReaction, summonRef, replacementOption, ...rest} = op;
    assertExhausted(rest);
    omitFields(target, guard, choiceOption, optional, fidelity, basisRefs, opKind);
    const list = createPartList(ctx);
    if (actionEntityId) list.push(renderRefLink(actionEntityId, ctx));
    if (activityRef) {
      const actObj = ctx.activitiesById[activityRef];
      list.push(actObj ? pickText(actObj.label, ctx, activityRef) : humanizeToken(activityRef, null, ctx));
    }
    if (actionType) list.push(humanizeToken(actionType, ACTIVATION_LABELS, ctx));
    if (count != null) list.push(`×${humanizeFormula(count, ctx)}`);
    if (allowedActionIds?.length) list.kv("允许动作", "Allowed", joinRefLinks(allowedActionIds, ctx));
    if (excludedActionIds?.length) list.kv("排除动作", "Excluded", joinRefLinks(excludedActionIds, ctx));
    if (attackKind) list.push(humanizeToken(attackKind, null, ctx));
    if (cost != null) {
      if (typeof cost === "string") {
        list.kv("消耗", "Cost", humanizeToken(cost, ACTIVATION_LABELS, ctx));
      } else {
        const {attacksReplaced, actionType: cAt, ...cRest} = /** @type {ActionCostDetailNode} */ (cost);
        assertExhausted(cRest);
        const bits = [];
        if (attacksReplaced != null) bits.push(L(`替代 ${attacksReplaced} 次攻击`, `Replaces ${attacksReplaced} attack(s)`, ctx));
        if (cAt) bits.push(humanizeToken(cAt, ACTIVATION_LABELS, ctx));
        list.kv("消耗", "Cost", bits.join(" · "));
      }
    }
    if (timing) list.kv("时点", "Timing", humanizeToken(timing, RESET_LABELS, ctx));
    if (ordering) list.kv("顺序", "Order", humanizeToken(ordering, null, ctx));
    if (summonRef) list.kv("召唤物", "Summon", humanizeToken(summonRef, null, ctx));
    list.bool(omitPositiveAbilityMod, "不加正值属性调整值", "No positive Ability Mod");
    list.bool(isOpportunityAttack, "视为借机攻击", "Opportunity Attack");
    list.bool(consumesTargetReaction, "消耗目标反应", "Uses target Reaction");
    if (weaponFilter) list.kv("武器", "Weapon", renderClosedValue(weaponFilter, ctx));
    if (replacementOption) {
      list.kv(
        "可替换",
        "Replacement",
        typeof replacementOption === "string" ? humanizeToken(replacementOption, null, ctx) : renderActionReplacement(replacementOption, ctx)
      );
    }
    return {parts: list};
  },
  ignite_objects: op => ctx => {
    const {target, guard, choiceOption, optional, fidelity, basisRefs, op: opKind, filter, ...rest} = op;
    assertExhausted(rest);
    omitFields(target, guard, choiceOption, optional, fidelity, basisRefs, opKind);
    const list = createPartList(ctx);
    if (filter) list.push(renderFilterOrCondition(filter, ctx));
    return {parts: list};
  },
  sense_check: op => ctx => {
    const {target, guard, choiceOption, optional, fidelity, basisRefs, op: opKind, ability, suggestedSkills, reveals, targetCategory, kind, questionCount, truthful, blockedBy, exampleCureSpellIds, summary, ...rest} = op;
    assertExhausted(rest);
    omitFields(target, guard, choiceOption, optional, fidelity, basisRefs, opKind);
    const list = createPartList(ctx);
    if (summary) list.push(pickText(summary, ctx));
    if (kind) list.push(humanizeToken(kind, null, ctx));
    if (ability) list.kv("属性", "Ability", humanizeToken(ability, ABILITY_LABELS, ctx));
    if (suggestedSkills?.length) list.kv("技能", "Skills", joinTokens(suggestedSkills, null, ctx));
    if (targetCategory) {
      list.kv(
        "对象",
        "Category",
        Array.isArray(targetCategory) ? joinTokens(targetCategory, null, ctx) : humanizeToken(targetCategory, null, ctx)
      );
    }
    if (reveals) {
      list.kv("揭示", "Reveals", Array.isArray(reveals) ? joinTokens(reveals, null, ctx) : humanizeToken(reveals, null, ctx));
    }
    if (questionCount != null) list.kv("问题数", "Questions", String(questionCount));
    list.bool(truthful, "如实作答", "Truthful");
    if (blockedBy) list.kv("受阻于", "Blocked by", Array.isArray(blockedBy) ? joinTokens(blockedBy, null, ctx) : formatSenseBlockedBy(blockedBy, ctx));
    if (exampleCureSpellIds?.length) list.kv("示例解除法术", "Example Cures", joinRefLinks(exampleCureSpellIds, ctx));
    return {parts: list};
  },
  transform: op => ctx => {
    const {target, guard, choiceOption, optional, fidelity, basisRefs, op: opKind, size, linkedEffectId, summary, ...rest} = op;
    assertExhausted(rest);
    omitFields(target, guard, choiceOption, optional, fidelity, basisRefs, opKind);
    const list = createPartList(ctx);
    if (summary) list.push(pickText(summary, ctx));
    if (size) list.kv("体型", "Size", humanizeToken(size, null, ctx));
    if (linkedEffectId) list.kv("关联效果", "Effect", renderEffectRef(linkedEffectId, ctx));
    return {parts: list};
  },
  create_object: op => ctx => {
    const {target, guard, choiceOption, optional, fidelity, basisRefs, op: opKind, objectKind, objectId, label, quantity, duration, size, ac, hp, maxConcurrent, usableBy, fromChoiceGroup, embeddedActivityRef, refillsPool, weaponCategories, damageImmunities, scaling, properties, ...rest} = op;
    assertExhausted(rest);
    omitFields(target, guard, choiceOption, optional, fidelity, basisRefs, opKind);
    const list = createPartList(ctx);
    if (label) list.push(el("strong", "uni-mech-title", pickText(label, ctx)));
    if (objectId) list.push(renderRefLink(objectId, ctx));
    if (objectKind) list.push(humanizeToken(objectKind, null, ctx));
    if (quantity != null) list.push(`×${humanizeFormula(quantity, ctx)}`);
    if (size) list.kv("体型", "Size", humanizeToken(size, null, ctx));
    if (ac != null) list.kv("AC", "AC", humanizeFormula(ac, ctx));
    if (hp != null) list.kv("HP", "HP", humanizeFormula(hp, ctx));
    if (duration) list.kv("持续", "Duration", typeof duration === "string" ? humanizeToken(duration, UNIT_LABELS, ctx) : renderLifecycleDuration(duration, ctx));
    if (maxConcurrent != null) list.kv("同时上限", "Max Concurrent", humanizeFormula(maxConcurrent, ctx));
    if (usableBy) list.kv("可用者", "Usable By", humanizeToken(usableBy, TARGET_LABELS, ctx));
    if (fromChoiceGroup) list.push(renderChoiceRefTag(fromChoiceGroup, null, ctx));
    if (embeddedActivityRef) list.kv("内嵌动作", "Activity", humanizeToken(embeddedActivityRef, null, ctx));
    if (refillsPool) list.kv("补充资源", "Refills", humanizeToken(refillsPool, null, ctx));
    if (weaponCategories?.length) list.kv("武器类别", "Weapons", joinTokens(weaponCategories, null, ctx));
    if (damageImmunities?.length) list.kv("免疫", "Immune", joinTokens(damageImmunities, DAMAGE_LABELS, ctx));
    if (scaling) list.kv("成长", "Scaling", renderScalingSpec(scaling, ctx));
    if (properties) list.kv("属性", "Props", renderClosedValue(properties, ctx));
    return {parts: list};
  },
  reposition_zone: op => ctx => {
    const {target, guard, choiceOption, optional, fidelity, basisRefs, op: opKind, effectId, distanceFt, mode, properties, ...rest} = op;
    assertExhausted(rest);
    omitFields(target, guard, choiceOption, optional, fidelity, basisRefs, opKind);
    const list = createPartList(ctx);
    if (effectId) list.push(renderEffectRef(effectId, ctx));
    if (mode) list.push(humanizeToken(mode, null, ctx));
    if (distanceFt != null) list.push(`${humanizeFormula(distanceFt, ctx)} ${L("尺", "ft.", ctx)}`);
    if (properties) list.push(renderClosedValue(properties, ctx));
    return {parts: list};
  },
  resize_zone: op => ctx => {
    const {target, guard, choiceOption, optional, fidelity, basisRefs, op: opKind, effectId, mode, deltaFt, sizeFt, maxSizeFt, ...rest} = op;
    assertExhausted(rest);
    omitFields(target, guard, choiceOption, optional, fidelity, basisRefs, opKind);
    const list = createPartList(ctx);
    if (effectId) list.push(renderEffectRef(effectId, ctx));
    if (mode) list.push(humanizeToken(mode, null, ctx));
    if (deltaFt != null) list.push(`${withSign(humanizeFormula(deltaFt, ctx), Number(deltaFt) > 0, false)} ${L("尺", "ft.", ctx)}`);
    if (sizeFt != null) list.push(`${humanizeFormula(sizeFt, ctx)} ${L("尺", "ft.", ctx)}`);
    if (maxSizeFt != null) list.kv("上限", "Max", `${humanizeFormula(maxSizeFt, ctx)} ${L("尺", "ft.", ctx)}`);
    return {parts: list};
  },
  instant_death: op => ctx => {
    const {target, guard, choiceOption, optional, fidelity, basisRefs, op: opKind, reason, bypassDeathSaves, ...rest} = op;
    assertExhausted(rest);
    omitFields(target, guard, choiceOption, optional, fidelity, basisRefs, opKind);
    const list = createPartList(ctx);
    if (reason) list.push(humanizeToken(reason, null, ctx));
    list.bool(bypassDeathSaves, "跳过死亡豁免", "Bypasses Death Saves");
    return {parts: list};
  },
  drop_held_items: op => ctx => {
    const {target, guard, choiceOption, optional, fidelity, basisRefs, op: opKind, scope, ...rest} = op;
    assertExhausted(rest);
    omitFields(target, guard, choiceOption, optional, fidelity, basisRefs, opKind);
    const list = createPartList(ctx);
    if (scope) list.push(humanizeToken(scope, null, ctx));
    return {parts: list};
  },
  note: op => ctx => {
    const {target, guard, choiceOption, optional, fidelity, basisRefs, op: opKind, summary, detail, entityIds, ...rest} = op;
    assertExhausted(rest);
    omitFields(target, guard, choiceOption, optional, fidelity, basisRefs, opKind);
    const list = createPartList(ctx);
    const sTxt = pickText(summary, ctx);
    const dTxt = pickText(detail, ctx);
    if (sTxt) list.push(sTxt);
    if (dTxt && dTxt !== sTxt) list.push(dTxt);
    if (entityIds?.length) list.push(joinRefLinks(entityIds, ctx));
    return {parts: list};
  },
};

/**
 * Render one branch block (`label` + `<ul>` of ops).
 * @param {string} label
 * @param {OpNode[]} ops
 * @param {MechCtx} ctx
 * @returns {HTMLElement}
 */
function renderOpBranchBlock(label, ops, ctx) {
  const bDiv = el("div", "uni-mech-branch");
  bDiv.append(el("span", "uni-mech-branch__lbl", label));
  const ul = el("ul", "uni-mech-op-list");
  for (const sop of ops) ul.append(renderOpItem(sop, ctx));
  bDiv.append(ul);
  return bDiv;
}

/**
 * Render `branches` map into a `.uni-mech-subbranches` wrapper.
 * @param {Record<string, OpNode[]>} branches
 * @param {MechCtx} ctx
 * @returns {HTMLElement | null}
 */
function renderBranchesWrap(branches, ctx) {
  const subWrap = el("div", "uni-mech-subbranches");
  for (const [bKey, bOps] of Object.entries(branches || {})) {
    if (!Array.isArray(bOps) || !bOps.length) continue;
    subWrap.append(renderOpBranchBlock(humanizeToken(bKey, BRANCH_LABELS, ctx), bOps, ctx));
  }
  return subWrap.childElementCount ? subWrap : null;
}

/**
 * Exhaustive `OpNode` list-item renderer.
 * @param {OpNode} op
 * @param {MechCtx} ctx
 * @returns {HTMLElement}
 */
export function renderOpItem(op, ctx) {
  const li = el("li", "uni-mech-op");
  li.dataset.op = op.op;
  tagNodeMeta(li, op.basisRefs, op.fidelity);
  li.append(el("span", "uni-mech-op__k", humanizeToken(op.op, OP_LABELS, ctx)));

  const {parts, sub} = OP_RENDERERS[op.op](/** @type {never} */ (op))(ctx);
  // Shared OpBase qualifiers (target, choiceOption, optional, guard, non-auto fidelity)
  if (op.target && op.target !== "target") {
    parts.kv("目标", "Target", humanizeToken(op.target, TARGET_LABELS, ctx));
  } else if (op.target === "target" && (op.op === "apply_effect" || op.op === "apply_condition" || op.op === "remove_condition" || op.op === "instant_death")) {
    parts.kv("目标", "Target", humanizeToken(op.target, TARGET_LABELS, ctx));
  }
  if (op.choiceOption) parts.push(renderChoiceRefTag(null, op.choiceOption, ctx));
  if (op.optional) parts.push(el("span", "uni-mech-tag", L("可选", "Optional", ctx)));
  parts.push(renderFidelityBadge(op.fidelity, ctx));
  parts.push(renderGuardBadge(op.guard, ctx));

  const content = el("span", "uni-mech-op__v");
  content.append(parts.toFragment());
  li.append(" ", content);
  if (sub) li.append(sub);
  return li;
}

// ---------------------------------------------------------------------------
// Exhaustive `ActivityNode`, `HookNode`, `EffectNode`, `UnmodeledItemNode`
// ---------------------------------------------------------------------------

/**
 * Format `ActivationNode` cleanly (fixes `cost === 0` bug!).
 * @param {ActivationNode} actv
 * @param {MechCtx} ctx
 * @returns {HTMLElement[]}
 */
function renderActivationTags(actv, ctx) {
  const {type, cost, triggerGuard, triggerText, ...rest} = actv;
  assertExhausted(rest);
  /** @type {HTMLElement[]} */
  const tags = [];
  const aType = humanizeToken(type, ACTIVATION_LABELS, ctx);
  const aCost = cost != null && cost !== 0 && cost !== 1 ? `${humanizeFormula(cost, ctx)} ` : "";
  if (aType) tags.push(el("span", "uni-mech-tag uni-mech-tag--act", `${aCost}${aType}`));
  const tTxt = pickText(triggerText, ctx);
  const tgTxt = formatConditionNode(triggerGuard, ctx);
  if (tTxt) {
    const tEl = el("span", "uni-mech-tag", tTxt);
    if (tgTxt && tgTxt !== tTxt) tEl.title = tgTxt;
    tags.push(tEl);
  } else if (tgTxt) {
    tags.push(el("span", "uni-mech-tag", tgTxt));
  }
  return tags;
}

/**
 * Exhaustive `ActivityNode` card renderer (consumes all 15 fields; omits noisy `fieldBasis` chips).
 * @param {ActivityNode} act
 * @param {MechCtx} ctx
 * @returns {HTMLElement}
 */
export function renderActivityCard(act, ctx) {
  const {
    id,
    label,
    choiceRef,
    optionId,
    guard,
    activation,
    consumption,
    targeting,
    gate,
    branches,
    scaling,
    frequency,
    fidelity,
    basisRefs,
    fieldBasis,
    ...rest
  } = act;
  assertExhausted(rest);
  omitFields(fieldBasis); // Noisy provenance pills intentionally omitted for reviewer clarity

  const box = el("div", "uni-mech-card-item uni-mech-activity");
  box.dataset.activityId = id;
  tagNodeMeta(box, basisRefs, fidelity);

  const head = el("div", "uni-mech-item-head");
  head.append(el("span", "uni-mech-badge uni-mech-badge--act", L("动作", "Action", ctx)));
  const title = pickText(label, ctx, humanizeToken(id, null, ctx));
  if (title) head.append(el("strong", "uni-mech-title", title));
  for (const t of renderActivationTags(activation, ctx)) head.append(t);
  if (frequency) head.append(el("span", "uni-mech-tag", formatFrequency(frequency, ctx)));
  const fidEl = renderFidelityBadge(fidelity, ctx);
  if (fidEl) head.append(fidEl);
  const guardEl = renderGuardBadge(guard, ctx);
  if (guardEl) head.append(guardEl);
  const choiceEl = renderChoiceRefTag(choiceRef, optionId, ctx);
  if (choiceEl) head.append(choiceEl);
  box.append(head);

  const meta = el("div", "uni-mech-meta-row");
  const cons = renderConsumptionList(consumption, ctx);
  if (cons) meta.append(el("span", "uni-mech-kv", [el("b", "", L("消耗：", "Cost: ", ctx)), cons]));
  const tgt = renderTargeting(targeting, ctx);
  if (tgt && (tgt.textContent || "").trim()) meta.append(el("span", "uni-mech-kv", [el("b", "", L("目标/范围：", "Target: ", ctx)), tgt]));
  const gateNode = renderGate(gate, ctx);
  if ((gateNode.textContent || "").trim()) meta.append(el("span", "uni-mech-kv", [el("b", "", L("判定：", "Check / Save: ", ctx)), gateNode]));
  if (scaling) meta.append(el("span", "uni-mech-kv", [el("b", "", L("成长：", "Scaling: ", ctx)), renderScalingSpec(scaling, ctx)]));
  if (meta.childElementCount) box.append(meta);

  for (const [bKey, bOps] of Object.entries(branches || {})) {
    if (!Array.isArray(bOps) || !bOps.length) continue;
    box.append(renderOpBranchBlock(humanizeToken(bKey, BRANCH_LABELS, ctx), bOps, ctx));
  }
  return box;
}

/**
 * Exhaustive `HookNode` card renderer (consumes all 12 + 4 fields).
 * @param {HookNode} hk
 * @param {MechCtx} ctx
 * @returns {HTMLElement}
 */
export function renderHookCard(hk, ctx) {
  const {id, label, choiceRef, optionId, guard, event, filter, frequency, consumption, intervention, fidelity, basisRefs, ...rest} = hk;
  assertExhausted(rest);
  const {mode, actionCost, prompt, ops, ...iRest} = intervention;
  assertExhausted(iRest);

  const box = el("div", "uni-mech-card-item uni-mech-hook-box");
  tagNodeMeta(box, basisRefs, fidelity);

  const head = el("div", "uni-mech-item-head");
  head.append(el("span", "uni-mech-badge uni-mech-badge--hook", humanizeToken(event, HOOK_EVENT_LABELS, ctx)));
  const title = pickText(label, ctx, humanizeToken(id, null, ctx));
  if (title) head.append(el("strong", "uni-mech-title", title));
  if (actionCost) head.append(el("span", "uni-mech-tag uni-mech-tag--act", humanizeToken(actionCost, ACTIVATION_LABELS, ctx)));
  head.append(el("span", "uni-mech-tag", humanizeToken(mode, INTERVENTION_LABELS, ctx)));
  if (frequency) head.append(el("span", "uni-mech-tag", formatFrequency(frequency, ctx)));
  const fidEl = renderFidelityBadge(fidelity, ctx);
  if (fidEl) head.append(fidEl);
  const guardEl = renderGuardBadge(guard, ctx);
  if (guardEl) head.append(guardEl);
  const choiceEl = renderChoiceRefTag(choiceRef, optionId, ctx);
  if (choiceEl) head.append(choiceEl);
  box.append(head);

  const meta = el("div", "uni-mech-meta-row");
  if (filter) {
    const ff = renderHookFilter(filter, ctx);
    if ((ff.textContent || "").trim()) {
      meta.append(el("span", "uni-mech-kv", [el("b", "", L("触发条件：", "Filter: ", ctx)), ff]));
    }
  }
  const cons = renderConsumptionList(consumption, ctx);
  if (cons) meta.append(el("span", "uni-mech-kv", [el("b", "", L("消耗：", "Cost: ", ctx)), cons]));
  const promptTxt = pickText(prompt, ctx);
  if (promptTxt) meta.append(el("span", "uni-mech-kv", [el("b", "", L("确认提示：", "Prompt: ", ctx)), promptTxt]));
  if (meta.childElementCount) box.append(meta);

  if (ops?.length) {
    const ul = el("ul", "uni-mech-op-list");
    for (const op of ops) ul.append(renderOpItem(op, ctx));
    box.append(ul);
  }
  return box;
}

/**
 * Exhaustive `StackingNode` renderer (now renders `exclusionGroup`!).
 * @param {StackingNode} st
 * @param {MechCtx} ctx
 * @returns {DocumentFragment}
 */
function renderStacking(st, ctx) {
  const {mode, maxStacks, onReapply, fatalAtStack, exclusionGroup, ...rest} = st;
  assertExhausted(rest);
  const list = createPartList(ctx);
  list.push(humanizeToken(mode, null, ctx));
  if (exclusionGroup) list.kv("互斥组", "Group", el("code", "uni-mech-formula", exclusionGroup));
  if (maxStacks != null) list.push(L(`上限 ${maxStacks} 层`, `Max ${maxStacks} stacks`, ctx));
  if (onReapply) list.kv("重复施加", "On Reapply", humanizeToken(onReapply, null, ctx));
  if (fatalAtStack != null) list.push(L(`满 ${fatalAtStack} 层即死`, `Fatal at ${fatalAtStack} stacks`, ctx));
  return list.toFragment();
}

/**
 * Exhaustive `RepeatSaveNode` renderer (consumes all 15 fields).
 * @param {RepeatSaveNode} rs
 * @param {MechCtx} ctx
 * @returns {DocumentFragment}
 */
function renderRepeatSave(rs, ctx) {
  const {
    timing,
    abilities,
    dc,
    endsEffectOnSuccess,
    onSuccess,
    successesToEnd,
    nonConsecutive,
    failuresToEscalate,
    failuresToLockDuration,
    maxFailuresToBind,
    lockedDuration,
    autoSucceedAfter,
    onFailEffectId,
    onEscalateEffectId,
    advantageOnDamageTrigger,
    ...rest
  } = rs;
  assertExhausted(rest);
  const list = createPartList(ctx);
  const head = [
    humanizeToken(timing, RESET_LABELS, ctx),
    abilities?.length ? joinTokens(abilities, ABILITY_LABELS, ctx, "/") : "",
    dc != null ? `DC ${humanizeFormula(dc, ctx)}` : "",
  ]
    .filter(Boolean)
    .join(" ");
  if (head) list.push(head);
  list.bool(endsEffectOnSuccess, "成功终止效果", "Ends on success", "成功不终止效果", "Does not end on success");
  if (onSuccess) list.kv("成功时", "On Success", humanizeToken(onSuccess, null, ctx));
  if (successesToEnd != null) list.push(L(`成功 ${successesToEnd} 次终止${nonConsecutive ? "（无需连续）" : ""}`, `${successesToEnd} successes to end${nonConsecutive ? " (non-consecutive)" : ""}`, ctx));
  else if (nonConsecutive) list.push(L("无需连续", "Non-consecutive", ctx));
  if (failuresToEscalate != null) list.push(L(`失败 ${failuresToEscalate} 次升级`, `${failuresToEscalate} failures to escalate`, ctx));
  if (failuresToLockDuration != null) list.push(L(`失败 ${failuresToLockDuration} 次锁定时长`, `${failuresToLockDuration} failures to lock`, ctx));
  if (maxFailuresToBind != null) list.push(L(`失败 ${maxFailuresToBind} 次绑定`, `${maxFailuresToBind} failures to bind`, ctx));
  if (lockedDuration) list.kv("锁定时长", "Locked", renderLifecycleDuration(lockedDuration, ctx));
  if (autoSucceedAfter) list.kv("自动成功", "Auto-succeed after", renderLifecycleDuration(autoSucceedAfter, ctx));
  if (onFailEffectId) list.kv("失败附加", "On Fail", renderEffectRef(onFailEffectId, ctx));
  if (onEscalateEffectId) list.kv("升级效果", "Escalate", renderEffectRef(onEscalateEffectId, ctx));
  list.bool(advantageOnDamageTrigger, "受伤触发时有优势", "Advantage on damage trigger");
  return list.toFragment();
}

/**
 * Exhaustive `PeriodicTriggerNode` renderer (consumes all 22 fields AND renders nested `ops`!).
 * @param {PeriodicTriggerNode} pt
 * @param {MechCtx} ctx
 * @returns {HTMLElement}
 */
function renderPeriodicTrigger(pt, ctx) {
  const {
    events,
    timing,
    interval,
    actor,
    action,
    scope,
    phases,
    maxPerCreaturePerTurn,
    guard,
    targeting,
    shape,
    radiusFt,
    affects,
    targetFilter,
    effect,
    die,
    roll,
    triggerValues,
    tableChoiceGroup,
    gracePeriodMinutes,
    breathHoldMinutesFormula,
    ops,
    ...rest
  } = pt;
  assertExhausted(rest);

  const wrap = el("div", "uni-mech-periodic");
  const head = el("div", "uni-mech-meta-row");
  const list = createPartList(ctx);
  if (events?.length) list.push(joinTokens(events, HOOK_EVENT_LABELS, ctx, " / "));
  if (timing) list.push(humanizeToken(timing, RESET_LABELS, ctx));
  if (interval) list.kv("间隔", "Interval", typeof interval === "string" ? humanizeToken(interval, UNIT_LABELS, ctx) : renderLifecycleDuration(interval, ctx));
  if (actor) list.kv("主体", "Actor", humanizeToken(actor, TARGET_LABELS, ctx));
  if (action) list.kv("动作", "Action", humanizeToken(action, ACTIVATION_LABELS, ctx));
  if (phases?.length) list.kv("阶段", "Phases", joinTokens(phases, RESET_LABELS, ctx));
  if (scope) list.push(humanizeToken(scope, null, ctx));
  if (maxPerCreaturePerTurn != null) list.push(L(`每生物每回合限 ${maxPerCreaturePerTurn} 次`, `Max ${maxPerCreaturePerTurn}/creature/turn`, ctx));
  if (shape || radiusFt != null) {
    const sh = shape ? humanizeToken(shape, SHAPE_LABELS, ctx) : "";
    const rad = radiusFt != null ? `${radiusFt} ${L("尺", "ft.", ctx)}` : "";
    list.push(`${rad} ${sh}`.trim());
  }
  if (affects) list.kv("作用对象", "Affects", humanizeToken(affects, TARGET_LABELS, ctx));
  if (targeting) list.kv("范围", "Target", renderTargeting(targeting, ctx));
  if (targetFilter) list.kv("筛选", "Filter", renderFilterOrCondition(targetFilter, ctx));
  if (guard) list.kv("前提", "If", formatConditionNode(guard, ctx));
  if (effect) list.push(humanizeToken(effect, null, ctx));
  if (die) list.kv("掷骰", "Die", renderFormula(die, ctx));
  if (roll) list.kv("骰式", "Roll", renderFormula(roll, ctx));
  if (triggerValues?.length) list.kv("触发值", "On", triggerValues.join("/"));
  if (tableChoiceGroup) list.push(renderChoiceRefTag(tableChoiceGroup, null, ctx));
  if (gracePeriodMinutes != null) list.kv("宽限", "Grace", `${humanizeFormula(gracePeriodMinutes, ctx)} ${L("分钟", "min", ctx)}`);
  if (breathHoldMinutesFormula) list.kv("屏息公式", "Breath Hold", renderFormula(breathHoldMinutesFormula, ctx));

  head.append(el("span", "uni-mech-kv", [el("b", "", L("周期触发：", "Periodic: ", ctx)), list.toFragment()]));
  wrap.append(head);

  if (ops?.length) {
    const ul = el("ul", "uni-mech-op-list");
    for (const op of ops) ul.append(renderOpItem(op, ctx));
    wrap.append(ul);
  }
  return wrap;
}

/**
 * Exhaustive `RollingExtensionNode` renderer (consumes all 16 fields).
 * @param {RollingExtensionNode} re
 * @param {MechCtx} ctx
 * @returns {DocumentFragment}
 */
function renderRollingExtension(re, ctx) {
  const {
    consecutiveDailyCasts,
    condition,
    extendBy,
    refreshTo,
    newDuration,
    maxDuration,
    triggers,
    action,
    requiredAction,
    activityId,
    cadence,
    per,
    until,
    onFullConcentrationDuration,
    consumesMaterialOnFinalCast,
    cureSpellId,
    ...rest
  } = re;
  assertExhausted(rest);
  const list = createPartList(ctx);
  if (consecutiveDailyCasts != null) list.push(L(`连续每日施法 ${consecutiveDailyCasts} 次`, `${consecutiveDailyCasts} consecutive daily casts`, ctx));
  if (triggers?.length) list.push(joinTokens(triggers, HOOK_EVENT_LABELS, ctx, " / "));
  if (condition) list.push(formatConditionNode(condition, ctx));
  if (action || requiredAction) list.kv("需动作", "Action", humanizeToken(action || requiredAction || "", ACTIVATION_LABELS, ctx));
  if (activityId) list.kv("动作", "Activity", humanizeToken(activityId, null, ctx));
  if (cadence) list.push(humanizeToken(cadence, RESET_LABELS, ctx));
  if (per) list.push(humanizeToken(per, RESET_LABELS, ctx));
  if (extendBy) list.kv("延长", "Extend", renderLifecycleDuration(extendBy, ctx));
  if (refreshTo) list.kv("刷新至", "Refresh to", typeof refreshTo === "string" ? humanizeToken(refreshTo, UNIT_LABELS, ctx) : renderLifecycleDuration(refreshTo, ctx));
  if (newDuration) list.kv("新时长", "New Duration", typeof newDuration === "string" ? humanizeToken(newDuration, UNIT_LABELS, ctx) : renderLifecycleDuration(newDuration, ctx));
  if (maxDuration) list.kv("最长", "Max", renderLifecycleDuration(maxDuration, ctx));
  if (until) list.kv("直至", "Until", humanizeToken(until, null, ctx));
  if (onFullConcentrationDuration) list.kv("满专注后", "After full conc.", humanizeToken(onFullConcentrationDuration, UNIT_LABELS, ctx));
  list.bool(consumesMaterialOnFinalCast, "末次施法消耗材料", "Consumes M on final cast");
  if (cureSpellId) list.kv("解除法术", "Cure", renderRefLink(cureSpellId, ctx));
  return list.toFragment();
}

/**
 * Exhaustive `EffectNode` + `LifecycleNode` card renderer.
 * @param {EffectNode} eff
 * @param {MechCtx} ctx
 * @returns {HTMLElement}
 */
export function renderEffectCard(eff, ctx) {
  const {
    id,
    label,
    carrier,
    choiceRef,
    optionId,
    guard,
    lifecycle,
    modifiers,
    hooks,
    basedOnActionId,
    objectStats,
    fidelity,
    basisRefs,
    ...rest
  } = eff;
  assertExhausted(rest);

  const {
    duration,
    concentration,
    endConditions,
    repeatSave,
    periodicTrigger,
    rollingExtension,
    stacking,
    destroyConjuredItemOnEnd,
    ...lcRest
  } = /** @type {LifecycleNode} */ (lifecycle);
  assertExhausted(lcRest);

  const box = el("div", "uni-mech-effect-card");
  box.dataset.mechEffectId = id;
  tagNodeMeta(box, basisRefs, fidelity);

  const head = el("div", "uni-mech-item-head");
  head.append(el("span", "uni-mech-badge uni-mech-badge--effect", humanizeToken(carrier, CARRIER_LABELS, ctx)));
  const title = pickText(label, ctx, humanizeToken(id, null, ctx));
  if (title) head.append(el("strong", "uni-mech-title", title));
  if (concentration) head.append(el("span", "uni-mech-tag uni-mech-tag--conc", L("专注", "Concentration", ctx)));
  if (duration) {
    const dFrag = renderLifecycleDuration(duration, ctx);
    if ((dFrag.textContent || "").trim()) head.append(el("span", "uni-mech-tag", dFrag));
  }
  const fidEl = renderFidelityBadge(fidelity, ctx);
  if (fidEl) head.append(fidEl);
  const guardEl = renderGuardBadge(guard, ctx);
  if (guardEl) head.append(guardEl);
  const choiceEl = renderChoiceRefTag(choiceRef, optionId, ctx);
  if (choiceEl) head.append(choiceEl);
  if (basedOnActionId) {
    head.append(el("span", "uni-mech-tag", [L("基于动作：", "Based on: ", ctx), renderRefLink(basedOnActionId, ctx)]));
  }
  box.append(head);

  const lcRow = el("div", "uni-mech-meta-row");
  if (stacking) lcRow.append(el("span", "uni-mech-kv", [el("b", "", L("叠层：", "Stacking: ", ctx)), renderStacking(stacking, ctx)]));
  if (repeatSave) lcRow.append(el("span", "uni-mech-kv", [el("b", "", L("重复豁免：", "Repeat Save: ", ctx)), renderRepeatSave(repeatSave, ctx)]));
  if (rollingExtension) lcRow.append(el("span", "uni-mech-kv", [el("b", "", L("续期：", "Extension: ", ctx)), renderRollingExtension(rollingExtension, ctx)]));
  if (endConditions?.length) {
    const ef = document.createDocumentFragment();
    endConditions.forEach((ec, i) => {
      if (i) ef.append(ctx.lang === "en" ? "; " : "；");
      ef.append(renderEndCondition(ec, ctx));
    });
    if ((ef.textContent || "").trim()) lcRow.append(el("span", "uni-mech-kv", [el("b", "", L("终止条件：", "Ends: ", ctx)), ef]));
  }
  if (destroyConjuredItemOnEnd) {
    lcRow.append(el("span", "uni-mech-kv", L("结束时摧毁造物", "Destroys conjured item on end", ctx)));
  }
  if (lcRow.childElementCount) box.append(lcRow);

  if (objectStats) {
    const osRow = el("div", "uni-mech-meta-row uni-mech-objstats");
    osRow.append(el("span", "uni-mech-kv", [el("b", "", L("造物属性：", "Object Stats: ", ctx)), renderObjectStats(objectStats, ctx)]));
    box.append(osRow);
  }

  if (periodicTrigger) {
    box.append(renderPeriodicTrigger(periodicTrigger, ctx));
  }

  if (modifiers?.length) {
    const ul = el("ul", "uni-mech-mod-list");
    for (const m of modifiers) ul.append(renderModifierRow(m, ctx));
    box.append(ul);
  }
  if (hooks?.length) {
    const hWrap = el("div", "uni-mech-effect-hooks");
    for (const hk of hooks) hWrap.append(renderHookCard(hk, ctx));
    box.append(hWrap);
  }
  return box;
}

/**
 * Exhaustive `UnmodeledItemNode` renderer (shows full category, proposedPrimitive, and reason clearly for reviewers; keeps 0 CJK in EN).
 * @param {UnmodeledItemNode} unm
 * @param {MechCtx} ctx
 * @returns {HTMLElement}
 */
export function renderUnmodeledBox(unm, ctx) {
  const {basisRefs, category, reason, proposedPrimitive, ...rest} = unm;
  assertExhausted(rest);

  const uBox = el("div", "uni-mech-card-item uni-mech-unmodeled");
  tagNodeMeta(uBox, basisRefs, "unmodeled");

  const head = el("div", "uni-mech-item-head");
  head.append(el("span", "uni-mech-badge uni-mech-badge--unmodeled", L("未建模 / 需人工裁定", "Unmodeled / Manual", ctx)));
  const catLbl = humanizeToken(category, UNMODELED_CATEGORY_LABELS, ctx);
  if (catLbl) head.append(el("span", "uni-mech-tag", catLbl));
  if (proposedPrimitive && !(ctx.lang === "en" && CJK_RE.test(proposedPrimitive))) {
    head.append(el("code", "uni-mech-formula uni-mech-primitive", proposedPrimitive));
  }
  uBox.append(head);

  const cleanReason =
    typeof reason === "string"
      ? (ctx.lang === "en" && CJK_RE.test(reason) ? "" : reason.replace(/^Schema\s+v[\d.]+\s*/i, "").trim() || reason.trim())
      : "";
  if (cleanReason) {
    uBox.append(el("div", "uni-mech-unmodeled__reason", cleanReason));
  }
  return uBox;
}
