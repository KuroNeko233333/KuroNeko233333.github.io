// @ts-check
// Exhaustive Formatters & Compile-Time Field-Consumption Primitives for Rule Blueprint v2.2 (`5etools-uni`).
// Every primary sub-model uses `assertExhausted(rest)` + `noUnusedLocals` or exhaustive variant dispatch
// against auto-generated `types/mechanics.d.ts` so schema changes fail `tsc --noEmit` immediately.

import {makeRoller, refHref} from "./ast-renderer.js?v=2e41ee97c5a0";
import {el} from "./kit/uni-dom.js?v=2e41ee97c5a0";
import {CLASS_SLUG_LABELS} from "./uni-routes.js?v=2e41ee97c5a0";
import {
  ABILITY_LABELS,
  ACTIVATION_LABELS,
  BRANCH_LABELS,
  CARRIER_LABELS,
  DAMAGE_LABELS,
  GRANT_LABELS,
  HOOK_EVENT_LABELS,
  MODIFIER_LABELS,
  OP_LABELS,
  READINESS_LABELS,
  RESET_LABELS,
} from "./uni-mechanics-vocab.js?v=2e41ee97c5a0";

export {
  ABILITY_LABELS,
  ACTIVATION_LABELS,
  BRANCH_LABELS,
  CARRIER_LABELS,
  DAMAGE_LABELS,
  GRANT_LABELS,
  HOOK_EVENT_LABELS,
  MODIFIER_LABELS,
  OP_LABELS,
  READINESS_LABELS,
  RESET_LABELS,
};

/** @typedef {import("../types/uni.js").UniLang} UniLang */
/** @typedef {import("../types/uni.js").ResolvedRefMeta} ResolvedRefMeta */
/** @typedef {import("../types/uni.js").BilingualPair} BilingualPair */
/** @typedef {import("../types/mechanics.js").BlueprintEdition} BlueprintEdition */
/** @typedef {import("../types/mechanics.js").BilingualText} BilingualText */
/** @typedef {import("../types/mechanics.js").ActivityNode} ActivityNode */
/** @typedef {import("../types/mechanics.js").AttackRepeatNode} AttackRepeatNode */
/** @typedef {import("../types/mechanics.js").CastingTimeOverrideNode} CastingTimeOverrideNode */
/** @typedef {import("../types/mechanics.js").CheckOptionNode} CheckOptionNode */
/** @typedef {import("../types/mechanics.js").ChoiceGroupNode} ChoiceGroupNode */
/** @typedef {import("../types/mechanics.js").ChoicePickRangeNode} ChoicePickRangeNode */
/** @typedef {import("../types/mechanics.js").ComponentsFilterNode} ComponentsFilterNode */
/** @typedef {import("../types/mechanics.js").ConditionLeafNode} ConditionLeafNode */
/** @typedef {import("../types/mechanics.js").ConditionNode} ConditionNode */
/** @typedef {import("../types/mechanics.js").ConsumptionNode} ConsumptionNode */
/** @typedef {import("../types/mechanics.js").CurrencyMapNode} CurrencyMapNode */
/** @typedef {import("../types/mechanics.js").DexCapOverrideNode} DexCapOverrideNode */
/** @typedef {import("../types/mechanics.js").Dimension3DNode} Dimension3DNode */
/** @typedef {import("../types/mechanics.js").DistanceBoundNode} DistanceBoundNode */
/** @typedef {import("../types/mechanics.js").DynamicCountNode} DynamicCountNode */
/** @typedef {import("../types/mechanics.js").EffectNode} EffectNode */
/** @typedef {import("../types/mechanics.js").EndConditionNode} EndConditionNode */
/** @typedef {import("../types/mechanics.js").FrequencyLimitNode} FrequencyLimitNode */
/** @typedef {import("../types/mechanics.js").GateNode} GateNode */
/** @typedef {import("../types/mechanics.js").GuardNode} GuardNode */
/** @typedef {import("../types/mechanics.js").HookFilterNode} HookFilterNode */
/** @typedef {import("../types/mechanics.js").IntRangeNode} IntRangeNode */
/** @typedef {import("../types/mechanics.js").LifecycleDurationNode} LifecycleDurationNode */
/** @typedef {import("../types/mechanics.js").MechanicsFidelityLevel} MechanicsFidelityLevel */
/** @typedef {import("../types/mechanics.js").ModifyDurationNode} ModifyDurationNode */
/** @typedef {import("../types/mechanics.js").ModifyExtraTargetsNode} ModifyExtraTargetsNode */
/** @typedef {import("../types/mechanics.js").ModifyRangeNode} ModifyRangeNode */
/** @typedef {import("../types/mechanics.js").ModifySpellMutationsNode} ModifySpellMutationsNode */
/** @typedef {import("../types/mechanics.js").ModifyTransmuteDamageNode} ModifyTransmuteDamageNode */
/** @typedef {import("../types/mechanics.js").MovementExtraCostNode} MovementExtraCostNode */
/** @typedef {import("../types/mechanics.js").ObjectStatsNode} ObjectStatsNode */
/** @typedef {import("../types/mechanics.js").ObstacleClearanceNode} ObstacleClearanceNode */
/** @typedef {import("../types/mechanics.js").PoolNode} PoolNode */
/** @typedef {import("../types/mechanics.js").PrerequisiteNode} PrerequisiteNode */
/** @typedef {import("../types/mechanics.js").RollConditionNode} RollConditionNode */
/** @typedef {import("../types/mechanics.js").ScalingSpecNode} ScalingSpecNode */
/** @typedef {import("../types/mechanics.js").ScalingTierEntryNode} ScalingTierEntryNode */
/** @typedef {import("../types/mechanics.js").SenseBlockedByNode} SenseBlockedByNode */
/** @typedef {import("../types/mechanics.js").SpeedMapNode} SpeedMapNode */
/** @typedef {import("../types/mechanics.js").TargetCountScalingNode} TargetCountScalingNode */
/** @typedef {import("../types/mechanics.js").TargetFilterNode} TargetFilterNode */
/** @typedef {import("../types/mechanics.js").TargetingAffectsNode} TargetingAffectsNode */
/** @typedef {import("../types/mechanics.js").TargetingNode} TargetingNode */
/** @typedef {import("../types/mechanics.js").TargetingRangeNode} TargetingRangeNode */
/** @typedef {import("../types/mechanics.js").TargetingTemplateNode} TargetingTemplateNode */
/** @typedef {import("../types/mechanics.js").WeaponFilterNode} WeaponFilterNode */
/** @typedef {import("../types/mechanics.js").WeaponPropertyNoteNode} WeaponPropertyNoteNode */

/**
 * Shared render context passed to every formatter so cross-references (`effectsById`, `poolsById`,
 * `choicesById`, `activitiesById`, `resolvedRefs`) are never accidentally omitted.
 * @typedef {{
 *   lang: UniLang;
 *   resolvedRefs: Record<string, ResolvedRefMeta>;
 *   effectsById: Record<string, EffectNode>;
 *   poolsById: Record<string, PoolNode>;
 *   choicesById: Record<string, ChoiceGroupNode>;
 *   activitiesById: Record<string, ActivityNode>;
 *   blueprintEdition: BlueprintEdition;
 *   onJumpEffect?: (effectId: string) => void;
 * }} MechCtx
 */

/** @typedef {string | Node} PartValue */

export const CJK_RE = /[\u4e00-\u9fff]/;

// ---------------------------------------------------------------------------
// Compile-Time Exhaustiveness Primitives
// ---------------------------------------------------------------------------

/**
 * Compile-time proof that all properties of an object were destructured.
 * Any unconsumed field makes `_rest` non-empty and fails `tsc --noEmit` (TS2345).
 * @param {Record<string, never>} _rest
 */
export function assertExhausted(_rest) {}

/**
 * Compile-time proof that a discriminated union switch/branch is exhaustive.
 * @param {never} _value
 * @returns {never}
 */
export function assertNever(_value) {
  throw new Error(`Unhandled mechanics schema variant: ${JSON.stringify(_value)}`);
}

/**
 * Explicit marker for fields intentionally omitted from direct text rendering
 * (e.g. internal IDs or `basisRefs` consumed by highlight bindings).
 * Works with `noUnusedLocals: true` so every omission is explicit and auditable.
 * @param {...unknown} _ignored
 */
export function omitFields(..._ignored) {}

/**
 * @template {object} T
 * @param {T} obj
 * @param {import("../types/mechanics.js").FieldPlan<T>} plan
 */
export function consumeFields(obj, plan) {
  for (const key of Object.keys(plan)) {
    const k = /** @type {keyof T} */ (key);
    const action = plan[k];
    if (action === "omit" || action === "combined") continue;
    const val = obj[k];
    if (val === undefined || val === null) continue;
    if (Array.isArray(val) && !val.length) continue;
    action(/** @type {NonNullable<T[keyof T]>} */ (val), obj);
  }
}

// ---------------------------------------------------------------------------
// Localized Vocabularies
// ---------------------------------------------------------------------------

/** @type {Record<string, BilingualPair>} */
export const FIDELITY_LABELS = {
  auto: ["自动", "Auto"],
  conditional_prompt: ["可选确认", "Prompt"],
  manual: ["手动裁定", "Manual"],
  unmodeled: ["未建模", "Unmodeled"],
};

/** @type {Record<string, BilingualPair>} */
export const INTERVENTION_LABELS = {
  automatic: ["自动触发", "Automatic"],
  prompt: ["可选确认", "Prompt"],
  reaction_prompt: ["反应确认", "Reaction Prompt"],
  optional: ["可选", "Optional"],
};

/** @type {Record<string, BilingualPair>} */
export const UNIT_LABELS = {
  turn: ["回合", "turn(s)"],
  round: ["轮", "round(s)"],
  minute: ["分钟", "minute(s)"],
  hour: ["小时", "hour(s)"],
  day: ["天", "day(s)"],
  week: ["周", "week(s)"],
  year: ["年", "year(s)"],
  permanent: ["永久", "Permanent"],
  instantaneous: ["立即", "Instantaneous"],
  until_dispelled: ["直至被驱散", "Until Dispelled"],
  until_rest: ["直至休息", "Until Rest"],
  until_next_turn: ["直至下回合", "Until Next Turn"],
  special: ["特殊", "Special"],
  ft: ["尺", "ft."],
  mile: ["里", "mile(s)"],
};

/** @type {Record<string, BilingualPair>} */
export const SHAPE_LABELS = {
  sphere: ["球状", "Sphere"],
  cube: ["立方", "Cube"],
  cone: ["锥状", "Cone"],
  line: ["线状", "Line"],
  cylinder: ["柱状", "Cylinder"],
  emanation: ["光环", "Emanation"],
  radius: ["半径", "Radius"],
  wall: ["墙状", "Wall"],
  square: ["方形", "Square"],
  hemisphere: ["半球", "Hemisphere"],
};

/** @type {Record<string, BilingualPair>} */
export const TARGET_LABELS = {
  self: ["自身", "Self"],
  creature: ["生物", "Creature"],
  ally: ["盟友", "Ally"],
  self_and_allies: ["自身与盟友", "Self & Allies"],
  enemy: ["敌人", "Enemy"],
  object: ["物件", "Object"],
  nonmagical_object: ["非魔法物件", "Nonmagical Object"],
  force_creation: ["力场造物", "Force Creation"],
  target_object: ["目标物件", "Target Object"],
  target_weapon: ["目标武器", "Target Weapon"],
  target_armor: ["目标护甲", "Target Armor"],
  target_ammunition: ["目标弹药", "Target Ammunition"],
  creature_in_contact: ["接触物件的生物", "Creature in Contact"],
  grappled_target: ["被擒抱目标", "Grappled Target"],
  swallowed_creatures: ["被吞咽生物", "Swallowed Creatures"],
  linked_target: ["关联目标", "Linked Target"],
  overlapping_effect: ["重叠效应", "Overlapping Effect"],
  point: ["空间点", "Point"],
  space: ["空间", "Space"],
  area: ["区域", "Area"],
  attacker: ["攻击者", "Attacker"],
  actor: ["行动者", "Actor"],
  carrier: ["载体", "Carrier"],
  caster: ["施法者", "Caster"],
  source: ["来源", "Source"],
  mount: ["坐骑", "Mount"],
  target: ["目标", "Target"],
  helper: ["协助者", "Helper"],
  any_creature: ["任意生物", "Any Creature"],
  other_creature: ["其他生物", "Other Creature"],
  ally_at_0_hp: ["0 HP 盟友", "Ally at 0 HP"],
  hit_target: ["命中目标", "Hit Target"],
  missed_target: ["失手目标", "Missed Target"],
  damaged_target: ["受伤目标", "Damaged Target"],
  healed_target: ["受治疗目标", "Healed Target"],
  triggering_creature: ["触发生物", "Triggering Creature"],
  triggering_target: ["触发目标", "Triggering Target"],
  triggering_attacker: ["触发攻击者", "Triggering Attacker"],
  triggering_caster: ["触发施法者", "Triggering Caster"],
  triggering_attack: ["触发攻击", "Triggering Attack"],
  triggering_save: ["触发豁免", "Triggering Save"],
  triggering_check: ["触发检定", "Triggering Check"],
  triggering_roll: ["触发掷骰", "Triggering Roll"],
  triggering_damage: ["触发伤害", "Triggering Damage"],
  triggering_weapon: ["触发武器", "Triggering Weapon"],
  triggering_actor: ["触发者", "Triggering Actor"],
  area_occupant: ["区域内生物", "Creature in Area"],
  host_item: ["附魔物品", "Enchanted Item"],
  primary_target: ["主要目标", "Primary Target"],
  summon: ["召唤生物", "Summoned Creature"],
  hostile: ["敌对", "Hostile"],
  nonhostile: ["非敌对", "Nonhostile"],
  willing: ["自愿", "Willing"],
  special: ["特殊目标", "Special"],
};

/** @type {Record<string, BilingualPair>} */
export const MASTERY_NAME_LABELS = {
  cleave: ["横扫", "Cleave"],
  graze: ["擦掠", "Graze"],
  nick: ["迅击", "Nick"],
  push: ["推离", "Push"],
  sap: ["削弱", "Sap"],
  slow: ["缓速", "Slow"],
  topple: ["失衡", "Topple"],
  vex: ["侵扰", "Vex"],
};

/** @type {Record<string, BilingualPair>} */
export const MASTERY_SUMMARIES = {
  cleave: ["近战命中生物时，可每回合一次对 5 尺内另一生物追加攻击（不加正值调整值）。", "Once per turn on a melee hit, attack a second creature within 5 ft. (no positive ability mod)."],
  graze: ["攻击失手时，造成等于攻击属性调整值的同类型伤害。", "On a miss, deal damage equal to the attack ability modifier."],
  nick: ["轻型武器额外攻击并入攻击动作执行（每回合限 1 次）。", "Move Light extra attack into the Attack action (once per turn)."],
  push: ["命中大型或更小生物时，直线推离至多 10 尺（无豁免）。", "On a hit vs Large or smaller, push up to 10 ft. straight away."],
  sap: ["命中生物时，目标下回合开始前的下一次攻击检定具劣势。", "On a hit, target has Disadvantage on its next attack roll before your next turn."],
  slow: ["命中并造成伤害时，目标速度至你下回合开始前 -10 尺（不叠加）。", "On a damaging hit, target's Speed drops by 10 ft. until your next turn."],
  topple: ["命中生物时，目标过体质豁免（DC 8 + 攻击调整值 + PB）否则倒地。", "On a hit, CON save (DC 8 + attack mod + PB) or Prone."],
  vex: ["命中并造成伤害时，下回合结束前对其下次攻击检定具优势。", "On a damaging hit, gain Advantage on your next attack vs target before your next turn ends."],
};

/** @type {Record<string, BilingualPair>} */
export const PROPERTY_LABELS = {
  "two-handed": ["双手", "Two-Handed"],
  ammunition: ["弹药", "Ammunition"],
  "firearm-ammunition": ["火器弹药", "Firearm Ammunition"],
  "burst-fire": ["扫射", "Burst Fire"],
  finesse: ["灵巧", "Finesse"],
  heavy: ["重型", "Heavy"],
  light: ["轻型", "Light"],
  loading: ["装填", "Loading"],
  reload: ["弹容", "Reload"],
  reach: ["触及", "Reach"],
  special: ["特殊", "Special"],
  thrown: ["投掷", "Thrown"],
  versatile: ["多用", "Versatile"],
};

/** @type {Record<string, string>} */
export const PROPERTY_CODE_MAP = {
  "2h": "two-handed",
  a: "ammunition",
  af: "firearm-ammunition",
  bf: "burst-fire",
  f: "finesse",
  h: "heavy",
  l: "light",
  ld: "loading",
  r: "reach",
  rld: "reload",
  s: "special",
  t: "thrown",
  v: "versatile",
};

/** @type {Record<string, BilingualPair>} */
export const EQUIP_MODE_LABELS = {
  wearing: ["穿戴中", "While Worn"],
  holding: ["持握中", "While Held"],
  wielding: ["持用中", "While Wielded"],
  attuned: ["同调后", "While Attuned"],
  wearing_and_attuned: ["穿戴且同调", "Worn & Attuned"],
  holding_and_attuned: ["持握且同调", "Held & Attuned"],
  wielding_and_attuned: ["持用且同调", "Wielded & Attuned"],
  playing_instrument_and_attuned: ["演奏且同调", "Playing & Attuned"],
};

/** @type {Record<string, {title: BilingualPair, summary2014: BilingualPair, summary2024: BilingualPair}>} */
export const MACRO_TERM_SPECS = {
  item_attune_and_equip: {
    title: ["穿戴与同调通则", "Wearing & Attunement"],
    summary2014: ["按意图穿戴/持握；同调上限 3 件，短休完成同调或解除。", "Wear/hold as intended; max 3 attuned items, Short Rest to attune/end."],
    summary2024: ["按意图穿戴/持握；同调上限 3 件，短休完成同调或解除。", "Wear/hold as intended; max 3 attuned items, Short Rest to attune/end."],
  },
  item_charge_depletion: {
    title: ["末发充能耗尽检定", "Last-Charge Depletion"],
    summary2014: ["充能归零时掷 1d20，掷出 1 则物品损毁。", "At 0 charges, roll 1d20; on a 1, the item is destroyed."],
    summary2024: ["充能归零时掷 1d20，掷出 1 则物品损毁。", "At 0 charges, roll 1d20; on a 1, the item is destroyed."],
  },
  consumable_potion: {
    title: ["药水饮用/喂服通则", "Potion Consumption"],
    summary2014: ["消耗一个动作饮用或喂服。", "Spend an Action to drink or administer."],
    summary2024: ["消耗一个附赠动作饮用或向 5 尺内生物喂服。", "Spend a Bonus Action to drink or administer within 5 ft."],
  },
  consumable_spell_scroll: {
    title: ["法术卷轴施放与抄录", "Spell Scroll Casting & Copying"],
    summary2014: ["列表内免 M 成分施放；超环阶须过 DC 10 + 环阶检定；法师抄录须过奥秘检定。", "Cast from class list without M; DC 10 + level check if higher level; Arcana check to copy."],
    summary2024: ["列表内免 M 成分施放；超环阶须过 DC 10 + 环阶检定；打断施法不损耗卷轴。", "Cast from class list without M; DC 10 + level check if higher level; interrupted cast keeps scroll."],
  },
};

/** @type {Record<string, BilingualPair>} */
const CMP_LABELS = {
  eq: ["=", "="],
  ne: ["≠", "≠"],
  lt: ["<", "<"],
  lte: ["≤", "≤"],
  gt: [">", ">"],
  gte: ["≥", "≥"],
};

/** @type {Record<string, BilingualPair>} */
const GRIP_MODE_LABELS = {
  one_handed: ["单手握持", "One-Handed Grip"],
  two_handed: ["双手握持", "Two-Handed Grip"],
  versatile_two_handed: ["双手握持", "Two-Handed Grip"],
};

/** @type {Record<string, BilingualPair>} */
const EQUIP_STATE_LABELS = {
  wearing: ["穿戴", "Wearing"],
  holding: ["持握", "Holding"],
  wielding: ["持用", "Wielding"],
  attuned: ["同调", "Attuned"],
  playing_instrument: ["演奏", "Playing"],
  donned: ["已着装", "Donned"],
  carrying: ["携带", "Carrying"],
};

/** @type {Record<string, BilingualPair>} */
const EQUIP_SCOPE_LABELS = {
  this_item: ["本物品", "this item"],
  any_weapon: ["任意武器", "any weapon"],
  any_armor: ["任意护甲", "any armor"],
  shield: ["盾牌", "shield"],
  staff: ["法杖", "staff"],
  instrument: ["乐器", "instrument"],
  specific: ["指定物品", "specific item"],
};

/** @type {Record<string, BilingualPair>} */
export const RESTRICTION_LABELS = {
  cannot_take_actions: ["无法执行动作", "Cannot take Actions"],
  cannot_take_reactions: ["无法执行反应", "Cannot take Reactions"],
  cannot_take_action_or_bonus_action: ["无法执行动作或附赠动作", "Cannot take Actions or Bonus Actions"],
  either_action_or_bonus_action_not_both: ["动作与附赠动作二选一", "Either Action or Bonus Action, not both"],
  one_of_move_action_or_bonus_action: ["移动/动作/附赠动作三选一", "Only one of move, Action, or Bonus Action"],
  action_or_bonus_no_reactions: ["动作/附赠动作二选一且无反应", "Action or Bonus Action only; no Reactions"],
  cannot_attack: ["无法发动攻击", "Cannot make attacks"],
  cannot_make_opportunity_attacks: ["无法发动借机攻击", "Cannot make Opportunity Attacks"],
  cannot_cast_spells: ["无法施法", "Cannot cast spells"],
  cannot_cast_spells_verbal: ["无法施展含言语成分法术", "Cannot cast spells with Verbal component"],
  cannot_cast_or_magic_action: ["无法施法或执行魔法动作", "Cannot cast spells or take Magic action"],
  cannot_maintain_concentration: ["无法维持专注", "Cannot maintain Concentration"],
  cannot_manipulate_objects: ["无法操控物件", "Cannot manipulate objects"],
  max_one_shot_per_action_group: ["每次动作/附赠/反应限射 1 发", "Max 1 shot per Action/Bonus/Reaction"],
  cannot_voluntarily_end_attunement: ["无法主动解除同调", "Cannot voluntarily end attunement"],
  cannot_doff_armor: ["无法脱下护甲", "Cannot doff armor"],
  regeneration_disabled: ["再生特质暂时失效", "Regeneration disabled"],
  limited_by_anatomy: ["受当前躯体构造限制", "Limited by anatomy"],
  cannot_speak: ["无法说话", "Cannot speak"],
  cannot_speak_deliberate_lie: ["无法蓄意说谎", "Cannot knowingly lie"],
  no_sound_created_or_transmitted: ["无法产生或传播声音", "No sound created or transmitted"],
  speaks_opposite_meaning: ["言词与本意相反", "Speaks opposite of intended meaning"],
  cannot_communicate_meaningfully: ["无法进行有效交流", "Cannot communicate meaningfully"],
  difficult_terrain: ["视为困难地形", "Difficult terrain"],
  cannot_enter_zone: ["无法进入区域", "Cannot enter zone"],
  cannot_exit_zone: ["无法离开区域", "Cannot exit zone"],
  squeeze_1_inch_no_penalty: ["可无惩罚穿过 1 寸缝隙", "Squeeze through 1-inch opening"],
  climb_difficult_surfaces_no_check: ["无须检定攀爬难行表面", "Climb difficult surfaces without check"],
  pass_through_creatures_as_difficult_terrain: ["可穿过生物（视作困难地形）", "Move through creatures (difficult terrain)"],
  pass_through_creatures_and_objects: ["可穿过生物与物件", "Move through creatures and objects"],
  enter_and_stop_in_creature_space: ["可进入并停留在他者空间", "Can enter and stop in creature space"],
  burrow_unworked_earth_stone: ["可掘穴穿过未加工土石", "Burrow through unworked earth/stone"],
  burrow_leaves_material_undisturbed: ["掘穴不扰动土石", "Burrow leaves material undisturbed"],
  ignores_web_restrictions: ["无视蛛网移动限制", "Ignores web movement restrictions"],
  no_oa_when_flying: ["飞行离开触及不触发借机", "Flying provokes no Opportunity Attacks"],
  cannot_teleport: ["无法传送", "Cannot teleport"],
  cannot_be_moved: ["无法被移动", "Cannot be moved"],
  moves_with_source: ["随来源同步移动", "Moves with source"],
  no_extra_cost_grappled_move: ["拖拽受擒者不耗额外移动力", "No extra cost moving grappled creature"],
  must_move_away_from_source: ["必须远离来源移动", "Must move away from source"],
  cannot_move_closer_to_source: ["无法主动靠近来源", "Cannot move closer to source"],
  must_use_all_movement_random: ["须随机方向耗尽移动力", "Must spend all movement in random direction"],
  must_dance_in_place: ["原地跳舞消耗全部移动力", "Must spend all movement dancing in place"],
  cannot_enter_without_invitation: ["未经邀请无法进入", "Cannot enter without invitation"],
  crawl_only_until_stand_up: ["起身前仅能匍匐", "Crawl only until standing up"],
  hover_low_liquid_solid: ["低空悬浮（液面视作固体）", "Hover over liquids as solid"],
  smooth_walls_require_climb: ["光滑墙面需攀爬速度或装备", "Smooth walls require climb speed/gear"],
  cannot_affect_anything_in_zone: ["无法影响区域内任何事物", "Cannot affect anything in zone"],
  cannot_shape_shift: ["无法变形", "Cannot shape-shift"],
  total_cover_from_outside: ["相对外界拥有全身掩护", "Total cover against outside effects"],
  banished_to_demiplane: ["放逐至半位面", "Banished to harmless demiplane"],
  movement_no_oa: ["移动不触发借机攻击", "Movement provokes no Opportunity Attacks"],
  immune_to_source: ["免疫来源的同类效应", "Immune to this source's effect"],
  immune_to_item: ["免疫本物品效应", "Immune to this item"],
  cannot_be_targeted_by_divination: ["无法成为预言法术目标", "Cannot be targeted by Divination spells"],
  cannot_be_possessed: ["无法被附身", "Cannot be possessed"],
  cannot_be_targeted_by_influence_same_actor: ["不受同一生物再次影响", "Cannot be Influenced again by same actor"],
  cannot_attack_or_harm_source: ["无法攻击或伤害来源", "Cannot attack or harm source"],
  untargetable_by_sight_effects: ["无法被需视觉效应选为目标", "Untargetable by sight-required effects"],
  must_attack_nearest_creature: ["必须攻击最近可见生物", "Must attack nearest visible creature"],
  must_attack_damaging_creature: ["必须攻击致伤生物", "Must attack damaging creature"],
  immune_to_thought_and_lie_detection: ["免疫读心与测谎魔法", "Immune to thought/lie detection"],
  removed_from_plane: ["暂时移出当前位面", "Temporarily removed from plane"],
  mutual_damage_barrier: ["区域内外互相隔绝伤害", "Mutual damage barrier"],
  custom: ["特殊限制", "Special Restriction"],
};

/** @type {Record<string, BilingualPair>} */
export const UNMODELED_CATEGORY_LABELS = {
  control_flow: ["连续多次判定", "Multi-Step Sequence"],
  coupled_movement: ["联动位移 / 拖拽换位", "Linked Movement / Swap"],
  custom_trigger: ["自定义触发条件", "Custom Player Trigger"],
  dynamic_dc: ["动态对抗检定 DC", "Dynamic Check DC"],
  effect_lifecycle: ["效果结束时触发", "Effect-End Trigger"],
  missing_branch_op: ["特殊条件分支效果", "Conditional Branch Effect"],
  missing_commerce_modifier: ["买卖价格折扣", "Item Price Discount"],
  physical_transformation: ["材质 / 重量与生理变化", "Physical Transformation"],
  random_table_resolution: ["随机掷骰表结算", "Random Table Roll"],
  resource_economy: ["特殊资源或金钱消耗", "Special Resource / Gold Cost"],
  reuse_attack_roll_comparison: ["沿用原攻击检定数值", "Reuse Prior Attack Roll"],
  rider_suppression: ["忽略常规附加伤害与效果", "Suppress Bonus Modifiers"],
  sensory_state: ["共享他者感官", "Shared Senses"],
  spatial_movement: ["单向 / 特殊地形移动消耗", "Directional Terrain Cost"],
  spatial_zone_mutation: ["区域范围动态缩放", "Dynamic Zone Resize"],
  spell_storage_crafting: ["法术封存 / 卷轴制作", "Spell Storage / Scroll Crafting"],
  spellcasting_economy: ["跨回合蓄力 / 预备施法", "Multi-Turn / Readied Casting"],
  stealth_state: ["维持隐匿位置不暴露", "Preserve Hidden State"],
  targeting_cooldown: ["按每个目标独立限次", "Per-Target Cooldown"],
  turn_order_reset: ["特定先攻顺位重置", "Fixed Initiative Count Reset"],
};

/** @type {Record<string, BilingualPair>} */
export const KEY_LABELS = {
  target: ["目标", "Target"],
  actor: ["执行者", "Actor"],
  attacker: ["攻击者", "Attacker"],
  subject: ["主体", "Subject"],
  outcomes: ["判定结果", "Outcomes"],
  attackKinds: ["攻击类型", "Attack Kinds"],
  attackAbility: ["攻击属性", "Attack Ability"],
  attackRange: ["攻击距离", "Attack Range"],
  attackOrigin: ["攻击来源", "Attack Origin"],
  targetType: ["目标类型", "Target Type"],
  targetTypes: ["目标类型", "Target Types"],
  targetCondition: ["目标状态", "Target Condition"],
  targetCount: ["目标数量", "Target Count"],
  targetMaxSize: ["最大体型", "Max Size"],
  targetMaxSizeStepsLarger: ["体型差上限", "Max Size Steps Larger"],
  targetVisible: ["目标可见", "Target Visible"],
  attackerVisible: ["攻击者可见", "Attacker Visible"],
  sightRequired: ["需可见", "Sight Required"],
  weaponFilter: ["武器限定", "Weapon Filter"],
  weaponCategory: ["武器类别", "Weapon Category"],
  weaponCategories: ["武器类别", "Weapon Categories"],
  weaponProperties: ["武器词条", "Weapon Properties"],
  weaponEntityIds: ["限定武器", "Weapons"],
  sourceSpellId: ["来源法术", "Source Spell"],
  spellIds: ["限定法术", "Spells"],
  spellList: ["法术列表", "Spell List"],
  spellLists: ["法术列表", "Spell Lists"],
  spellLevel: ["法术环阶", "Spell Level"],
  minSpellLevel: ["最低环阶", "Min Spell Level"],
  maxSpellLevel: ["最高环阶", "Max Spell Level"],
  spellSchool: ["法术学派", "Spell School"],
  schools: ["学派", "Schools"],
  spellCastingTime: ["施法时间", "Casting Time"],
  spellRangeKind: ["法术射程", "Spell Range"],
  spellMinRangeFt: ["最小射程(尺)", "Min Range (ft.)"],
  spellSlotLevelMin: ["最低法术位", "Min Slot"],
  spellSlotLevelMax: ["最高法术位", "Max Slot"],
  usesSpellSlot: ["消耗法术位", "Uses Spell Slot"],
  requiresConcentration: ["需专注", "Requires Concentration"],
  requiresAttackRoll: ["需攻击检定", "Requires Attack Roll"],
  requiresHealing: ["需治疗效果", "Requires Healing"],
  forcesSave: ["迫使豁免", "Forces Save"],
  saveAbility: ["豁免属性", "Save Ability"],
  saveDc: ["豁免 DC", "Save DC"],
  attackBonus: ["攻击加值", "Attack Bonus"],
  damageBonus: ["伤害加值", "Damage Bonus"],
  abilities: ["属性", "Abilities"],
  skills: ["技能", "Skills"],
  damageTypes: ["伤害类型", "Damage Types"],
  excludedDamageTypes: ["排除伤害", "Excl. Damage"],
  damageAmountGt: ["伤害大于", "Damage >"],
  dealtDamage: ["造成伤害", "Dealt Damage"],
  isCritical: ["重击", "Critical"],
  isOpportunityAttack: ["借机攻击", "Opportunity Attack"],
  isLightPropertyExtraAttack: ["轻型额外攻击", "Light Extra Attack"],
  hitRequired: ["须命中", "Hit Required"],
  rangeFt: ["距离(尺)", "Range (ft.)"],
  maxRangeFt: ["最大距离(尺)", "Max Range (ft.)"],
  minRangeFt: ["最小距离(尺)", "Min Range (ft.)"],
  enemyWithinFt: ["敌人距离内(尺)", "Enemy Within (ft.)"],
  distanceMovedGtFt: ["移动超过(尺)", "Moved > (ft.)"],
  duringOwnTurn: ["己方回合内", "During Own Turn"],
  whileHidden: ["隐匿状态", "While Hidden"],
  neitherIncapacitated: ["未失能", "Not Incapacitated"],
  actorInZone: ["在区域内", "In Zone"],
  affectsOtherCreatures: ["影响其他生物", "Affects Others"],
  allyWilling: ["盟友自愿", "Willing Ally"],
  sourceKinds: ["来源类别", "Source"],
  condition: ["状态/条件", "Condition"],
  conditions: ["状态", "Conditions"],
  conditionSource: ["状态来源", "Condition Source"],
  rollType: ["掷骰类型", "Roll Type"],
  naturalD20: ["自然 d20", "Natural d20"],
  restTypes: ["休息类型", "Rest"],
  actions: ["动作", "Actions"],
  actionEntityIds: ["限定动作", "Actions"],
  partOfAction: ["所属动作", "Part of Action"],
  partOfActionEntityId: ["所属动作", "Part of Action"],
  featureId: ["特性", "Feature"],
  activityId: ["动作 ID", "Activity"],
  components: ["法术成分", "Components"],
  excludeInstantDeath: ["不含即死", "Excl. Instant Death"],
  effectAllowsSaveForHalfDamage: ["豁免半伤效应", "Save-for-Half Effect"],
  includesDeathSaves: ["含死亡豁免", "Incl. Death Saves"],
  includesInitiative: ["含先攻检定", "Incl. Initiative"],
  maxCr: ["最大 CR", "Max CR"],
  notHasEffect: ["无效果", "Without Effect"],
  hasEffect: ["具有效果", "Has Effect"],
  usesEnchantedWeapon: ["使用附魔武器", "Uses Enchanted Weapon"],
  usesEnchantedAmmunition: ["使用附魔弹药", "Uses Enchanted Ammo"],
  viaHostItem: ["通过载体物品", "Via Host Item"],
  disadvantageSource: ["劣势来源", "Disadvantage Source"],
  creatureTypes: ["生物类型", "Creature Types"],
  excludeCreatureTypes: ["排除生物类型", "Excl. Creature Types"],
  sizes: ["体型", "Sizes"],
  maxSize: ["最大体型", "Max Size"],
  excludeSelf: ["不含自身", "Exclude Self"],
  excludeAllies: ["不含盟友", "Exclude Allies"],
  excludeTotalCover: ["排除全身掩护", "Exclude Total Cover"],
  willing: ["自愿", "Willing"],
  unoccupied: ["未被占据", "Unoccupied"],
  unattended: ["无人持握/穿戴", "Unattended"],
  unwornAndUncarried: ["未被穿戴或携带", "Unworn & Uncarried"],
  flammable: ["易燃", "Flammable"],
  magical: ["魔法", "Magical"],
  nonmagical: ["非魔法", "Nonmagical"],
  ac: ["AC", "AC"],
  hp: ["HP", "HP"],
  size: ["体型", "Size"],
  damageThreshold: ["伤害阈值", "Damage Threshold"],
  damageImmunities: ["伤害免疫", "Damage Immunities"],
  damageResistances: ["伤害抗性", "Damage Resistances"],
  damageVulnerabilities: ["伤害易伤", "Damage Vulnerabilities"],
  speedFt: ["速度(尺)", "Speed (ft.)"],
  appliesTo: ["适用范围", "Applies To"],
  summary: ["说明", "Summary"],
  note: ["附注", "Note"],
  notes: ["附注", "Notes"],
};

/** @type {Record<string, BilingualPair>} */
const ENUM_LABELS = {
  hit: ["命中", "Hit"],
  miss: ["失手", "Miss"],
  crit: ["重击", "Crit"],
  fail: ["失败", "Fail"],
  success: ["成功", "Success"],
  pass: ["成功", "Pass"],
  pact_weapon: ["契约武器", "Pact Weapon"],
  this_weapon: ["本武器", "This Weapon"],
  this_item: ["本物品", "This Item"],
  melee_weapon: ["近战武器攻击", "Melee Weapon Attack"],
  ranged_weapon: ["远程武器攻击", "Ranged Weapon Attack"],
  melee_or_ranged: ["近战或远程攻击", "Melee or Ranged Attack"],
  melee_or_ranged_weapon: ["近战或远程武器攻击", "Melee or Ranged Weapon Attack"],
  melee_spell: ["近战法术攻击", "Melee Spell Attack"],
  ranged_spell: ["远程法术攻击", "Ranged Spell Attack"],
  melee_or_ranged_spell: ["近战或远程法术攻击", "Melee or Ranged Spell Attack"],
  melee: ["近战", "Melee"],
  ranged: ["远程", "Ranged"],
  weapon: ["武器", "Weapon"],
  spell: ["法术", "Spell"],
  attack: ["攻击检定", "Attack Roll"],
  save: ["豁免检定", "Saving Throw"],
  check: ["属性检定", "Ability Check"],
  skill: ["技能检定", "Skill Check"],
  initiative: ["先攻", "Initiative"],
  d20_test: ["d20 检定", "D20 Test"],
  d20: ["d20 检定", "d20"],
  one_handed_grip: ["单手握持", "One-Handed Grip"],
  two_handed_grip: ["双手握持", "Two-Handed Grip"],
  all_in_area: ["区域内全部", "All in Area"],
  chosen_in_area: ["区域内自选", "Chosen in Area"],
  all_matching: ["全部符合条件", "All Matching"],
  ignore_resistance_and_immunity: ["无视抗性与免疫", "Ignores Resistance & Immunity"],
  flat_unmodifiable: ["固定不可修正", "Flat Unmodifiable"],
  hp_loss: ["生命值流失", "HP Loss"],
  extra: ["额外", "Extra"],
  replace: ["替换", "Replace"],
  hp: ["生命值", "HP"],
  temp_hp: ["临时生命值", "Temp HP"],
  full_restore: ["完全恢复", "Full Restore"],
  hp_max_restore: ["恢复生命上限", "Restore Max HP"],
  stabilize: ["伤势稳定", "Stabilize"],
  die_floor: ["骰值下限", "Minimum Die Value"],
  min_total: ["总值下限", "Minimum Total"],
  maximize: ["骰值最大化", "Maximize"],
  reduce_dice: ["减少骰数", "Reduce Dice"],
  replace_roll: ["替换掷骰结果", "Replace Roll"],
  negate_disadvantage: ["抵消劣势", "Negate Disadvantage"],
  suppress_advantage: ["压制优势", "Suppress Advantage"],
  cancel_advantage_and_disadvantage: ["优劣势互相抵消", "Cancel Advantage & Disadvantage"],
  override_ability: ["替换检定属性", "Override Ability"],
  override_damage_type: ["替换伤害类型", "Override Damage Type"],
  auto_success: ["自动成功", "Auto Success"],
  auto_fail: ["自动失败", "Auto Fail"],
  add_or_subtract: ["加或减", "Add or Subtract"],
  multiply: ["翻倍/乘算", "Multiply"],
  halve: ["减半", "Halve"],
  reroll: ["重掷", "Reroll"],
  pick_at_build: ["构筑时选择", "Choose at Build"],
  pick_on_cast: ["施法时选择", "Choose on Cast"],
  pick_on_use: ["使用时选择", "Choose on Use"],
  pick_on_rest: ["休息后选择", "Choose on Rest"],
  table_lookup: ["按表对应", "Table Lookup"],
  all: ["全部", "All"],
  set_zero: ["伤害归零（免疫）", "Set to 0 (Negated)"],
  half: ["减半", "Half"],
  double: ["翻倍", "Double"],
  add: ["追加", "Add"],
  subtract: ["减少", "Subtract"],
  set: ["设为", "Set"],
  minimum: ["下限", "Minimum"],
  upgrade: ["下限（更高则不变）", "Min Floor"],
  override: ["覆写", "Override"],
  normal: ["全额", "Full"],
  bonus: ["额外", "Bonus"],
  optional: ["可选", "Optional"],
  huge: ["巨型", "Huge"],
  large: ["大型", "Large"],
  medium: ["中型", "Medium"],
  small: ["小型", "Small"],
  tiny: ["微型", "Tiny"],
  gargantuan: ["超巨型", "Gargantuan"],
  short_rest: ["短休", "Short Rest"],
  long_rest: ["长休", "Long Rest"],
  short_or_long_rest: ["短休或长休", "Short or Long Rest"],
  cumulative: ["可叠加", "Cumulative"],
  exclusive_group: ["互斥组", "Exclusive Group"],
  increment: ["叠加 +1", "Increment"],
  refresh: ["刷新时长", "Refresh"],
  allowed: ["可含自身", "Self Allowed"],
  excluded: ["不含自身", "Exclude Self"],
  only: ["仅自身", "Self Only"],
  walk: ["步行", "Walk"],
  climb: ["攀爬", "Climb"],
  swim: ["游泳", "Swim"],
  fly: ["飞行", "Fly"],
  burrow: ["掘穴", "Burrow"],
  hover: ["悬浮", "Hover"],
  crawl: ["匍匐", "Crawl"],
  mounted: ["骑乘", "Mounted"],
  airborne: ["滞空", "Airborne"],
  bright: ["明亮", "Bright"],
  dim: ["微光", "Dim"],
  darkness: ["黑暗", "Darkness"],
  lightly: ["轻度", "Lightly"],
  heavily: ["重度", "Heavily"],
  three_quarters: ["四分之三", "Three-Quarters"],
  total: ["全身", "Total"],
  simple: ["简易", "Simple"],
  martial: ["军用", "Martial"],
  light: ["轻甲/轻型", "Light"],
  heavy: ["重甲/重型", "Heavy"],
  tool: ["工具", "Tool"],
  armor: ["护甲", "Armor"],
  shield: ["盾牌", "Shield"],
  saving_throw: ["豁免", "Saving Throw"],
  verbal: ["言语(V)", "Verbal"],
  somatic: ["姿势(S)", "Somatic"],
  material: ["材料(M)", "Material"],
  material_free: ["无价材料(M)", "Free Material"],
  known: ["习得", "Known"],
  prepared: ["准备", "Prepared"],
  spellbook: ["法术书", "Spellbook"],
  plus_2_and_1: ["一项 +2、一项 +1", "+2 / +1"],
  plus_1_each: ["三项各 +1", "+1 / +1 / +1"],
  "item-group:xphb:artisan-s-tools": ["工匠工具", "Artisan's Tools"],
  "item-group:xphb:gaming-set": ["赌具", "Gaming Set"],
  "item-group:xphb:musical-instrument": ["乐器", "Musical Instrument"],
  ...Object.fromEntries(Object.entries(CLASS_SLUG_LABELS).map(([k, v]) => [k, /** @type {BilingualPair} */ ([v.zh, v.en])])),
  athletics: ["运动", "Athletics"],
  acrobatics: ["体操", "Acrobatics"],
  sleight_of_hand: ["巧手", "Sleight of Hand"],
  "sleight-of-hand": ["巧手", "Sleight of Hand"],
  stealth: ["隐匿", "Stealth"],
  arcana: ["奥秘", "Arcana"],
  history: ["历史", "History"],
  investigation: ["调查", "Investigation"],
  nature: ["自然", "Nature"],
  religion: ["宗教", "Religion"],
  animal_handling: ["驯兽", "Animal Handling"],
  "animal-handling": ["驯兽", "Animal Handling"],
  insight: ["洞悉", "Insight"],
  medicine: ["医药", "Medicine"],
  perception: ["察觉", "Perception"],
  survival: ["求生", "Survival"],
  deception: ["欺瞒", "Deception"],
  intimidation: ["威吓", "Intimidation"],
  performance: ["表演", "Performance"],
  persuasion: ["游说", "Persuasion"],
};

const CONDITION_LEAF_KINDS = new Set([
  "equipment_state",
  "grip_mode",
  "carry_load",
  "has_condition",
  "has_effect",
  "hp_threshold",
  "has_weapon_mastery",
  "has_proficiency",
  "has_feature_or_spell",
  "choice_selected",
  "creature_match",
  "size_compare",
  "ability_compare",
  "stat_compare",
  "distance_check",
  "movement_state",
  "visibility_and_cover",
  "environment_state",
  "turn_context",
  "action_context",
  "rest_or_cycle_context",
  "bastion_state",
  "roll_context",
  "damage_context",
  "pool_state",
  "dm_adjudicated",
]);

// ---------------------------------------------------------------------------
// Basic Text, Enum, Formula & Link Formatters
// ---------------------------------------------------------------------------

/**
 * @param {string} zh
 * @param {string} en
 * @param {MechCtx} ctx
 */
export function L(zh, en, ctx) {
  return ctx.lang === "en" ? en : zh;
}

/**
 * Pick localized text from `BilingualText | string | null | undefined`, guaranteeing 0 CJK in `en`.
 * @param {BilingualText | string | null | undefined} val
 * @param {MechCtx} ctx
 * @param {string} [fallbackEn]
 * @returns {string}
 */
export function pickText(val, ctx, fallbackEn = "") {
  if (val == null) return "";
  if (typeof val === "string") {
    if (ctx.lang === "en" && CJK_RE.test(val)) return fallbackEn;
    return val.trim();
  }
  const {zh, en, ...rest} = val;
  assertExhausted(rest);
  if (ctx.lang === "en") {
    if (typeof en === "string" && en.trim() && !CJK_RE.test(en)) return en.trim();
    return fallbackEn;
  }
  return String(zh || en || "").trim();
}

/**
 * Humanize an enum / snake_case / pipe-tagged (`Sap|XPHB`, `V|XPHB`) token.
 * @param {string} raw
 * @param {Record<string, BilingualPair> | null} map
 * @param {MechCtx} ctx
 * @returns {string}
 */
export function humanizeToken(raw, map, ctx) {
  const s = String(raw || "").trim();
  if (!s) return "";
  const lower = s.toLowerCase();
  const hit =
    map?.[s] ||
    map?.[lower] ||
    ENUM_LABELS[s] ||
    ENUM_LABELS[lower] ||
    TARGET_LABELS[lower] ||
    ABILITY_LABELS[lower] ||
    DAMAGE_LABELS[lower] ||
    UNIT_LABELS[lower] ||
    SHAPE_LABELS[lower] ||
    RESET_LABELS[lower] ||
    ACTIVATION_LABELS[lower];
  if (hit) return ctx.lang === "en" ? hit[1] : hit[0];

  // Clean 5etools pipe tokens like `Sap|XPHB` or `V|XPHB`
  if (s.includes("|")) {
    const head = s.split("|")[0].trim().toLowerCase();
    const mHit = MASTERY_NAME_LABELS[head];
    if (mHit) return ctx.lang === "en" ? mHit[1] : mHit[0];
    const pCanon = PROPERTY_CODE_MAP[head] || head;
    const pHit = PROPERTY_LABELS[pCanon];
    if (pHit) return ctx.lang === "en" ? pHit[1] : pHit[0];
    return humanizeToken(head, map, ctx);
  }
  if (s.startsWith("wielder_has_weapon_mastery:")) {
    const rawM = s.split(":")[1] || "";
    const slug = (rawM.split(/[|_]/)[0] || rawM).trim().toLowerCase();
    const mHit = MASTERY_NAME_LABELS[slug];
    const mName = mHit ? (ctx.lang === "en" ? mHit[1] : mHit[0]) : slug;
    return L(`具备武器精通（${mName}）`, `Has Weapon Mastery (${mName})`, ctx);
  }
  if (ctx.lang === "en" && CJK_RE.test(s)) return "";
  return s
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/_/g, " ")
    .replace(/\b\w/g, c => c.toUpperCase());
}

/**
 * Format a camelCase/snake_case key name nicely.
 * @param {string} key
 * @param {MechCtx} ctx
 * @returns {string}
 */
export function humanizeKey(key, ctx) {
  const hit = KEY_LABELS[key];
  if (hit) return ctx.lang === "en" ? hit[1] : hit[0];
  return key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/_/g, " ")
    .replace(/\b\w/g, c => c.toUpperCase());
}

/**
 * Humanize `@...` formula variables into clean localized tokens.
 * @param {string | number | null | undefined} rawExpr
 * @param {MechCtx} ctx
 * @returns {string}
 */
export function humanizeFormula(rawExpr, ctx) {
  if (rawExpr == null) return "";
  let s = String(rawExpr).trim();
  if (!s) return "";
  if (ctx.lang === "en" && CJK_RE.test(s)) return "";
  const vars = /** @type {Array<[RegExp, string, string]>} */ ([
    [/@consumed\.spell_slot\.level\b|@spell\.slot_level\b|@trigger\.spellSlotLevel\b/g, "消耗法术位环阶", "Slot Level"],
    [/@consumed\.hit_dice\.roll\b/g, "消耗生命骰掷值", "Spent Hit Die Roll"],
    [/@consumed\.hit_dice\.die\b/g, "消耗生命骰", "Spent Hit Die"],
    [/@exhaustion\.level\b|@effect\.stacks\b/g, "力竭层数", "Exhaustion Level"],
    [/@source\.spell\.save_dc\b|@spell\.save_dc\b/g, "法术豁免 DC", "Spell Save DC"],
    [/@spell\.attack_bonus\b|@spell\.attack\b/g, "法术攻击加值", "Spell Attack"],
    [/@spell\.level\b/g, "法术环阶", "Spell Level"],
    [/@mod\.spellcasting\b|@spell\.mod\b/g, "施法属性调整值", "Spellcasting Mod"],
    [/@maneuver\.save_dc\b/g, "战技豁免 DC", "Maneuver Save DC"],
    [/@unarmed_strike\.save_dc\b/g, "徒手打击豁免 DC", "Unarmed Save DC"],
    [/@grapple\.escape_dc\b/g, "挣脱擒抱 DC", "Grapple Escape DC"],
    [/@dm\.dc\b/g, "DM 设定 DC", "DM DC"],
    [/@attack\.melee_weapon_or_unarmed\b/g, "近战武器/徒手攻击加值", "Melee Weapon/Unarmed Attack"],
    [/@attack\.weapon_or_unarmed\b/g, "武器/徒手攻击加值", "Weapon/Unarmed Attack"],
    [/@attack\.unarmed\b/g, "徒手攻击加值", "Unarmed Attack"],
    [/@attack\.weapon\b|@trigger\.weapon\.attack_bonus\b/g, "武器攻击加值", "Weapon Attack"],
    [/@attack\.melee\b/g, "近战攻击加值", "Melee Attack"],
    [/@attack\.ability_mod\b|@mod\.attack_ability\b|@weapon\.ability_mod\b/g, "攻击属性调整值", "Attack Ability Mod"],
    [/@weapon_or_unarmed\.damage\b/g, "武器/徒手伤害", "Weapon/Unarmed Damage"],
    [/@weapon\.damage_dice\b|@weapon\.die\b/g, "武器伤害骰", "Weapon Damage Dice"],
    [/@weapon\.damage\b/g, "武器伤害", "Weapon Damage"],
    [/@attributes\.hp\.max\b/g, "生命值上限", "Max HP"],
    [/@speed\.walk\b|@attributes\.movement\.walk\b/g, "步行速度", "Walk Speed"],
    [/@speed\.effective\b|@speed\b/g, "移动速度", "Speed"],
    [/@target\.speed\b/g, "目标移动速度", "Target Speed"],
    [/@target\.hit_die\b/g, "目标生命骰", "Target Hit Die"],
    [/@trigger\.damage_taken\b/g, "所受伤害值", "Damage Taken"],
    [/@trigger\.damage_dealt\b/g, "造成伤害值", "Damage Dealt"],
    [/@trigger\.damage\b/g, "触发伤害值", "Triggering Damage"],
    [/@trigger\.dragged_distance_ft\b/g, "拖拽距离(尺)", "Dragged Distance (ft.)"],
    [/@actor\.turns_elapsed\b/g, "已过回合数", "Turns Elapsed"],
    [/@details\.level\b|@actor\.level\b/g, "角色等级", "Character Level"],
    [/@actor\.prof\b|@prof\b/g, "熟练加值", "PB"],
    [/@item\.bonus\b/g, "物品加值", "Item Bonus"],
    [/@mod\b/g, "属性调整值", "Ability Mod"],
  ]);
  for (const [re, zh, en] of vars) {
    s = s.replace(re, ctx.lang === "en" ? en : zh);
  }
  s = s.replace(/@(?:target\.)?abilit(?:y|ies)\.([a-z]{3})\.(mod|score|value)\b/gi, (m, ab, part) => {
    const isTarget = m.toLowerCase().startsWith("@target.");
    const aLbl = humanizeToken(ab.toLowerCase(), ABILITY_LABELS, ctx);
    const pfx = isTarget ? L("目标", "Target ", ctx) : "";
    if (part.toLowerCase() === "mod") return L(`${pfx}${aLbl}调整值`, `${pfx}${aLbl} Mod`, ctx);
    return L(`${pfx}${aLbl}属性值`, `${pfx}${aLbl} Score`, ctx);
  });
  s = s.replace(/@class(?:es)?\.([a-z0-9_-]+)\.levels?\b/gi, (_, cls) => {
    const hit = CLASS_SLUG_LABELS[cls.toLowerCase()];
    const nm = cls.replace(/-/g, " ").replace(/\b\w/g, /** @param {string} c */ c => c.toUpperCase());
    return ctx.lang === "en" ? `${hit ? hit.en : nm} Level` : `${hit ? hit.zh : nm}等级`;
  });
  s = s.replace(/@(?:source\.)?scale\.([a-z0-9_.-]+)\b/gi, (_, col) => {
    /** @type {Record<string, BilingualPair>} */
    const scaleNames = {
      rage_damage: ["狂暴伤害", "Rage Damage"],
      rage_uses: ["狂暴次数", "Rage Uses"],
      sneak_attack_dice: ["偷袭骰", "Sneak Attack Dice"],
      superiority_die: ["卓越骰", "Superiority Die"],
      combat_superiority_die: ["卓越骰", "Superiority Die"],
      bardic_inspiration_die: ["诗人激励骰", "Bardic Inspiration Die"],
      martial_arts_die: ["武艺骰", "Martial Arts Die"],
      psionic_energy_die: ["灵能骰", "Psionic Energy Die"],
      hemocraft_die: ["猩红骰", "Hemocraft Die"],
      action_surge_uses: ["动作如潮次数", "Action Surge Uses"],
      second_wind_uses: ["回气次数", "Second Wind Uses"],
      indomitable_uses: ["不屈次数", "Indomitable Uses"],
      breath_weapon_damage: ["吐息伤害", "Breath Weapon Damage"],
      temp_hp: ["临时生命值", "Temp HP"],
    };
    const hit = scaleNames[col.toLowerCase()];
    if (hit) return ctx.lang === "en" ? hit[1] : hit[0];
    return ctx.lang === "en" ? humanizeToken(col, null, ctx) : `成长值(${col})`;
  });
  s = s.replace(/@consumed\.([a-z0-9_.-]+)\b/gi, (_, cid) =>
    ctx.lang === "en" ? `Spent ${humanizeToken(cid, null, ctx)}` : `消耗量(${cid})`
  );
  s = s.replace(/@pool\.([a-z0-9_-]+)(?:\.remaining)?\b/gi, (_, pid) => {
    const pool = ctx.poolsById[pid];
    const pName = pool ? pickText(pool.label, ctx, pid) : "";
    if (pName) return pName;
    return ctx.lang === "en" ? `Pool(${humanizeToken(pid, null, ctx)})` : `资源(${pid})`;
  });
  s = s.replace(/@choice\.([a-z0-9_.-]+)\b/gi, (_, cid) =>
    cid.endsWith(".mod")
      ? L("所选属性调整值", "Chosen Ability Mod", ctx)
      : ctx.lang === "en"
      ? `Choice(${humanizeToken(cid, null, ctx)})`
      : `所选项(${cid})`
  );
  return s;
}

/**
 * Render concrete dice as a clickable roller or formulas as `<code>`.
 * @param {string | number | null | undefined} rawExpr
 * @param {MechCtx} ctx
 * @returns {Node}
 */
export function renderFormula(rawExpr, ctx) {
  const raw = String(rawExpr ?? "").trim();
  const humanized = humanizeFormula(raw, ctx);
  if (!humanized) return document.createTextNode("");
  if (!raw.includes("@") && /^\d*d\d+(?:\s*[+-]\s*\d+)?$/i.test(raw)) {
    return makeRoller(humanized, raw);
  }
  return el("code", "uni-mech-formula", humanized);
}

/**
 * Render a clickable cross-entity link (or localized fallback text).
 * @param {string} idOrSlug
 * @param {MechCtx} ctx
 * @param {string} [fallbackLabel]
 * @returns {Node}
 */
export function renderRefLink(idOrSlug, ctx, fallbackLabel = "") {
  const key = String(idOrSlug || "").trim();
  if (!key) return document.createTextNode("");
  const ref =
    ctx.resolvedRefs[key] ||
    ctx.resolvedRefs[key.toLowerCase()] ||
    ctx.resolvedRefs[`condition:${key.toLowerCase()}`] ||
    null;
  if (ref) {
    const label =
      ctx.lang === "en"
        ? ref.en || fallbackLabel || key.split(":").at(-1)?.replace(/-/g, " ") || key
        : ref.zh || ref.en || fallbackLabel || key;
    if (ref.id) {
      const a = /** @type {HTMLAnchorElement} */ (el("a", "uni-mech-link", label));
      a.href = refHref(ref.domain || "variant-rules", ref.kind || "", ref.id);
      a.dataset.entityId = ref.id;
      if (ref.page) a.dataset.hoverPage = ref.page;
      return a;
    }
    return el("span", "uni-mech-ref-text", label);
  }
  if (key.includes("|")) return document.createTextNode(humanizeToken(key, null, ctx));
  const cleanFallback =
    fallbackLabel ||
    (key.includes(":") ? key.split(":").at(-1)?.replace(/-/g, " ") || key : humanizeToken(key, null, ctx));
  if (ctx.lang === "en" && CJK_RE.test(cleanFallback)) {
    return document.createTextNode(key.split(":").at(-1)?.replace(/-/g, " ") || "");
  }
  return document.createTextNode(cleanFallback);
}

/**
 * Render a link/button that jumps to a locally defined `EffectNode` in the same blueprint.
 * @param {string} effectId
 * @param {MechCtx} ctx
 * @returns {HTMLElement}
 */
export function renderEffectRef(effectId, ctx) {
  const eff = ctx.effectsById[effectId];
  const label = eff ? pickText(eff.label, ctx, humanizeToken(effectId, null, ctx)) : humanizeToken(effectId, null, ctx);
  if (eff && ctx.onJumpEffect) {
    const btn = /** @type {HTMLButtonElement} */ (el("button", "uni-mech-eff-jump", label));
    btn.type = "button";
    btn.dataset.jumpEffect = effectId;
    btn.onclick = ev => {
      ev.stopPropagation();
      ctx.onJumpEffect?.(effectId);
    };
    return btn;
  }
  return el("strong", "uni-mech-title", label);
}

/**
 * Render a non-`auto` fidelity badge (omits `auto` so attention goes to prompts & manual boundaries).
 * @param {MechanicsFidelityLevel | null | undefined} fidelity
 * @param {MechCtx} ctx
 * @returns {HTMLElement | null}
 */
export function renderFidelityBadge(fidelity, ctx) {
  if (!fidelity || fidelity === "auto") return null;
  const pair = FIDELITY_LABELS[fidelity];
  const lbl = pair ? (ctx.lang === "en" ? pair[1] : pair[0]) : fidelity;
  const tag = el("span", `uni-mech-tag uni-mech-tag--fid-${fidelity}`, lbl);
  return tag;
}

/**
 * Render a localized choiceRef / optionId pill resolved against `ctx.choicesById`.
 * @param {string | null | undefined} choiceRef
 * @param {string | null | undefined} optionId
 * @param {MechCtx} ctx
 * @returns {HTMLElement | null}
 */
export function renderChoiceRefTag(choiceRef, optionId, ctx) {
  if (!choiceRef && !optionId) return null;
  const clean = (/** @type {string} */ s) => s.replace(/[:：]\s*$/, "").trim();
  const cg = choiceRef ? ctx.choicesById[choiceRef] : null;
  const cgLbl = clean(
    cg
      ? pickText(cg.label, ctx, humanizeToken(choiceRef || "", null, ctx))
      : choiceRef
      ? humanizeToken(choiceRef, null, ctx)
      : ""
  );
  const opts = Array.isArray(cg?.options) ? cg.options : [];
  const opt = optionId ? opts.find(o => o && o.id === optionId) : null;
  const rawOptLbl = opt ? clean(pickText(opt.label, ctx, "")) : "";
  const optLbl =
    rawOptLbl && rawOptLbl !== optionId
      ? rawOptLbl
      : optionId
      ? humanizeToken(optionId, null, ctx)
      : "";
  if (cgLbl && optLbl) return el("span", "uni-mech-tag", `${L("选项：", "Option: ", ctx)}${cgLbl} · ${optLbl}`);
  if (optLbl) return el("span", "uni-mech-tag", `${L("选项：", "Option: ", ctx)}${optLbl}`);
  if (cgLbl) return el("span", "uni-mech-tag", `${L("关联选择：", "Choice: ", ctx)}${cgLbl}`);
  return null;
}

/**
 * Build a compact fragment collector (`push`, `kv`, `flag`, `refList`, `toFragment`).
 * @param {MechCtx} ctx
 * @param {string} [sep]
 */
export function createPartList(ctx, sep = " · ") {
  /** @type {PartValue[]} */
  const parts = [];
  /** @param {PartValue | null | undefined} item */
  const push = item => {
    if (item == null) return;
    if (typeof item === "string") {
      if (!item.trim()) return;
      if (ctx.lang === "en" && CJK_RE.test(item)) return;
      parts.push(item);
      return;
    }
    if (!(item.textContent || "").trim()) return;
    parts.push(item);
  };
  /**
   * @param {string} zhKey
   * @param {string} enKey
   * @param {PartValue | null | undefined} value
   */
  const kv = (zhKey, enKey, value) => {
    if (value == null) return;
    const isStr = typeof value === "string";
    const text = isStr ? value.trim() : (value.textContent || "").trim();
    if (!text) return;
    if (isStr && ctx.lang === "en" && CJK_RE.test(text)) return;
    const frag = document.createDocumentFragment();
    frag.append(el("span", "uni-mech-k", `${L(zhKey, enKey, ctx)}${ctx.lang === "en" ? ": " : "："}`), value);
    parts.push(frag);
  };
  /**
   * @param {boolean | null | undefined} flagVal
   * @param {string} zhTrue
   * @param {string} enTrue
   * @param {string} [zhFalse]
   * @param {string} [enFalse]
   */
  const bool = (flagVal, zhTrue, enTrue, zhFalse, enFalse) => {
    if (flagVal === true) push(L(zhTrue, enTrue, ctx));
    else if (flagVal === false && zhFalse && enFalse) push(L(zhFalse, enFalse, ctx));
  };
  /** @returns {DocumentFragment} */
  const toFragment = () => {
    const frag = document.createDocumentFragment();
    parts.forEach((p, idx) => {
      if (idx) frag.append(sep);
      frag.append(p);
    });
    return frag;
  };
  return {parts, push, kv, bool, toFragment, get length() { return parts.length; }};
}

/**
 * Join an array of entity/condition IDs into clickable ref links.
 * @param {string[] | null | undefined} ids
 * @param {MechCtx} ctx
 * @returns {DocumentFragment | null}
 */
export function joinRefLinks(ids, ctx) {
  if (!Array.isArray(ids) || !ids.length) return null;
  const frag = document.createDocumentFragment();
  const sep = ctx.lang === "en" ? ", " : "、";
  let count = 0;
  for (const id of ids) {
    if (!id) continue;
    if (count++) frag.append(sep);
    frag.append(renderRefLink(id, ctx));
  }
  return count ? frag : null;
}

/**
 * Join enum tokens with a vocabulary map.
 * @param {string[] | null | undefined} list
 * @param {Record<string, BilingualPair> | null} map
 * @param {MechCtx} ctx
 * @param {string} [sep]
 * @returns {string}
 */
export function joinTokens(list, map, ctx, sep) {
  if (!Array.isArray(list) || !list.length) return "";
  const s = sep ?? (ctx.lang === "en" ? ", " : "、");
  return list.map(v => humanizeToken(v, map, ctx)).filter(Boolean).join(s);
}

// ---------------------------------------------------------------------------
// Recursive Safe Formatter for Closed Sub-Records (ZERO `[object Object]`)
// ---------------------------------------------------------------------------

/**
 * Safely render any nested closed record, array, bilingual text, ConditionNode, or scalar.
 * Guarantees 0 `[object Object]` and 0 CJK in `en` mode; preserves explicit `false` and `0`.
 * @param {unknown} val
 * @param {MechCtx} ctx
 * @returns {DocumentFragment}
 */
export function renderClosedValue(val, ctx) {
  const frag = document.createDocumentFragment();
  if (val == null) return frag;
  if (typeof val === "boolean") {
    frag.append(L(val ? "是" : "否", val ? "Yes" : "No", ctx));
    return frag;
  }
  if (typeof val === "number") {
    frag.append(String(val));
    return frag;
  }
  if (typeof val === "string") {
    if (ctx.resolvedRefs[val] || ctx.resolvedRefs[val.toLowerCase()] || (val.includes(":") && !val.includes(" "))) {
      frag.append(renderRefLink(val, ctx));
    } else if (val.includes("@")) {
      frag.append(renderFormula(val, ctx));
    } else if (ctx.lang === "en" && CJK_RE.test(val)) {
      return frag;
    } else {
      frag.append(humanizeToken(val, null, ctx));
    }
    return frag;
  }
  if (Array.isArray(val)) {
    const sep = ctx.lang === "en" ? ", " : "、";
    let count = 0;
    for (const item of val) {
      const sub = renderClosedValue(item, ctx);
      if (!(sub.textContent || "").trim()) continue;
      if (count++) frag.append(sep);
      frag.append(sub);
    }
    return frag;
  }
  if (typeof val === "object") {
    const rec = /** @type {Record<string, unknown>} */ (val);
    if ("zh" in rec || "en" in rec) {
      const txt = pickText(/** @type {BilingualText} */ (rec), ctx);
      if (txt) frag.append(txt);
      return frag;
    }
    if (
      "allOf" in rec ||
      "anyOf" in rec ||
      "not" in rec ||
      (typeof rec.kind === "string" && CONDITION_LEAF_KINDS.has(rec.kind))
    ) {
      const ct = formatConditionNode(/** @type {ConditionNode} */ (val), ctx);
      if (ct) frag.append(ct);
      return frag;
    }
    if ("unit" in rec && typeof rec.unit === "string" && ("value" in rec || "until" in rec || "upTo" in rec || "restType" in rec)) {
      frag.append(renderLifecycleDuration(/** @type {LifecycleDurationNode} */ (val), ctx));
      return frag;
    }
    if ("maxHeightFt" in rec || "maxBarrierHeightFt" in rec || "maxGapFt" in rec || "maxPitWidthFt" in rec) {
      const oc = formatObstacleClearance(/** @type {ObstacleClearanceNode} */ (val), ctx);
      if (oc) frag.append(oc);
      return frag;
    }
    if (
      "type" in rec &&
      typeof rec.type === "string" &&
      Object.keys(rec).every(k => k === "type" || k === "cost" || k === "actionId")
    ) {
      const cto = formatCastingTimeOverride(/** @type {CastingTimeOverrideNode} */ (val), ctx);
      if (cto) frag.append(cto);
      return frag;
    }
    const entries = Object.entries(rec).filter(([, v]) => v !== undefined && v !== null && v !== "" && !(Array.isArray(v) && !v.length));
    const sep = ctx.lang === "en" ? "; " : "；";
    let count = 0;
    for (const [k, v] of entries) {
      const kLbl = humanizeKey(k, ctx);
      if (v === true) {
        if (count++) frag.append(sep);
        frag.append(kLbl);
      } else if (v === false) {
        if (count++) frag.append(sep);
        frag.append(L(`非${kLbl}`, `Not ${kLbl}`, ctx));
      } else {
        const sub = renderClosedValue(v, ctx);
        if (!(sub.textContent || "").trim()) continue;
        if (count++) frag.append(sep);
        frag.append(el("span", "uni-mech-k", `${kLbl}${ctx.lang === "en" ? ": " : "："}`), sub);
      }
    }
    return frag;
  }
  return frag;
}

// ---------------------------------------------------------------------------
// Exhaustive Formatters for Core Closed Sub-Models
// ---------------------------------------------------------------------------

/**
 * @param {CurrencyMapNode} cur
 * @returns {string}
 */
export function formatCurrencyMap(cur) {
  const {cp, sp, ep, gp, pp, ...rest} = cur;
  assertExhausted(rest);
  return [
    [pp, "PP"],
    [gp, "GP"],
    [ep, "EP"],
    [sp, "SP"],
    [cp, "CP"],
  ]
    .filter(([v]) => v != null && Number(v) !== 0)
    .map(([v, u]) => `${v} ${u}`)
    .join(" · ");
}

/**
 * @param {IntRangeNode | ChoicePickRangeNode} rng
 * @param {MechCtx} ctx
 * @returns {string}
 */
export function formatIntRange(rng, ctx) {
  const {min, max, ...rest} = rng;
  assertExhausted(rest);
  if (min != null && max != null) return min === max ? String(min) : `${min}–${max}`;
  if (min != null) return `≥${min}`;
  if (max != null) return L(`至多 ${max}`, `up to ${max}`, ctx);
  return "";
}

/**
 * @param {DistanceBoundNode} d
 * @param {MechCtx} ctx
 * @returns {string}
 */
export function formatDistanceBound(d, ctx) {
  const {minFt, maxFt, gtFt, ...rest} = d;
  assertExhausted(rest);
  const u = L("尺", "ft.", ctx);
  const bits = [];
  if (minFt != null) bits.push(`≥${minFt} ${u}`);
  if (gtFt != null) bits.push(`>${gtFt} ${u}`);
  if (maxFt != null) bits.push(`≤${maxFt} ${u}`);
  return bits.join(" ");
}

/**
 * @param {Dimension3DNode} d
 * @param {MechCtx} ctx
 * @returns {string}
 */
export function formatDimension3D(d, ctx) {
  const {length, width, height, maxLengthFt, maxWidthFt, maxHeightFt, ...rest} = d;
  assertExhausted(rest);
  const u = L("尺", "ft.", ctx);
  const bits = [];
  if (length != null) bits.push(`${L("长", "L", ctx)} ${length} ${u}`);
  if (width != null) bits.push(`${L("宽", "W", ctx)} ${width} ${u}`);
  if (height != null) bits.push(`${L("高", "H", ctx)} ${height} ${u}`);
  if (maxLengthFt != null) bits.push(`${L("最大长", "Max L", ctx)} ${maxLengthFt} ${u}`);
  if (maxWidthFt != null) bits.push(`${L("最大宽", "Max W", ctx)} ${maxWidthFt} ${u}`);
  if (maxHeightFt != null) bits.push(`${L("最大高", "Max H", ctx)} ${maxHeightFt} ${u}`);
  return bits.join(" × ");
}

/**
 * @param {DexCapOverrideNode} d
 * @param {MechCtx} ctx
 * @returns {string}
 */
export function formatDexCapOverride(d, ctx) {
  const {from, to, ...rest} = d;
  assertExhausted(rest);
  return L(`中甲敏捷上限 ${from} → ${to}`, `Medium armor DEX cap ${from} → ${to}`, ctx);
}

/**
 * @param {SpeedMapNode} sm
 * @param {MechCtx} ctx
 * @returns {string}
 */
export function formatSpeedMap(sm, ctx) {
  const {walk, climb, swim, fly, burrow, hover, ...rest} = sm;
  assertExhausted(rest);
  const u = L("尺", "ft.", ctx);
  /** @type {string[]} */
  const bits = [];
  /** @param {string} k @param {number | string | null | undefined} v */
  const add = (k, v) => {
    if (v != null) bits.push(`${humanizeToken(k, null, ctx)} ${humanizeFormula(v, ctx)} ${u}`);
  };
  add("walk", walk);
  add("climb", climb);
  add("swim", swim);
  add("fly", fly);
  add("burrow", burrow);
  if (hover === true) bits.push(L("悬浮", "Hover", ctx));
  else if (typeof hover === "number" || typeof hover === "string") add("hover", hover);
  return bits.join(" · ");
}

/**
 * @param {MovementExtraCostNode} mc
 * @param {MechCtx} ctx
 * @returns {string}
 */
export function formatMovementExtraCost(mc, ctx) {
  const {flatFt, formula, chosenDirectionCostPerFt, otherDirectionsCostPerFt, ...rest} = mc;
  assertExhausted(rest);
  const bits = [];
  if (flatFt != null) bits.push(`${flatFt} ${L("尺", "ft.", ctx)}`);
  if (formula != null) bits.push(humanizeFormula(formula, ctx));
  if (chosenDirectionCostPerFt != null) bits.push(L(`指定方向 ×${chosenDirectionCostPerFt}`, `Chosen dir ×${chosenDirectionCostPerFt}`, ctx));
  if (otherDirectionsCostPerFt != null) bits.push(L(`其余方向 ×${otherDirectionsCostPerFt}`, `Other dirs ×${otherDirectionsCostPerFt}`, ctx));
  return bits.join(" · ");
}

/**
 * @param {SenseBlockedByNode} sb
 * @param {MechCtx} ctx
 * @returns {string}
 */
export function formatSenseBlockedBy(sb, ctx) {
  const {stoneOverFt, commonMetalOverIn, woodOrDirtOverFt, thinSheetOfLead, ...rest} = sb;
  assertExhausted(rest);
  const bits = [];
  if (stoneOverFt != null) bits.push(L(`石材 >${stoneOverFt} 尺`, `Stone >${stoneOverFt} ft.`, ctx));
  if (commonMetalOverIn != null) bits.push(L(`普通金属 >${commonMetalOverIn} 寸`, `Metal >${commonMetalOverIn} in.`, ctx));
  if (woodOrDirtOverFt != null) bits.push(L(`木土 >${woodOrDirtOverFt} 尺`, `Wood/Dirt >${woodOrDirtOverFt} ft.`, ctx));
  if (thinSheetOfLead) bits.push(L("薄铅板", "Thin sheet of lead", ctx));
  return bits.join(" / ");
}

/**
 * @param {RollConditionNode} rc
 * @param {MechCtx} ctx
 * @returns {DocumentFragment}
 */
export function renderRollCondition(rc, ctx) {
  const {die, onRoll, ...rest} = rc;
  assertExhausted(rest);
  const frag = document.createDocumentFragment();
  if (die) frag.append(renderFormula(die, ctx));
  if (onRoll != null) {
    const val = Array.isArray(onRoll) ? onRoll.join("/") : String(onRoll);
    frag.append(L(` 掷出 ${val}`, ` on ${val}`, ctx));
  }
  return frag;
}

/**
 * @param {CastingTimeOverrideNode} ct
 * @param {MechCtx} ctx
 * @returns {string}
 */
export function formatCastingTimeOverride(ct, ctx) {
  const {type, cost, actionId, ...rest} = ct;
  assertExhausted(rest);
  const tLbl = type ? humanizeToken(type, ACTIVATION_LABELS, ctx) : "";
  const cLbl = cost != null && cost !== 1 && cost !== 0 ? `${cost} ` : "";
  const aLbl = actionId ? ` (${humanizeToken(actionId, null, ctx)})` : "";
  return `${cLbl}${tLbl}${aLbl}`.trim();
}

/**
 * @param {ObstacleClearanceNode} oc
 * @param {MechCtx} ctx
 * @returns {string}
 */
export function formatObstacleClearance(oc, ctx) {
  const {maxHeightFt, maxBarrierHeightFt, maxGapFt, maxPitWidthFt, canPassThrough, notes, ...rest} = oc;
  assertExhausted(rest);
  const u = L("尺", "ft.", ctx);
  const bits = [];
  if (maxHeightFt != null) bits.push(L(`最高 ${maxHeightFt} ${u}`, `Max H ${maxHeightFt} ${u}`, ctx));
  if (maxBarrierHeightFt != null) bits.push(L(`障碍 ≤${maxBarrierHeightFt} ${u}`, `Barrier ≤${maxBarrierHeightFt} ${u}`, ctx));
  if (maxGapFt != null) bits.push(L(`跨隙 ≤${maxGapFt} ${u}`, `Gap ≤${maxGapFt} ${u}`, ctx));
  if (maxPitWidthFt != null) bits.push(L(`跨坑 ≤${maxPitWidthFt} ${u}`, `Pit ≤${maxPitWidthFt} ${u}`, ctx));
  if (canPassThrough === true) bits.push(L("可穿过障碍", "Can pass through", ctx));
  else if (canPassThrough === false) bits.push(L("不可穿过", "Cannot pass through", ctx));
  if (notes) bits.push(pickText(notes, ctx));
  return bits.filter(Boolean).join(" · ");
}

/**
 * Exhaustive `FrequencyLimitNode` formatter (consumes all 7 fields).
 * @param {FrequencyLimitNode} freq
 * @param {MechCtx} ctx
 * @returns {string}
 */
export function formatFrequency(freq, ctx) {
  const {count, per, intervalDays, perTarget, perSpell, ownTurnOnly, scope, ...rest} = freq;
  assertExhausted(rest);
  const lim = count != null ? humanizeFormula(count, ctx) : "1";
  const perLbl = intervalDays != null
    ? L(`每 ${intervalDays} 天`, `every ${intervalDays} days`, ctx)
    : humanizeToken(per, RESET_LABELS, ctx);
  const base = ctx.lang === "en" ? `${lim}/${perLbl}` : `${perLbl}限 ${lim} 次`;
  const tags = [];
  if (perTarget) tags.push(L("每目标", "per target", ctx));
  if (perSpell) tags.push(L("每法术", "per spell", ctx));
  if (ownTurnOnly) tags.push(L("仅己方回合", "own turn only", ctx));
  if (scope) tags.push(humanizeToken(scope, null, ctx));
  return tags.length ? `${base} (${tags.join(", ")})` : base;
}

/**
 * Exhaustive `ScalingTierEntryNode` formatter.
 * @param {ScalingTierEntryNode} tier
 * @param {MechCtx} ctx
 * @returns {string}
 */
export function formatScalingTier(tier, ctx) {
  const {
    minSlot,
    maxSlot,
    minSlotLevel,
    value,
    unit,
    concentration,
    formula,
    attackBonus,
    damageBonus,
    durationValue,
    durationUnit,
    sizeFt,
    ...rest
  } = tier;
  assertExhausted(rest);
  const headBits = [];
  const slotMin = minSlot ?? minSlotLevel;
  if (slotMin != null && maxSlot != null) headBits.push(L(`${slotMin}–${maxSlot}环`, `Lv ${slotMin}–${maxSlot}`, ctx));
  else if (slotMin != null) headBits.push(L(`${slotMin}环+`, `Lv ${slotMin}+`, ctx));
  else if (maxSlot != null) headBits.push(L(`≤${maxSlot}环`, `≤Lv ${maxSlot}`, ctx));

  const bodyBits = [];
  if (formula != null) bodyBits.push(humanizeFormula(formula, ctx));
  if (value != null) {
    const u = unit ? ` ${humanizeToken(unit, UNIT_LABELS, ctx)}` : "";
    bodyBits.push(`${humanizeFormula(value, ctx)}${u}`);
  } else if (unit) {
    bodyBits.push(humanizeToken(unit, UNIT_LABELS, ctx));
  }
  if (durationValue != null || durationUnit) {
    const du = durationUnit ? humanizeToken(durationUnit, UNIT_LABELS, ctx) : "";
    bodyBits.push(`${durationValue != null ? `${durationValue} ` : ""}${du}`.trim());
  }
  if (sizeFt != null) bodyBits.push(`${sizeFt} ${L("尺", "ft.", ctx)}`);
  if (attackBonus != null) bodyBits.push(L(`攻击 +${attackBonus}`, `Atk +${attackBonus}`, ctx));
  if (damageBonus != null) bodyBits.push(L(`伤害 +${damageBonus}`, `Dmg +${damageBonus}`, ctx));
  if (concentration === true) bodyBits.push(L("专注", "Conc.", ctx));
  else if (concentration === false) bodyBits.push(L("无需专注", "No Conc.", ctx));
  const head = headBits.join(" ");
  const body = bodyBits.join(" · ");
  return head && body ? `${head}: ${body}` : head || body;
}

/**
 * Exhaustive `ScalingSpecNode` / `ScalingTierEntryNode[]` formatter.
 * @param {ScalingSpecNode | ScalingTierEntryNode[]} sc
 * @param {MechCtx} ctx
 * @returns {DocumentFragment}
 */
export function renderScalingSpec(sc, ctx) {
  const frag = document.createDocumentFragment();
  if (Array.isArray(sc)) {
    const txt = sc.map(t => formatScalingTier(t, ctx)).filter(Boolean).join(" / ");
    if (txt) frag.append(txt);
    return frag;
  }
  const {
    basisRefs,
    mode,
    type,
    class: clsName,
    baseLevel,
    minSlotLevel,
    baseCharges,
    minCharges,
    maxCharges,
    baseCost,
    maxCost,
    step,
    add,
    formula,
    maxFormula,
    scalesMaxFormula,
    tiers,
    table,
    steps,
    perAdditionalStickDamage,
    maxDamage,
    perAdditionalStickRadiusFt,
    maxRadiusFt,
    effect,
    motesPerCharge,
    baseSpellLevel,
    levelPerExtraCharge,
    addDarts,
    addFt,
    cubeSizeAddFt,
    maxWeightLbFormula,
    maxDistanceFtFormula,
    optionalRollBonus,
    perSpellSlotLevel,
    additionalUsePerLevelIncrement,
    strainEffectId,
    damageFormula,
    replacesNormalUnarmedDamage,
    damageTypeChoiceGroup,
    countFormula,
    addPerStep,
    ...rest
  } = sc;
  assertExhausted(rest);
  omitFields(basisRefs);

  const list = createPartList(ctx);
  if (formula != null) list.push(renderFormula(formula, ctx));
  if (damageFormula != null) list.kv("伤害", "Damage", renderFormula(damageFormula, ctx));
  if (countFormula != null) list.kv("数量", "Count", renderFormula(countFormula, ctx));
  if (add != null) list.push(`+${humanizeFormula(add, ctx)}`);
  if (addPerStep != null) list.push(`+${humanizeFormula(addPerStep, ctx)}/step`);
  if (addDarts != null) list.push(L(`+${addDarts} 飞弹`, `+${addDarts} dart(s)`, ctx));
  if (addFt != null) list.push(`+${addFt} ${L("尺", "ft.", ctx)}`);
  if (cubeSizeAddFt != null) list.push(L(`边长 +${cubeSizeAddFt} 尺`, `Cube +${cubeSizeAddFt} ft.`, ctx));

  if (mode === "slot_above" && baseLevel != null) {
    list.push(L(`每高出 ${baseLevel} 环 ${step || 1} 环`, `per +${step || 1} slot above Lv ${baseLevel}`, ctx));
  } else {
    if (mode) list.push(humanizeToken(mode, null, ctx));
    if (type) list.push(humanizeToken(type, null, ctx));
    if (baseLevel != null) list.kv("基准环/级", "Base Lv", String(baseLevel));
    if (step != null) list.kv("步进", "Step", String(step));
  }
  if (clsName) list.kv("职业", "Class", humanizeToken(clsName, null, ctx));
  if (minSlotLevel != null) list.kv("最低环阶", "Min Slot", String(minSlotLevel));
  if (baseSpellLevel != null) list.kv("基础环阶", "Base Spell Lv", String(baseSpellLevel));
  if (baseCharges != null) list.kv("基础充能", "Base Charges", String(baseCharges));
  if (minCharges != null || maxCharges != null) list.kv("充能范围", "Charges", `${minCharges ?? 1}–${maxCharges ?? "∞"}`);
  if (levelPerExtraCharge != null) list.push(L(`每多 1 充能 +${levelPerExtraCharge} 环`, `+${levelPerExtraCharge} Lv per extra charge`, ctx));
  if (baseCost != null || maxCost != null) list.kv("消耗范围", "Cost", `${baseCost ?? 1}–${maxCost ?? "∞"}`);
  if (maxFormula != null) list.kv("上限", "Max", renderFormula(maxFormula, ctx));
  if (scalesMaxFormula != null) list.kv("上限成长", "Max Scales", renderFormula(scalesMaxFormula, ctx));
  if (maxDamage != null) list.kv("伤害上限", "Max Dmg", renderFormula(maxDamage, ctx));
  if (maxRadiusFt != null) list.kv("半径上限", "Max Radius", `${maxRadiusFt} ${L("尺", "ft.", ctx)}`);
  if (perAdditionalStickDamage != null) list.kv("每追加伤害", "Per Extra Stick Dmg", renderFormula(perAdditionalStickDamage, ctx));
  if (perAdditionalStickRadiusFt != null) list.kv("每追加半径", "Per Extra Stick Radius", `+${perAdditionalStickRadiusFt} ${L("尺", "ft.", ctx)}`);
  if (motesPerCharge != null) list.kv("每充能微粒", "Motes/Charge", String(motesPerCharge));
  if (maxWeightLbFormula != null) list.kv("载重上限", "Max Weight", renderFormula(maxWeightLbFormula, ctx));
  if (maxDistanceFtFormula != null) list.kv("距离上限", "Max Distance", renderFormula(maxDistanceFtFormula, ctx));
  if (optionalRollBonus != null) list.kv("可选加值", "Optional Bonus", renderFormula(optionalRollBonus, ctx));
  if (perSpellSlotLevel) list.push(L("每法术位环阶", "Per spell slot level", ctx));
  if (additionalUsePerLevelIncrement != null) list.push(L(`每 ${additionalUsePerLevelIncrement} 级 +1 次`, `+1 use per ${additionalUsePerLevelIncrement} levels`, ctx));
  if (strainEffectId) list.kv("副作用效果", "Strain Effect", renderEffectRef(strainEffectId, ctx));
  if (damageTypeChoiceGroup) list.push(renderChoiceRefTag(damageTypeChoiceGroup, null, ctx));
  list.bool(replacesNormalUnarmedDamage, "替代常规徒手伤害", "Replaces normal unarmed damage");
  if (effect) list.push(typeof effect === "string" ? humanizeToken(effect, null, ctx) : pickText(effect, ctx));

  /** @param {Record<string, number | string | ScalingTierEntryNode> | ScalingTierEntryNode[]} tbl */
  const formatTableMap = tbl => {
    if (Array.isArray(tbl)) return tbl.map(t => formatScalingTier(t, ctx)).filter(Boolean).join(" / ");
    return Object.entries(tbl)
      .map(([k, v]) => `${k}: ${typeof v === "object" ? formatScalingTier(v, ctx) : humanizeFormula(v, ctx)}`)
      .join(" / ");
  };
  if (tiers) list.push(formatTableMap(tiers));
  if (table) list.push(formatTableMap(table));
  if (steps) {
    list.push(
      Object.entries(steps)
        .map(([k, v]) => `${k}: ${humanizeFormula(v, ctx)}`)
        .join(" / ")
    );
  }
  frag.append(list.toFragment());
  return frag;
}

/**
 * Exhaustive `TargetCountScalingNode` formatter.
 * @param {TargetCountScalingNode} tcs
 * @param {MechCtx} ctx
 * @returns {DocumentFragment}
 */
export function renderTargetCountScaling(tcs, ctx) {
  const {mode, baseLevel, baseCharges, maxCharges, step, add, tiers, values, formula, addPerStep, countFormula, ...rest} = tcs;
  assertExhausted(rest);
  const list = createPartList(ctx);
  if (formula != null) list.push(renderFormula(formula, ctx));
  if (countFormula != null) list.push(renderFormula(countFormula, ctx));
  if (add != null) list.push(`+${humanizeFormula(add, ctx)}`);
  if (addPerStep != null) list.push(`+${humanizeFormula(addPerStep, ctx)}`);
  if (mode === "slot_above" && baseLevel != null) {
    list.push(L(`每高出 ${baseLevel} 环 ${step || 1} 环`, `per +${step || 1} slot above Lv ${baseLevel}`, ctx));
  } else {
    if (mode) list.push(humanizeToken(mode, null, ctx));
    if (baseLevel != null) list.kv("基准", "Base", String(baseLevel));
    if (step != null) list.kv("步进", "Step", String(step));
  }
  if (baseCharges != null || maxCharges != null) list.kv("充能", "Charges", `${baseCharges ?? 1}–${maxCharges ?? "∞"}`);
  if (tiers) {
    list.push(
      Object.entries(tiers)
        .map(([k, v]) => `${k}: ${humanizeFormula(v, ctx)}`)
        .join(" / ")
    );
  }
  if (values) {
    list.push(
      Object.entries(values)
        .map(([k, v]) => `${k}: ${humanizeFormula(v, ctx)}`)
        .join(" / ")
    );
  }
  return list.toFragment();
}

/**
 * Exhaustive `LifecycleDurationNode` formatter (consumes all 11 fields).
 * @param {LifecycleDurationNode} dur
 * @param {MechCtx} ctx
 * @returns {DocumentFragment}
 */
export function renderLifecycleDuration(dur, ctx) {
  const {
    unit,
    value,
    upTo,
    restType,
    until,
    expires,
    timing,
    cappedByLinkedEffectMaxDuration,
    scaling,
    upcastDurations,
    upcastOverrides,
    ...rest
  } = dur;
  assertExhausted(rest);

  const list = createPartList(ctx);
  const uLbl = humanizeToken(unit, UNIT_LABELS, ctx);
  const valStr = value != null ? `${humanizeFormula(value, ctx)} ` : "";
  const upToStr = upTo ? L("至多 ", "Up to ", ctx) : "";
  const main = `${upToStr}${valStr}${uLbl}`.trim();
  if (main) list.push(main);
  if (restType) list.kv("休息", "Rest", humanizeToken(restType, RESET_LABELS, ctx));
  if (until) list.kv("直至", "Until", humanizeToken(until, null, ctx));
  if (expires) list.kv("失效时机", "Expires", humanizeToken(expires, null, ctx));
  if (timing) list.kv("时点", "Timing", humanizeToken(timing, RESET_LABELS, ctx));
  list.bool(cappedByLinkedEffectMaxDuration, "不超过关联效果剩余时长", "Capped by linked effect duration");
  if (scaling) list.kv("升环时长", "Duration Scaling", renderScalingSpec(scaling, ctx));
  if (upcastDurations) {
    const uTxt = Object.entries(upcastDurations)
      .map(([lv, d]) => `${L(`${lv}环`, `Lv ${lv}`, ctx)}: ${humanizeToken(d, UNIT_LABELS, ctx)}`)
      .join(" / ");
    list.kv("升环时长", "Upcast", uTxt);
  }
  if (upcastOverrides?.length) {
    list.kv("升环覆写", "Upcast Overrides", upcastOverrides.map(t => formatScalingTier(t, ctx)).join(" / "));
  }
  return list.toFragment();
}

// ---------------------------------------------------------------------------
// Exhaustive `ConditionNode` Formatter (All 26 Leaves + Group)
// ---------------------------------------------------------------------------

/** @type {import("../types/mechanics.js").VariantHandlers<ConditionLeafNode, "kind", (ctx: MechCtx) => string>} */
const CONDITION_LEAF_FORMATTERS = {
  equipment_state: cond => ctx => {
    const {kind, subject, state, scope, itemCategory, armorCategory, entityId, ...rest} = cond;
    assertExhausted(rest);
    omitFields(kind);
    const subj = subject && subject !== "self" ? `${humanizeToken(subject, TARGET_LABELS, ctx)} ` : "";
    const st = humanizeToken(state, EQUIP_STATE_LABELS, ctx);
    const sc = entityId
      ? (ctx.resolvedRefs[entityId]?.[ctx.lang] || entityId.split(":").at(-1) || entityId)
      : humanizeToken(scope, EQUIP_SCOPE_LABELS, ctx);
    const cat = itemCategory || armorCategory ? ` (${humanizeToken(itemCategory || armorCategory || "", null, ctx)})` : "";
    return `${subj}${L(`${st}${sc}`, `${st} ${sc}`, ctx)}${cat}`.trim();
  },
  grip_mode: cond => ctx => {
    const {kind, subject, mode, ...rest} = cond;
    assertExhausted(rest);
    omitFields(kind);
    const subj = subject && subject !== "self" ? `${humanizeToken(subject, TARGET_LABELS, ctx)} ` : "";
    return `${subj}${humanizeToken(mode, GRIP_MODE_LABELS, ctx)}`.trim();
  },
  carry_load: cond => ctx => {
    const {kind, subject, ratioCmp, ratio, overloaded, ...rest} = cond;
    assertExhausted(rest);
    omitFields(kind);
    const subj = subject && subject !== "self" ? `${humanizeToken(subject, TARGET_LABELS, ctx)} ` : "";
    const cmp = CMP_LABELS[ratioCmp]?.[ctx.lang === "en" ? 1 : 0] || ratioCmp;
    const ov = overloaded === true ? L("（超载）", " (overloaded)", ctx) : overloaded === false ? L("（未超载）", " (not overloaded)", ctx) : "";
    return `${subj}${L(`负重 ${cmp} ${ratio}× 上限`, `Load ${cmp} ${ratio}× capacity`, ctx)}${ov}`.trim();
  },
  has_condition: cond => ctx => {
    const {kind, subject, condition, minLevel, ...rest} = cond;
    assertExhausted(rest);
    omitFields(kind);
    const cRef = ctx.resolvedRefs[condition] || ctx.resolvedRefs[`condition:${condition}`];
    const cName = cRef ? (ctx.lang === "en" ? cRef.en || condition : cRef.zh || cRef.en || condition) : humanizeToken(condition, null, ctx);
    const lv = minLevel != null ? L(` ≥${minLevel} 级`, ` Lv ${minLevel}+`, ctx) : "";
    const pfx = subject && subject !== "self" ? humanizeToken(subject, TARGET_LABELS, ctx) : "";
    return L(`${pfx ? `${pfx}处于` : "处于"}${cName}${lv}`, `${pfx || "Self"} has ${cName}${lv}`, ctx);
  },
  has_effect: cond => ctx => {
    const {kind, subject, effectId, source, stackCmp, stackValue, ...rest} = cond;
    assertExhausted(rest);
    omitFields(kind);
    const eff = ctx.effectsById[effectId];
    const eName = eff ? pickText(eff.label, ctx, effectId) : humanizeToken(effectId, null, ctx);
    const pfx = subject && subject !== "self" ? `${humanizeToken(subject, TARGET_LABELS, ctx)} ` : "";
    const src = source ? ` [${humanizeToken(source, null, ctx)}]` : "";
    const cmp = stackCmp ? CMP_LABELS[stackCmp]?.[ctx.lang === "en" ? 1 : 0] || stackCmp : "";
    const stack = cmp && stackValue != null ? ` (${cmp} ${stackValue})` : "";
    return `${pfx}${L(`具有效果：${eName}`, `Has effect: ${eName}`, ctx)}${src}${stack}`.trim();
  },
  hp_threshold: cond => ctx => {
    const {kind, subject, metric, cmp, value, ...rest} = cond;
    assertExhausted(rest);
    omitFields(kind);
    const who = humanizeToken(subject || "target", TARGET_LABELS, ctx);
    const c = CMP_LABELS[cmp]?.[ctx.lang === "en" ? 1 : 0] || cmp;
    if (metric === "ratio") {
      const pct = Math.round(Number(value) * 100);
      return L(`${who}生命值 ${c} 上限 ${pct}%`, `${who} HP ${c} ${pct}% max`, ctx);
    }
    const mLbl = metric === "max" ? L("生命上限", "Max HP", ctx) : metric === "temp" ? L("临时生命值", "Temp HP", ctx) : L("生命值", "HP", ctx);
    return `${who} ${mLbl} ${c} ${humanizeFormula(value, ctx)}`;
  },
  has_weapon_mastery: cond => ctx => {
    const {kind, subject, mastery, weaponEntityId, ...rest} = cond;
    assertExhausted(rest);
    omitFields(kind);
    const mHit = MASTERY_NAME_LABELS[mastery.toLowerCase()];
    const mName = mHit ? (ctx.lang === "en" ? mHit[1] : mHit[0]) : mastery;
    const pfx = subject && subject !== "self" ? `${humanizeToken(subject, TARGET_LABELS, ctx)} ` : "";
    const w = weaponEntityId ? ` (${ctx.resolvedRefs[weaponEntityId]?.[ctx.lang] || weaponEntityId.split(":").at(-1)})` : "";
    return `${pfx}${L(`具备武器精通（${mName}）`, `Has Weapon Mastery (${mName})`, ctx)}${w}`.trim();
  },
  has_proficiency: cond => ctx => {
    const {kind, subject, profKind, target, matchSkillAndTool, ...rest} = cond;
    assertExhausted(rest);
    omitFields(kind);
    const pfx = subject && subject !== "self" ? `${humanizeToken(subject, TARGET_LABELS, ctx)} ` : "";
    if (matchSkillAndTool) return `${pfx}${L("同时熟练相关技能与工具", "Proficient in matching skill & tool", ctx)}`.trim();
    const t = target ? humanizeToken(target, ABILITY_LABELS, ctx) : humanizeToken(profKind, null, ctx);
    return `${pfx}${L(`熟练：${t}`, `Proficient: ${t}`, ctx)}`.trim();
  },
  has_feature_or_spell: cond => ctx => {
    const {kind, subject, refKind, entityId, minLevel, tag, ...rest} = cond;
    assertExhausted(rest);
    omitFields(kind);
    const pfx = subject && subject !== "self" ? `${humanizeToken(subject, TARGET_LABELS, ctx)} ` : "";
    const ref = entityId ? ctx.resolvedRefs[entityId] : null;
    const nm = ref
      ? (ctx.lang === "en" ? ref.en || entityId : ref.zh || ref.en || entityId)
      : humanizeToken(tag || refKind, null, ctx);
    const lv = minLevel != null ? L(` ${minLevel} 级+`, ` Lv ${minLevel}+`, ctx) : "";
    const extraTag = entityId && tag ? ` [${humanizeToken(tag, null, ctx)}]` : "";
    return `${pfx}${L(`拥有${nm}`, `Has ${nm}`, ctx)}${lv}${extraTag}`.trim();
  },
  choice_selected: cond => ctx => {
    const {kind, subject, groupId, optionId, minCharacterLevel, ...rest} = cond;
    assertExhausted(rest);
    omitFields(kind);
    const pfx = subject && subject !== "self" ? `${humanizeToken(subject, TARGET_LABELS, ctx)} ` : "";
    const cg = ctx.choicesById[groupId];
    const opt = cg?.options?.find(o => o.id === optionId);
    const oLbl = opt ? pickText(opt.label, ctx, optionId) : humanizeToken(optionId, null, ctx);
    const lv = minCharacterLevel != null ? L(`（${minCharacterLevel} 级起）`, ` (Lv ${minCharacterLevel}+)`, ctx) : "";
    return `${pfx}${L(`已选「${oLbl}」`, `Selected "${oLbl}"`, ctx)}${lv}`.trim();
  },
  creature_match: cond => ctx => {
    const {kind, subject, entityKind, creatureTypes, excludeTypes, relation, ...rest} = cond;
    assertExhausted(rest);
    omitFields(kind);
    const bits = [];
    if (subject && subject !== "target") bits.push(humanizeToken(subject, TARGET_LABELS, ctx));
    if (relation) bits.push(humanizeToken(relation, TARGET_LABELS, ctx));
    if (entityKind) bits.push(humanizeToken(entityKind, TARGET_LABELS, ctx));
    if (creatureTypes?.length) bits.push(joinTokens(creatureTypes, null, ctx, "/"));
    if (excludeTypes?.length) bits.push(L(`非 ${joinTokens(excludeTypes, null, ctx, "/")}`, `not ${joinTokens(excludeTypes, null, ctx, "/")}`, ctx));
    return bits.join(" ");
  },
  size_compare: cond => ctx => {
    const {kind, subject, cmp, reference, deltaSteps, ...rest} = cond;
    assertExhausted(rest);
    omitFields(kind);
    const who = humanizeToken(subject || "target", TARGET_LABELS, ctx);
    const c = CMP_LABELS[cmp]?.[ctx.lang === "en" ? 1 : 0] || cmp;
    const ref = humanizeToken(reference, TARGET_LABELS, ctx);
    const ds = deltaSteps != null ? (deltaSteps >= 0 ? ` +${deltaSteps}` : ` ${deltaSteps}`) : "";
    return L(`${who}体型 ${c} ${ref}${ds}`, `${who} Size ${c} ${ref}${ds}`, ctx);
  },
  ability_compare: cond => ctx => {
    const {kind, subject, ability, metric, cmp, value, ...rest} = cond;
    assertExhausted(rest);
    omitFields(kind);
    const pfx = subject && subject !== "self" ? `${humanizeToken(subject, TARGET_LABELS, ctx)} ` : "";
    const ab = humanizeToken(ability, ABILITY_LABELS, ctx);
    const met = metric === "mod" ? L("调整值", "Mod", ctx) : L("属性值", "Score", ctx);
    const c = CMP_LABELS[cmp]?.[ctx.lang === "en" ? 1 : 0] || cmp;
    return `${pfx}${ab}${met} ${c} ${humanizeFormula(value, ctx)}`.trim();
  },
  stat_compare: cond => ctx => {
    const {kind, subject, metric, cmp, value, slotLevel, ...rest} = cond;
    assertExhausted(rest);
    omitFields(kind);
    const pfx = subject && subject !== "self" ? `${humanizeToken(subject, TARGET_LABELS, ctx)} ` : "";
    const met =
      metric === "spell_slots_at_level"
        ? L(`${slotLevel ?? ""}环法术位`, `Lv ${slotLevel ?? ""} spell slots`, ctx)
        : humanizeToken(metric, null, ctx);
    const c = CMP_LABELS[cmp]?.[ctx.lang === "en" ? 1 : 0] || cmp;
    return `${pfx}${met} ${c} ${humanizeFormula(value, ctx)}`.trim();
  },
  distance_check: cond => ctx => {
    const {kind, fromSubject, toSubject, cmp, ft, context, ...rest} = cond;
    assertExhausted(rest);
    omitFields(kind);
    const c = CMP_LABELS[cmp]?.[ctx.lang === "en" ? 1 : 0] || cmp;
    const ends =
      fromSubject || toSubject
        ? `${humanizeToken(fromSubject || "self", TARGET_LABELS, ctx)}↔${humanizeToken(toSubject || "target", TARGET_LABELS, ctx)} `
        : "";
    const ctxLbl = context ? ` (${humanizeToken(context, null, ctx)})` : "";
    return `${ends}${L(`距离 ${c} ${humanizeFormula(ft, ctx)} 尺`, `Distance ${c} ${humanizeFormula(ft, ctx)} ft.`, ctx)}${ctxLbl}`;
  },
  movement_state: cond => ctx => {
    const {kind, subject, mode, movedStraightMinFt, enteredSurface, ...rest} = cond;
    assertExhausted(rest);
    omitFields(kind);
    const bits = [];
    if (subject && subject !== "self") bits.push(humanizeToken(subject, TARGET_LABELS, ctx));
    if (mode) bits.push(humanizeToken(mode, null, ctx));
    if (movedStraightMinFt != null) bits.push(L(`直线移动 ≥${movedStraightMinFt} 尺`, `Moved straight ${movedStraightMinFt}+ ft.`, ctx));
    if (enteredSurface) bits.push(L(`进入${humanizeToken(enteredSurface, null, ctx)}`, `Entered ${humanizeToken(enteredSurface, null, ctx)}`, ctx));
    return bits.join(" · ");
  },
  visibility_and_cover: cond => ctx => {
    const {kind, observer, subject, canSee, lightLevel, inSunlight, obscurement, minCover, senseUsed, ...rest} = cond;
    assertExhausted(rest);
    omitFields(kind);
    const bits = [];
    const who = observer && observer !== "self" ? `${humanizeToken(observer, TARGET_LABELS, ctx)}→` : "";
    const subj = subject && subject !== "target" ? humanizeToken(subject, TARGET_LABELS, ctx) : L("目标", "target", ctx);
    if (canSee === true) bits.push(L(`${who}${subj}可见`, `${who}can see ${subj}`, ctx));
    if (canSee === false) bits.push(L(`${who}${subj}不可见`, `${who}cannot see ${subj}`, ctx));
    if (lightLevel) bits.push(L(`${humanizeToken(lightLevel, null, ctx)}光照`, `${humanizeToken(lightLevel, null, ctx)} light`, ctx));
    if (inSunlight === true) bits.push(L("阳光直射", "In sunlight", ctx));
    if (inSunlight === false) bits.push(L("非阳光直射", "Not in sunlight", ctx));
    if (obscurement) bits.push(L(`${humanizeToken(obscurement, null, ctx)}遮蔽`, `${humanizeToken(obscurement, null, ctx)} obscured`, ctx));
    if (minCover) bits.push(L(`≥${humanizeToken(minCover, null, ctx)}掩护`, `${humanizeToken(minCover, null, ctx)}+ cover`, ctx));
    if (senseUsed) bits.push(humanizeToken(senseUsed, null, ctx));
    return bits.join(" · ");
  },
  environment_state: cond => ctx => {
    const {kind, tag, zoneEffectId, negated, ...rest} = cond;
    assertExhausted(rest);
    omitFields(kind);
    const tLbl = humanizeToken(tag, null, ctx);
    const zLbl = zoneEffectId
      ? ` (${ctx.effectsById[zoneEffectId] ? pickText(ctx.effectsById[zoneEffectId].label, ctx, zoneEffectId) : humanizeToken(zoneEffectId, null, ctx)})`
      : "";
    return `${negated ? L(`非「${tLbl}」`, `Not ${tLbl}`, ctx) : tLbl}${zLbl}`;
  },
  turn_context: cond => ctx => {
    const {kind, duringOwnTurn, phase, firstRound, ...rest} = cond;
    assertExhausted(rest);
    omitFields(kind);
    const bits = [];
    if (duringOwnTurn === true) bits.push(L("自身回合内", "During own turn", ctx));
    if (duringOwnTurn === false) bits.push(L("非自身回合", "Off turn", ctx));
    if (firstRound === true) bits.push(L("首轮", "First round", ctx));
    if (firstRound === false) bits.push(L("非首轮", "Not first round", ctx));
    if (phase) bits.push(humanizeToken(phase, RESET_LABELS, ctx));
    return bits.join(" · ");
  },
  action_context: cond => ctx => {
    const {kind, tookAction, attackKind, weaponProperties, hasMultipleAttacks, differentLightWeapon, slotExpendedThisTurn, ...rest} = cond;
    assertExhausted(rest);
    omitFields(kind);
    const bits = [];
    if (tookAction) bits.push(L(`执行${humanizeToken(tookAction, null, ctx)}`, `Took ${humanizeToken(tookAction, null, ctx)}`, ctx));
    if (attackKind) bits.push(humanizeToken(attackKind, null, ctx));
    if (weaponProperties?.length) bits.push(joinTokens(weaponProperties, PROPERTY_LABELS, ctx));
    if (hasMultipleAttacks === true) bits.push(L("含多次攻击", "Multiple attacks", ctx));
    if (differentLightWeapon === true) bits.push(L("另一把轻型武器", "Different Light weapon", ctx));
    if (slotExpendedThisTurn === false) bits.push(L("本回合未消耗法术位", "No slot expended this turn", ctx));
    if (slotExpendedThisTurn === true) bits.push(L("本回合已消耗法术位", "Slot expended this turn", ctx));
    return bits.join(" · ");
  },
  rest_or_cycle_context: cond => ctx => {
    const {kind, cycle, phase, ...rest} = cond;
    assertExhausted(rest);
    omitFields(kind);
    const cyc = humanizeToken(cycle, RESET_LABELS, ctx);
    return phase ? `${cyc} (${humanizeToken(phase, null, ctx)})` : cyc;
  },
  bastion_state: cond => ctx => {
    const {kind, facilityState, ...rest} = cond;
    assertExhausted(rest);
    omitFields(kind);
    return humanizeToken(facilityState, null, ctx);
  },
  roll_context: cond => ctx => {
    const {kind, rollKind, hadAdvantage, hadDisadvantage, outcome, faceCmp, faceValue, parity, ...rest} = cond;
    assertExhausted(rest);
    omitFields(kind);
    const bits = [];
    if (rollKind) bits.push(humanizeToken(rollKind, null, ctx));
    if (hadAdvantage === true) bits.push(L("有优势", "With Advantage", ctx));
    if (hadAdvantage === false) bits.push(L("无优势", "No Advantage", ctx));
    if (hadDisadvantage === true) bits.push(L("有劣势", "With Disadvantage", ctx));
    if (hadDisadvantage === false) bits.push(L("无劣势", "No Disadvantage", ctx));
    if (outcome) bits.push(humanizeToken(outcome, null, ctx));
    if (faceCmp && faceValue != null) {
      const c = CMP_LABELS[faceCmp]?.[ctx.lang === "en" ? 1 : 0] || faceCmp;
      bits.push(L(`骰面 ${c} ${faceValue}`, `Die ${c} ${faceValue}`, ctx));
    }
    if (parity) bits.push(parity === "odd" ? L("奇数", "Odd", ctx) : L("偶数", "Even", ctx));
    return bits.join(" · ");
  },
  damage_context: cond => ctx => {
    const {kind, damageTypes, excludeTypes, sourceKind, ...rest} = cond;
    assertExhausted(rest);
    omitFields(kind);
    const bits = [];
    if (sourceKind) bits.push(humanizeToken(sourceKind, null, ctx));
    if (damageTypes?.length) bits.push(joinTokens(damageTypes, DAMAGE_LABELS, ctx, "/"));
    if (excludeTypes?.length) bits.push(L(`非${joinTokens(excludeTypes, DAMAGE_LABELS, ctx, "/")}`, `excl. ${joinTokens(excludeTypes, DAMAGE_LABELS, ctx, "/")}`, ctx));
    return bits.join(" ");
  },
  pool_state: cond => ctx => {
    const {kind, poolId, metric, cmp, value, ...rest} = cond;
    assertExhausted(rest);
    omitFields(kind);
    const pool = ctx.poolsById[poolId];
    const pName = pool ? pickText(pool.label, ctx, poolId) : humanizeToken(poolId, null, ctx);
    const c = CMP_LABELS[cmp]?.[ctx.lang === "en" ? 1 : 0] || cmp;
    return `${pName} ${humanizeToken(metric, null, ctx)} ${c} ${humanizeFormula(value, ctx)}`;
  },
  dm_adjudicated: cond => ctx => {
    const {kind, label, category, ...rest} = cond;
    assertExhausted(rest);
    omitFields(kind);
    const lbl = pickText(label, ctx, L("DM 裁定", "DM Adjudicated", ctx));
    const cat = category && category !== "special_case" ? ` (${humanizeToken(category, null, ctx)})` : "";
    return `${lbl}${cat}`;
  },
};

/**
 * Exhaustive closed `ConditionNode` formatter.
 * @param {ConditionNode | null | undefined} cond
 * @param {MechCtx} ctx
 * @returns {string}
 */
export function formatConditionNode(cond, ctx) {
  if (!cond) return "";
  if ("kind" in cond) {
    const fn = CONDITION_LEAF_FORMATTERS[cond.kind];
    return fn(/** @type {never} */ (cond))(ctx);
  }
  const {allOf, anyOf, not, ...rest} = cond;
  assertExhausted(rest);
  if (allOf?.length) {
    return allOf.map(c => formatConditionNode(c, ctx)).filter(Boolean).join(L(" 且 ", " and ", ctx));
  }
  if (anyOf?.length) {
    return anyOf.map(c => formatConditionNode(c, ctx)).filter(Boolean).join(L(" 或 ", " or ", ctx));
  }
  if (not) {
    const inner = formatConditionNode(not, ctx);
    return inner ? L(`非（${inner}）`, `Not (${inner})`, ctx) : "";
  }
  return "";
}

/**
 * Render `GuardNode` using full `MechCtx`.
 * @param {GuardNode | null | undefined} guard
 * @param {MechCtx} ctx
 * @returns {HTMLElement | null}
 */
export function renderGuardBadge(guard, ctx) {
  if (!guard) return null;
  const {condition, label, ...rest} = guard;
  assertExhausted(rest);
  const rawLbl = pickText(label, ctx).replace(/^(?:条件：|Condition:\s*)/i, "").trim();
  const condText = formatConditionNode(condition, ctx);
  const text = rawLbl || condText;
  if (!text) return null;
  const tag = el("span", "uni-mech-tag uni-mech-tag--guard", `${L("前提：", "If: ", ctx)}${text}`);
  if (rawLbl && condText && condText !== rawLbl) tag.title = condText;
  return tag;
}

// ---------------------------------------------------------------------------
// Exhaustive `EndConditionNode` Formatter (All 10 Variants)
// ---------------------------------------------------------------------------

/** @type {import("../types/mechanics.js").VariantHandlers<EndConditionNode, "kind", (ctx: MechCtx) => DocumentFragment>} */
const END_CONDITION_FORMATTERS = {
  duration_elapsed: ec => ctx => {
    const {kind, ...rest} = ec;
    assertExhausted(rest);
    omitFields(kind);
    const f = document.createDocumentFragment();
    f.append(L("持续时间结束", "Duration elapses", ctx));
    return f;
  },
  concentration_lost: ec => ctx => {
    const {kind, ...rest} = ec;
    assertExhausted(rest);
    omitFields(kind);
    const f = document.createDocumentFragment();
    f.append(L("专注中断", "Concentration lost", ctx));
    return f;
  },
  turn_boundary: ec => ctx => {
    const {kind, actor, boundary, turn, skipCurrentTurn, offsetTurns, ...rest} = ec;
    assertExhausted(rest);
    omitFields(kind);
    const who = humanizeToken(actor || "self", TARGET_LABELS, ctx);
    const t = turn === "current" ? L("当前回合", "current turn", ctx) : L("下回合", "next turn", ctx);
    const b = boundary === "start" ? L("开始", "start", ctx) : L("结束", "end", ctx);
    const extra = [];
    if (skipCurrentTurn) extra.push(L("跳过当前回合", "skip current", ctx));
    if (offsetTurns != null) extra.push(`+${offsetTurns} ${L("回合", "turns", ctx)}`);
    const f = document.createDocumentFragment();
    f.append(L(`${who}${t}${b}`, `${b} of ${who}'s ${t}`, ctx), extra.length ? ` (${extra.join(", ")})` : "");
    return f;
  },
  repeat_save_success: ec => ctx => {
    const {kind, abilities, skills, dc, timing, count, ...rest} = ec;
    assertExhausted(rest);
    omitFields(kind);
    const bits = [];
    if (timing) bits.push(humanizeToken(timing, RESET_LABELS, ctx));
    const ab = joinTokens(abilities, ABILITY_LABELS, ctx, "/");
    const sk = joinTokens(skills, null, ctx, "/");
    const what = [ab, sk].filter(Boolean).join(" / ");
    bits.push(L(`${what}豁免成功`, `Successful ${what} save`, ctx));
    if (dc != null) bits.push(`DC ${humanizeFormula(dc, ctx)}`);
    if (count != null && count > 1) bits.push(L(`累计 ${count} 次`, `${count} times`, ctx));
    const f = document.createDocumentFragment();
    f.append(bits.join(" "));
    return f;
  },
  unequipped_or_unattuned: ec => ctx => {
    const {kind, mode, armorCategories, ...rest} = ec;
    assertExhausted(rest);
    omitFields(kind);
    const base = humanizeToken(mode || "unequipped_or_unattuned", null, ctx);
    const arm = armorCategories?.length ? ` (${joinTokens(armorCategories, null, ctx)})` : "";
    const f = document.createDocumentFragment();
    f.append(`${base}${arm}`);
    return f;
  },
  damage_or_hp: ec => ctx => {
    const {kind, trigger, actor, damageTypes, minDamage, ...rest} = ec;
    assertExhausted(rest);
    omitFields(kind);
    const bits = [humanizeToken(actor || "target", TARGET_LABELS, ctx), humanizeToken(trigger, null, ctx)];
    if (damageTypes?.length) bits.push(`(${joinTokens(damageTypes, DAMAGE_LABELS, ctx, "/")})`);
    if (minDamage != null) bits.push(`≥${minDamage}`);
    const f = document.createDocumentFragment();
    f.append(bits.join(" "));
    return f;
  },
  dispel_or_cure: ec => ctx => {
    const {kind, mode, condition, spellIds, actor, ...rest} = ec;
    assertExhausted(rest);
    omitFields(kind);
    const f = document.createDocumentFragment();
    if (actor) f.append(`${humanizeToken(actor, TARGET_LABELS, ctx)} `);
    f.append(humanizeToken(mode || "dispelled", null, ctx));
    if (condition) f.append(" ", renderRefLink(condition, ctx));
    const spLinks = joinRefLinks(spellIds, ctx);
    if (spLinks) f.append(" (", spLinks, ")");
    return f;
  },
  rest_or_time: ec => ctx => {
    const {kind, event, duration, ...rest} = ec;
    assertExhausted(rest);
    omitFields(kind);
    const f = document.createDocumentFragment();
    f.append(humanizeToken(event, RESET_LABELS, ctx));
    if (duration) f.append(" (", renderLifecycleDuration(duration, ctx), ")");
    return f;
  },
  dismiss_or_replace: ec => ctx => {
    const {kind, mode, actor, actionCost, movementCost, distanceFt, featureId, condition, detail, ...rest} = ec;
    assertExhausted(rest);
    omitFields(kind);
    const f = document.createDocumentFragment();
    const dTxt = pickText(detail, ctx);
    if (dTxt) {
      f.append(dTxt);
    } else {
      const bits = [];
      if (actor && actor !== "self") bits.push(humanizeToken(actor, TARGET_LABELS, ctx));
      bits.push(humanizeToken(mode, null, ctx));
      if (actionCost) bits.push(`(${humanizeToken(actionCost, ACTIVATION_LABELS, ctx)})`);
      if (movementCost) bits.push(L(`消耗移动 ${movementCost}`, `move ${movementCost}`, ctx));
      if (distanceFt != null) bits.push(`${humanizeFormula(distanceFt, ctx)} ${L("尺", "ft.", ctx)}`);
      f.append(bits.join(" "));
    }
    if (featureId) f.append(" ", renderRefLink(featureId, ctx));
    if (condition) {
      const ct = formatConditionNode(condition, ctx);
      if (ct && ct !== dTxt) f.append(` [${ct}]`);
    }
    return f;
  },
  dm_adjudicated: ec => ctx => {
    const {kind, label, category, ...rest} = ec;
    assertExhausted(rest);
    omitFields(kind);
    const lbl = pickText(label, ctx, L("DM 裁定结束", "Ends per DM ruling", ctx));
    const cat = category && category !== "special_case" ? ` (${humanizeToken(category, null, ctx)})` : "";
    const f = document.createDocumentFragment();
    f.append(`${lbl}${cat}`);
    return f;
  },
};

/**
 * @param {EndConditionNode} ec
 * @param {MechCtx} ctx
 * @returns {DocumentFragment}
 */
export function renderEndCondition(ec, ctx) {
  return END_CONDITION_FORMATTERS[ec.kind](/** @type {never} */ (ec))(ctx);
}

// ---------------------------------------------------------------------------
// Exhaustive `PrerequisiteNode` & `ConsumptionNode` Formatters
// ---------------------------------------------------------------------------

/**
 * Exhaustive `PrerequisiteNode` (`PrerequisiteGroupNode | PrerequisiteLeafNode`) formatter.
 * @param {PrerequisiteNode} node
 * @param {MechCtx} ctx
 * @returns {DocumentFragment}
 */
export function renderPrerequisite(node, ctx) {
  const frag = document.createDocumentFragment();
  if (!("kind" in node)) {
    const {allOf, anyOf, basisRefs, ...rest} = node;
    assertExhausted(rest);
    omitFields(basisRefs);
    if (allOf?.length) {
      allOf.forEach((sub, i) => {
        if (i) frag.append(" · ");
        frag.append(renderPrerequisite(sub, ctx));
      });
    }
    if (anyOf?.length) {
      if (allOf?.length) frag.append(" · ");
      anyOf.forEach((sub, i) => {
        if (i) frag.append(L(" 或 ", " or ", ctx));
        frag.append(renderPrerequisite(sub, ctx));
      });
    }
    return frag;
  }

  const {
    kind,
    min,
    ability,
    classId,
    minLevel,
    entityId,
    feature,
    armor,
    tool,
    capability,
    rarity,
    attunement,
    spellLevel,
    spellList,
    dealsDamage,
    minRangeFt,
    requiresAttackRoll,
    matchingChoiceGroup,
    label,
    ...rest
  } = node;
  assertExhausted(rest);

  const lbl = pickText(label, ctx);
  const list = createPartList(ctx);

  if (kind === "class") {
    const refNode = classId ? renderRefLink(classId, ctx, lbl) : document.createTextNode(lbl || L("职业", "Class", ctx));
    const f = document.createDocumentFragment();
    f.append(refNode);
    const lv = minLevel ?? min;
    if (lv != null && !(refNode.textContent || "").includes(String(lv))) {
      f.append(L(` ${lv} 级+`, ` Level ${lv}+`, ctx));
    }
    list.push(f);
  } else if (kind === "level") {
    const lv = minLevel ?? min;
    if (lv != null) list.push(L(`${lv} 级+`, `Level ${lv}+`, ctx));
    else if (lbl) list.push(lbl);
  } else if (kind === "ability_min") {
    const ab = ability ? humanizeToken(ability, ABILITY_LABELS, ctx) : "";
    const mv = min ?? minLevel;
    if (ab && mv != null) list.push(`${ab} ${mv}+`);
    else if (lbl) list.push(lbl);
  } else if (kind === "feature" || kind === "item" || kind === "spell_known" || kind === "species") {
    if (entityId) list.push(renderRefLink(entityId, ctx, lbl));
    else if (lbl) list.push(lbl);
    else if (feature) list.push(humanizeToken(feature, null, ctx));
  } else if (kind === "spellcasting") {
    list.push(lbl || L("施法能力", "Spellcasting", ctx));
  } else if (kind === "attunement") {
    list.push(lbl || L("需要同调", "Requires Attunement", ctx));
  } else if (lbl) {
    list.push(lbl);
  } else {
    list.push(humanizeToken(kind, null, ctx));
  }

  // Remaining optional qualifier fields (guaranteed not dropped)
  if (kind !== "class" && classId) list.push(renderRefLink(classId, ctx));
  if (kind !== "feature" && kind !== "item" && kind !== "spell_known" && kind !== "species" && entityId) {
    list.push(renderRefLink(entityId, ctx));
  }
  if (kind !== "level" && kind !== "class" && kind !== "ability_min" && minLevel != null) list.push(L(`${minLevel} 级+`, `Lv ${minLevel}+`, ctx));
  if (kind !== "level" && kind !== "class" && kind !== "ability_min" && min != null) list.push(`≥${min}`);
  if (kind !== "ability_min" && ability) list.push(humanizeToken(ability, ABILITY_LABELS, ctx));
  if (feature && !list.length) list.push(humanizeToken(feature, null, ctx));
  if (armor) list.kv("护甲", "Armor", humanizeToken(armor, null, ctx));
  if (tool) list.kv("工具", "Tool", humanizeToken(tool, null, ctx));
  if (capability) list.push(humanizeToken(capability, null, ctx));
  if (rarity) list.kv("稀有度", "Rarity", humanizeToken(rarity, null, ctx));
  if (attunement === true && kind !== "attunement") list.push(L("需要同调", "Requires Attunement", ctx));
  if (spellLevel != null) list.push(L(`${spellLevel} 环法术`, `Lv ${spellLevel} spell`, ctx));
  if (spellList) list.kv("法术列表", "Spell List", Array.isArray(spellList) ? joinTokens(spellList, null, ctx) : humanizeToken(spellList, null, ctx));
  list.bool(dealsDamage, "造成伤害", "Deals damage");
  if (minRangeFt != null) list.push(L(`射程 ≥${minRangeFt} 尺`, `Range ≥${minRangeFt} ft.`, ctx));
  list.bool(requiresAttackRoll, "需攻击检定", "Requires attack roll");
  if (matchingChoiceGroup) list.push(renderChoiceRefTag(matchingChoiceGroup, null, ctx));

  frag.append(list.toFragment());
  return frag;
}

/**
 * Exhaustive `ConsumptionNode[]` formatter (consumes all 8 fields — ZERO blank resource names!).
 * @param {ConsumptionNode[] | null | undefined} list
 * @param {MechCtx} ctx
 * @returns {DocumentFragment | null}
 */
export function renderConsumptionList(list, ctx) {
  if (!Array.isArray(list) || !list.length) return null;
  const frag = document.createDocumentFragment();
  let idx = 0;
  for (const c of list) {
    const {pool, amount, minLevel, itemId, resource, mode, optional, note, ...rest} = c;
    assertExhausted(rest);

    const itemFrag = document.createDocumentFragment();
    /** @type {PartValue | null} */
    let namePart = null;
    if (pool) {
      const poolObj = ctx.poolsById[pool];
      const pName = poolObj ? pickText(poolObj.label, ctx, pool) : "";
      namePart =
        pName ||
        (pool === "spell_slot"
          ? L("法术位", "Spell Slot", ctx)
          : pool === "hit_dice"
          ? L("生命骰", "Hit Die", ctx)
          : pool === "hp"
          ? "HP"
          : humanizeToken(pool, null, ctx));
    } else if (itemId) {
      namePart = renderRefLink(itemId, ctx);
    } else if (resource) {
      const resMap = /** @type {Record<string, BilingualPair>} */ ({
        gold_gp: ["金币 (GP)", "Gold (GP)"],
        gp: ["金币 (GP)", "Gold (GP)"],
        hit_dice: ["生命骰", "Hit Die"],
        target_hit_dice: ["目标生命骰", "Target Hit Die"],
        movement_ft: ["移动力(尺)", "Movement (ft.)"],
        hp: ["生命值", "HP"],
        spell_slot: ["法术位", "Spell Slot"],
      });
      namePart = humanizeToken(resource, resMap, ctx);
    } else if (note) {
      namePart = pickText(note, ctx) || humanizeToken(note, null, ctx);
    } else {
      namePart = L("资源", "Resource", ctx);
    }

    itemFrag.append(namePart);
    if (amount != null) itemFrag.append(` ×${humanizeFormula(amount, ctx)}`);
    const extras = [];
    if (minLevel != null) extras.push(L(`≥${minLevel}环`, `Lv ${minLevel}+`, ctx));
    if (mode) extras.push(humanizeToken(mode, null, ctx));
    if (optional) extras.push(L("可选", "Optional", ctx));
    if (note && (pool || itemId || resource)) {
      const nTxt = pickText(note, ctx) || humanizeToken(note, null, ctx);
      if (nTxt) extras.push(nTxt);
    }
    if (extras.length) itemFrag.append(` (${extras.join(", ")})`);

    if (idx++) frag.append(" + ");
    frag.append(itemFrag);
  }
  return idx ? frag : null;
}

// ---------------------------------------------------------------------------
// Exhaustive `GateNode` (All 5 Variants) & `TargetingNode` Formatters
// ---------------------------------------------------------------------------

/**
 * @param {CheckOptionNode} co
 * @param {MechCtx} ctx
 * @returns {string}
 */
function formatCheckOption(co, ctx) {
  const {ability, skill, ...rest} = co;
  assertExhausted(rest);
  const ab = humanizeToken(ability, ABILITY_LABELS, ctx);
  const sk = skill ? humanizeToken(skill, null, ctx) : "";
  return sk ? `${ab}（${sk}）` : ab;
}

/**
 * @param {AttackRepeatNode} rep
 * @param {MechCtx} ctx
 * @returns {DocumentFragment}
 */
function renderAttackRepeat(rep, ctx) {
  const {count, independentRolls, allowSameTarget, scaling, ...rest} = rep;
  assertExhausted(rest);
  const list = createPartList(ctx);
  if (count != null) list.push(L(`重复 ${humanizeFormula(count, ctx)} 次`, `×${humanizeFormula(count, ctx)}`, ctx));
  list.bool(independentRolls, "分别掷骰", "Independent rolls");
  list.bool(allowSameTarget, "可同目标", "Same target allowed", "须不同目标", "Different targets");
  if (scaling) list.kv("成长", "Scaling", renderScalingSpec(scaling, ctx));
  return list.toFragment();
}

/** @type {import("../types/mechanics.js").VariantHandlers<GateNode, "kind", (ctx: MechCtx) => DocumentFragment>} */
const GATE_RENDERERS = {
  auto: gate => ctx => {
    const {kind, ...rest} = gate;
    assertExhausted(rest);
    omitFields(kind);
    const f = document.createDocumentFragment();
    f.append(L("自动生效", "Automatic", ctx));
    return f;
  },
  attack: gate => ctx => {
    const {kind, attackKind, bonus, timing, weaponFilter, repeat, rollSource, ...rest} = gate;
    assertExhausted(rest);
    omitFields(kind);
    const list = createPartList(ctx);
    const ak = attackKind ? humanizeToken(attackKind, null, ctx) : L("攻击检定", "Attack Roll", ctx);
    const bTxt = bonus != null ? ` (${humanizeFormula(bonus, ctx)})` : "";
    list.push(`${ak}${bTxt}`);
    if (rollSource === "triggering_attack") list.push(L("沿用原攻击检定", "Reuse Triggering Roll", ctx));
    if (timing) list.kv("时点", "Timing", humanizeToken(timing, RESET_LABELS, ctx));
    if (repeat != null) {
      list.push(typeof repeat === "number" ? L(`重复 ${repeat} 次`, `×${repeat}`, ctx) : renderAttackRepeat(repeat, ctx));
    }
    if (weaponFilter) list.kv("武器", "Weapon", renderClosedValue(weaponFilter, ctx));
    return list.toFragment();
  },
  save: gate => ctx => {
    const {kind, abilities, dc, dcAbilityFromChoice, ...rest} = gate;
    assertExhausted(rest);
    omitFields(kind);
    const list = createPartList(ctx);
    const abs = joinTokens(abilities, ABILITY_LABELS, ctx, "/");
    const dcTxt = dc != null ? ` DC ${humanizeFormula(dc, ctx)}` : "";
    list.push(`${abs}${L("豁免", " Save", ctx)}${dcTxt}`);
    if (dcAbilityFromChoice) list.push(renderChoiceRefTag(dcAbilityFromChoice, null, ctx));
    return list.toFragment();
  },
  check: gate => ctx => {
    const {kind, abilities, skills, dc, actor, checks, modifiedBy, ...rest} = gate;
    assertExhausted(rest);
    omitFields(kind);
    const list = createPartList(ctx);
    const who = actor && actor !== "self" ? `${humanizeToken(actor, TARGET_LABELS, ctx)} ` : "";
    if (checks?.length) {
      list.push(`${who}${checks.map(c => formatCheckOption(c, ctx)).join(L(" 或 ", " or ", ctx))}${L("检定", " Check", ctx)}`);
    } else {
      const abs = joinTokens(abilities, ABILITY_LABELS, ctx, "/");
      const sks = joinTokens(skills, null, ctx, "/");
      const label = [abs, sks].filter(Boolean).join(" / ") || L("属性", "Ability", ctx);
      list.push(`${who}${label}${L("检定", " Check", ctx)}`);
    }
    if (dc != null) list.push(`DC ${humanizeFormula(dc, ctx)}`);
    if (modifiedBy) list.kv("修正", "Modified By", humanizeFormula(modifiedBy, ctx));
    return list.toFragment();
  },
  contested: gate => ctx => {
    const {kind, abilities, skills, dc, actor, checks, modifiedBy, ...rest} = gate;
    assertExhausted(rest);
    omitFields(kind);
    const list = createPartList(ctx);
    const who = actor && actor !== "self" ? `${humanizeToken(actor, TARGET_LABELS, ctx)} ` : "";
    const detail = checks?.length
      ? checks.map(c => formatCheckOption(c, ctx)).join(L(" 对抗 ", " vs ", ctx))
      : [joinTokens(abilities, ABILITY_LABELS, ctx, "/"), joinTokens(skills, null, ctx, "/")].filter(Boolean).join(" / ");
    list.push(`${who}${L("对抗检定", "Contested Check", ctx)}${detail ? `：${detail}` : ""}`);
    if (dc != null) list.push(`DC ${humanizeFormula(dc, ctx)}`);
    if (modifiedBy) list.kv("修正", "Modified By", humanizeFormula(modifiedBy, ctx));
    return list.toFragment();
  },
};

/**
 * Exhaustive `GateNode` renderer.
 * @param {GateNode} gate
 * @param {MechCtx} ctx
 * @returns {DocumentFragment}
 */
export function renderGate(gate, ctx) {
  return GATE_RENDERERS[gate.kind](/** @type {never} */ (gate))(ctx);
}

/**
 * Exhaustive `TargetingRangeNode` renderer (consumes all 10 fields).
 * @param {TargetingRangeNode} r
 * @param {MechCtx} ctx
 * @returns {DocumentFragment}
 */
function renderTargetingRange(r, ctx) {
  const {kind, value, unit, long, min, reach, origin, condition, note, scaling, ...rest} = r;
  assertExhausted(rest);
  const list = createPartList(ctx);
  const u = humanizeToken(unit || "ft", UNIT_LABELS, ctx);
  if (kind === "self") list.push(L("自身", "Self", ctx));
  else if (kind === "touch") list.push(L("触碰", "Touch", ctx));
  else if (value != null) {
    const rngStr = long != null ? `${humanizeFormula(value, ctx)}/${long} ${u}` : `${humanizeFormula(value, ctx)} ${u}`;
    list.push(rngStr);
  } else {
    list.push(humanizeToken(kind, null, ctx));
  }
  if (value == null && long != null) list.kv("长射程", "Long", `${long} ${u}`);
  if (min != null) list.kv("最小距离", "Min", `${min} ${u}`);
  if (reach != null) list.kv("触及", "Reach", `${reach} ${u}`);
  if (origin) list.kv("起点", "Origin", humanizeToken(origin, TARGET_LABELS, ctx));
  if (condition) list.kv("距离条件", "Range Cond", formatConditionNode(condition, ctx));
  if (note) list.push(pickText(note, ctx));
  if (scaling) list.kv("射程成长", "Range Scaling", renderScalingSpec(scaling, ctx));
  return list.toFragment();
}

/**
 * Exhaustive `TargetingTemplateNode` renderer (consumes all 25 fields).
 * @param {TargetingTemplateNode} tp
 * @param {MechCtx} ctx
 * @returns {DocumentFragment}
 */
function renderTargetingTemplate(tp, ctx) {
  const {
    shape,
    size,
    unit,
    width,
    height,
    length,
    thicknessFt,
    diameterFt,
    ringDiameterFt,
    maxPaintedDiameterFt,
    minSizeFt,
    hazardRadiusFt,
    pickupRadiusFromLineFt,
    withinFtOfLine,
    dynamicRadiusFormula,
    origin,
    count,
    upTo,
    contiguous,
    continuousPathOnGround,
    immobile,
    sightRequired,
    vehicleSize,
    variableDimensions,
    scaling,
    ...rest
  } = tp;
  assertExhausted(rest);

  const list = createPartList(ctx);
  const u = humanizeToken(unit || "ft", UNIT_LABELS, ctx);
  const sh = humanizeToken(shape, SHAPE_LABELS, ctx);
  const sz = size != null ? `${upTo ? L("至多 ", "up to ", ctx) : ""}${humanizeFormula(size, ctx)} ${u} ` : "";
  const cnt = count != null && count !== 1 ? `${count} × ` : "";
  list.push(`${cnt}${sz}${sh}`.trim());
  if (size == null && upTo) list.push(L("至多", "Up to", ctx));

  const dims = [];
  if (length != null) dims.push(`${L("长", "L", ctx)} ${humanizeFormula(length, ctx)} ${u}`);
  if (width != null) dims.push(`${L("宽", "W", ctx)} ${width} ${u}`);
  if (height != null) dims.push(`${L("高", "H", ctx)} ${height} ${u}`);
  if (thicknessFt != null) dims.push(`${L("厚", "Thick", ctx)} ${thicknessFt} ${u}`);
  if (diameterFt != null) dims.push(`${L("直径", "Dia", ctx)} ${diameterFt} ${u}`);
  if (ringDiameterFt != null) dims.push(`${L("环径", "Ring Dia", ctx)} ${ringDiameterFt} ${u}`);
  if (maxPaintedDiameterFt != null) dims.push(`${L("最大直径", "Max Dia", ctx)} ${maxPaintedDiameterFt} ${u}`);
  if (minSizeFt != null) dims.push(`${L("最小尺寸", "Min", ctx)} ${minSizeFt} ${u}`);
  if (hazardRadiusFt != null) dims.push(`${L("危害半径", "Hazard R", ctx)} ${hazardRadiusFt} ${u}`);
  if (pickupRadiusFromLineFt != null) dims.push(`${L("拾取半径", "Pickup R", ctx)} ${pickupRadiusFromLineFt} ${u}`);
  if (withinFtOfLine != null) dims.push(`${L("线旁范围", "Within Line", ctx)} ${withinFtOfLine} ${u}`);
  if (dims.length) list.push(dims.join(" · "));

  if (dynamicRadiusFormula) list.kv("动态半径", "Dynamic Radius", renderFormula(dynamicRadiusFormula, ctx));
  if (origin) list.kv("原点", "Origin", humanizeToken(origin, TARGET_LABELS, ctx));
  if (vehicleSize) list.kv("载具体型", "Vehicle Size", humanizeToken(vehicleSize, null, ctx));
  list.bool(contiguous, "连续", "Contiguous");
  list.bool(continuousPathOnGround, "地面连续路径", "Continuous ground path");
  list.bool(immobile, "不可移动", "Immobile");
  list.bool(sightRequired, "须可见", "Sight required");
  if (variableDimensions) list.kv("可变尺寸", "Variable Dims", formatDimension3D(variableDimensions, ctx));
  if (scaling) list.kv("范围成长", "Area Scaling", renderScalingSpec(scaling, ctx));
  return list.toFragment();
}

/**
 * Exhaustive `DynamicCountNode` formatter (eliminates `[object Object]` on `affects.count`).
 * @param {DynamicCountNode} dc
 * @param {MechCtx} ctx
 * @returns {string}
 */
function formatDynamicCount(dc, ctx) {
  const {min, max, formula, upTo, ...rest} = dc;
  assertExhausted(rest);
  const pfx = upTo ? L("至多 ", "up to ", ctx) : "";
  if (formula != null) return `${pfx}${humanizeFormula(formula, ctx)}`;
  if (min != null && max != null) return `${pfx}${min === max ? min : `${min}–${max}`}`;
  if (max != null) return `${upTo ? L("至多 ", "up to ", ctx) : ""}${max}`;
  if (min != null) return `≥${min}`;
  return "";
}

/**
 * Exhaustive `TargetingAffectsNode` renderer (consumes all 13 fields).
 * @param {TargetingAffectsNode} af
 * @param {MechCtx} ctx
 * @returns {DocumentFragment}
 */
function renderTargetingAffects(af, ctx) {
  const {
    targetType,
    count,
    upTo,
    filter,
    willing,
    sightRequired,
    selfPolicy,
    independentChoicePerTarget,
    allowSameTarget,
    allowMultipleTargets,
    maxSize,
    excludeTotalCover,
    scaling,
    ...rest
  } = af;
  assertExhausted(rest);

  const list = createPartList(ctx);
  const headBits = [];
  if (count != null) {
    if (typeof count === "object") {
      headBits.push(formatDynamicCount(count, ctx));
    } else {
      const cStr = typeof count === "string" ? (count.includes("@") ? humanizeFormula(count, ctx) : humanizeToken(count, null, ctx)) : String(count);
      headBits.push(upTo ? L(`至多 ${cStr}`, `up to ${cStr}`, ctx) : cStr);
    }
  } else if (upTo) {
    headBits.push(L("至多", "up to", ctx));
  }
  headBits.push(humanizeToken(targetType, TARGET_LABELS, ctx));
  if (willing === true) headBits.push(L("自愿", "willing", ctx));
  else if (willing === false) headBits.push(L("非自愿", "unwilling", ctx));
  if (sightRequired === true) headBits.push(L("须可见", "seen", ctx));
  list.push(headBits.filter(Boolean).join(" "));

  if (selfPolicy) list.push(humanizeToken(selfPolicy, null, ctx));
  if (maxSize) list.kv("最大体型", "Max Size", humanizeToken(maxSize, null, ctx));
  list.bool(excludeTotalCover, "排除全身掩护", "Exclude total cover");
  list.bool(independentChoicePerTarget, "各目标独立选择", "Independent choice per target");
  list.bool(allowSameTarget, "可重复选同一目标", "Can repeat same target", "须不同目标", "Distinct targets");
  list.bool(allowMultipleTargets, "可多目标", "Multiple targets", "单目标", "Single target");
  if (scaling) list.kv("目标成长", "Target Scaling", renderTargetCountScaling(scaling, ctx));
  if (filter) {
    const fFrag =
      "allOf" in filter || "anyOf" in filter || "not" in filter || ("kind" in filter && typeof filter.kind === "string" && CONDITION_LEAF_KINDS.has(filter.kind))
        ? document.createTextNode(formatConditionNode(/** @type {ConditionNode} */ (filter), ctx))
        : renderClosedValue(filter, ctx);
    list.push(fFrag);
  }
  return list.toFragment();
}

/**
 * Exhaustive `TargetingNode` renderer.
 * @param {TargetingNode | null | undefined} tgt
 * @param {MechCtx} ctx
 * @returns {DocumentFragment | null}
 */
export function renderTargeting(tgt, ctx) {
  if (!tgt) return null;
  const {range, template, affects, ...rest} = tgt;
  assertExhausted(rest);
  const list = createPartList(ctx);
  if (range) list.push(renderTargetingRange(range, ctx));
  if (template) list.push(renderTargetingTemplate(template, ctx));
  if (affects) list.push(renderTargetingAffects(affects, ctx));
  return list.length ? list.toFragment() : null;
}

/**
 * Exhaustive `ModifySpellMutationsNode` renderer.
 * @param {ModifySpellMutationsNode} mut
 * @param {MechCtx} ctx
 * @returns {DocumentFragment}
 */
export function renderModifySpellMutations(mut, ctx) {
  const {
    castingTime,
    range,
    duration,
    suppressComponents,
    transmuteDamage,
    effectiveSlotLevelDelta,
    originEntity,
    extraTargets,
    cancelCast,
    ...rest
  } = mut;
  assertExhausted(rest);
  const list = createPartList(ctx);
  if (castingTime) list.kv("施法时间", "Casting Time", typeof castingTime === "string" ? humanizeToken(castingTime, ACTIVATION_LABELS, ctx) : renderClosedValue(castingTime, ctx));
  if (range) {
    const {mode, value, deltaFt, ...rRest} = /** @type {ModifyRangeNode} */ (range);
    assertExhausted(rRest);
    const bits = [];
    if (mode) bits.push(humanizeToken(mode, null, ctx));
    if (value != null) bits.push(humanizeFormula(value, ctx));
    if (deltaFt != null) bits.push(`+${deltaFt} ${L("尺", "ft.", ctx)}`);
    list.kv("射程", "Range", bits.join(" "));
  }
  if (duration) {
    const {mode, value, unit, concentration, maxValue, maxUnit, ...dRest} = /** @type {ModifyDurationNode} */ (duration);
    assertExhausted(dRest);
    const bits = [];
    if (mode) bits.push(humanizeToken(mode, null, ctx));
    if (value != null) bits.push(humanizeFormula(value, ctx));
    if (unit) bits.push(humanizeToken(unit, UNIT_LABELS, ctx));
    if (maxValue != null) bits.push(L(`上限 ${maxValue}${maxUnit ? ` ${humanizeToken(maxUnit, UNIT_LABELS, ctx)}` : ""}`, `max ${maxValue}${maxUnit ? ` ${humanizeToken(maxUnit, UNIT_LABELS, ctx)}` : ""}`, ctx));
    if (concentration === false) bits.push(L("移除专注", "No Conc.", ctx));
    else if (concentration === true) bits.push(L("需专注", "Conc.", ctx));
    list.kv("持续", "Duration", bits.join(" "));
  }
  if (suppressComponents?.length) list.kv("免除成分", "Suppress", joinTokens(suppressComponents, null, ctx));
  if (transmuteDamage) {
    const {from, to, ...tRest} = /** @type {ModifyTransmuteDamageNode} */ (transmuteDamage);
    assertExhausted(tRest);
    list.kv("伤害转性", "Transmute", `${joinTokens(from, DAMAGE_LABELS, ctx, "/")} → ${humanizeToken(to, DAMAGE_LABELS, ctx)}`);
  }
  if (effectiveSlotLevelDelta != null) {
    const deltaStr =
      typeof effectiveSlotLevelDelta === "number"
        ? `${effectiveSlotLevelDelta >= 0 ? "+" : ""}${effectiveSlotLevelDelta}`
        : humanizeFormula(effectiveSlotLevelDelta, ctx);
    list.kv("等效环阶", "Effective Slot", deltaStr);
  }
  if (originEntity) list.kv("施法原点", "Origin", humanizeToken(originEntity, TARGET_LABELS, ctx));
  if (extraTargets) {
    const {count, targetType, target, withinFtOfPrimaryTarget, maxDistanceFt, ...eRest} = /** @type {ModifyExtraTargetsNode} */ (extraTargets);
    assertExhausted(eRest);
    const bits = [];
    if (count != null) bits.push(`+${count}`);
    if (targetType || target) bits.push(humanizeToken(targetType || target || "", TARGET_LABELS, ctx));
    if (withinFtOfPrimaryTarget != null) bits.push(L(`主目标 ${withinFtOfPrimaryTarget} 尺内`, `within ${withinFtOfPrimaryTarget} ft. of primary`, ctx));
    if (maxDistanceFt != null) bits.push(L(`最远 ${maxDistanceFt} 尺`, `max ${maxDistanceFt} ft.`, ctx));
    list.kv("额外目标", "Extra Targets", bits.join(" "));
  }
  if (cancelCast != null) {
    list.kv("中断施法", "Cancel Cast", typeof cancelCast === "boolean" ? L(cancelCast ? "是" : "否", cancelCast ? "Yes" : "No", ctx) : renderClosedValue(cancelCast, ctx));
  }
  return list.toFragment();
}

/**
 * Exhaustive `ComponentsFilterNode` formatter.
 * @param {ComponentsFilterNode} cf
 * @param {MechCtx} ctx
 * @returns {string}
 */
export function formatComponentsFilter(cf, ctx) {
  const {excludeCostlyMaterial, excludeConsumedMaterial, ...rest} = cf;
  assertExhausted(rest);
  const bits = [];
  if (excludeCostlyMaterial) bits.push(L("不含标价材料", "No costly M", ctx));
  if (excludeConsumedMaterial) bits.push(L("不含消耗材料", "No consumed M", ctx));
  return bits.join(" · ");
}

/**
 * Render `HookFilterNode` (prioritizing structured entity/condition/enum fields cleanly, then remaining closed filter fields).
 * @param {HookFilterNode} hf
 * @param {MechCtx} ctx
 * @returns {DocumentFragment}
 */
export function renderHookFilter(hf, ctx) {
  const {
    components,
    weaponFilter,
    maxCrScaling,
    ...rest
  } = hf;
  const list = createPartList(ctx, ctx.lang === "en" ? "; " : "；");
  const baseFrag = renderClosedValue(rest, ctx);
  if ((baseFrag.textContent || "").trim()) list.push(baseFrag);
  if (components) {
    list.kv(
      "法术成分",
      "Components",
      Array.isArray(components) ? joinTokens(components, null, ctx) : formatComponentsFilter(components, ctx)
    );
  }
  if (weaponFilter) list.kv("武器限定", "Weapon", renderClosedValue(weaponFilter, ctx));
  if (maxCrScaling) list.kv("最大 CR 成长", "Max CR Scaling", renderScalingSpec(maxCrScaling, ctx));
  return list.toFragment();
}

/**
 * Render `ObjectStatsNode` (all 72 fields cleanly grouped: core vitals first, then dimensions/defenses/traits).
 * @param {ObjectStatsNode} os
 * @param {MechCtx} ctx
 * @returns {DocumentFragment}
 */
export function renderObjectStats(os, ctx) {
  const {
    size,
    ac,
    hp,
    damageThreshold,
    damageImmunities,
    damageResistances,
    damageVulnerabilities,
    destroyedBySpellId,
    dimensionsFt,
    notes,
    ...rest
  } = os;
  const list = createPartList(ctx);
  if (size) list.kv("体型", "Size", humanizeToken(size, null, ctx));
  if (ac != null) list.kv("AC", "AC", humanizeFormula(ac, ctx));
  if (hp != null) list.kv("HP", "HP", humanizeFormula(hp, ctx));
  if (damageThreshold != null) list.kv("伤害阈值", "DT", String(damageThreshold));
  if (dimensionsFt) list.kv("尺寸", "Size", formatDimension3D(dimensionsFt, ctx));
  if (damageImmunities?.length) list.kv("免疫", "Immune", joinTokens(damageImmunities, DAMAGE_LABELS, ctx));
  if (damageResistances?.length) list.kv("抗性", "Resist", joinTokens(damageResistances, DAMAGE_LABELS, ctx));
  if (damageVulnerabilities?.length) list.kv("易伤", "Vuln.", joinTokens(damageVulnerabilities, DAMAGE_LABELS, ctx));
  if (destroyedBySpellId) list.kv("克制法术", "Destroyed By", renderRefLink(destroyedBySpellId, ctx));
  const restFrag = renderClosedValue(rest, ctx);
  if ((restFrag.textContent || "").trim()) list.push(restFrag);
  if (notes) list.push(pickText(notes, ctx));
  return list.toFragment();
}

/**
 * Format `WeaponPropertyNoteNode` or raw property string cleanly.
 * @param {string | WeaponPropertyNoteNode} prop
 * @param {MechCtx} ctx
 * @returns {string}
 */
export function formatWeaponPropertyItem(prop, ctx) {
  if (typeof prop === "string") return humanizeToken(prop, PROPERTY_LABELS, ctx);
  const {uid, note, ...rest} = prop;
  assertExhausted(rest);
  const base = humanizeToken(uid, PROPERTY_LABELS, ctx);
  const n = note ? pickText(note, ctx) : "";
  return n ? `${base} (${n})` : base;
}

/**
 * Helper to check if a `TargetFilterNode | ConditionNode` is a `ConditionNode`.
 * @param {TargetFilterNode | ConditionNode | WeaponFilterNode} val
 * @param {MechCtx} ctx
 * @returns {DocumentFragment}
 */
export function renderFilterOrCondition(val, ctx) {
  if (
    "allOf" in val ||
    "anyOf" in val ||
    "not" in val ||
    ("kind" in val && typeof val.kind === "string" && CONDITION_LEAF_KINDS.has(val.kind))
  ) {
    const f = document.createDocumentFragment();
    f.append(formatConditionNode(/** @type {ConditionNode} */ (val), ctx));
    return f;
  }
  return renderClosedValue(val, ctx);
}
