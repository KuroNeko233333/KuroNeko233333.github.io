// @ts-check
// Single-Card 4-Layer Lossless Rule Blueprint v2.1 Renderer (`5etools-uni`)
// Mounts & unmounts structured mechanics in-place onto rendered cards (`#detail` & `classes.html`)
// without replacing Layer 1 panels, Layer 4 footers, `chnote` translator notes, CR scalers, or `.zp-mark` highlights.

import {formatCjkSpacingInDom, makeRoller, refHref} from "./ast-renderer.js?v=b2006b253e6b";
import {enter} from "./kit/motion.js?v=b2006b253e6b";
import {el} from "./kit/uni-dom.js?v=b2006b253e6b";
import {CLASS_SLUG_LABELS, parseFragmentUri} from "./uni-routes.js?v=b2006b253e6b";
import {uniStore} from "./uni-store.js?v=b2006b253e6b";
import {
  READINESS_LABELS,
  ACTIVATION_LABELS,
  RESET_LABELS,
  CARRIER_LABELS,
  BRANCH_LABELS,
  ABILITY_LABELS,
  DAMAGE_LABELS,
  HOOK_EVENT_LABELS,
  GRANT_LABELS,
  MODIFIER_LABELS,
  OP_LABELS,
} from "./uni-mechanics-vocab.js?v=b2006b253e6b";

export {READINESS_LABELS};

/** @typedef {import("../types/uni.js").UniLang} UniLang */
/** @typedef {import("../types/uni.js").EntityRecord} EntityRecord */
/** @typedef {import("../types/uni.js").ResolvedRefMeta} ResolvedRefMeta */
/** @typedef {import("../types/uni.js").EmbeddedEntityMechanics} EmbeddedEntityMechanics */
/** @typedef {import("../types/uni.js").EmbeddedMechanicsCounts} EmbeddedMechanicsCounts */
/** @typedef {import("../types/uni.js").MechanicsMountOptions} MechanicsMountOptions */
/** @typedef {import("../types/uni.js").BilingualPair} BilingualPair */
/** @typedef {import("../types/mechanics.js").ChoiceGroupSpec} ChoiceGroupSpec */
/** @typedef {import("../types/mechanics.js").CommonTermRef} CommonTermRef */
/** @typedef {import("../types/mechanics.js").ConditionNode} ConditionNode */
/** @typedef {import("../types/mechanics.js").CostSpec} CostSpec */
/** @typedef {import("../types/mechanics.js").EffectSpec} EffectSpec */
/** @typedef {import("../types/mechanics.js").EndConditionNode} EndConditionNode */
/** @typedef {import("../types/mechanics.js").FrequencyLimitNode} FrequencyLimitNode */
/** @typedef {import("../types/mechanics.js").GateSpec} GateSpec */
/** @typedef {import("../types/mechanics.js").GrantSpec} GrantSpec */
/** @typedef {import("../types/mechanics.js").GuardSpec} GuardSpec */
/** @typedef {import("../types/mechanics.js").HookSpec} HookSpec */
/** @typedef {import("../types/mechanics.js").ModifierSpec} ModifierSpec */
/** @typedef {import("../types/mechanics.js").NarrativeSpan} NarrativeSpan */
/** @typedef {import("../types/mechanics.js").OpNode} OpNode */
/** @typedef {import("../types/mechanics.js").PoolSpec} PoolSpec */
/** @typedef {import("../types/mechanics.js").PrereqNode} PrereqNode */
/** @typedef {import("../types/mechanics.js").TargetingSpec} TargetingSpec */
/** @typedef {import("../types/mechanics.js").UnmodeledClause} UnmodeledClause */
/** @typedef {import("../types/mechanics.js").ActivitySpec} ActivitySpec */

const CJK_RE = /[\u4e00-\u9fff]/;

/** @type {Record<string, [string, string]>} */
const INTERVENTION_LABELS = {
  automatic: ["自动触发", "Automatic"],
  prompt: ["可选确认", "Optional Prompt"],
  reaction_prompt: ["反应确认", "Reaction Prompt"],
  optional: ["可选", "Optional"],
};

/** @type {Record<string, [string, string]>} */
const UNIT_LABELS = {
  turn: ["回合", "turn(s)"],
  round: ["轮", "round(s)"],
  minute: ["分钟", "minute(s)"],
  hour: ["小时", "hour(s)"],
  day: ["天", "day(s)"],
  permanent: ["永久", "Permanent"],
  instantaneous: ["立即", "Instantaneous"],
  until_dispelled: ["直至被驱散", "Until Dispelled"],
  until_rest: ["直至休息", "Until Rest"],
  special: ["特殊", "Special"],
  ft: ["尺", "ft."],
  mile: ["里", "mile(s)"],
};

/** @type {Record<string, [string, string]>} */
const SHAPE_LABELS = {
  sphere: ["球状", "Sphere"],
  cube: ["立方", "Cube"],
  cone: ["锥状", "Cone"],
  line: ["线状", "Line"],
  cylinder: ["柱状", "Cylinder"],
  emanation: ["光环", "Emanation"],
  radius: ["半径", "Radius"],
  wall: ["墙状", "Wall"],
};

/** @type {Record<string, [string, string]>} */
const TARGET_LABELS = {
  self: ["自身", "Self"],
  creature: ["生物", "Creature"],
  ally: ["盟友", "Ally"],
  self_and_allies: ["自身与盟友", "Self & Allies"],
  enemy: ["敌人", "Enemy"],
  object: ["物件", "Object"],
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
  area_occupant: ["区域内生物", "Creature in Area"],
  host_item: ["附魔物品", "Enchanted Item"],
  primary_target: ["主要目标", "Primary Target"],
  summon: ["召唤生物", "Summoned Creature"],
  triggering_actor: ["触发者", "Triggering Creature"],
  special: ["特殊目标", "Special"],
};

/** @type {Record<string, [string, string]>} */
const STATS_FRAG_LABELS = {
  "stats:core": ["基础属性汇总", "Core Stats"],
  "stats:castingTime": ["施法时间", "Casting Time"],
  "stats:range": ["施法距离", "Range"],
  "stats:duration": ["持续时间", "Duration"],
  "stats:components": ["法术成分", "Components"],
  "stats:additionalSpells": ["额外法术表", "Additional Spells"],
  "stats:prerequisite": ["先决条件", "Prerequisites"],
  "stats:weapon": ["武器面板", "Weapon Stats"],
  "stats:armor": ["护甲面板", "Armor Stats"],
  "stats:ac": ["护甲等级 (AC)", "Armor Class (AC)"],
  "stats:hp": ["生命值 (HP)", "Hit Points (HP)"],
  "stats:speed": ["移动速度", "Speed"],
  "stats:vitality": ["生命与速度", "Vitality"],
  "stats:abilities": ["六维属性值", "Ability Scores"],
  "stats:ability": ["属性加值", "Ability Bonus"],
  "stats:saves": ["豁免熟练", "Saving Throws"],
  "stats:skills": ["技能熟练", "Skills"],
  "stats:skillProficiencies": ["技能熟练", "Skill Proficiencies"],
  "stats:armorProficiencies": ["护甲熟练", "Armor Proficiencies"],
  "stats:weaponProficiencies": ["武器熟练", "Weapon Proficiencies"],
  "stats:toolProficiencies": ["工具熟练", "Tool Proficiencies"],
  "stats:startingEquipment": ["起始装备", "Starting Equipment"],
  "stats:feats": ["授予专长", "Granted Feats"],
  "stats:resist": ["伤害抗性", "Damage Resistances"],
  "stats:resistances": ["伤害抗性", "Damage Resistances"],
  "stats:immunities": ["伤害与状态免疫", "Immunities"],
  "stats:conditionImmunities": ["状态免疫", "Condition Immunities"],
  "stats:vulnerabilities": ["伤害易伤", "Damage Vulnerabilities"],
  "stats:defenses": ["抗性与免疫", "Defenses"],
  "stats:gear": ["携带装备", "Gear"],
  "stats:initiative": ["先攻熟练", "Initiative"],
  "stats:pbNote": ["熟练加值基准", "Proficiency Bonus"],
  "stats:legendaryActionsLairCount": ["巢穴传奇动作上限", "Lair Legendary Actions"],
  "stats:spellcasting": ["施法列表", "Spellcasting"],
  "stats:senses": ["感官", "Senses"],
  "stats:darkvision": ["黑暗视觉", "Darkvision"],
  "stats:sizes": ["体型", "Size"],
  "stats:creatureType": ["生物类型", "Creature Type"],
  "stats:creatureTypes": ["生物类型", "Creature Types"],
  "stats:cr": ["挑战等级", "CR"],
  "stats:rarity": ["稀有度", "Rarity"],
  "stats:reqAttune": ["同调要求", "Attunement"],
  "stats:valueWeight": ["价格与重量", "Value & Weight"],
  "stats:header": ["基础信息", "Header Info"],
  "stats:hd": ["生命骰", "Hit Die"],
  "stats:primaryAbility": ["主属性", "Primary Ability"],
  "stats:savingThrowProficiencies": ["豁免熟练", "Saving Throw Proficiencies"],
  "stats:startingProficiencies": ["起始熟练项", "Starting Proficiencies"],
  "stats:multiclassing": ["兼职规则", "Multiclassing"],
  "stats:itemMasteries": ["武器精通资格", "Weapon Mastery"],
  "stats:itemMasteriesProgression": ["武器精通成长", "Weapon Mastery Progression"],
  "stats:cantripProgression": ["戏法数量成长", "Cantrip Progression"],
  "stats:preparedSpellsProgression": ["准备法术成长", "Prepared Spells Progression"],
  "stats:casterProgression": ["施法者等级类型", "Caster Progression"],
  "stats:spellcastingAbility": ["施法关键属性", "Spellcasting Ability"],
  "stats:optionalfeatureProgression": ["职业选项成长", "Optional Feature Progression"],
  "stats:featProgression": ["专长成长", "Feat Progression"],
  "stats:classFeatures": ["职业特性表", "Class Features"],
  "stats:subclassFeatures": ["子职特性表", "Subclass Features"],
  "stats:facilityType": ["设施类型", "Facility Type"],
  "stats:level": ["等级要求", "Level"],
  "stats:space": ["空间规格", "Space"],
  "stats:hirelings": ["雇工", "Hirelings"],
  "stats:orders": ["据点指令", "Bastion Orders"],
  "stats:trapHazType": ["陷阱/危害类别", "Trap/Hazard Type"],
  "stats:rating": ["威胁等级", "Threat Rating"],
  "stats:trigger": ["触发条件", "Trigger"],
  "stats:type": ["类型", "Type"],
  "stats:seeAlsoFacility": ["关联据点设施", "Linked Facility"],
  "stats:objectType": ["物件类别", "Object Type"],
  "stats:actionEntries": ["物件动作", "Object Actions"],
  "stats:vehicleType": ["载具类别", "Vehicle Type"],
  "stats:terrain": ["适用地形", "Terrain"],
  "stats:capCrew": ["船员编制", "Crew"],
  "stats:capPassenger": ["乘客容量", "Passengers"],
  "stats:immune": ["伤害免疫", "Immunities"],
  "stats:requires": ["适用底材", "Requires"],
  "stats:excludes": ["排除底材", "Excludes"],
  "stats:items": ["包含物品", "Included Items"],
  "stats:lootTables": ["战利品表", "Loot Tables"],
};

/** @type {Record<string, [string, string]>} */
const MASTERY_NAME_LABELS = {
  cleave: ["横扫", "Cleave"],
  graze: ["擦掠", "Graze"],
  nick: ["迅击", "Nick"],
  push: ["推离", "Push"],
  sap: ["削弱", "Sap"],
  slow: ["缓速", "Slow"],
  topple: ["失衡", "Topple"],
  vex: ["侵扰", "Vex"],
};

/** @type {Record<string, [string, string]>} */
const MASTERY_SUMMARIES = {
  cleave: ["近战命中生物时，可每回合一次对 5 尺内另一生物追加攻击（不加正值调整值）。", "Once per turn on a melee hit, attack a second creature within 5 ft. (no positive ability mod)."],
  graze: ["攻击失手时，造成等于攻击属性调整值的同类型伤害。", "On a miss, deal damage equal to the attack ability modifier."],
  nick: ["轻型武器额外攻击并入攻击动作执行（每回合限 1 次）。", "Move Light extra attack into the Attack action (once per turn)."],
  push: ["命中大型或更小生物时，直线推离至多 10 尺（无豁免）。", "On a hit vs Large or smaller, push up to 10 ft. straight away."],
  sap: ["命中生物时，目标下回合开始前的下一次攻击检定具劣势。", "On a hit, target has Disadvantage on its next attack roll before your next turn."],
  slow: ["命中并造成伤害时，目标速度至你下回合开始前 -10 尺（不叠加）。", "On a damaging hit, target's Speed drops by 10 ft. until your next turn."],
  topple: ["命中生物时，目标过体质豁免（DC 8 + 攻击调整值 + PB）否则倒地。", "On a hit, CON save (DC 8 + attack mod + PB) or Prone."],
  vex: ["命中并造成伤害时，下回合结束前对其下次攻击检定具优势。", "On a damaging hit, gain Advantage on your next attack vs target before your next turn ends."],
};

/** @type {Record<string, [string, string]>} */
const PROPERTY_LABELS = {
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
const PROPERTY_CODE_MAP = {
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

/** @type {Record<string, [string, string]>} */
const EQUIP_MODE_LABELS = {
  wearing: ["穿戴中", "While Worn"],
  holding: ["持握中", "While Held"],
  wielding: ["持用中", "While Wielded"],
  attuned: ["同调后", "While Attuned"],
  wearing_and_attuned: ["穿戴且同调", "Worn & Attuned"],
  holding_and_attuned: ["持握且同调", "Held & Attuned"],
  wielding_and_attuned: ["持用且同调", "Wielded & Attuned"],
  playing_instrument_and_attuned: ["演奏且同调", "Playing & Attuned"],
};

/** @type {Record<string, {title: [string, string], summary2014: [string, string], summary2024: [string, string]}>} */
const MACRO_TERM_SPECS = {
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

/** @type {Record<string, [string, string]>} */
const CMP_LABELS = {
  eq: ["=", "="],
  ne: ["≠", "≠"],
  lt: ["<", "<"],
  lte: ["≤", "≤"],
  gt: [">", ">"],
  gte: ["≥", "≥"],
};

/** @type {Record<string, [string, string]>} */
const GRIP_MODE_LABELS = {
  one_handed: ["单手握持", "One-Handed Grip"],
  two_handed: ["双手握持", "Two-Handed Grip"],
  versatile_two_handed: ["双手握持", "Two-Handed Grip"],
};

/** @type {Record<string, [string, string]>} */
const EQUIP_STATE_LABELS = {
  wearing: ["穿戴", "Wearing"],
  holding: ["持握", "Holding"],
  wielding: ["持用", "Wielding"],
  attuned: ["同调", "Attuned"],
  playing_instrument: ["演奏", "Playing"],
  donned: ["已着装", "Donned"],
  carrying: ["携带", "Carrying"],
};

/** @type {Record<string, [string, string]>} */
const EQUIP_SCOPE_LABELS = {
  this_item: ["本物品", "this item"],
  any_weapon: ["任意武器", "any weapon"],
  any_armor: ["任意护甲", "any armor"],
  shield: ["盾牌", "shield"],
  staff: ["法杖", "staff"],
  instrument: ["乐器", "instrument"],
  specific: ["指定物品", "specific item"],
};

/** @type {Record<string, [string, string]>} */
const RESTRICTION_LABELS = {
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

/** @type {Record<string, [string, string]>} */
const UNMODELED_CATEGORY_LABELS = {
  control_flow: ["连续多次判定", "Multi-Step Sequence"],
  coupled_movement: ["联动位移 / 拖拽换位", "Linked Movement / Swap"],
  custom_trigger: ["玩家自定义触发条件", "Custom Player Trigger"],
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

/** @type {Record<string, [string, string]>} */
const GUARD_PARAM_KEY_LABELS = {
  duringAction: ["执行动作", "During Action"],
  turnConstraint: ["回合限制", "Turn"],
  duringShortRest: ["短休期间", "During Short Rest"],
  duringLongRest: ["长休期间", "During Long Rest"],
  afterLongRest: ["完成长休后", "After Long Rest"],
  hasIngredients: ["备有食材", "Has Ingredients"],
  hasForagedMaterials: ["备有采集材料", "Has Materials"],
  hasProficientArtisanTool: ["持有熟练工匠工具", "Has Proficient Artisan Tool"],
  hasProficientTool: ["持有熟练工具", "Has Proficient Tool"],
  hasTool: ["持有工具", "Has Tool"],
  surfaceCondition: ["表面条件", "Surface"],
  stoneKinds: ["石材类型", "Stone"],
  characterLevelMax: ["最高角色等级", "Max Character Level"],
  socialContext: ["交涉对象", "Social Context"],
};

/** @type {Record<string, [string, string]>} */
const FILTER_KEY_LABELS = {
  target: ["目标", "Target"],
  actor: ["执行者", "Actor"],
  attacker: ["攻击者", "Attacker"],
  subject: ["主体", "Subject"],
  outcomes: ["判定结果", "Outcomes"],
  attackKinds: ["攻击类型", "Attack Kinds"],
  attackAbility: ["攻击属性", "Attack Ability"],
  attackRange: ["攻击距离", "Attack Range"],
  attackOrigin: ["攻击来源", "Attack Origin"],
  targetTypes: ["目标类型", "Target Types"],
  targetCondition: ["目标状态", "Target Condition"],
  targetCount: ["目标数量", "Target Count"],
  targetMaxSize: ["目标最大体型", "Max Target Size"],
  targetMaxSizeStepsLarger: ["目标体型差上限", "Max Size Steps Larger"],
  targetVisible: ["目标须可见", "Target Visible"],
  attackerVisible: ["攻击者须可见", "Attacker Visible"],
  sightRequired: ["需可见", "Sight Required"],
  weaponFilter: ["武器限定", "Weapon Filter"],
  weaponCategory: ["武器类别", "Weapon Category"],
  weaponProperties: ["武器词条", "Weapon Properties"],
  weaponEntityIds: ["限定武器", "Weapons"],
  sourceSpellId: ["来源法术", "Source Spell"],
  spellIds: ["限定法术", "Spells"],
  spellList: ["法术列表", "Spell List"],
  spellSchool: ["法术学派", "Spell School"],
  spellCastingTime: ["施法时间", "Casting Time"],
  spellRangeKind: ["法术射程类型", "Spell Range"],
  spellMinRangeFt: ["法术最小射程", "Min Spell Range"],
  spellSlotLevelMin: ["最低环阶", "Min Slot Level"],
  spellSlotLevelMax: ["最高环阶", "Max Slot Level"],
  usesSpellSlot: ["消耗法术位", "Uses Spell Slot"],
  requiresConcentration: ["需专注", "Requires Concentration"],
  requiresAttackRoll: ["需攻击检定", "Requires Attack Roll"],
  requiresHealing: ["需治疗效果", "Requires Healing"],
  forcesSave: ["迫使豁免", "Forces Save"],
  saveAbility: ["豁免属性", "Save Ability"],
  abilities: ["属性", "Abilities"],
  skills: ["技能", "Skills"],
  damageTypes: ["伤害类型", "Damage Types"],
  damageAmountGt: ["伤害大于", "Damage >"],
  dealtDamage: ["造成伤害", "Dealt Damage"],
  isCritical: ["重击", "Critical Hit"],
  isOpportunityAttack: ["借机攻击", "Opportunity Attack"],
  isLightPropertyExtraAttack: ["轻型额外攻击", "Light Extra Attack"],
  hitRequired: ["须命中", "Hit Required"],
  rangeFt: ["距离(尺)", "Range (ft.)"],
  maxRangeFt: ["最大距离(尺)", "Max Range (ft.)"],
  minRangeFt: ["最小距离(尺)", "Min Range (ft.)"],
  enemyWithinFt: ["敌人距离内(尺)", "Enemy Within (ft.)"],
  distanceMovedGtFt: ["移动距离超过(尺)", "Moved > (ft.)"],
  duringOwnTurn: ["己方回合内", "During Own Turn"],
  whileHidden: ["隐匿状态", "While Hidden"],
  neitherIncapacitated: ["未失能", "Not Incapacitated"],
  actorInZone: ["在区域内", "In Zone"],
  affectsOtherCreatures: ["影响其他生物", "Affects Others"],
  allyWilling: ["盟友自愿", "Willing Ally"],
  sourceKinds: ["来源类别", "Source"],
  condition: ["条件", "Condition"],
  conditionSource: ["状态来源", "Condition Source"],
  rollType: ["掷骰类型", "Roll Type"],
  naturalD20: ["自然 d20", "Natural d20"],
  restTypes: ["休息类型", "Rest"],
  actions: ["动作", "Actions"],
  actionEntityIds: ["限定动作", "Actions"],
  partOfAction: ["作为动作一部分", "Part of Action"],
  partOfActionEntityId: ["所属动作", "Part of Action"],
  featureId: ["特性", "Feature"],
  components: ["法术成分", "Components"],
  excludeInstantDeath: ["不含即死", "Excludes Instant Death"],
  effectAllowsSaveForHalfDamage: ["豁免半伤效应", "Save-for-Half Effect"],
  includesDeathSaves: ["含死亡豁免", "Includes Death Saves"],
  includesInitiative: ["含先攻检定", "Includes Initiative"],
  maxCr: ["最大 CR", "Max CR"],
  notHasEffect: ["无指定效果", "Without Effect"],
  usesEnchantedWeapon: ["使用附魔武器", "Uses Enchanted Weapon"],
  usesEnchantedAmmunition: ["使用附魔弹药", "Uses Enchanted Ammo"],
  viaHostItem: ["通过载体物品", "Via Host Item"],
};

/** @type {Record<string, [string, string]>} */
const ENUM_VALUE_LABELS = {
  hit: ["命中", "Hit"],
  miss: ["失手", "Miss"],
  crit: ["重击", "Crit"],
  fail: ["失败", "Fail"],
  success: ["成功", "Success"],
  pact_weapon: ["契约武器", "Pact Weapon"],
  this_weapon: ["本武器", "This Weapon"],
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
  one_handed_grip: ["单手握持", "One-Handed Grip"],
  two_handed_grip: ["双手握持", "Two-Handed Grip"],
  target_makes_next_attack_roll: ["目标完成下一次攻击检定", "Target makes next attack roll"],
  start_of_attacker_next_turn: ["攻击者下回合开始", "Start of attacker's next turn"],
  end_of_next_turn: ["下回合结束", "End of next turn"],
  start_of_next_turn: ["下回合开始", "Start of next turn"],
  incapacitated: ["失能时终止", "Ends if incapacitated"],
  heavy_armor: ["穿戴重甲", "Heavy Armor"],
  not_wearing_heavy_armor: ["未穿戴重甲", "Not wearing heavy armor"],
  all_in_area: ["区域内全部", "All in Area"],
  chosen_in_area: ["区域内自选", "Chosen in Area"],
  all_matching: ["全部符合条件", "All Matching"],
  ignore_resistance_and_immunity: ["无视抗性与免疫", "Ignores Resistance & Immunity"],
  flat_unmodifiable: ["固定不可修正", "Flat Unmodifiable"],
  hp_loss: ["生命值流失", "HP Loss"],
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
  set_zero: ["伤害归零（免疫）", "Set to 0 (Negated)"],
  half: ["减半", "Half"],
  double: ["翻倍", "Double"],
  add: ["追加", "Add"],
  subtract: ["减少", "Subtract"],
  minimum: ["下限", "Minimum"],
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
  cumulative: ["可叠加", "Cumulative"],
  increment: ["叠加 +1", "Increment"],
  exhaustion_level_reaches_zero: ["力竭降至 0 级时终止", "Ends when Exhaustion reaches 0"],
  rule_example: ["规则示例", "Rule Example"],
  rule_context: ["背景与情境说明", "Rule Context"],
  flavor: ["外观与风味描写", "Flavor Text"],
  on_acquire: ["习得/获得时", "On Acquire"],
  on_activate: ["发动时", "On Activate"],
  scaling_override: ["升环/成长规则", "Higher-Level Scaling"],
  sustained_tick: ["持续期间每回合", "Ongoing Tick"],
  while_active: ["生效期间", "While Active"],
  table_lookup: ["按表对应", "Table Lookup"],
  any_skill: ["任意技能", "Any Skill"],
  origin_feat: ["起源专长", "Origin Feat"],
  "item-group:xphb:artisan-s-tools": ["工匠工具", "Artisan's Tools"],
  "item-group:xphb:gaming-set": ["赌具", "Gaming Set"],
  "item-group:xphb:musical-instrument": ["乐器", "Musical Instrument"],
  your_turn: ["己方回合", "Your Turn"],
  on_or_touching_stone: ["站立或触碰石面", "On/Touching Stone"],
  natural: ["天然", "Natural"],
  worked: ["加工", "Worked"],
  spell_ending: ["法术结束时", "When Spell Ends"],
  alchemists_supplies: ["炼金工具", "Alchemist's Supplies"],
  plus_2_and_1: ["一项 +2、一项 +1", "+2 / +1"],
  plus_1_each: ["三项各 +1", "+1 / +1 / +1"],
  tool: ["工具", "Tool"],
  armor: ["护甲", "Armor"],
  saving_throw: ["豁免", "Saving Throw"],
  ...Object.fromEntries(Object.entries(CLASS_SLUG_LABELS).map(([k, v]) => [k, /** @type {[string, string]} */ ([v.zh, v.en])])),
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

/**
 * @param {EntityRecord | null | undefined} entity
 * @returns {boolean}
 */
export function hasEntityMechanics(entity) {
  return Boolean(entity?.mechanics?.blueprint);
}

/**
 * @param {string} zh
 * @param {string} en
 * @param {UniLang} lang
 */
function L(zh, en, lang) {
  return lang === "en" ? en : zh;
}

/**
 * Pick a localized string from a `{zh, en}` object or plain string, guaranteeing 0 CJK in `en`.
 * @param {unknown} val
 * @param {UniLang} lang
 * @param {string} [fallbackEn]
 * @returns {string}
 */
function pickLabel(val, lang, fallbackEn = "") {
  if (val == null) return "";
  if (typeof val === "string") {
    if (lang === "en" && CJK_RE.test(val)) return fallbackEn;
    return val;
  }
  if (typeof val === "object") {
    const rec = /** @type {{zh?: unknown; en?: unknown}} */ (val);
    if (lang === "en") {
      if (typeof rec.en === "string" && rec.en.trim() && !CJK_RE.test(rec.en)) return rec.en.trim();
      if (fallbackEn) return fallbackEn;
      return "";
    }
    return String(rec.zh || rec.en || "").trim();
  }
  return String(val);
}

/**
 * Humanize an internal token/snake_case enum into ZH or EN.
 * @param {string} code
 * @param {Record<string, BilingualPair> | null} map
 * @param {UniLang} lang
 * @returns {string}
 */
function humanizeEnum(code, map, lang) {
  const s = String(code || "").trim();
  if (!s) return "";
  const hit =
    map?.[s] ||
    map?.[s.toLowerCase()] ||
    ENUM_VALUE_LABELS[s] ||
    ENUM_VALUE_LABELS[s.toLowerCase()] ||
    TARGET_LABELS[s.toLowerCase()] ||
    ABILITY_LABELS[s.toLowerCase()] ||
    DAMAGE_LABELS[s.toLowerCase()] ||
    UNIT_LABELS[s.toLowerCase()];
  if (hit) return lang === "en" ? hit[1] : hit[0];
  if (s.startsWith("wielder_has_weapon_mastery:")) {
    const rawM = s.split(":")[1] || "";
    const slug = (rawM.split(/[|_]/)[0] || rawM).trim().toLowerCase();
    const mHit = MASTERY_NAME_LABELS[slug];
    const mName = mHit ? (lang === "en" ? mHit[1] : mHit[0]) : rawM.split(/[|_]/)[0] || rawM;
    return lang === "en" ? `Has Weapon Mastery (${mName})` : `具备武器精通（${mName}）`;
  }
  return s.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase());
}

/**
 * Humanize a parsed `stats:*` fragment cleanly, with localized fallback for nested or uncommon keys.
 * @param {{raw: string; fieldPath: string}} statsFrag
 * @param {UniLang} lang
 * @returns {string}
 */
function humanizeStatsFrag(statsFrag, lang) {
  const hit = STATS_FRAG_LABELS[statsFrag.raw];
  if (hit) return lang === "en" ? hit[1] : hit[0];
  const subLbl = humanizeEnum(statsFrag.fieldPath, FILTER_KEY_LABELS, lang);
  return lang === "en" ? `Stat: ${subLbl}` : `属性栏：${subLbl}`;
}

/**
 * Humanize `@...` formula variables into clean localized tokens.
 * @param {unknown} rawExpr
 * @param {UniLang} lang
 * @returns {string}
 */
function humanizeFormula(rawExpr, lang) {
  if (rawExpr == null) return "";
  let s = String(rawExpr).trim();
  if (!s) return "";
  if (lang === "en" && CJK_RE.test(s)) return "";
  const vars = /** @type {Array<[RegExp, string, string]>} */ ([
    [/@consumed\.spell_slot\.level\b|@spell\.slot_level\b|@trigger\.spellSlotLevel\b/g, "消耗法术位环阶", "Slot Level"],
    [/@consumed\.hit_dice\.die\b/g, "消耗生命骰", "Spent Hit Die"],
    [/@exhaustion\.level\b|@effect\.stacks\b/g, "力竭层数", "Exhaustion Level"],
    [/@source\.spell\.save_dc\b|@spell\.save_dc\b/g, "法术豁免 DC", "Spell Save DC"],
    [/@spell\.attack_bonus\b|@spell\.attack\b/g, "法术攻击加值", "Spell Attack"],
    [/@spell\.level\b/g, "法术环阶", "Spell Level"],
    [/@spell\.mod\b/g, "施法属性调整值", "Spellcasting Mod"],
    [/@maneuver\.save_dc\b/g, "战技豁免 DC", "Maneuver Save DC"],
    [/@unarmed_strike\.save_dc\b/g, "徒手打击豁免 DC", "Unarmed Save DC"],
    [/@grapple\.escape_dc\b/g, "挣脱擒抱 DC", "Grapple Escape DC"],
    [/@dm\.dc\b/g, "DM 设定 DC", "DM DC"],
    [/@attack\.melee_weapon_or_unarmed\b/g, "近战武器/徒手攻击加值", "Melee Weapon/Unarmed Attack"],
    [/@attack\.weapon_or_unarmed\b/g, "武器/徒手攻击加值", "Weapon/Unarmed Attack"],
    [/@attack\.weapon\b|@trigger\.weapon\.attack_bonus\b/g, "武器攻击加值", "Weapon Attack"],
    [/@attack\.melee\b/g, "近战攻击加值", "Melee Attack"],
    [/@attack\.ability_mod\b|@mod\.attack_ability\b|@weapon\.ability_mod\b/g, "攻击属性调整值", "Attack Ability Mod"],
    [/@weapon_or_unarmed\.damage\b/g, "武器/徒手伤害", "Weapon/Unarmed Damage"],
    [/@weapon\.damage_dice\b|@weapon\.die\b/g, "武器伤害骰", "Weapon Damage Dice"],
    [/@weapon\.damage\b/g, "武器伤害", "Weapon Damage"],
    [/@attributes\.hp\.max\b/g, "生命值上限", "Max HP"],
    [/@attributes\.movement\.walk\b|@speed\.effective\b|@speed\b/g, "移动速度", "Speed"],
    [/@target\.speed\b/g, "目标移动速度", "Target Speed"],
    [/@target\.hit_die\b/g, "目标生命骰", "Target Hit Die"],
    [/@trigger\.damage\b/g, "触发伤害值", "Triggering Damage"],
    [/@trigger\.dragged_distance_ft\b/g, "拖拽距离(尺)", "Dragged Distance (ft.)"],
    [/@actor\.turns_elapsed\b/g, "已过回合数", "Turns Elapsed"],
    [/@details\.level\b|@actor\.level\b/g, "角色等级", "Character Level"],
    [/@actor\.prof\b|@prof\b/g, "熟练加值", "PB"],
    [/@item\.bonus\b/g, "物品加值", "Item Bonus"],
    [/@mod\b/g, "属性调整值", "Ability Mod"],
  ]);
  for (const [re, zh, en] of vars) {
    s = s.replace(re, lang === "en" ? en : zh);
  }
  s = s.replace(/@(?:target\.)?abilit(?:y|ies)\.([a-z]{3})\.(mod|score|value)\b/gi, (m, ab, part) => {
    const isTarget = m.toLowerCase().startsWith("@target.");
    const aLbl = humanizeEnum(ab.toLowerCase(), ABILITY_LABELS, lang);
    const pfx = isTarget ? (lang === "en" ? "Target " : "目标") : "";
    if (part.toLowerCase() === "mod") return lang === "en" ? `${pfx}${aLbl} Mod` : `${pfx}${aLbl}调整值`;
    return lang === "en" ? `${pfx}${aLbl} Score` : `${pfx}${aLbl}属性值`;
  });
  s = s.replace(/@class(?:es)?\.([a-z0-9_-]+)\.levels?\b/gi, (_, cls) => {
    const hit = CLASS_SLUG_LABELS[cls.toLowerCase()];
    const nm = cls.replace(/-/g, " ").replace(/\b\w/g, /** @param {string} c */ c => c.toUpperCase());
    return lang === "en" ? `${hit ? hit.en : nm} Level` : `${hit ? hit.zh : nm}等级`;
  });
  s = s.replace(/@(?:source\.)?scale\.([a-z0-9_.-]+)\b/gi, (_, col) => {
    /** @type {Record<string, [string, string]>} */
    const scaleNames = {
      rage_damage: ["狂暴伤害", "Rage Damage"],
      rage_uses: ["狂暴次数", "Rage Uses"],
      sneak_attack_dice: ["偷袭骰", "Sneak Attack Dice"],
      superiority_die: ["卓越骰", "Superiority Die"],
      action_surge_uses: ["动作如潮次数", "Action Surge Uses"],
      second_wind_uses: ["回气次数", "Second Wind Uses"],
      indomitable_uses: ["不屈次数", "Indomitable Uses"],
      breath_weapon_damage: ["吐息伤害", "Breath Weapon Damage"],
      temp_hp: ["临时生命值", "Temp HP"],
    };
    const hit = scaleNames[col.toLowerCase()];
    if (hit) return lang === "en" ? hit[1] : hit[0];
    return lang === "en" ? humanizeEnum(col, null, "en") : `成长值(${col})`;
  });
  s = s.replace(/@consumed\.([a-z0-9_.-]+)\b/gi, (_, cid) =>
    lang === "en" ? `Spent ${humanizeEnum(cid, null, "en")}` : `消耗量(${cid})`
  );
  s = s.replace(/@pool\.([a-z0-9_-]+)(?:\.remaining)?\b/gi, (_, pid) =>
    lang === "en" ? `Pool(${humanizeEnum(pid, null, "en")})` : `资源(${pid})`
  );
  s = s.replace(/@choice\.([a-z0-9_.-]+)\b/gi, (_, cid) =>
    cid.endsWith(".mod")
      ? L("所选属性调整值", "Chosen Ability Mod", lang)
      : lang === "en"
      ? `Choice(${humanizeEnum(cid, null, "en")})`
      : `所选项(${cid})`
  );
  return s;
}

/**
 * Render a formula as a clickable dice roller if concrete, or a humanized formula span.
 * @param {unknown} rawExpr
 * @param {UniLang} lang
 * @returns {Node}
 */
function renderFormulaNode(rawExpr, lang) {
  const raw = String(rawExpr ?? "").trim();
  const humanized = humanizeFormula(raw, lang);
  if (!humanized) return document.createTextNode("");
  // Concrete dice expression without `@` variables -> clickable roller
  if (!raw.includes("@") && /^\d*d\d+(?:\s*[+-]\s*\d+)?$/i.test(raw)) {
    return makeRoller(humanized, raw);
  }
  return el("code", "uni-mech-formula", humanized);
}

/**
 * Render a resolved cross-entity link (or localized fallback text).
 * @param {string} idOrSlug
 * @param {Record<string, ResolvedRefMeta>} resolvedRefs
 * @param {UniLang} lang
 * @param {string} [fallbackLabel]
 * @returns {Node}
 */
function renderRefLink(idOrSlug, resolvedRefs, lang, fallbackLabel = "") {
  const key = String(idOrSlug || "").trim();
  const ref = resolvedRefs[key] || resolvedRefs[key.toLowerCase()] || resolvedRefs[`condition:${key.toLowerCase()}`] || null;
  if (ref) {
    const label =
      lang === "en"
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
  const cleanFallback = fallbackLabel || (key.includes(":") ? key.split(":").at(-1)?.replace(/-/g, " ") || key : humanizeEnum(key, null, lang));
  if (lang === "en" && CJK_RE.test(cleanFallback)) {
    return document.createTextNode(key.split(":").at(-1)?.replace(/-/g, " ") || "");
  }
  return document.createTextNode(cleanFallback);
}

/**
 * Format an arbitrary filter/payload value cleanly without ever leaking Python/JSON reprs.
 * @param {unknown} val
 * @param {Record<string, ResolvedRefMeta>} resolvedRefs
 * @param {UniLang} lang
 * @returns {DocumentFragment}
 */
function renderValueFragment(val, resolvedRefs, lang) {
  const frag = document.createDocumentFragment();
  if (val == null) return frag;
  if (typeof val === "boolean") {
    frag.append(L(val ? "是" : "否", val ? "Yes" : "No", lang));
    return frag;
  }
  if (typeof val === "number") {
    frag.append(String(val));
    return frag;
  }
  if (typeof val === "string") {
    if (resolvedRefs[val] || resolvedRefs[val.toLowerCase()] || val.includes(":")) {
      frag.append(renderRefLink(val, resolvedRefs, lang));
    } else if (val.includes("@")) {
      frag.append(renderFormulaNode(val, lang));
    } else if (lang === "en" && CJK_RE.test(val)) {
      return frag;
    } else {
      frag.append(humanizeEnum(val, null, lang));
    }
    return frag;
  }
  if (Array.isArray(val)) {
    const sep = lang === "en" ? ", " : "、";
    let count = 0;
    for (const item of val) {
      const sub = renderValueFragment(item, resolvedRefs, lang);
      if (!sub.textContent?.trim()) continue;
      if (count++) frag.append(sep);
      frag.append(sub);
    }
    return frag;
  }
  if (typeof val === "object") {
    if ("zh" in val || "en" in val) {
      const txt = pickLabel(val, lang);
      if (txt) frag.append(txt);
      return frag;
    }
    const entries = Object.entries(val).filter(([, v]) => v != null && v !== "" && v !== false);
    const sep = lang === "en" ? "; " : "；";
    let count = 0;
    for (const [k, v] of entries) {
      const kLbl = humanizeEnum(k, FILTER_KEY_LABELS, lang);
      const sub = renderValueFragment(v, resolvedRefs, lang);
      if (v === true) {
        if (count++) frag.append(sep);
        frag.append(kLbl);
      } else if (sub.textContent?.trim()) {
        if (count++) frag.append(sep);
        frag.append(`${kLbl}${lang === "en" ? ": " : "："}`, sub);
      }
    }
    return frag;
  }
  return frag;
}

/**
 * Render a localized pill for `choiceRef` / `optionId` resolved against `bp.choiceGroups`.
 * @param {string | null | undefined} choiceRef
 * @param {string | null | undefined} optionId
 * @param {Record<string, ChoiceGroupSpec>} choicesById
 * @param {UniLang} lang
 * @returns {HTMLElement | null}
 */
function renderChoiceRefTag(choiceRef, optionId, choicesById, lang) {
  if (!choiceRef && !optionId) return null;
  const cleanLbl = (/** @type {string} */ s) => s.replace(/[:：]\s*$/, "").trim();
  const cg = choiceRef ? choicesById[choiceRef] : null;
  const cgLbl = cleanLbl(
    cg
      ? pickLabel(cg.label, lang, humanizeEnum(choiceRef || "", null, lang))
      : choiceRef
      ? humanizeEnum(choiceRef, null, lang)
      : ""
  );
  const opts = Array.isArray(cg?.options) ? cg.options : [];
  const opt = optionId ? opts.find(o => o && o.id === optionId) : null;
  const rawOptLbl = opt ? cleanLbl(pickLabel(opt.label, lang, "")) : "";
  const optLbl =
    rawOptLbl && rawOptLbl !== optionId
      ? rawOptLbl
      : optionId
      ? humanizeEnum(optionId, null, lang)
      : "";
  if (cgLbl && optLbl) {
    return el("span", "uni-mech-tag", `${L("选项：", "Option: ", lang)}${cgLbl} · ${optLbl}`);
  }
  if (optLbl) {
    return el("span", "uni-mech-tag", `${L("选项：", "Option: ", lang)}${optLbl}`);
  }
  if (cgLbl) {
    return el("span", "uni-mech-tag", `${L("关联选择：", "Choice: ", lang)}${cgLbl}`);
  }
  return null;
}

/**
 * Render an unmodeled rule notice box in plain reader-friendly language (preserving developer schema notes on hover).
 * @param {UnmodeledClause} unm
 * @param {UniLang} lang
 * @returns {HTMLElement}
 */
function renderUnmodeledBox(unm, lang) {
  const uBox = el("div", "uni-mech-card-item uni-mech-unmodeled");
  uBox.append(el("span", "uni-mech-badge uni-mech-badge--unmodeled", L("需人工裁定", "Manual Adjudication", lang)));
  const catLbl = unm.category ? humanizeEnum(unm.category, UNMODELED_CATEGORY_LABELS, lang) : "";
  if (catLbl) uBox.append(" ", el("span", "uni-mech-tag", catLbl));

  const rawReason = unm.reason;
  const isDevSchemaNote = typeof rawReason === "string" && /^Schema\s+v\d/i.test(rawReason.trim());
  if (isDevSchemaNote) {
    uBox.title = [unm.proposedPrimitive, rawReason].filter(Boolean).join(" — ");
    const readerMsg = catLbl
      ? L(
          `涉及「${catLbl}」，需由 DM 或玩家按原文手动裁定。`,
          `Involves ${catLbl.toLowerCase()}; adjudicate manually using the rule text.`,
          lang
        )
      : L(
          "该条规则需由 DM 或玩家按原文手动裁定。",
          "Adjudicate this rule manually using the rule text.",
          lang
        );
    uBox.append(el("div", "uni-mech-unmodeled__reason", readerMsg));
  } else {
    if (unm.proposedPrimitive) {
      uBox.title = String(unm.proposedPrimitive);
    }
    const rTxt = pickLabel(rawReason, lang);
    if (rTxt) uBox.append(el("div", "uni-mech-unmodeled__reason", rTxt));
  }
  return uBox;
}

/**
 * Format a closed v2.2 `ConditionNode` tree into readable ZH/EN text without leaking JSON/dict reprs.
 * @param {ConditionNode | string | null | undefined} cond
 * @param {Record<string, ResolvedRefMeta>} resolvedRefs
 * @param {Record<string, ChoiceGroupSpec>} choicesById
 * @param {Record<string, PoolSpec>} poolsById
 * @param {Record<string, EffectSpec>} effectsById
 * @param {UniLang} lang
 * @returns {string}
 */
function formatConditionNode(cond, resolvedRefs, choicesById, poolsById, effectsById, lang) {
  if (!cond) return "";
  if (typeof cond === "string") return humanizeEnum(cond, null, lang);
  if (typeof cond !== "object") return "";
  if ("allOf" in cond && Array.isArray(cond.allOf)) {
    const sep = lang === "en" ? " and " : " 且 ";
    return cond.allOf.map(c => formatConditionNode(c, resolvedRefs, choicesById, poolsById, effectsById, lang)).filter(Boolean).join(sep);
  }
  if ("anyOf" in cond && Array.isArray(cond.anyOf)) {
    const sep = lang === "en" ? " or " : " 或 ";
    return cond.anyOf.map(c => formatConditionNode(c, resolvedRefs, choicesById, poolsById, effectsById, lang)).filter(Boolean).join(sep);
  }
  if ("not" in cond && cond.not) {
    const inner = formatConditionNode(cond.not, resolvedRefs, choicesById, poolsById, effectsById, lang);
    return inner ? L(`非（${inner}）`, `Not (${inner})`, lang) : "";
  }
  if (!("kind" in cond)) return "";
  const cmpStr = (/** @type {string | undefined} */ op) => (op ? (CMP_LABELS[op]?.[lang === "en" ? 1 : 0] || op) : "=");
  const subj = (/** @type {string | undefined} */ s) => (s && s !== "self" ? humanizeEnum(s, TARGET_LABELS, lang) : "");
  switch (cond.kind) {
    case "grip_mode":
      return humanizeEnum(cond.mode, GRIP_MODE_LABELS, lang);
    case "equipment_state": {
      const st = humanizeEnum(cond.state, EQUIP_STATE_LABELS, lang);
      const sc = cond.entityId
        ? (resolvedRefs[cond.entityId]?.[lang] || cond.entityId.split(":").at(-1) || cond.entityId)
        : humanizeEnum(cond.scope, EQUIP_SCOPE_LABELS, lang);
      return L(`${st}${sc}`, `${st} ${sc}`, lang);
    }
    case "carry_load":
      return L(`负重 ${cmpStr(cond.ratioCmp)} ${cond.ratio}× 上限`, `Load ${cmpStr(cond.ratioCmp)} ${cond.ratio}× capacity`, lang);
    case "has_condition": {
      const cRef = resolvedRefs[cond.condition] || resolvedRefs[`condition:${cond.condition}`];
      const cName = cRef ? (lang === "en" ? cRef.en || cond.condition : cRef.zh || cRef.en || cond.condition) : humanizeEnum(cond.condition, null, lang);
      const lv = cond.minLevel != null ? L(` ≥${cond.minLevel} 级`, ` Lv ${cond.minLevel}+`, lang) : "";
      const pfx = subj(cond.subject);
      return L(`${pfx ? `${pfx}处于` : "处于"}${cName}${lv}`, `${pfx || "Self"} has ${cName}${lv}`, lang);
    }
    case "has_effect": {
      const eff = effectsById[cond.effectId];
      const eName = eff ? pickLabel(eff.label, lang, cond.effectId) : humanizeEnum(cond.effectId, null, lang);
      const stack = cond.stackCmp && cond.stackValue != null ? ` (${cmpStr(cond.stackCmp)} ${cond.stackValue})` : "";
      return L(`具有效果：${eName}${stack}`, `Has effect: ${eName}${stack}`, lang);
    }
    case "hp_threshold": {
      const who = humanizeEnum(cond.subject || "target", TARGET_LABELS, lang);
      if (cond.metric === "ratio") {
        const pct = Math.round(Number(cond.value) * 100);
        return L(`${who}生命值 ${cmpStr(cond.cmp)} 上限 ${pct}%`, `${who} HP ${cmpStr(cond.cmp)} ${pct}% max`, lang);
      }
      const mLbl = cond.metric === "max" ? L("生命上限", "Max HP", lang) : cond.metric === "temp" ? L("临时生命值", "Temp HP", lang) : L("生命值", "HP", lang);
      return `${who} ${mLbl} ${cmpStr(cond.cmp)} ${humanizeFormula(cond.value, lang)}`;
    }
    case "has_weapon_mastery": {
      const mHit = MASTERY_NAME_LABELS[cond.mastery.toLowerCase()];
      const mName = mHit ? (lang === "en" ? mHit[1] : mHit[0]) : cond.mastery;
      return L(`具备武器精通（${mName}）`, `Has Weapon Mastery (${mName})`, lang);
    }
    case "has_proficiency": {
      const t = cond.target ? humanizeEnum(cond.target, ABILITY_LABELS, lang) : humanizeEnum(cond.profKind, null, lang);
      return cond.matchSkillAndTool ? L("同时熟练相关技能与工具", "Proficient in matching skill & tool", lang) : L(`熟练：${t}`, `Proficient: ${t}`, lang);
    }
    case "has_feature_or_spell": {
      const ref = cond.entityId ? resolvedRefs[cond.entityId] : null;
      const nm = ref ? (lang === "en" ? ref.en || cond.entityId : ref.zh || ref.en || cond.entityId) : humanizeEnum(cond.tag || cond.refKind, null, lang);
      const lv = cond.minLevel != null ? L(` ${cond.minLevel} 级+`, ` Lv ${cond.minLevel}+`, lang) : "";
      return L(`拥有${nm}${lv}`, `Has ${nm}${lv}`, lang);
    }
    case "choice_selected": {
      const cg = choicesById[cond.groupId];
      const opt = cg?.options?.find(o => o.id === cond.optionId);
      const oLbl = opt ? pickLabel(opt.label, lang, cond.optionId) : humanizeEnum(cond.optionId, null, lang);
      const lv = cond.minCharacterLevel != null ? L(`（${cond.minCharacterLevel} 级起）`, ` (Lv ${cond.minCharacterLevel}+)`, lang) : "";
      return L(`已选「${oLbl}」${lv}`, `Selected "${oLbl}"${lv}`, lang);
    }
    case "creature_match": {
      const bits = [];
      if (cond.relation) bits.push(humanizeEnum(cond.relation, TARGET_LABELS, lang));
      if (cond.entityKind) bits.push(humanizeEnum(cond.entityKind, TARGET_LABELS, lang));
      if (Array.isArray(cond.creatureTypes) && cond.creatureTypes.length) {
        bits.push(cond.creatureTypes.map(t => humanizeEnum(t, null, lang)).join("/"));
      }
      if (Array.isArray(cond.excludeTypes) && cond.excludeTypes.length) {
        bits.push(L(`非 ${cond.excludeTypes.map(t => humanizeEnum(t, null, lang)).join("/")}`, `not ${cond.excludeTypes.map(t => humanizeEnum(t, null, lang)).join("/")}`, lang));
      }
      return bits.join(" ");
    }
    case "size_compare": {
      const who = humanizeEnum(cond.subject || "target", TARGET_LABELS, lang);
      const ref = humanizeEnum(cond.reference, TARGET_LABELS, lang);
      const ds = cond.deltaSteps != null ? (cond.deltaSteps >= 0 ? ` +${cond.deltaSteps}` : ` ${cond.deltaSteps}`) : "";
      return L(`${who}体型 ${cmpStr(cond.cmp)} ${ref}${ds}`, `${who} Size ${cmpStr(cond.cmp)} ${ref}${ds}`, lang);
    }
    case "ability_compare": {
      const ab = humanizeEnum(cond.ability, ABILITY_LABELS, lang);
      const met = cond.metric === "mod" ? L("调整值", "Mod", lang) : L("属性值", "Score", lang);
      return `${ab}${met} ${cmpStr(cond.cmp)} ${humanizeFormula(cond.value, lang)}`;
    }
    case "stat_compare": {
      const met = cond.metric === "spell_slots_at_level" ? L(`${cond.slotLevel}环法术位`, `Lv ${cond.slotLevel} spell slots`, lang) : humanizeEnum(cond.metric, null, lang);
      return `${met} ${cmpStr(cond.cmp)} ${humanizeFormula(cond.value, lang)}`;
    }
    case "distance_check":
      return L(`距离 ${cmpStr(cond.cmp)} ${humanizeFormula(cond.ft, lang)} 尺`, `Distance ${cmpStr(cond.cmp)} ${humanizeFormula(cond.ft, lang)} ft.`, lang);
    case "movement_state": {
      const bits = [];
      if (cond.mode) bits.push(humanizeEnum(cond.mode, null, lang));
      if (cond.movedStraightMinFt != null) bits.push(L(`直线移动 ≥${cond.movedStraightMinFt} 尺`, `Moved straight ${cond.movedStraightMinFt}+ ft.`, lang));
      if (cond.enteredSurface) bits.push(humanizeEnum(cond.enteredSurface, null, lang));
      return bits.join(" · ");
    }
    case "visibility_and_cover": {
      const bits = [];
      if (cond.canSee === true) bits.push(L("目标可见", "Can see target", lang));
      if (cond.canSee === false) bits.push(L("目标不可见", "Cannot see target", lang));
      if (cond.lightLevel) bits.push(L(`${humanizeEnum(cond.lightLevel, null, lang)}光照`, `${humanizeEnum(cond.lightLevel, null, lang)} light`, lang));
      if (cond.inSunlight) bits.push(L("阳光直射", "In sunlight", lang));
      if (cond.obscurement) bits.push(L(`${humanizeEnum(cond.obscurement, null, lang)}遮蔽`, `${humanizeEnum(cond.obscurement, null, lang)} obscured`, lang));
      if (cond.minCover) bits.push(L(`≥${humanizeEnum(cond.minCover, null, lang)}掩护`, `${humanizeEnum(cond.minCover, null, lang)}+ cover`, lang));
      if (cond.senseUsed) bits.push(humanizeEnum(cond.senseUsed, null, lang));
      return bits.join(" · ");
    }
    case "environment_state": {
      const tag = humanizeEnum(cond.tag, null, lang);
      return cond.negated ? L(`非「${tag}」`, `Not ${tag}`, lang) : tag;
    }
    case "turn_context": {
      const bits = [];
      if (cond.duringOwnTurn === true) bits.push(L("自身回合内", "During own turn", lang));
      if (cond.duringOwnTurn === false) bits.push(L("非自身回合", "Off turn", lang));
      if (cond.firstRound) bits.push(L("首轮", "First round", lang));
      if (cond.phase) bits.push(humanizeEnum(cond.phase, RESET_LABELS, lang));
      return bits.join(" · ");
    }
    case "action_context": {
      const bits = [];
      if (cond.tookAction) bits.push(L(`执行${humanizeEnum(cond.tookAction, null, lang)}`, `Took ${humanizeEnum(cond.tookAction, null, lang)}`, lang));
      if (cond.attackKind) bits.push(humanizeEnum(cond.attackKind, null, lang));
      if (cond.hasMultipleAttacks) bits.push(L("含多次攻击", "Multiple attacks", lang));
      if (cond.differentLightWeapon) bits.push(L("另一把轻型武器", "Different Light weapon", lang));
      if (cond.slotExpendedThisTurn === false) bits.push(L("本回合未消耗法术位", "No slot expended this turn", lang));
      if (cond.slotExpendedThisTurn === true) bits.push(L("本回合已消耗法术位", "Slot expended this turn", lang));
      return bits.join(" · ");
    }
    case "rest_or_cycle_context": {
      const cyc = humanizeEnum(cond.cycle, RESET_LABELS, lang);
      return cond.phase ? `${cyc} (${humanizeEnum(cond.phase, null, lang)})` : cyc;
    }
    case "bastion_state":
      return humanizeEnum(cond.facilityState, null, lang);
    case "roll_context": {
      const bits = [];
      if (cond.rollKind) bits.push(humanizeEnum(cond.rollKind, null, lang));
      if (cond.hadAdvantage) bits.push(L("有优势", "With Advantage", lang));
      if (cond.hadDisadvantage) bits.push(L("有劣势", "With Disadvantage", lang));
      if (cond.outcome) bits.push(humanizeEnum(cond.outcome, null, lang));
      if (cond.faceCmp && cond.faceValue != null) bits.push(L(`骰面 ${cmpStr(cond.faceCmp)} ${cond.faceValue}`, `Die ${cmpStr(cond.faceCmp)} ${cond.faceValue}`, lang));
      if (cond.parity) bits.push(cond.parity === "odd" ? L("奇数", "Odd", lang) : L("偶数", "Even", lang));
      return bits.join(" · ");
    }
    case "damage_context": {
      const bits = [];
      if (cond.sourceKind) bits.push(humanizeEnum(cond.sourceKind, null, lang));
      if (Array.isArray(cond.damageTypes) && cond.damageTypes.length) bits.push(cond.damageTypes.map(d => humanizeEnum(d, DAMAGE_LABELS, lang)).join("/"));
      if (Array.isArray(cond.excludeTypes) && cond.excludeTypes.length) bits.push(L(`非${cond.excludeTypes.map(d => humanizeEnum(d, DAMAGE_LABELS, lang)).join("/")}`, `excl. ${cond.excludeTypes.map(d => humanizeEnum(d, DAMAGE_LABELS, lang)).join("/")}`, lang));
      return bits.join(" ");
    }
    case "pool_state": {
      const pool = poolsById[cond.poolId];
      const pName = pool ? pickLabel(pool.label, lang, cond.poolId) : humanizeEnum(cond.poolId, null, lang);
      return `${pName} ${humanizeEnum(cond.metric, null, lang)} ${cmpStr(cond.cmp)} ${humanizeFormula(cond.value, lang)}`;
    }
    case "dm_adjudicated":
      return pickLabel(cond.label, lang, L("DM 裁定", "DM Adjudicated", lang));
  }
  return "";
}

/**
 * Format a closed v2.2 `FrequencyLimitNode`.
 * @param {FrequencyLimitNode | null | undefined} freq
 * @param {UniLang} lang
 * @returns {string}
 */
function formatFrequency(freq, lang) {
  if (!freq || typeof freq !== "object") return "";
  const lim = freq.count ?? 1;
  const per = humanizeEnum(freq.per || "turn", RESET_LABELS, lang);
  const perT = freq.perTarget ? L("（每目标）", " (per target)", lang) : "";
  return lang === "en" ? `${lim}/${per}${perT}` : `${per}限 ${lim} 次${perT}`;
}

/**
 * Format a closed v2.2 `EndConditionNode`.
 * @param {EndConditionNode} ec
 * @param {Record<string, ResolvedRefMeta>} resolvedRefs
 * @param {Record<string, ChoiceGroupSpec>} choicesById
 * @param {Record<string, PoolSpec>} poolsById
 * @param {Record<string, EffectSpec>} effectsById
 * @param {UniLang} lang
 * @returns {string}
 */
function formatEndCondition(ec, resolvedRefs, choicesById, poolsById, effectsById, lang) {
  if (!ec || typeof ec !== "object") return "";
  switch (ec.kind) {
    case "duration_elapsed":
      return L("持续时间结束", "Duration elapses", lang);
    case "concentration_lost":
      return L("专注中断", "Concentration lost", lang);
    case "turn_boundary": {
      const who = humanizeEnum(ec.actor || "self", TARGET_LABELS, lang);
      const t = ec.turn === "current" ? L("当前回合", "current turn", lang) : L("下回合", "next turn", lang);
      const b = ec.boundary === "start" ? L("开始", "start", lang) : L("结束", "end", lang);
      return L(`${who}${t}${b}`, `${b} of ${who}'s ${t}`, lang);
    }
    case "repeat_save_success": {
      const ab = (ec.abilities || []).map(a => humanizeEnum(a, ABILITY_LABELS, lang)).join("/");
      const dc = ec.dc != null ? ` DC ${humanizeFormula(ec.dc, lang)}` : "";
      return L(`重复${ab}豁免成功${dc}`, `Successful ${ab} save${dc}`, lang);
    }
    case "unequipped_or_unattuned":
      return humanizeEnum(ec.mode || "unequipped_or_unattuned", null, lang);
    case "damage_or_hp":
      return `${humanizeEnum(ec.actor || "target", TARGET_LABELS, lang)} ${humanizeEnum(ec.trigger, null, lang)}`;
    case "dispel_or_cure":
      return humanizeEnum(ec.mode || "dispelled", null, lang);
    case "rest_or_time":
      return humanizeEnum(ec.event, RESET_LABELS, lang);
    case "dismiss_or_replace":
      if (ec.detail) return pickLabel(ec.detail, lang);
      if (ec.condition) return formatConditionNode(ec.condition, resolvedRefs, choicesById, poolsById, effectsById, lang);
      return humanizeEnum(ec.mode, null, lang);
    case "dm_adjudicated":
      return pickLabel(ec.label, lang, L("DM 裁定结束", "Ends per DM ruling", lang));
  }
  return "";
}

/**
 * Format a `guard` spec into a compact pill element.
 * @param {GuardSpec | string | null | undefined} guard
 * @param {UniLang} lang
 * @param {Record<string, ResolvedRefMeta>} [resolvedRefs]
 * @param {Record<string, ChoiceGroupSpec>} [choicesById]
 * @param {Record<string, PoolSpec>} [poolsById]
 * @param {Record<string, EffectSpec>} [effectsById]
 * @returns {HTMLElement | null}
 */
function renderGuardBadge(guard, lang, resolvedRefs = {}, choicesById = {}, poolsById = {}, effectsById = {}) {
  if (!guard || typeof guard !== "object") return null;
  const rawLbl = pickLabel(guard.label, lang);
  const strippedLbl = rawLbl.replace(/^(?:条件：|Condition:\s*)/i, "").trim();
  const condText = guard.condition
    ? formatConditionNode(guard.condition, resolvedRefs, choicesById, poolsById, effectsById, lang)
    : "";
  const text = strippedLbl || condText;
  if (!text) return null;
  return el("span", "uni-mech-tag uni-mech-tag--guard", `${L("前提：", "If: ", lang)}${text}`);
}

/**
 * Format `consumption[]` items into a compact fragment.
 * @param {CostSpec[] | null | undefined} list
 * @param {Record<string, PoolSpec>} poolsById
 * @param {UniLang} lang
 * @returns {DocumentFragment | null}
 */
function renderConsumption(list, poolsById, lang) {
  if (!Array.isArray(list) || !list.length) return null;
  const frag = document.createDocumentFragment();
  const sep = lang === "en" ? " + " : " + ";
  let idx = 0;
  for (const c of list) {
    if (!c || typeof c !== "object") continue;
    if (idx++) frag.append(sep);
    const poolKey = String(c.pool || "");
    const poolObj = poolsById[poolKey];
    let pName = poolObj ? pickLabel(poolObj.label, lang, poolKey) : "";
    if (!pName) {
      pName =
        poolKey === "spell_slot"
          ? L("法术位", "Spell Slot", lang)
          : poolKey === "hit_dice"
          ? L("生命骰", "Hit Die", lang)
          : poolKey === "hp"
          ? "HP"
          : humanizeEnum(poolKey, null, lang);
    }
    const amt = c.amount != null ? humanizeFormula(c.amount, lang) : "1";
    const extras = [];
    if (c.minLevel != null) extras.push(L(`≥${c.minLevel}环`, `Lv ${c.minLevel}+`, lang));
    frag.append(`${pName} ×${amt}${extras.length ? ` (${extras.join(", ")})` : ""}`);
  }
  return idx ? frag : null;
}

/**
 * Render `prerequisites` boolean tree cleanly with clickable entity links.
 * @param {PrereqNode | null | undefined} node
 * @param {Record<string, ResolvedRefMeta>} resolvedRefs
 * @param {UniLang} lang
 * @returns {DocumentFragment}
 */
function renderPrereqTree(node, resolvedRefs, lang) {
  const frag = document.createDocumentFragment();
  if (!node || typeof node !== "object") return frag;
  if (Array.isArray(node.allOf) && node.allOf.length) {
    const sep = lang === "en" ? " · " : " · ";
    node.allOf.forEach((sub, i) => {
      if (i) frag.append(sep);
      frag.append(renderPrereqTree(sub, resolvedRefs, lang));
    });
    return frag;
  }
  if (Array.isArray(node.anyOf) && node.anyOf.length) {
    const sep = lang === "en" ? " or " : " 或 ";
    node.anyOf.forEach((sub, i) => {
      if (i) frag.append(sep);
      frag.append(renderPrereqTree(sub, resolvedRefs, lang));
    });
    return frag;
  }

  const kind = String(node.kind || "");
  const lbl = pickLabel(node.label, lang);
  if (kind === "class") {
    const refNode = node.classId ? renderRefLink(node.classId, resolvedRefs, lang, lbl) : document.createTextNode(lbl || L("职业", "Class", lang));
    frag.append(refNode);
    if (node.minLevel != null) {
      const refText = refNode.textContent || "";
      if (!refText.includes(String(node.minLevel))) {
        frag.append(lang === "en" ? ` Level ${node.minLevel}+` : ` ${node.minLevel} 级+`);
      }
    }
    return frag;
  }
  if (kind === "feature" || kind === "item" || kind === "spell_known") {
    const eid = node.entityId;
    if (eid) {
      frag.append(renderRefLink(eid, resolvedRefs, lang, lbl));
      return frag;
    }
  }
  if (kind === "ability_min") {
    const ab = node.ability ? humanizeEnum(node.ability, ABILITY_LABELS, lang) : "";
    const min = node.min ?? "";
    if (ab && min !== "") {
      frag.append(lang === "en" ? `${ab} ${min}+` : `${ab} ${min}+`);
      return frag;
    }
  }
  if (kind === "level" && node.minLevel != null) {
    frag.append(lang === "en" ? `Level ${node.minLevel}+` : `${node.minLevel} 级+`);
    return frag;
  }
  if (kind === "spellcasting") {
    frag.append(lbl || L("施法能力", "Spellcasting", lang));
    return frag;
  }
  if (kind === "attunement") {
    frag.append(lbl || L("需要同调", "Requires Attunement", lang));
    return frag;
  }
  if (lbl) {
    frag.append(lbl);
  } else {
    const rest = Object.fromEntries(Object.entries(node).filter(([k]) => !["kind", "basisRefs", "label"].includes(k)));
    const rf = renderValueFragment(rest, resolvedRefs, lang);
    if (rf.textContent?.trim()) frag.append(rf);
    else if (kind) frag.append(humanizeEnum(kind, null, lang));
  }
  return frag;
}

/**
 * Render one lossless `grant` card row.
 * @param {GrantSpec} g
 * @param {Record<string, ResolvedRefMeta>} resolvedRefs
 * @param {Record<string, ChoiceGroupSpec>} choicesById
 * @param {UniLang} lang
 * @returns {HTMLElement}
 */
function renderGrantRow(g, resolvedRefs, choicesById, lang) {
  const row = el("div", "uni-mech-row");
  row.dataset.cat = "grant";
  const kindLbl = humanizeEnum(g.kind, GRANT_LABELS, lang);
  row.append(el("span", "uni-mech-badge uni-mech-badge--grant", kindLbl));

  const body = el("div", "uni-mech-row__body");
  const title = pickLabel(g.label, lang);
  const details = document.createDocumentFragment();
  /** @type {Array<string | Node>} */
  const parts = [];
  const pushPart = (/** @type {string | Node | DocumentFragment} */ p) => {
    if (!p) return;
    if (typeof p === "string" && !p.trim()) return;
    if (typeof p !== "string" && !(p.textContent || "").trim()) return;
    if (parts.length) parts.push(" · ");
    parts.push(p);
  };

  if (g.kind === "spell_grant") {
    const spIds = g.spellIds || [];
    if (spIds.length) {
      const sf = document.createDocumentFragment();
      spIds.forEach(/** @param {string} sid @param {number} i */ (sid, i) => {
        if (i) sf.append(lang === "en" ? ", " : "、");
        sf.append(renderRefLink(sid, resolvedRefs, lang));
      });
      pushPart(sf);
    } else if (g.spellList) {
      pushPart(renderValueFragment(g.spellList, resolvedRefs, lang));
    }
    if (g.count != null) pushPart(L(`数量 ${g.count}`, `Count ${g.count}`, lang));
    if (g.alwaysPrepared) pushPart(L("常驻准备", "Always Prepared", lang));
    if (g.ritualOnly) pushPart(L("仅仪式", "Ritual Only", lang));
    if (g.castingAbility) pushPart(L(`施法属性 ${humanizeEnum(g.castingAbility, ABILITY_LABELS, lang)}`, `Ability: ${humanizeEnum(g.castingAbility, ABILITY_LABELS, lang)}`, lang));
  } else if (g.kind === "proficiency" || g.kind === "expertise") {
    if (g.category) pushPart(humanizeEnum(g.category, null, lang));
    if (Array.isArray(g.entityIds) && g.entityIds.length) {
      const pf = document.createDocumentFragment();
      g.entityIds.forEach(/** @param {string} id @param {number} i */ (id, i) => {
        if (i) pf.append(lang === "en" ? ", " : "、");
        pf.append(renderRefLink(id, resolvedRefs, lang));
      });
      pushPart(pf);
    } else {
      const vals = g.values || g.skills || g.items || [];
      if (Array.isArray(vals) && vals.length) pushPart(renderValueFragment(vals, resolvedRefs, lang));
    }
    if (g.count != null) pushPart(L(`任选 ${g.count} 项`, `Choose ${g.count}`, lang));
  } else if (g.kind === "ability_score_bonus") {
    if (Array.isArray(g.abilities) && g.abilities.length) {
      pushPart(g.abilities.map(/** @param {string} a */ a => humanizeEnum(a, ABILITY_LABELS, lang)).join(lang === "en" ? ", " : "、"));
    }
    if (Array.isArray(g.weights) && g.weights.length) {
      pushPart(g.weights.map(w => `+${w}`).join(" / "));
    } else if (g.amount != null || g.value != null) {
      const v = g.amount ?? g.value;
      pushPart(`+${humanizeFormula(v, lang)}`);
    }
    const cap = g.maxCap;
    if (cap != null) pushPart(L(`上限 ${cap}`, `Max ${cap}`, lang));
  } else if (g.kind === "ability_score_set") {
    if (Array.isArray(g.abilities) && g.abilities.length) {
      pushPart(g.abilities.map(/** @param {string} a */ a => humanizeEnum(a, ABILITY_LABELS, lang)).join(lang === "en" ? ", " : "、"));
    }
    const targetVal = g.formula != null ? humanizeFormula(g.formula, lang) : g.value;
    if (targetVal != null) pushPart(`= ${targetVal}`);
    if (g.mode === "upgrade") pushPart(L("下限（若更高则不变）", "Min Floor", lang));
    else if (g.mode === "override") pushPart(L("覆写设为", "Set Override", lang));
  } else if (g.kind === "speed_grant" || g.kind === "speed_bonus") {
    if (g.mode) pushPart(humanizeEnum(g.mode, null, lang));
    if (g.value != null || g.bonusFt != null || g.formula != null) {
      const rawV = g.formula ?? g.bonusFt ?? g.value;
      const prefix = g.kind === "speed_bonus" && !String(rawV).startsWith("+") && !String(rawV).startsWith("-") ? "+" : "";
      pushPart(`${prefix}${humanizeFormula(rawV, lang)} ${L("尺", "ft.", lang)}`);
    }
  } else if (g.kind === "sense_grant") {
    if (g.sense) pushPart(humanizeEnum(g.sense, null, lang));
    if (g.rangeFt != null) pushPart(`${g.rangeFt} ${L("尺", "ft.", lang)}`);
    if (g.bonusFt != null) pushPart(`+${g.bonusFt} ${L("尺", "ft.", lang)}`);
  } else if (g.kind === "damage_resistance" || g.kind === "damage_immunity" || g.kind === "damage_vulnerability") {
    if (Array.isArray(g.damageTypes) && g.damageTypes.length) {
      pushPart(g.damageTypes.map(/** @param {string} d */ d => humanizeEnum(d, DAMAGE_LABELS, lang)).join(lang === "en" ? ", " : "、"));
    }
  } else if (g.kind === "condition_immunity") {
    const conds = g.conditions || [];
    if (Array.isArray(conds) && conds.length) {
      const cf = document.createDocumentFragment();
      conds.forEach(/** @param {string} c @param {number} i */ (c, i) => {
        if (i) cf.append(lang === "en" ? ", " : "、");
        cf.append(renderRefLink(c, resolvedRefs, lang));
      });
      pushPart(cf);
    }
  } else if (g.kind === "ac_formula" || g.kind === "ac_bonus") {
    if (g.formula != null) pushPart(renderFormulaNode(g.formula, lang));
    if (g.value != null) pushPart(`+${g.value}`);
  } else if (g.kind === "equipment_grant") {
    if (Array.isArray(g.items) && g.items.length) {
      const eqFrag = document.createDocumentFragment();
      let eqCount = 0;
      for (const item of g.items) {
        if (item == null) continue;
        if (eqCount++) eqFrag.append(lang === "en" ? ", " : "、");
        if (typeof item === "string") {
          eqFrag.append(renderValueFragment(item, resolvedRefs, lang));
        } else if (typeof item === "object") {
          const itemLbl = pickLabel(item.label, lang);
          if (item.entityId) {
            const refNode = renderRefLink(item.entityId, resolvedRefs, lang, itemLbl);
            if (lang === "zh" && itemLbl && itemLbl.length > (refNode.textContent || "").length) {
              if (refNode instanceof Element && refNode.tagName === "A") {
                refNode.textContent = itemLbl;
                eqFrag.append(refNode);
              } else {
                eqFrag.append(itemLbl);
              }
            } else {
              eqFrag.append(refNode);
              if (lang === "en" && item.variant && !CJK_RE.test(String(item.variant))) {
                eqFrag.append(` (${humanizeEnum(String(item.variant), null, "en")})`);
              }
            }
          } else if (itemLbl) {
            eqFrag.append(itemLbl);
          } else {
            eqFrag.append(renderValueFragment(item, resolvedRefs, lang));
          }
          if (item.quantity != null && item.quantity !== 1) {
            eqFrag.append(` ×${item.quantity}`);
          }
        }
      }
      if (eqCount) pushPart(eqFrag);
    }
    if (g.currency && typeof g.currency === "object") {
      const curBits = Object.entries(g.currency)
        .filter(([, amt]) => amt != null && Number(amt) !== 0)
        .map(([coin, amt]) => `${amt} ${coin.toUpperCase()}`);
      if (curBits.length) pushPart(curBits.join(" · "));
    }
  } else if (g.kind === "weapon_mastery") {
    if (g.mastery) pushPart(renderValueFragment([g.mastery], resolvedRefs, lang));
    if (g.count != null) pushPart(L(`掌握 ${g.count} 种武器`, `${g.count} weapon(s)`, lang));
  } else if (g.kind === "feat_grant" || g.kind === "option_grant") {
    const eids = g.entityIds || g.featIds || [];
    if (eids.length) {
      const ef = document.createDocumentFragment();
      eids.forEach(/** @param {string} id @param {number} i */ (id, i) => {
        if (i) ef.append(lang === "en" ? ", " : "、");
        ef.append(renderRefLink(id, resolvedRefs, lang));
      });
      pushPart(ef);
    }
    if (g.featConfig && typeof g.featConfig === "object") {
      pushPart(renderValueFragment(g.featConfig, resolvedRefs, lang));
    }
  }

  // Catch-all remaining structured payload keys so ZERO fields are ever dropped
  const handledKeys = new Set([
    "kind", "id", "label", "choiceRef", "optionId", "guard", "fidelity", "basisRefs",
    "spellIds", "spellId", "spellFilter", "filter", "count", "alwaysPrepared", "freeCasts", "ritualOnly", "castingAbility",
    "category", "values", "skills", "proficiencies", "items", "chooseCount",
    "abilities", "weights", "amount", "value", "max", "maxCap", "mode", "equalToWalk", "bonusFt", "formula",
    "sense", "rangeFt", "damageTypes", "nonmagicalOnly", "conditions", "conditionIds",
    "allowsShield", "currency", "goldGp", "masteries", "mastery", "entityIds", "featIds", "entityId", "featConfig",
  ]);
  const extraObj = Object.fromEntries(Object.entries(g).filter(([k, v]) => !handledKeys.has(k) && v != null && v !== "" && v !== false));
  if (Object.keys(extraObj).length) {
    pushPart(renderValueFragment(extraObj, resolvedRefs, lang));
  }

  if (title) body.append(el("strong", "uni-mech-title", title), parts.length ? " — " : "");
  if (parts.length) {
    for (const p of parts) details.append(p);
    body.append(details);
  } else if (!title) {
    body.append(kindLbl);
  }
  const guardEl = renderGuardBadge(g.guard, lang);
  if (guardEl) body.append(" ", guardEl);
  const choiceEl = renderChoiceRefTag(g.choiceRef, g.optionId, choicesById, lang);
  if (choiceEl) body.append(" ", choiceEl);
  row.append(body);
  return row;
}

/**
 * Render one lossless `modifier` inside an `Effect` card (never emits broken `"伤害修正 +"`).
 * @param {ModifierSpec} m
 * @param {Record<string, ResolvedRefMeta>} resolvedRefs
 * @param {UniLang} lang
 * @returns {HTMLElement}
 */
function renderModifierRow(m, resolvedRefs, lang) {
  const li = el("li", "uni-mech-mod");
  const kLbl = humanizeEnum(m.kind, MODIFIER_LABELS, lang);
  li.append(el("span", "uni-mech-mod__k", kLbl));

  /** @type {Array<string | Node>} */
  const parts = [];
  const push = (/** @type {string | Node} */ x) => {
    if (!x) return;
    if (typeof x === "string" && !x.trim()) return;
    if (typeof x !== "string" && !(x.textContent || "").trim()) return;
    if (parts.length) parts.push(" · ");
    parts.push(x);
  };

  if (m.kind === "ability_score_set") {
    if (Array.isArray(m.abilities) && m.abilities.length) {
      push(m.abilities.map(/** @param {string} a */ a => humanizeEnum(a, ABILITY_LABELS, lang)).join(lang === "en" ? ", " : "、"));
    }
    if (m.formula != null) {
      const fFrag = document.createDocumentFragment();
      fFrag.append("= ", renderFormulaNode(m.formula, lang));
      push(fFrag);
    } else if (m.value != null) {
      push(`= ${m.value}`);
    }
    if (m.mode === "upgrade") push(L("下限（若更高则不变）", "Min Floor", lang));
    else if (m.mode === "override") push(L("覆写设为", "Set Override", lang));
  } else {
    if (m.formula != null) {
      const raw = String(m.formula).trim();
      const isSignedBonus = m.kind.endsWith("_bonus") && !/^[+-]/.test(raw);
      const isSignedPen = m.kind.endsWith("_penalty") && !/^[+-]/.test(raw);
      const expr = isSignedBonus ? `+${raw}` : isSignedPen ? `-${raw}` : raw;
      push(renderFormulaNode(expr, lang));
    }
    if (m.value != null && m.formula == null) {
      const raw = String(m.value);
      const isSignedBonus = m.kind.endsWith("_bonus") && !/^[+-]/.test(raw);
      push(isSignedBonus ? `+${raw}` : raw);
    }
    if (m.multiplier != null) push(`×${m.multiplier}`);
    if (m.mode) push(humanizeEnum(m.mode, null, lang));
    if (Array.isArray(m.damageTypes) && m.damageTypes.length) {
      push(m.damageTypes.map(/** @param {string} d */ d => humanizeEnum(d, DAMAGE_LABELS, lang)).join(lang === "en" ? ", " : "、"));
    }
    if (Array.isArray(m.abilities) && m.abilities.length) {
      push(m.abilities.map(/** @param {string} a */ a => humanizeEnum(a, ABILITY_LABELS, lang)).join(lang === "en" ? ", " : "、"));
    }
  }
  if (m.rollType) push(humanizeEnum(m.rollType, null, lang));
  const condRef = m.condition;
  if (condRef) {
    push(renderRefLink(condRef, resolvedRefs, lang));
  }
  if (Array.isArray(m.conditions) && m.conditions.length) {
    const cf = document.createDocumentFragment();
    m.conditions.forEach(/** @param {string} c @param {number} i */ (c, i) => {
      if (i) cf.append(lang === "en" ? ", " : "、");
      cf.append(renderRefLink(c, resolvedRefs, lang));
    });
    push(cf);
  }
  if (m.restrictionCode) push(humanizeEnum(m.restrictionCode, RESTRICTION_LABELS, lang));
  if (m.detail) {
    const dTxt = pickLabel(m.detail, lang);
    if (dTxt) push(dTxt);
  }
  if (m.retroactiveToTrigger) push(L("溯及触发本次攻击", "Retroactive to trigger", lang));

  const handled = new Set([
    "kind", "basisRefs", "formula", "value", "multiplier", "mode", "damageTypes",
    "abilities", "rollType", "rollTypes", "conditionId", "condition", "conditions", "retroactiveToTrigger",
    "restrictionCode", "detail", "guard", "choiceRef", "optionId",
  ]);
  const rest = Object.fromEntries(Object.entries(m).filter(([k, v]) => !handled.has(k) && v != null && v !== "" && v !== false));
  if (Object.keys(rest).length) push(renderValueFragment(rest, resolvedRefs, lang));

  if (m.guard) {
    const gEl = renderGuardBadge(m.guard, lang, resolvedRefs);
    if (gEl) push(gEl);
  }
  if (parts.length) {
    li.append(" ");
    for (const p of parts) li.append(p);
  }
  return li;
}

/**
 * Render one lossless `op` node (supports nested `follow_up_gate`, `damage_modifier`, `scaling`, clickable rollers & entity links).
 * @param {OpNode} op
 * @param {Record<string, ResolvedRefMeta>} resolvedRefs
 * @param {Record<string, EffectSpec>} effectsById
 * @param {Record<string, PoolSpec>} poolsById
 * @param {UniLang} lang
 * @returns {HTMLElement}
 */
function renderOpItem(op, resolvedRefs, effectsById, poolsById, lang) {
  const li = el("li", "uni-mech-op");
  const opKind = String(op.op || "");
  li.dataset.op = opKind;
  li.append(el("span", "uni-mech-op__k", humanizeEnum(opKind, OP_LABELS, lang)));

  const content = el("span", "uni-mech-op__v");
  /** @type {Array<string | Node>} */
  const parts = [];
  const push = (/** @type {string | Node} */ x) => {
    if (!x) return;
    if (typeof x === "string" && !x.trim()) return;
    if (typeof x !== "string" && !(x.textContent || "").trim()) return;
    if (parts.length) parts.push(" · ");
    parts.push(x);
  };

  if (opKind === "damage" || opKind === "heal") {
    if (op.formula != null) push(renderFormulaNode(op.formula, lang));
    const dts = op.damageTypes || [];
    if (Array.isArray(dts) && dts.length) {
      push(dts.map(/** @param {string} d */ d => humanizeEnum(d, DAMAGE_LABELS, lang)).join(lang === "en" ? ", " : "、"));
    }
    if (op.healKind) push(humanizeEnum(op.healKind, null, lang));
    if (op.mode && op.mode !== "normal") push(humanizeEnum(op.mode, null, lang));
    if (op.scaling && typeof op.scaling === "object" && !Array.isArray(op.scaling)) {
      const sc = op.scaling;
      const scParts = [];
      if (sc.formula) scParts.push(humanizeFormula(sc.formula, lang));
      if (sc.mode === "slot_above" && sc.baseLevel != null) {
        scParts.push(L(`每高出 ${sc.baseLevel} 环 ${sc.step || 1} 环`, `per +${sc.step || 1} slot above Lv ${sc.baseLevel}`, lang));
      } else if (sc.mode) {
        scParts.push(humanizeEnum(String(sc.mode), null, lang));
      }
      if (scParts.length) push(el("span", "uni-mech-tag", `${L("升环/成长：", "Scaling: ", lang)}${scParts.join(" ")}`));
    }
  } else if (opKind === "damage_modifier") {
    if (op.mode) push(humanizeEnum(op.mode, null, lang));
    if (op.formula != null) push(renderFormulaNode(op.formula, lang));
    if (Array.isArray(op.damageTypes) && op.damageTypes.length) {
      push(op.damageTypes.map(/** @param {string} d */ d => humanizeEnum(d, DAMAGE_LABELS, lang)).join(lang === "en" ? ", " : "、"));
    }
  } else if (opKind === "apply_condition" || opKind === "remove_condition") {
    if (typeof op.condition === "string") push(renderRefLink(op.condition, resolvedRefs, lang));
    if (Array.isArray(op.conditions) && op.conditions.length) {
      op.conditions.forEach(c => push(renderRefLink(c, resolvedRefs, lang)));
    }
    if (op.target) push(`${L("目标：", "Target: ", lang)}${humanizeEnum(op.target, TARGET_LABELS, lang)}`);
  } else if (opKind === "apply_effect" || opKind === "remove_effect" || opKind === "extend_effect" || opKind === "transfer_effect") {
    const eff = op.effectId ? effectsById[op.effectId] : undefined;
    const eName = eff ? pickLabel(eff.label, lang, op.effectId || "") : humanizeEnum(op.effectId || "", null, lang);
    if (eName) push(el("strong", "", eName));
    if (op.target) push(`${L("目标：", "Target: ", lang)}${humanizeEnum(op.target, TARGET_LABELS, lang)}`);
    if (op.retroactiveToTrigger) push(L("溯及触发本次攻击", "Retroactive to trigger", lang));
  } else if (opKind === "forced_move" || opKind === "voluntary_move") {
    if (op.direction) push(humanizeEnum(op.direction, null, lang));
    if (op.distanceFt != null) push(`${humanizeFormula(op.distanceFt, lang)} ${L("尺", "ft.", lang)}`);
    if (op.target) push(humanizeEnum(op.target, TARGET_LABELS, lang));
  } else if (opKind === "cast_spell" || opKind === "replace_oa_with_spell_cast") {
    if (op.spellId) push(renderRefLink(op.spellId, resolvedRefs, lang));
  } else if (opKind === "resource_change") {
    const pool = op.pool ? poolsById[op.pool] : undefined;
    const pName = pool ? pickLabel(pool.label, lang, op.pool || "") : humanizeEnum(op.pool || "", null, lang);
    const delta = op.amount;
    if (pName) push(`${pName} ${delta != null && delta !== true && delta !== false ? humanizeFormula(delta, lang) : ""}`.trim());
  } else if (opKind === "roll_modifier") {
    if (op.mode) push(humanizeEnum(op.mode, null, lang));
    if (op.formula != null) push(renderFormulaNode(op.formula, lang));
    if (op.rollType) push(humanizeEnum(op.rollType, null, lang));
  } else if (opKind === "instant_death") {
    if (op.target) push(humanizeEnum(op.target, TARGET_LABELS, lang));
    if (op.reason) push(humanizeEnum(op.reason, null, lang));
  } else if (opKind === "follow_up_gate") {
    if (op.gate) push(renderGateSummary(op.gate, lang));
  } else if (opKind === "conditional_branch") {
    const cLbl = pickLabel(op.label, lang) || formatConditionNode(op.condition, resolvedRefs, {}, poolsById, effectsById, lang);
    if (cLbl) push(cLbl);
    if (op.rollFormula != null) {
      const rFrag = document.createDocumentFragment();
      rFrag.append(renderFormulaNode(op.rollFormula, lang));
      if (op.equals != null) rFrag.append(` = ${humanizeFormula(op.equals, lang)}`);
      if (op.min != null) rFrag.append(` ≥ ${humanizeFormula(op.min, lang)}`);
      if (op.max != null) rFrag.append(` ≤ ${humanizeFormula(op.max, lang)}`);
      push(rFrag);
    }
  } else if (opKind === "roll_table_dispatch") {
    if (op.mode === "choose_row") {
      push(L("自选表格行", "Choose Table Row", lang));
    } else if (op.die) {
      push(renderFormulaNode(op.die, lang));
    }
    const tLbl = pickLabel(op.label, lang);
    if (tLbl) push(tLbl);
    if (op.tableEntityId) push(renderRefLink(op.tableEntityId, resolvedRefs, lang));
    if (Array.isArray(op.selectableRange) && op.selectableRange.length === 2) {
      push(L(`可选行 ${op.selectableRange[0]}–${op.selectableRange[1]}`, `Rows ${op.selectableRange[0]}–${op.selectableRange[1]}`, lang));
    }
    if (op.perTarget) push(L("逐目标独立掷骰", "Per Target", lang));
    if (op.rollModifier != null) push(`${L("掷骰修正：", "Roll Mod: ", lang)}${humanizeFormula(op.rollModifier, lang)}`);
  } else if (opKind === "swap_positions") {
    if (op.withTarget) push(`${L("交换对象：", "With: ", lang)}${humanizeEnum(op.withTarget, TARGET_LABELS, lang)}`);
    if (op.moveKind) push(humanizeEnum(op.moveKind, null, lang));
    if (op.costMovementFt != null) push(L(`消耗 ${humanizeFormula(op.costMovementFt, lang)} 尺移动力`, `Costs ${humanizeFormula(op.costMovementFt, lang)} ft. movement`, lang));
    if (op.maxDistanceFt != null) push(L(`最远 ${humanizeFormula(op.maxDistanceFt, lang)} 尺`, `Up to ${humanizeFormula(op.maxDistanceFt, lang)} ft.`, lang));
    if (op.provokesOpportunityAttacks === false) push(L("不触发借机", "No OA", lang));
  } else if (opKind === "redirect_attack") {
    if (op.fromTarget || op.toTarget) {
      const fr = op.fromTarget ? humanizeEnum(op.fromTarget, TARGET_LABELS, lang) : "?";
      const to = op.toTarget ? humanizeEnum(op.toTarget, TARGET_LABELS, lang) : "?";
      push(`${fr} → ${to}`);
    }
    if (op.preserveRoll) push(L("沿用原攻击检定", "Preserve Roll", lang));
    if (op.rangeFt != null) push(`${humanizeFormula(op.rangeFt, lang)} ${L("尺", "ft.", lang)}`);
  } else if (opKind === "resize_zone") {
    const eff = op.effectId ? effectsById[op.effectId] : undefined;
    const eName = eff ? pickLabel(eff.label, lang, op.effectId || "") : humanizeEnum(op.effectId || "", null, lang);
    if (eName) push(el("strong", "", eName));
    if (op.mode) push(humanizeEnum(op.mode, null, lang));
    if (op.deltaFt != null) push(`${Number(op.deltaFt) > 0 && !String(op.deltaFt).startsWith("+") ? "+" : ""}${humanizeFormula(op.deltaFt, lang)} ${L("尺", "ft.", lang)}`);
    if (op.sizeFt != null) push(`${humanizeFormula(op.sizeFt, lang)} ${L("尺", "ft.", lang)}`);
    if (op.maxSizeFt != null) push(L(`上限 ${humanizeFormula(op.maxSizeFt, lang)} 尺`, `Max ${humanizeFormula(op.maxSizeFt, lang)} ft.`, lang));
  }

  const handled = new Set([
    "op", "basisRefs", "formula", "damageTypes", "mode", "scaling",
    "condition", "conditions", "target", "effectId",
    "retroactiveToTrigger", "direction", "distanceFt", "spellId", "pool",
    "amount", "rollType", "gate", "branches", "guard", "optional",
    "label", "rollFormula", "equals", "min", "max", "thenOps", "elseOps",
    "die", "choiceRef", "tableEntityId", "perTarget", "rerollValues", "selectableRange", "rollModifier", "rows",
    "withTarget", "moveKind", "costMovementFt", "maxDistanceFt", "provokesOpportunityAttacks",
    "fromTarget", "toTarget", "preserveRoll", "rangeFt", "deltaFt", "sizeFt", "maxSizeFt", "reason",
  ]);
  const opGuard = renderGuardBadge(op.guard, lang, resolvedRefs, {}, poolsById, effectsById);
  if (opGuard) push(opGuard);
  if (op.optional) push(el("span", "uni-mech-tag", L("可选", "Optional", lang)));
  const rest = Object.fromEntries(Object.entries(op).filter(([k, v]) => !handled.has(k) && v != null && v !== "" && v !== false));
  if (Object.keys(rest).length) push(renderValueFragment(rest, resolvedRefs, lang));

  for (const p of parts) content.append(p);
  li.append(" ", content);

  // Nested follow-up branches
  if (opKind === "follow_up_gate" && op.branches && typeof op.branches === "object") {
    const subWrap = el("div", "uni-mech-subbranches");
    for (const [bKey, bOps] of Object.entries(op.branches)) {
      if (!Array.isArray(bOps) || !bOps.length) continue;
      const bDiv = el("div", "uni-mech-branch");
      bDiv.append(el("span", "uni-mech-branch__lbl", humanizeEnum(bKey, BRANCH_LABELS, lang)));
      const ul = el("ul", "uni-mech-op-list");
      for (const sop of bOps) ul.append(renderOpItem(sop, resolvedRefs, effectsById, poolsById, lang));
      bDiv.append(ul);
      subWrap.append(bDiv);
    }
    li.append(subWrap);
  } else if (opKind === "conditional_branch") {
    const subWrap = el("div", "uni-mech-subbranches");
    if (Array.isArray(op.thenOps) && op.thenOps.length) {
      const bDiv = el("div", "uni-mech-branch");
      bDiv.append(el("span", "uni-mech-branch__lbl", L("满足条件", "Then", lang)));
      const ul = el("ul", "uni-mech-op-list");
      for (const sop of op.thenOps) ul.append(renderOpItem(sop, resolvedRefs, effectsById, poolsById, lang));
      bDiv.append(ul);
      subWrap.append(bDiv);
    }
    if (Array.isArray(op.elseOps) && op.elseOps.length) {
      const bDiv = el("div", "uni-mech-branch");
      bDiv.append(el("span", "uni-mech-branch__lbl", L("否则", "Else", lang)));
      const ul = el("ul", "uni-mech-op-list");
      for (const sop of op.elseOps) ul.append(renderOpItem(sop, resolvedRefs, effectsById, poolsById, lang));
      bDiv.append(ul);
      subWrap.append(bDiv);
    }
    if (subWrap.children.length) li.append(subWrap);
  } else if (opKind === "roll_table_dispatch" && Array.isArray(op.rows) && op.rows.length) {
    const subWrap = el("div", "uni-mech-subbranches");
    for (const row of op.rows) {
      if (!row || typeof row !== "object") continue;
      const bDiv = el("div", "uni-mech-branch");
      const rangeLbl = row.min === row.max ? String(row.min) : `${row.min}–${row.max}`;
      const rLbl = pickLabel(row.label, lang);
      bDiv.append(el("span", "uni-mech-branch__lbl", rLbl ? `${rangeLbl} · ${rLbl}` : rangeLbl));
      const ul = el("ul", "uni-mech-op-list");
      if (Array.isArray(row.ops) && row.ops.length) {
        for (const sop of row.ops) ul.append(renderOpItem(sop, resolvedRefs, effectsById, poolsById, lang));
      } else if (row.rerollCount != null) {
        ul.append(
          el(
            "li",
            "uni-mech-op",
            L(`重骰 ${row.rerollCount} 次${Array.isArray(row.ignoreValueOnReroll) ? `（忽略 ${row.ignoreValueOnReroll.join("/")}）` : ""}`, `Roll ${row.rerollCount} times${Array.isArray(row.ignoreValueOnReroll) ? ` (rerolling ${row.ignoreValueOnReroll.join("/")})` : ""}`, lang)
          )
        );
      }
      if (ul.children.length) bDiv.append(ul);
      subWrap.append(bDiv);
    }
    if (subWrap.children.length) li.append(subWrap);
  }
  return li;
}

/**
 * Format an Activity's `gate` (`attack` / `save` / `check` / `auto`).
 * @param {GateSpec | null | undefined} gate
 * @param {UniLang} lang
 * @returns {string}
 */
function renderGateSummary(gate, lang) {
  if (!gate || typeof gate !== "object") return "";
  const k = String(gate.kind || "auto");
  if (k === "auto") return L("自动生效", "Automatic", lang);
  if (k === "attack") {
    const ak = gate.attackKind ? humanizeEnum(gate.attackKind, null, lang) : L("攻击检定", "Attack Roll", lang);
    const bonus = gate.bonus ? ` (${humanizeFormula(gate.bonus, lang)})` : "";
    const rs = gate.rollSource === "triggering_attack" ? L(" · 沿用原攻击检定", " · Reuse Triggering Roll", lang) : "";
    return `${ak}${bonus}${rs}`;
  }
  if (k === "save") {
    const abs = (gate.abilities || []).map(/** @param {string} a */ a => humanizeEnum(a, ABILITY_LABELS, lang)).join(lang === "en" ? "/" : "/");
    const dc = gate.dc ? ` DC ${humanizeFormula(gate.dc, lang)}` : "";
    return `${abs}${L("豁免", " Save", lang)}${dc}`;
  }
  if (k === "check") {
    const abs = (gate.abilities || []).map(/** @param {string} a */ a => humanizeEnum(a, ABILITY_LABELS, lang)).join("/");
    const dc = gate.dc ? ` DC ${humanizeFormula(gate.dc, lang)}` : "";
    return `${abs || L("属性", "Ability", lang)}${L("检定", " Check", lang)}${dc}`;
  }
  return humanizeEnum(k, null, lang);
}

/**
 * Format `targeting` (`range`, `template`, `affects`).
 * @param {TargetingSpec | null | undefined} tgt
 * @param {Record<string, ResolvedRefMeta>} resolvedRefs
 * @param {UniLang} lang
 * @returns {DocumentFragment | null}
 */
function renderTargeting(tgt, resolvedRefs, lang) {
  if (!tgt || typeof tgt !== "object") return null;
  const parts = [];
  if (tgt.range && typeof tgt.range === "object") {
    const r = tgt.range;
    if (r.kind === "self") parts.push(L("自身", "Self", lang));
    else if (r.kind === "touch") parts.push(L("触碰", "Touch", lang));
    else if (r.value != null) {
      const u = humanizeEnum(r.unit || "ft", UNIT_LABELS, lang);
      parts.push(`${humanizeFormula(r.value, lang)} ${u}`);
    } else if (r.kind) {
      parts.push(humanizeEnum(r.kind, null, lang));
    }
  }
  if (tgt.template && typeof tgt.template === "object") {
    const tp = tgt.template;
    const sh = humanizeEnum(tp.shape || "", SHAPE_LABELS, lang);
    const sz = tp.size != null ? `${humanizeFormula(tp.size, lang)} ${humanizeEnum(tp.unit || "ft", UNIT_LABELS, lang)} ` : "";
    parts.push(`${sz}${sh}`.trim());
  }
  if (tgt.affects && typeof tgt.affects === "object") {
    const af = tgt.affects;
    const afBits = [];
    if (af.count != null) {
      afBits.push(typeof af.count === "string" ? humanizeEnum(af.count, null, lang) : String(af.count));
    }
    if (af.targetType) afBits.push(humanizeEnum(af.targetType, TARGET_LABELS, lang));
    if (af.willing === true) afBits.push(L("自愿", "willing", lang));
    if (af.sightRequired === true) afBits.push(L("须可见", "seen", lang));
    if (afBits.length) parts.push(afBits.join(" "));
  }
  if (!parts.length && !tgt.affects?.filter) return null;
  const frag = document.createDocumentFragment();
  frag.append(parts.join(" · "));
  if (tgt.affects?.filter) {
    const ff = renderValueFragment(tgt.affects.filter, resolvedRefs, lang);
    if (ff.textContent?.trim()) {
      if (parts.length) frag.append(" · ");
      frag.append(ff);
    }
  }
  return frag;
}

/**
 * Render a lossless `Activity` card (with `fieldBasis` provenance pills, `activation`, `consumption`, `targeting`, `gate`, and all `branches` -> `ops`).
 * @param {ActivitySpec} act
 * @param {Record<string, ResolvedRefMeta>} resolvedRefs
 * @param {Record<string, EffectSpec>} effectsById
 * @param {Record<string, PoolSpec>} poolsById
 * @param {Record<string, ChoiceGroupSpec>} choicesById
 * @param {UniLang} lang
 * @returns {HTMLElement}
 */
function renderActivityCard(act, resolvedRefs, effectsById, poolsById, choicesById, lang) {
  const box = el("div", "uni-mech-card-item uni-mech-activity");
  const head = el("div", "uni-mech-item-head");
  head.append(el("span", "uni-mech-badge uni-mech-badge--act", L("动作", "Action", lang)));
  const title = pickLabel(act.label, lang, humanizeEnum(act.id || "activity", null, lang));
  if (title) head.append(el("strong", "uni-mech-title", title));

  // Activation pill
  if (act.activation && typeof act.activation === "object") {
    const aType = humanizeEnum(act.activation.type || "", ACTIVATION_LABELS, lang);
    const aCost = act.activation.cost != null && act.activation.cost !== 1 ? `${act.activation.cost} ` : "";
    if (aType) head.append(el("span", "uni-mech-tag uni-mech-tag--act", `${aCost}${aType}`));
    const condText = pickLabel(act.activation.triggerText, lang);
    if (condText) head.append(el("span", "uni-mech-tag", condText));
    else if (act.activation.triggerGuard) {
      const tgText = formatConditionNode(act.activation.triggerGuard, resolvedRefs, choicesById, poolsById, effectsById, lang);
      if (tgText) head.append(el("span", "uni-mech-tag", tgText));
    }
  }
  if (act.frequency) {
    const fTxt = formatFrequency(act.frequency, lang);
    if (fTxt) head.append(el("span", "uni-mech-tag", fTxt));
  }
  const guardEl = renderGuardBadge(act.guard, lang, resolvedRefs, choicesById, poolsById, effectsById);
  if (guardEl) head.append(guardEl);
  const choiceEl = renderChoiceRefTag(act.choiceRef, act.optionId, choicesById, lang);
  if (choiceEl) head.append(choiceEl);
  box.append(head);

  // Meta strip: consumption, targeting, gate
  const meta = el("div", "uni-mech-meta-row");
  const cons = renderConsumption(act.consumption, poolsById, lang);
  if (cons) meta.append(el("span", "uni-mech-kv", [el("b", "", L("消耗：", "Cost: ", lang)), cons]));
  const tgt = renderTargeting(act.targeting, resolvedRefs, lang);
  if (tgt && tgt.textContent?.trim()) meta.append(el("span", "uni-mech-kv", [el("b", "", L("目标/范围：", "Target: ", lang)), tgt]));
  const gateTxt = renderGateSummary(act.gate, lang);
  if (gateTxt) meta.append(el("span", "uni-mech-kv", [el("b", "", L("判定：", "Check / Save: ", lang)), gateTxt]));
  if (meta.childElementCount) box.append(meta);

  // `fieldBasis` provenance pills (distinguishes stats:* vs span:* field origins)
  if (act.fieldBasis && typeof act.fieldBasis === "object") {
    const fbBar = el("div", "uni-mech-field-basis");
    /** @type {Record<string, [string, string]>} */
    const fbNames = {
      activation: ["动作耗时", "Timing"],
      targeting: ["距离与范围", "Range & Area"],
      gate: ["检定/豁免", "Check / Save"],
      branches: ["结算效果", "Effect"],
      consumption: ["资源消耗", "Cost"],
    };
    for (const [fk, refs] of Object.entries(act.fieldBasis)) {
      if (!Array.isArray(refs) || !refs.length) continue;
      const fLbl = humanizeEnum(fk, fbNames, lang);
      const srcs = refs.map(/** @param {string} r */ r => {
        const parsed = parseFragmentUri(r);
        if (!parsed) return r;
        if (parsed.kind === "stats") return humanizeStatsFrag(parsed, lang);
        if (parsed.kind === "span") return L("正文", "Text", lang);
        if (parsed.kind === "ext") return L("关联规则", "Linked Rule", lang);
        return L("上下文", "Context", lang);
      });
      fbBar.append(el("span", "uni-mech-fb-pill", `${fLbl}${L("：取自", ": from ", lang)}${[...new Set(srcs)].join(" + ")}`));
    }
    if (fbBar.childElementCount) box.append(fbBar);
  }

  // Branches -> Ops
  if (act.branches && typeof act.branches === "object") {
    for (const [bKey, bOps] of Object.entries(act.branches)) {
      if (!Array.isArray(bOps) || !bOps.length) continue;
      const bDiv = el("div", "uni-mech-branch");
      bDiv.append(el("span", "uni-mech-branch__lbl", humanizeEnum(bKey, BRANCH_LABELS, lang)));
      const ul = el("ul", "uni-mech-op-list");
      for (const op of bOps) ul.append(renderOpItem(op, resolvedRefs, effectsById, poolsById, lang));
      bDiv.append(ul);
      box.append(bDiv);
    }
  }
  return box;
}

/**
 * Render a lossless `Hook` box (displays event, ALL filter predicates, frequency, consumption, intervention mode/actionCost/prompt, and ops).
 * @param {HookSpec} hk
 * @param {Record<string, ResolvedRefMeta>} resolvedRefs
 * @param {Record<string, EffectSpec>} effectsById
 * @param {Record<string, PoolSpec>} poolsById
 * @param {Record<string, ChoiceGroupSpec>} choicesById
 * @param {UniLang} lang
 * @returns {HTMLElement}
 */
function renderHookCard(hk, resolvedRefs, effectsById, poolsById, choicesById, lang) {
  const box = el("div", "uni-mech-card-item uni-mech-hook-box");
  const head = el("div", "uni-mech-item-head");
  head.append(el("span", "uni-mech-badge uni-mech-badge--hook", humanizeEnum(hk.event, HOOK_EVENT_LABELS, lang)));
  const title = pickLabel(hk.label, lang, humanizeEnum(hk.id || "hook", null, lang));
  if (title) head.append(el("strong", "uni-mech-title", title));

  const interv = hk.intervention || {};
  if (interv.actionCost) {
    head.append(el("span", "uni-mech-tag uni-mech-tag--act", humanizeEnum(interv.actionCost, ACTIVATION_LABELS, lang)));
  }
  if (interv.mode) {
    head.append(el("span", "uni-mech-tag", humanizeEnum(interv.mode, INTERVENTION_LABELS, lang)));
  }
  if (hk.frequency && typeof hk.frequency === "object") {
    const fTxt = formatFrequency(hk.frequency, lang);
    if (fTxt) head.append(el("span", "uni-mech-tag", fTxt));
  }
  const guardEl = renderGuardBadge(hk.guard, lang, resolvedRefs, choicesById, poolsById, effectsById);
  if (guardEl) head.append(guardEl);
  const choiceEl = renderChoiceRefTag(hk.choiceRef, hk.optionId, choicesById, lang);
  if (choiceEl) head.append(choiceEl);
  box.append(head);

  const meta = el("div", "uni-mech-meta-row");
  if (hk.filter && typeof hk.filter === "object" && Object.keys(hk.filter).length) {
    const ff = renderValueFragment(hk.filter, resolvedRefs, lang);
    if (ff.textContent?.trim()) {
      meta.append(el("span", "uni-mech-kv", [el("b", "", L("触发条件：", "Trigger Condition: ", lang)), ff]));
    }
  }
  const cons = renderConsumption(hk.consumption, poolsById, lang);
  if (cons) meta.append(el("span", "uni-mech-kv", [el("b", "", L("消耗：", "Cost: ", lang)), cons]));
  const promptTxt = pickLabel(interv.prompt, lang);
  if (promptTxt) meta.append(el("span", "uni-mech-kv", [el("b", "", L("确认提示：", "Prompt: ", lang)), promptTxt]));
  if (meta.childElementCount) box.append(meta);

  if (Array.isArray(interv.ops) && interv.ops.length) {
    const ul = el("ul", "uni-mech-op-list");
    for (const op of interv.ops) ul.append(renderOpItem(op, resolvedRefs, effectsById, poolsById, lang));
    box.append(ul);
  }
  return box;
}

/**
 * Render one lossless `Effect` card (carrier, duration, concentration, stacking, repeatSave, periodicTrigger, rollingExtension, endConditions, modifiers, and nested hooks).
 * @param {EffectSpec} eff
 * @param {Record<string, ResolvedRefMeta>} resolvedRefs
 * @param {Record<string, EffectSpec>} effectsById
 * @param {Record<string, PoolSpec>} poolsById
 * @param {Record<string, ChoiceGroupSpec>} choicesById
 * @param {UniLang} lang
 * @returns {HTMLElement}
 */
function renderEffectCard(eff, resolvedRefs, effectsById, poolsById, choicesById, lang) {
  const box = el("div", "uni-mech-effect-card");
  const head = el("div", "uni-mech-item-head");
  head.append(el("span", "uni-mech-badge uni-mech-badge--effect", humanizeEnum(eff.carrier || "self", CARRIER_LABELS, lang)));
  const title = pickLabel(eff.label, lang, humanizeEnum(eff.id || "effect", null, lang));
  if (title) head.append(el("strong", "uni-mech-title", title));

  const lc = eff.lifecycle || {};
  if (lc.concentration) head.append(el("span", "uni-mech-tag uni-mech-tag--conc", L("专注", "Concentration", lang)));
  if (lc.duration && typeof lc.duration === "object") {
    const uLbl = humanizeEnum(lc.duration.unit || "", UNIT_LABELS, lang);
    const valStr = lc.duration.value != null ? `${humanizeFormula(lc.duration.value, lang)} ` : "";
    const upTo = lc.duration.upTo ? L("至多 ", "Up to ", lang) : "";
    if (valStr || uLbl) head.append(el("span", "uni-mech-tag", `${upTo}${valStr}${uLbl}`.trim()));
  }
  const guardEl = renderGuardBadge(eff.guard, lang);
  if (guardEl) head.append(guardEl);
  const choiceEl = renderChoiceRefTag(eff.choiceRef, eff.optionId, choicesById, lang);
  if (choiceEl) head.append(choiceEl);
  box.append(head);

  // Lifecycle details (stacking, repeatSave, periodicTrigger, rollingExtension, endConditions)
  const lcRow = el("div", "uni-mech-meta-row");
  if (lc.stacking && typeof lc.stacking === "object") {
    const st = lc.stacking;
    const stBits = [];
    if (st.mode) stBits.push(humanizeEnum(st.mode, null, lang));
    if (st.maxStacks != null) stBits.push(L(`上限 ${st.maxStacks} 层`, `Max ${st.maxStacks} stacks`, lang));
    if (st.onReapply) stBits.push(L(`重复施加：${humanizeEnum(st.onReapply, null, lang)}`, `On Reapply: ${humanizeEnum(st.onReapply, null, lang)}`, lang));
    if (st.fatalAtStack != null) stBits.push(L(`满 ${st.fatalAtStack} 层即死`, `Fatal at ${st.fatalAtStack} stacks`, lang));
    if (stBits.length) lcRow.append(el("span", "uni-mech-kv", [el("b", "", L("叠层：", "Stacking: ", lang)), stBits.join(" · ")]));
  }
  if (lc.repeatSave && typeof lc.repeatSave === "object") {
    const rs = lc.repeatSave;
    const rsBits = [];
    if (rs.timing) rsBits.push(humanizeEnum(rs.timing, RESET_LABELS, lang));
    if (Array.isArray(rs.abilities) && rs.abilities.length) {
      rsBits.push(rs.abilities.map(a => humanizeEnum(a, ABILITY_LABELS, lang)).join("/"));
    }
    if (rs.dc) rsBits.push(`DC ${humanizeFormula(rs.dc, lang)}`);
    if (rsBits.length) lcRow.append(el("span", "uni-mech-kv", [el("b", "", L("重复豁免：", "Repeat Save: ", lang)), rsBits.join(" ")]));
  }
  if (lc.periodicTrigger && typeof lc.periodicTrigger === "object") {
    const pt = lc.periodicTrigger;
    const ptBits = [];
    if (Array.isArray(pt.events) && pt.events.length) ptBits.push(pt.events.map(e => humanizeEnum(e, HOOK_EVENT_LABELS, lang)).join("/"));
    if (pt.timing) ptBits.push(humanizeEnum(pt.timing, RESET_LABELS, lang));
    if (pt.maxPerCreaturePerTurn != null) ptBits.push(L(`每生物每回合限 ${pt.maxPerCreaturePerTurn} 次`, `Max ${pt.maxPerCreaturePerTurn}/creature/turn`, lang));
    if (ptBits.length) lcRow.append(el("span", "uni-mech-kv", [el("b", "", L("周期触发：", "Periodic: ", lang)), ptBits.join(" · ")]));
  }
  if (lc.rollingExtension && typeof lc.rollingExtension === "object") {
    const re = lc.rollingExtension;
    const reBits = [];
    if (re.consecutiveDailyCasts != null) reBits.push(L(`连续每日施法 ${re.consecutiveDailyCasts} 次`, `${re.consecutiveDailyCasts} consecutive daily casts`, lang));
    if (re.condition) reBits.push(formatConditionNode(re.condition, resolvedRefs, choicesById, poolsById, effectsById, lang));
    if (reBits.length) lcRow.append(el("span", "uni-mech-kv", [el("b", "", L("续期条件：", "Extension: ", lang)), reBits.join(" · ")]));
  }
  if (Array.isArray(lc.endConditions) && lc.endConditions.length) {
    const ef = document.createDocumentFragment();
    lc.endConditions.forEach((ec, i) => {
      if (i) ef.append(lang === "en" ? "; " : "；");
      ef.append(formatEndCondition(ec, resolvedRefs, choicesById, poolsById, effectsById, lang));
    });
    if (ef.textContent?.trim()) lcRow.append(el("span", "uni-mech-kv", [el("b", "", L("终止条件：", "Ends: ", lang)), ef]));
  }
  if (lcRow.childElementCount) box.append(lcRow);

  if (Array.isArray(eff.modifiers) && eff.modifiers.length) {
    const ul = el("ul", "uni-mech-mod-list");
    for (const m of eff.modifiers) ul.append(renderModifierRow(m, resolvedRefs, lang));
    box.append(ul);
  }
  if (Array.isArray(eff.hooks) && eff.hooks.length) {
    const hWrap = el("div", "uni-mech-effect-hooks");
    for (const hk of eff.hooks) hWrap.append(renderHookCard(hk, resolvedRefs, effectsById, poolsById, choicesById, lang));
    box.append(hWrap);
  }
  return box;
}

/**
 * Describe a fragment URI (`stats:*`, `span:*`, `ctx:*`, `ext:*`) in plain reader-friendly language.
 * @param {string} refKey
 * @param {Record<string, ResolvedRefMeta>} resolvedRefs
 * @param {UniLang} lang
 * @returns {Node}
 */
function describeFragmentRef(refKey, resolvedRefs, lang) {
  const parsed = parseFragmentUri(refKey);
  if (!parsed) return document.createTextNode(refKey);
  if (parsed.kind === "stats") {
    return document.createTextNode(`${L("属性栏 · ", "Stat · ", lang)}${humanizeStatsFrag(parsed, lang)}`);
  }
  if (parsed.kind === "ext") {
    const frag = document.createDocumentFragment();
    frag.append(L("关联规则：", "Linked Rule: ", lang), renderRefLink(parsed.targetId, resolvedRefs, lang));
    return frag;
  }
  if (parsed.kind === "ctx") {
    if (parsed.ctxKind === "table") {
      const rowM = parsed.path.match(/\.row\[(\d+)\]/);
      return document.createTextNode(
        rowM
          ? L(`成长表第 ${Number(rowM[1]) + 1} 行`, `Progression Table Row ${Number(rowM[1]) + 1}`, lang)
          : L("成长表", "Progression Table", lang)
      );
    }
    if (parsed.ctxKind === "section") return document.createTextNode(L("小节标题", "Section Heading", lang));
    return document.createTextNode(L("选项引导语", "Choice Lead-In", lang));
  }
  const track = parsed.lang;
  const astPath = parsed.astPath;
  /** @type {string[]} */
  const segs = [];
  let m;
  if (astPath.startsWith("higherLevel")) segs.push(L("升环效应", "Higher-Level", lang));
  else if (astPath.startsWith("additionalEntries")) segs.push(L("补充说明", "Additional Info", lang));
  else if (astPath.startsWith("headerEntries")) segs.push(L("前置说明", "Header Text", lang));
  else if (astPath.startsWith("footerEntries")) segs.push(L("末尾说明", "Footer Text", lang));
  else if ((m = astPath.match(/^actionEntries\[(\d+)\]/))) segs.push(L(`动作第 ${Number(m[1]) + 1} 项`, `Action #${Number(m[1]) + 1}`, lang));
  else if ((m = astPath.match(/^action\[(\d+)\]/))) segs.push(L(`动作第 ${Number(m[1]) + 1} 项`, `Action #${Number(m[1]) + 1}`, lang));
  else if ((m = astPath.match(/^bonus\[(\d+)\]/))) segs.push(L(`附赠动作第 ${Number(m[1]) + 1} 项`, `Bonus Action #${Number(m[1]) + 1}`, lang));
  else if ((m = astPath.match(/^reaction\[(\d+)\]/))) segs.push(L(`反应第 ${Number(m[1]) + 1} 项`, `Reaction #${Number(m[1]) + 1}`, lang));
  else if ((m = astPath.match(/^trait\[(\d+)\]/))) segs.push(L(`特质第 ${Number(m[1]) + 1} 项`, `Trait #${Number(m[1]) + 1}`, lang));
  else if ((m = astPath.match(/^legendary\[(\d+)\]/))) segs.push(L(`传奇动作第 ${Number(m[1]) + 1} 项`, `Legendary Action #${Number(m[1]) + 1}`, lang));
  else if ((m = astPath.match(/^mythic\[(\d+)\]/))) segs.push(L(`神话动作第 ${Number(m[1]) + 1} 项`, `Mythic Action #${Number(m[1]) + 1}`, lang));
  else if ((m = astPath.match(/^spellcasting\[(\d+)\]/))) segs.push(L(`施法特质第 ${Number(m[1]) + 1} 项`, `Spellcasting #${Number(m[1]) + 1}`, lang));
  else if ((m = astPath.match(/^modes\[(\d+)\]/))) segs.push(L(`模式第 ${Number(m[1]) + 1} 项`, `Mode #${Number(m[1]) + 1}`, lang));
  else if ((m = astPath.match(/^entries\[(\d+)\]/))) segs.push(L(`正文第 ${Number(m[1]) + 1} 段`, `Paragraph ${Number(m[1]) + 1}`, lang));
  else if ((m = astPath.match(/^table\[(\d+)\]/))) segs.push(L(`表格第 ${Number(m[1]) + 1} 项`, `Table #${Number(m[1]) + 1}`, lang));
  else segs.push(L("正文", "Text", lang));

  const itemM = astPath.match(/\.items\[(\d+)\]/);
  if (itemM) segs.push(L(`第 ${Number(itemM[1]) + 1} 条`, `Item ${Number(itemM[1]) + 1}`, lang));
  const rowM = astPath.match(/\.row\[(\d+)\]/);
  if (rowM) segs.push(L(`表格第 ${Number(rowM[1]) + 1} 行`, `Table Row ${Number(rowM[1]) + 1}`, lang));
  const sentM = astPath.match(/\.s\[(\d+)\]/);
  if (sentM) segs.push(L(`第 ${Number(sentM[1]) + 1} 句`, `Sentence ${Number(sentM[1]) + 1}`, lang));

  const trackPfx =
    lang === "en" && track === "zh" ? "ZH " : lang === "zh" && track === "en" ? "英文" : "";
  return document.createTextNode(`${trackPfx}${segs.join(lang === "en" ? ", " : "")}`);
}

/**
 * Render collapsible provenance `<details class="uni-mech-provenance">` in plain human language while keeping full hashes and element counts inside.
 * @param {string[]} basisRefs
 * @param {Record<string, string>} allFragments
 * @param {Record<string, ResolvedRefMeta>} resolvedRefs
 * @param {{counts?: EmbeddedMechanicsCounts | null, entryDigest?: string | null, isEntitySummary?: boolean}} opts
 * @param {UniLang} lang
 * @returns {HTMLElement | null}
 */
function renderProvenanceDetails(basisRefs, allFragments, resolvedRefs, opts, lang) {
  const uniq = [...new Set((basisRefs || []).filter(Boolean))];
  const counts = opts?.counts || null;
  const countParts = counts
    ? [
        counts.grants ? L(`角色构筑项 ×${counts.grants}`, `Character Build ×${counts.grants}`, lang) : "",
        counts.pools ? L(`次数/资源 ×${counts.pools}`, `Resource Uses ×${counts.pools}`, lang) : "",
        counts.activities ? L(`可执行动作 ×${counts.activities}`, `Executable Actions ×${counts.activities}`, lang) : "",
        counts.effects ? L(`持续状态效果 ×${counts.effects}`, `Active Effects ×${counts.effects}`, lang) : "",
        counts.hooks ? L(`事件触发器 ×${counts.hooks}`, `Event Triggers ×${counts.hooks}`, lang) : "",
      ].filter(Boolean)
    : [];

  if (!uniq.length && !countParts.length) return null;

  const det = el("details", "uni-mech-provenance");
  const summaryText = opts?.isEntitySummary
    ? L(
        `数据来源核对（共 ${uniq.length} 处原文与属性）`,
        `Rule Sources & Verification (${uniq.length})`,
        lang
      )
    : L(`查看本条依据（${uniq.length} 处）`, `Source References (${uniq.length})`, lang);
  det.append(el("summary", "", summaryText));

  const body = el("div", "uni-mech-provenance__body");
  if (opts?.isEntitySummary && opts.entryDigest) {
    body.append(
      el(
        "div",
        "uni-mech-prov-digest",
        L(
          `全文版本校验码：${opts.entryDigest}（用于核对规则拆解与当前原文是否一致）`,
          `Entry Checksum: ${opts.entryDigest} (verifies structured rules match current text)`,
          lang
        )
      )
    );
  }
  for (const refKey of uniq) {
    const hash = allFragments[refKey] || "—";
    const lblSpan = el("span", "uni-mech-prov-lbl");
    lblSpan.append(describeFragmentRef(refKey, resolvedRefs, lang));
    body.append(
      el("div", "uni-mech-prov-line", [
        lblSpan,
        " ",
        el("span", "uni-mech-prov-meta", `(${refKey} · #${hash})`),
      ])
    );
  }
  if (countParts.length) {
    body.append(
      el(
        "div",
        "uni-mech-prov-summary",
        `${L("结构要素汇总：", "Structured Elements: ", lang)}${countParts.join(" · ")}`
      )
    );
  }
  det.append(body);
  return det;
}

/**
 * Build Layer 2 (`data-uni-mech="layer2"`) entity-level build, state machine, stats-derived & fallback mechanics container.
 * @param {EmbeddedEntityMechanics} mech
 * @param {UniLang} lang
 * @param {{isPrimaryTrack: boolean, isScaledMonster: boolean, toggleTarget: HTMLElement, spanMatchedIds: Set<string>}} ctx
 * @returns {HTMLElement}
 */
function buildLayer2Element(mech, lang, ctx) {
  const bp = mech.blueprint;
  const fragments = bp.basis?.fragments || {};
  const resolvedRefs = mech.resolvedRefs || {};
  const effectsById = Object.fromEntries((bp.effects || []).map(e => [e.id, e]));
  const poolsById = Object.fromEntries((bp.pools || []).map(p => [p.id, p]));
  const choicesById = Object.fromEntries((bp.choiceGroups || []).map(cg => [cg.id, cg]));

  const root = el("div", "uni-mech-layer2");
  root.dataset.uniMech = "layer2";

  // 1. Summary & Readiness Bar
  const bar = el("div", "uni-mech-bar");
  const rInfo = READINESS_LABELS[mech.readiness] || READINESS_LABELS.partial_manual;
  const pill = el("span", "uni-mech-pill", lang === "en" ? rInfo.en : rInfo.zh);
  pill.dataset.readiness = mech.readiness;
  bar.append(pill);

  const c = mech.counts;
  /** @type {string[]} */
  const statBits = [];
  if (c.clauses > 0) {
    const cov = [
      c.modeledClauses ? L(`${c.modeledClauses} 句含规则`, `${c.modeledClauses} rule`, lang) : "",
      c.narrativeClauses ? L(`${c.narrativeClauses} 句背景描述`, `${c.narrativeClauses} flavor`, lang) : "",
      c.unmodeledClauses ? L(`${c.unmodeledClauses} 句需人工裁定`, `${c.unmodeledClauses} manual`, lang) : "",
    ]
      .filter(Boolean)
      .join(" · ");
    statBits.push(L(`全文 ${c.clauses} 句${cov ? `（${cov}）` : ""}`, `${c.clauses} sentences${cov ? ` (${cov})` : ""}`, lang));
  } else {
    statBits.push(
      bp.kind === "class" || bp.kind === "subclass"
        ? L("由职业面板与成长表整理", "Derived from class traits & progression", lang)
        : L("由物品属性与词条整理", "Derived from stats & traits", lang)
    );
  }
  const comps = [
    [c.grants, "获得项", "Grants"],
    [c.pools, "资源", "Pools"],
    [c.activities, "动作", "Actions"],
    [c.effects, "持续效果", "Effects"],
    [c.hooks, "触发", "Triggers"],
  ]
    .filter(([n]) => Number(n) > 0)
    .map(([n, zh, en]) => (lang === "en" ? `${en} ${n}` : `${zh} ${n}`));
  if (comps.length) statBits.push(comps.join(" · "));
  bar.append(el("span", "uni-mech-stats", statBits.join("  |  ")));
  const primaryTrackCode = bp.basis?.primaryTrack || "zh";
  const edLabel = bp.edition === "2014" ? "5e (2014)" : "5.5e (2024)";
  const edBadge = el("span", "uni-mech-tag", edLabel);
  bar.append(edBadge);
  const verBadge = el(
    "span",
    "uni-mech-ver",
    primaryTrackCode === "zh" ? L("基于中文原文", "Based on ZH text", lang) : L("基于英文原文", "Based on EN text", lang)
  );
  verBadge.title = `Schema v${bp.schemaVersion || "2.2"}`;
  bar.append(verBadge);

  if (c.narrativeClauses > 0 && ctx.isPrimaryTrack) {
    const hideBtn = /** @type {HTMLButtonElement} */ (el("button", "uni-mech-toggle", L("隐藏背景描述", "Hide Flavor Text", lang)));
    hideBtn.type = "button";
    hideBtn.setAttribute("aria-pressed", "false");
    hideBtn.onclick = () => {
      const hidden = ctx.toggleTarget.classList.toggle("is-hide-narrative");
      hideBtn.setAttribute("aria-pressed", String(hidden));
      enter(ctx.toggleTarget, {ms: 220, from: 0.35});
      hideBtn.textContent = hidden ? L("显示背景描述", "Show Flavor Text", lang) : L("隐藏背景描述", "Hide Flavor Text", lang);
    };
    bar.append(hideBtn);
  }
  root.append(bar);

  // 2. Monster CR-Scaling Baseline Banner
  if (ctx.isScaledMonster) {
    root.append(
      el(
        "div",
        "uni-mech-scale-notice",
        L(
          "上方数据卡当前已按挑战等级调整；此处规则拆解仍显示怪物原始数值与公式。",
          "Statblock above is adjusted by CR/level; structured rules below show unscaled base values.",
          lang
        )
      )
    );
  }

  // 3. Non-primary track notice (`E` English flip on ZH-anchored blueprint, or `zhAlt`)
  if (!ctx.isPrimaryTrack && c.clauses > 0) {
    const baseTrackLbl =
      primaryTrackCode === "zh" ? L("中文首选项", "primary Chinese text", lang) : L("英文原文", "English text", lang);
    root.append(
      el(
        "div",
        "uni-mech-track-note",
        L(
          `当前切换了其他语种或译本；下方正文保持连贯阅读，所有拆解出的规则已统一汇总在此处（基于${baseTrackLbl}整理）。`,
          `Viewing alternate language track; full text below stays uninterrupted, and all structured rules are summarized here (extracted from ${baseTrackLbl}).`,
          lang
        )
      )
    );
  }

  // 4. Stats & External Context Provenance Strip (`stats:*` and `ext:*`)
  /** @type {Array<{parsed: Extract<import("../types/uni.js").ParsedFragmentUri, {kind: "stats" | "ext"}>; fh: string}>} */
  const statsFrags = [];
  for (const [fk, fh] of Object.entries(fragments)) {
    const parsed = parseFragmentUri(fk);
    if (parsed && (parsed.kind === "stats" || parsed.kind === "ext")) statsFrags.push({parsed, fh});
  }
  if (statsFrags.length) {
    const strip = el("div", "uni-mech-stats-strip");
    strip.append(el("span", "uni-mech-stats-strip__lbl", L("参考属性与关联规则：", "Referenced Stats & Rules:", lang)));
    for (const {parsed, fh} of statsFrags) {
      const chip = el("span", "uni-mech-basis-chip");
      chip.title = `${parsed.raw} #${fh}`;
      if (parsed.kind === "stats") {
        chip.textContent = humanizeStatsFrag(parsed, lang);
      } else {
        const refNode = renderRefLink(parsed.targetId, resolvedRefs, lang);
        chip.append(L("关联规则：", "Rule: ", lang), refNode);
      }
      strip.append(chip);
    }
    root.append(strip);
  }

  // 5. Build Section (`prerequisites`, `repeatability`, `choiceGroups`, `scaleValues`, `grants`)
  const buildSec = el("div", "uni-mech-sec");
  const buildItems = el("div", "uni-mech-list");
  const build = bp.build || {grants: [], scaleValues: []};

  if (build.prerequisites) {
    const row = el("div", "uni-mech-row");
    row.append(el("span", "uni-mech-badge uni-mech-badge--prereq", L("先决条件", "Prereq", lang)));
    const body = el("div", "uni-mech-row__body");
    body.append(renderPrereqTree(build.prerequisites, resolvedRefs, lang));
    row.append(body);
    buildItems.append(row);
  }
  if (build.repeatability && build.repeatability.repeatable) {
    const row = el("div", "uni-mech-row");
    row.append(el("span", "uni-mech-badge uni-mech-badge--prereq", L("可重复选取", "Repeatable", lang)));
    const body = el("div", "uni-mech-row__body");
    const rLbl = pickLabel(build.repeatability.label, lang);
    const bits = [];
    if (rLbl) bits.push(rLbl);
    if (build.repeatability.distinctChoiceGroup) {
      const dcKey = build.repeatability.distinctChoiceGroup;
      const dcCg = choicesById[dcKey];
      const dcLbl = (dcCg ? pickLabel(dcCg.label, lang, humanizeEnum(dcKey, null, lang)) : humanizeEnum(dcKey, null, lang)).replace(/[:：]\s*$/, "");
      bits.push(L(`每次须选不同「${dcLbl}」`, `Distinct choice: ${dcLbl}`, lang));
    }
    if (build.repeatability.allowDuplicateChoices) bits.push(L("允许重复同项", "Duplicates allowed", lang));
    body.append(bits.join(" · ") || L("可重复选取", "Repeatable", lang));
    row.append(body);
    buildItems.append(row);
  }
  for (const cg of bp.choiceGroups || []) {
    const row = el("div", "uni-mech-row");
    row.append(el("span", "uni-mech-badge uni-mech-badge--choice", L("可选项", "Choice", lang)));
    const body = el("div", "uni-mech-row__body");
    const cgLbl = pickLabel(cg.label, lang, humanizeEnum(cg.id || "choice", null, lang)).replace(/[:：]\s*$/, "");
    const headBits = [];
    if (cgLbl) headBits.push(el("strong", "uni-mech-title", cgLbl));
    const modeTxt = cg.mode ? humanizeEnum(cg.mode, null, lang) : "";
    const pickTxt = cg.pick != null ? L(`选 ${cg.pick} 项`, `Pick ${cg.pick}`, lang) : "";
    const metaStr = [modeTxt, pickTxt, cg.distinct ? L("不可重复", "Distinct", lang) : ""].filter(Boolean).join(" · ");
    if (metaStr) headBits.push(el("span", "uni-mech-tag", metaStr));
    for (let i = 0; i < headBits.length; i++) {
      if (i) body.append(" ");
      body.append(headBits[i]);
    }
    if (Array.isArray(cg.options) && cg.options.length) {
      const optList = el("div", "uni-mech-choice-opts");
      cg.options.forEach((o, idx) => {
        if (idx) optList.append(lang === "en" ? " · " : " · ");
        const rawOLbl = pickLabel(o.label, lang, "");
        const oLbl = rawOLbl && rawOLbl !== o.id ? rawOLbl : humanizeEnum(o.id || "", null, lang);
        optList.append(el("span", "uni-mech-choice-opt", oLbl || o.id || ""));
      });
      body.append(optList);
    }
    if (cg.optionSource || cg.filter) {
      const qWrap = el("div", "uni-mech-choice-query");
      if (cg.optionSource) {
        const srcTag = el("span", "uni-mech-tag");
        if (resolvedRefs[cg.optionSource]) srcTag.append(renderRefLink(cg.optionSource, resolvedRefs, lang));
        else srcTag.textContent = humanizeEnum(cg.optionSource, null, lang);
        qWrap.append(srcTag, " ");
      }
      if (cg.filter) qWrap.append(renderValueFragment(cg.filter, resolvedRefs, lang));
      body.append(qWrap);
    }
    row.append(body);
    buildItems.append(row);
  }
  for (const sv of build.scaleValues || []) {
    const row = el("div", "uni-mech-row");
    row.append(el("span", "uni-mech-badge uni-mech-badge--scale", L("成长值", "Scale", lang)));
    const body = el("div", "uni-mech-row__body");
    const svLbl = pickLabel(sv.label, lang, humanizeEnum(sv.id || "scale", null, lang));
    if (svLbl) body.append(el("strong", "uni-mech-title", svLbl), " ");
    if (sv.progression && typeof sv.progression === "object") {
      const progText = Object.entries(sv.progression)
        .map(([lv, v]) => `Lv${lv}: ${humanizeFormula(v, lang)}`)
        .join(" / ");
      body.append(el("code", "uni-mech-formula", progText));
    }
    row.append(body);
    buildItems.append(row);
  }
  for (const pool of bp.pools || []) {
    const row = el("div", "uni-mech-row");
    row.append(el("span", "uni-mech-badge uni-mech-badge--pool", L("可用次数", "Resource", lang)));
    const body = el("div", "uni-mech-row__body");
    const pLbl = pickLabel(pool.label, lang, humanizeEnum(pool.id || "pool", null, lang));
    if (pLbl) body.append(el("strong", "uni-mech-title", pLbl), " ");
    const pBits = [];
    if (pool.max != null) pBits.push(el("span", "", [L("上限 ", "Max ", lang), renderFormulaNode(pool.max, lang)]));
    if (pool.dieSize != null) pBits.push(el("span", "", [L("骰面 ", "Die ", lang), renderFormulaNode(pool.dieSize, lang)]));
    if (Array.isArray(pool.recovery) && pool.recovery.length) {
      const rTxts = pool.recovery.map(r => {
        const per = humanizeEnum(String(r.period || ""), RESET_LABELS, lang);
        const amt =
          r.amount != null && r.amount !== "all" && r.amount !== "none"
            ? ` (+${humanizeFormula(r.amount, lang)})`
            : "";
        return `${per}${amt}`;
      });
      pBits.push(el("span", "uni-mech-tag", rTxts.join(" / ")));
    }
    pBits.forEach((b, i) => {
      if (i) body.append(" · ");
      body.append(b);
    });
    const guardEl = renderGuardBadge(pool.guard, lang);
    if (guardEl) body.append(" ", guardEl);
    row.append(body);
    buildItems.append(row);
  }
  for (const g of build.grants || []) {
    buildItems.append(renderGrantRow(g, resolvedRefs, choicesById, lang));
  }
  if (buildItems.childElementCount) {
    buildSec.append(buildItems);
    root.append(buildSec);
  }

  // 5b. Common Terms (`bp.commonTerms` — dual-edition mixins & macro templates)
  if (Array.isArray(bp.commonTerms) && bp.commonTerms.length) {
    const ctSec = el("div", "uni-mech-sec");
    ctSec.append(el("h4", "uni-mech-sec-h", L("公共词条与通则引用", "Common Rules & Templates", lang)));
    const ctList = el("div", "uni-mech-list");
    for (const term of bp.commonTerms) {
      const effEd = term.editionOverride || bp.edition || "2024";
      const row = el("div", "uni-mech-row");
      const body = el("div", "uni-mech-row__body");
      if (term.kind === "ext") {
        row.append(el("span", "uni-mech-badge uni-mech-badge--grant", L("公共词条", "Common Rule", lang)));
        const parsed = parseFragmentUri(term.uri);
        if (parsed && parsed.kind === "ext") {
          const parts = parsed.targetId.split(":");
          if (parts[0] === "item-mastery" && parts[2]) {
            const slug = parts[2].toLowerCase();
            const mHit = MASTERY_NAME_LABELS[slug];
            const mSum = MASTERY_SUMMARIES[slug];
            body.append(el("strong", "uni-mech-title", mHit ? (lang === "en" ? mHit[1] : mHit[0]) : slug));
            if (mSum) body.append(" — ", lang === "en" ? mSum[1] : mSum[0]);
          } else if (parts[0] === "item-property" && parts[2]) {
            const canon = PROPERTY_CODE_MAP[parts[2].toLowerCase()] || parts[2].toLowerCase();
            const pHit = PROPERTY_LABELS[canon];
            body.append(el("strong", "uni-mech-title", pHit ? (lang === "en" ? pHit[1] : pHit[0]) : canon));
          } else {
            body.append(renderRefLink(parsed.targetId, resolvedRefs, lang));
          }
        } else {
          body.append(document.createTextNode(term.uri));
        }
      } else {
        row.append(el("span", "uni-mech-badge uni-mech-badge--prereq", L("规则模板", "Template", lang)));
        const spec = MACRO_TERM_SPECS[term.templateId];
        if (spec) {
          body.append(el("strong", "uni-mech-title", lang === "en" ? spec.title[1] : spec.title[0]));
          if (term.equipMode && EQUIP_MODE_LABELS[term.equipMode]) {
            body.append(" ", el("span", "uni-mech-tag", lang === "en" ? EQUIP_MODE_LABELS[term.equipMode][1] : EQUIP_MODE_LABELS[term.equipMode][0]));
          }
          const sum = effEd === "2014" ? spec.summary2014 : spec.summary2024;
          body.append(" — ", lang === "en" ? sum[1] : sum[0]);
        } else {
          body.append(humanizeEnum(term.templateId, null, lang));
        }
      }
      if (term.editionOverride) {
        body.append(" ", el("span", "uni-mech-tag", term.editionOverride === "2014" ? "5e (2014)" : "5.5e (2024)"));
      }
      row.append(body);
      ctList.append(row);
    }
    ctSec.append(ctList);
    root.append(ctSec);
  }

  // 6. Effects State Machines (`bp.effects`)
  if (Array.isArray(bp.effects) && bp.effects.length) {
    const effSec = el("div", "uni-mech-sec");
    effSec.append(el("h4", "uni-mech-sec-h", L("状态与持续效果", "Ongoing Effects & Conditions", lang)));
    for (const eff of bp.effects) {
      effSec.append(renderEffectCard(eff, resolvedRefs, effectsById, poolsById, choicesById, lang));
    }
    root.append(effSec);
  }

  // 7. Stats/External-Only Activities & Hooks (OR ALL Activities/Hooks/Unmodeled when on non-primary track)
  const isUnanchoredInDom = (/** @type {{basisRefs?: string[]}} */ node) => {
    if (!ctx.isPrimaryTrack) return true;
    const refs = node.basisRefs || [];
    return !refs.some(r => ctx.spanMatchedIds.has(r));
  };

  const layer2Acts = (bp.activities || []).filter(isUnanchoredInDom);
  const layer2Hooks = (bp.hooks || []).filter(isUnanchoredInDom);
  const layer2Unmodeled = (bp.unmodeled || []).filter(isUnanchoredInDom);

  if (layer2Acts.length || layer2Hooks.length || layer2Unmodeled.length) {
    const actSec = el("div", "uni-mech-sec");
    actSec.append(
      el(
        "h4",
        "uni-mech-sec-h",
        ctx.isPrimaryTrack
          ? L("基础动作与触发效果", "Actions & Triggers from Stats / Traits", lang)
          : L("全部动作、触发与特殊规则", "All Actions, Triggers & Special Rules", lang)
      )
    );
    for (const act of layer2Acts) actSec.append(renderActivityCard(act, resolvedRefs, effectsById, poolsById, choicesById, lang));
    for (const hk of layer2Hooks) actSec.append(renderHookCard(hk, resolvedRefs, effectsById, poolsById, choicesById, lang));
    for (const unm of layer2Unmodeled) actSec.append(renderUnmodeledBox(unm, lang));
    root.append(actSec);
  }

  // 8. Blueprint Source Verification & Structured Elements Collapsible Summary
  const prov = renderProvenanceDetails(
    Object.keys(fragments),
    fragments,
    resolvedRefs,
    {
      counts: mech.counts || null,
      entryDigest: bp.basis?.entryDigest || null,
      isEntitySummary: true,
    },
    lang
  );
  if (prov) root.append(prov);

  return root;
}

/**
 * Mount inline Layer 3 clause drawers onto existing `[data-span-id]` anchors inside `root` without modifying inner prose nodes.
 * @param {HTMLElement} root
 * @param {EmbeddedEntityMechanics} mech
 * @param {UniLang} lang
 * @returns {Set<string>} Set of spanIds successfully anchored in the DOM
 */
function mountLayer3InlineDrawers(root, mech, lang) {
  const bp = mech.blueprint;
  const fragments = bp.basis?.fragments || {};
  const resolvedRefs = mech.resolvedRefs || {};
  const clauseScopes = mech.clauseScopes || {};
  const effectsById = Object.fromEntries((bp.effects || []).map(e => [e.id, e]));
  const poolsById = Object.fromEntries((bp.pools || []).map(p => [p.id, p]));
  const choicesById = Object.fromEntries((bp.choiceGroups || []).map(cg => [cg.id, cg]));

  /** @type {Map<string, HTMLElement>} */
  const spanMap = new Map();
  for (const node of /** @type {NodeListOf<HTMLElement>} */ (root.querySelectorAll("[data-span-id]"))) {
    if (node.closest?.("[data-uni-mech]")) continue;
    const ownerInlined = node.closest?.("[data-inlined-entity-id]");
    if (ownerInlined && ownerInlined !== root) continue;
    const sid = node.dataset?.spanId;
    if (sid && !spanMap.has(sid)) spanMap.set(sid, node);
  }

  /** @type {Map<string, {acts: ActivitySpec[], hooks: HookSpec[], unmodeled: UnmodeledClause[], narrative: NarrativeSpan[], l2Refs: string[], basisRefs: Set<string>}>} */
  const bySpan = new Map();
  const ensureBucket = (/** @type {string} */ sid) => {
    let b = bySpan.get(sid);
    if (!b) {
      b = {acts: [], hooks: [], unmodeled: [], narrative: [], l2Refs: [], basisRefs: new Set([sid])};
      bySpan.set(sid, b);
    }
    return b;
  };

  /** @type {Set<string>} */
  const matchedSpanIds = new Set();

  // Map each activity & top-level hook to its FIRST matched spanId so it appears once right beneath its anchor sentence
  for (const act of bp.activities || []) {
    const refs = /** @type {string[]} */ (act.basisRefs || []);
    const firstMatched = refs.find(r => spanMap.has(r));
    if (!firstMatched) continue;
    const b = ensureBucket(firstMatched);
    b.acts.push(act);
    for (const r of refs) b.basisRefs.add(r);
    for (const r of refs) if (spanMap.has(r)) matchedSpanIds.add(r);
  }
  for (const hk of bp.hooks || []) {
    const refs = /** @type {string[]} */ (hk.basisRefs || []);
    const firstMatched = refs.find(r => spanMap.has(r));
    if (!firstMatched) continue;
    const b = ensureBucket(firstMatched);
    b.hooks.push(hk);
    for (const r of refs) b.basisRefs.add(r);
    for (const r of refs) if (spanMap.has(r)) matchedSpanIds.add(r);
  }
  for (const unm of bp.unmodeled || []) {
    const refs = /** @type {string[]} */ (unm.basisRefs || []);
    const firstMatched = refs.find(r => spanMap.has(r));
    if (!firstMatched) continue;
    const b = ensureBucket(firstMatched);
    b.unmodeled.push(unm);
    for (const r of refs) b.basisRefs.add(r);
    for (const r of refs) if (spanMap.has(r)) matchedSpanIds.add(r);
  }
  for (const nar of bp.narrative || []) {
    const refs = /** @type {string[]} */ (nar.basisRefs || []);
    for (const r of refs) {
      if (spanMap.has(r)) {
        const b = ensureBucket(r);
        b.narrative.push(nar);
        matchedSpanIds.add(r);
      }
    }
  }
  // Track Layer-2-backed spans (grants, pools, effects, choiceGroups) so those spans also receive highlight & summary link
  const trackL2Span = (/** @type {Array<{basisRefs?: string[]; label?: unknown}>} */ list, /** @type {string} */ tagZh, /** @type {string} */ tagEn) => {
    for (const item of list || []) {
      for (const r of item.basisRefs || []) {
        if (spanMap.has(r)) {
          const b = ensureBucket(r);
          const lbl = pickLabel(item.label, lang).replace(/[:：]\s*$/, "");
          const tag = `${L(tagZh, tagEn, lang)}${lbl ? `${L("：", ": ", lang)}${lbl}` : ""}`;
          if (!b.l2Refs.includes(tag)) b.l2Refs.push(tag);
          matchedSpanIds.add(r);
        }
      }
    }
  };
  trackL2Span(bp.build?.grants || [], "获得项", "Grant");
  trackL2Span(bp.pools || [], "可用次数", "Resource");
  trackL2Span(bp.effects || [], "持续效果", "Effect");
  trackL2Span(bp.choiceGroups || [], "可选项", "Choice");

  // Group matched buckets by enclosing block (`<p>`, `<li>`, `<table>`, or `.ve-rd__b`) to preserve clean prose flow
  /** @type {Map<HTMLElement, Array<{spanId: string, bucket: {acts: ActivitySpec[]; hooks: HookSpec[]; unmodeled: UnmodeledClause[]; narrative: NarrativeSpan[]; l2Refs: string[]; basisRefs: Set<string>}}>>} */
  const byHostBlock = new Map();
  for (const [sid, bucket] of bySpan.entries()) {
    const spanEl = spanMap.get(sid);
    if (!spanEl) continue;
    const isUnmodeled = bucket.unmodeled.length > 0;
    const isPureNarrative =
      bucket.narrative.length > 0 &&
      !bucket.acts.length &&
      !bucket.hooks.length &&
      !bucket.unmodeled.length &&
      !bucket.l2Refs.length;
    const tone = isUnmodeled ? "unmodeled" : isPureNarrative ? "narrative" : "modeled";
    spanEl.classList.add("is-mech-anchored");
    spanEl.dataset.mechTone = tone;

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

    const allNarrative = entries.every(
      e =>
        e.bucket.narrative.length > 0 &&
        !e.bucket.acts.length &&
        !e.bucket.hooks.length &&
        !e.bucket.unmodeled.length &&
        !e.bucket.l2Refs.length
    );
    const anyUnmodeled = entries.some(e => e.bucket.unmodeled.length > 0);
    drawer.dataset.tone = anyUnmodeled ? "unmodeled" : allNarrative ? "narrative" : "modeled";

    /** @type {Set<string>} */
    const drawerBasisRefs = new Set();

    for (const {spanId, bucket} of entries) {
      for (const r of bucket.basisRefs) drawerBasisRefs.add(r);
      const sc = !allNarrative ? clauseScopes[spanId] || clauseScopes[spanId.replace(/^span:/, "")] : null;
      if (sc && (sc.phase || sc.referent || sc.guard || sc.choiceGroup)) {
        const scBar = el("div", "uni-mech-scope-bar");
        if (sc.phase) scBar.append(el("span", "uni-mech-scope-pill", humanizeEnum(sc.phase, null, lang)));
        if (sc.referent) scBar.append(el("span", "uni-mech-scope-pill", humanizeEnum(sc.referent, TARGET_LABELS, lang)));
        if (sc.choiceGroup) {
          const cg = choicesById[sc.choiceGroup];
          const cgTxt = cg ? pickLabel(cg.label, lang, humanizeEnum(sc.choiceGroup, null, lang)) : humanizeEnum(sc.choiceGroup, null, lang);
          scBar.append(el("span", "uni-mech-scope-pill", cgTxt.replace(/[:：]\s*$/, "")));
        }
        if (sc.guard) scBar.append(el("span", "uni-mech-scope-pill", humanizeEnum(String(sc.guard), null, lang)));
        drawer.append(scBar);
      }
      for (const act of bucket.acts) {
        drawer.append(renderActivityCard(act, resolvedRefs, effectsById, poolsById, choicesById, lang));
      }
      for (const hk of bucket.hooks) {
        drawer.append(renderHookCard(hk, resolvedRefs, effectsById, poolsById, choicesById, lang));
      }
      for (const unm of bucket.unmodeled) {
        drawer.append(renderUnmodeledBox(unm, lang));
      }
      if (bucket.l2Refs.length && !bucket.acts.length && !bucket.hooks.length && !bucket.unmodeled.length) {
        const l2Line = el("div", "uni-mech-l2-link");
        l2Line.append(
          el("span", "uni-mech-badge uni-mech-badge--l2", L("已汇总于上方", "Summarized Above", lang)),
          " ",
          bucket.l2Refs.join(" · ")
        );
        drawer.append(l2Line);
      }
      if (bucket.narrative.length && !bucket.acts.length && !bucket.hooks.length && !bucket.unmodeled.length && !bucket.l2Refs.length) {
        const nar = bucket.narrative[0];
        const noteLbl = pickLabel(nar.note, lang);
        const narLine = el("div", "uni-mech-nar-line");
        narLine.append(
          el("span", "uni-mech-badge uni-mech-badge--nar", L("背景说明", "Flavor / Context", lang)),
          " ",
          noteLbl ? humanizeEnum(noteLbl, null, lang) : L("背景与风味描写", "Flavor & Context", lang)
        );
        drawer.append(narLine);
      }
    }

    if (!allNarrative) {
      const prov = renderProvenanceDetails([...drawerBasisRefs], fragments, resolvedRefs, {}, lang);
      if (prov) drawer.append(prov);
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
 * Cleanly remove all mounted structure layers from a card or feature container without altering prose, `chnote`, or `.zp-mark`.
 * @param {HTMLElement | null | undefined} root
 */
export function unmountCardMechanics(root) {
  if (!root) return;
  delete root.dataset.structureOpen;
  root.classList.remove("is-hide-narrative");
  for (const node of [...root.querySelectorAll("[data-uni-mech]")]) {
    node.remove();
  }
  for (const sp of /** @type {NodeListOf<HTMLElement>} */ (root.querySelectorAll("[data-span-id].is-mech-anchored"))) {
    sp.classList.remove("is-mech-anchored");
    delete sp.dataset.mechTone;
  }
  for (const inl of /** @type {NodeListOf<HTMLElement>} */ (root.querySelectorAll("[data-inlined-entity-id]"))) {
    delete inl.dataset.structureOpen;
    inl.classList.remove("is-hide-narrative");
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

  cardTable.dataset.structureOpen = "1";

  // Mount Layer 3 first on primary track so Layer 2 knows exactly which activities/hooks are already anchored inline
  const matchedSpanIds = isPrimaryTrack ? mountLayer3InlineDrawers(cardTable, mech, lang) : new Set();

  // Build Layer 2 container and insert cleanly right between Layer 1 (header + panels) and Layer 3 (prose body)
  const layer2El = buildLayer2Element(mech, lang, {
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

  hostEl.dataset.structureOpen = "1";
  const matchedSpanIds = isPrimaryTrack ? mountLayer3InlineDrawers(hostEl, mech, lang) : new Set();
  const layer2El = buildLayer2Element(mech, lang, {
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
