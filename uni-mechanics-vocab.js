// @ts-check
// Canonical L2 Mechanics Bilingual Vocabulary (`5etools-uni`)
// Single source of truth shared by `uni-mechanics-view.js` and `item-filters.js`.

/** @typedef {import("../types/uni.js").UniLang} UniLang */
/** @typedef {import("../types/uni.js").MechanicsReadiness} MechanicsReadiness */
/** @typedef {import("../types/uni.js").BilingualPair} BilingualPair */

/** @type {Record<MechanicsReadiness, {zh: string, en: string}>} */
export const READINESS_LABELS = {
  full_auto: {zh: "可直接结算", en: "Full Auto"},
  auto_with_prompts: {zh: "含可选确认", en: "Auto + Prompts"},
  partial_manual: {zh: "含手动裁定", en: "Partial / Manual"},
  narrative_only: {zh: "纯文字说明", en: "Narrative Only"},
};

/** @type {Record<string, BilingualPair>} */
export const ACTIVATION_LABELS = {
  action: ["动作", "Action"],
  bonus: ["附赠动作", "Bonus Action"],
  reaction: ["反应", "Reaction"],
  free: ["无动作 / 自由", "Free"],
  on_turn_free: ["回合内自由", "Free (On Turn)"],
  passive: ["常驻被动", "Passive"],
  minute: ["分钟", "Minute"],
  hour: ["小时", "Hour"],
  legendary: ["传奇动作", "Legendary Action"],
  special: ["特殊", "Special"],
  none: ["无动作消耗", "No Action"],
};

/** @type {Record<string, BilingualPair>} */
export const RESET_LABELS = {
  short_rest: ["短休恢复", "Short Rest"],
  long_rest: ["长休恢复", "Long Rest"],
  dawn: ["黎明恢复", "Dawn"],
  day: ["每日恢复", "Daily"],
  initiative: ["投掷先攻时", "Initiative"],
  recharge: ["充能", "Recharge"],
  turn_start: ["回合开始", "Turn Start"],
  turn_end: ["回合结束", "Turn End"],
  turn: ["每回合", "Per Turn"],
  round: ["每轮", "Per Round"],
  never: ["不自动恢复", "No Recovery"],
  special: ["特殊恢复", "Special"],
};

/** @type {Record<string, BilingualPair>} */
export const CARRIER_LABELS = {
  self: ["自身状态", "Self"],
  target: ["作用于目标", "Target"],
  ally: ["盟友状态", "Ally"],
  item_enchantment: ["物品附魔", "Item Enchantment"],
  spatial_zone: ["区域/光环", "Spatial Zone"],
  summon: ["召唤物", "Summon"],
};

/** @type {Record<string, BilingualPair>} */
export const BRANCH_LABELS = {
  always: ["生效", "Always"],
  on_hit: ["命中", "On Hit"],
  on_miss: ["失手", "On Miss"],
  on_crit: ["重击", "On Crit"],
  on_save_fail: ["豁免失败", "Save Fail"],
  on_save_fail_by_5: ["豁免失败差≥5", "Save Fail by 5+"],
  on_save_success: ["豁免成功", "Save Success"],
  on_check_pass: ["检定成功", "Check Pass"],
  on_check_fail: ["检定失败", "Check Fail"],
};

/** @type {Record<string, BilingualPair>} */
export const ABILITY_LABELS = {
  str: ["力量", "STR"],
  dex: ["敏捷", "DEX"],
  con: ["体质", "CON"],
  int: ["智力", "INT"],
  wis: ["感知", "WIS"],
  cha: ["魅力", "CHA"],
};

/** @type {Record<string, BilingualPair>} */
export const DAMAGE_LABELS = {
  acid: ["强酸", "Acid"],
  bludgeoning: ["钝击", "Bludgeoning"],
  cold: ["寒冷", "Cold"],
  fire: ["火焰", "Fire"],
  force: ["力场", "Force"],
  lightning: ["闪电", "Lightning"],
  necrotic: ["黯蚀", "Necrotic"],
  piercing: ["穿刺", "Piercing"],
  poison: ["毒素", "Poison"],
  psychic: ["心灵", "Psychic"],
  radiant: ["光耀", "Radiant"],
  slashing: ["挥砍", "Slashing"],
  thunder: ["雷鸣", "Thunder"],
};

/** @type {Record<string, BilingualPair>} */
export const HOOK_EVENT_LABELS = {
  on_incoming_attack: ["受击检定时", "On Incoming Attack"],
  on_incoming_hit: ["被攻击命中时", "On Incoming Hit"],
  on_incoming_damage: ["受到伤害时", "On Incoming Damage"],
  on_attack_roll: ["攻击检定时", "On Attack Roll"],
  on_attack_hit: ["攻击命中时", "On Attack Hit"],
  on_attack_miss: ["攻击失手时", "On Attack Miss"],
  on_damage_roll: ["伤害掷骰时", "On Damage Roll"],
  on_deal_damage: ["造成伤害时", "On Deal Damage"],
  on_cast_spell: ["施放法术时", "On Cast Spell"],
  on_force_save: ["令目标豁免时", "On Force Save"],
  on_save_roll: ["进行豁免时", "On Save Roll"],
  on_save_fail: ["豁免失败时", "On Save Fail"],
  on_save_succeed: ["豁免成功时", "On Save Succeed"],
  on_ability_check: ["属性检定时", "On Ability Check"],
  on_ability_check_succeed: ["检定成功时", "On Check Succeed"],
  on_ability_check_fail: ["检定失败时", "On Check Fail"],
  on_initiative_roll: ["投掷先攻时", "On Initiative Roll"],
  on_turn_start: ["回合开始时", "On Turn Start"],
  on_turn_end: ["回合结束时", "On Turn End"],
  on_move: ["移动时", "On Move"],
  on_enter_zone: ["进入区域时", "On Enter Zone"],
  on_opportunity_attack_provoked: ["触发借机攻击时", "On OA Provoked"],
  on_take_action: ["执行动作时", "On Take Action"],
  on_use_feature: ["使用特性时", "On Use Feature"],
  on_heal: ["治疗生命时", "On Heal"],
  on_dropped_to_0_hp: ["降至 0 HP 时", "On Drop to 0 HP"],
  on_reduce_target_to_0_hp: ["击倒目标至 0 HP 时", "On Reduce Target to 0 HP"],
  on_death_save: ["死亡豁免时", "On Death Save"],
  on_condition_applied: ["施加状态时", "On Condition Applied"],
  on_concentration_check: ["专注检定时", "On Concentration Check"],
  on_effect_end: ["效果结束时", "On Effect End"],
  on_rest_complete: ["完成休息时", "On Rest Complete"],
};

/** @type {Record<string, BilingualPair>} */
const SHARED_GRANT_MODIFIER_LABELS = {
  ability_score_bonus: ["属性提升", "Ability Score Bonus"],
  ability_score_cap: ["属性上限", "Ability Score Cap"],
  ability_score_set: ["属性值设定", "Ability Score Set"],
  ac_bonus: ["AC 加值", "AC Bonus"],
  ac_formula: ["AC 计算式", "AC Formula"],
  advantage: ["检定优势", "Advantage"],
  disadvantage: ["检定劣势", "Disadvantage"],
  attack_ability_override: ["攻击属性替换", "Attack Ability Override"],
  attack_enchantment: ["武器附魔加值", "Weapon Enchantment"],
  condition_immunity: ["状态免疫", "Condition Immunity"],
  crit_threshold: ["重击阈值", "Crit Threshold"],
  damage_immunity: ["伤害免疫", "Damage Immunity"],
  damage_reduction: ["伤害减免", "Damage Reduction"],
  damage_resistance: ["伤害抗性", "Damage Resistance"],
  damage_vulnerability: ["伤害易伤", "Damage Vulnerability"],
  extra_attack: ["额外攻击", "Extra Attack"],
  extra_reaction: ["额外反应", "Extra Reaction"],
  hp_max_bonus: ["生命上限加值", "Max HP Bonus"],
  ignore_cover: ["无视掩护", "Ignore Cover"],
  ignore_difficult_terrain: ["无视困难地形", "Ignore Difficult Terrain"],
  initiative_bonus: ["先攻加值", "Initiative Bonus"],
  roll_bonus: ["掷骰加值", "Roll Bonus"],
  save_dc_override: ["豁免 DC 覆写", "Save DC Override"],
  sense_grant: ["感官", "Sense"],
  speed_bonus: ["移动速度加值", "Speed Bonus"],
  speed_grant: ["移动速度", "Speed"],
  weapon_range_bonus: ["武器射程加值", "Weapon Range Bonus"],
};

/** @type {Record<string, BilingualPair>} */
export const GRANT_LABELS = {
  ...SHARED_GRANT_MODIFIER_LABELS,
  creature_type_grant: ["生物类型", "Creature Type"],
  equipment_grant: ["起始装备", "Equipment"],
  expertise: ["专精", "Expertise"],
  feat_grant: ["授予专长", "Grant Feat"],
  language_grant: ["语言", "Languages"],
  option_grant: ["特性/选项", "Feature Option"],
  proficiency: ["熟练项", "Proficiency"],
  size_grant: ["体型", "Size"],
  spell_grant: ["习得 / 准备法术", "Spell Access"],
  weapon_mastery: ["武器精通", "Weapon Mastery"],
};

/** @type {Record<string, BilingualPair>} */
export const MODIFIER_LABELS = {
  ...SHARED_GRANT_MODIFIER_LABELS,
  ac_bonus: ["AC 修正", "AC Bonus"],
  ac_formula: ["AC 公式", "AC Formula"],
  ac_min: ["AC 下限", "AC Minimum"],
  action_restriction: ["动作限制", "Action Restriction"],
  advantage: ["优势", "Advantage"],
  apply_condition: ["附加状态", "Apply Condition"],
  auto_crit_received: ["受击自动重击", "Auto-Crit Received"],
  auto_fail: ["自动失败", "Auto-Fail"],
  disadvantage: ["劣势", "Disadvantage"],
  healing_restriction: ["治疗限制", "Healing Restriction"],
  initiative_bonus: ["先攻修正", "Initiative Bonus"],
  light_emission: ["光照", "Light"],
  movement_restriction: ["移动限制", "Movement Restriction"],
  roll_bonus: ["检定/掷骰加值", "Roll Bonus"],
  roll_penalty: ["检定/掷骰减值", "Roll Penalty"],
  sense_grant: ["授予感官", "Sense"],
  sense_restriction: ["感官限制", "Sense Restriction"],
  speech_restriction: ["言语限制", "Speech Restriction"],
  speed_bonus: ["速度加值", "Speed Bonus"],
  speed_grant: ["授予速度", "Speed"],
  speed_multiply: ["速度倍率", "Speed Multiplier"],
  speed_penalty: ["速度减值", "Speed Penalty"],
  speed_set: ["速度设为", "Speed Set"],
  targeting_restriction: ["目标限制", "Targeting Restriction"],
  visibility_state: ["可见性", "Visibility"],
};

/** @type {Record<string, BilingualPair>} */
export const OP_LABELS = {
  ac_modifier: ["AC 修正", "AC Modifier"],
  apply_condition: ["施加状态", "Apply Condition"],
  apply_effect: ["施加效果", "Apply Effect"],
  cast_spell: ["施放法术", "Cast Spell"],
  conditional_branch: ["条件分支", "Conditional Branch"],
  create_object: ["创造物件", "Create Object"],
  damage: ["造成伤害", "Damage"],
  damage_modifier: ["伤害修正", "Modify Damage"],
  drop_held_items: ["丢弃持握物", "Drop Held Items"],
  extend_effect: ["延长效果", "Extend Effect"],
  follow_up_gate: ["后续判定", "Follow-Up Check"],
  forced_move: ["强制位移", "Forced Movement"],
  grant_action: ["授予动作", "Grant Action"],
  heal: ["恢复生命", "Heal"],
  ignite_objects: ["点燃物件", "Ignite Objects"],
  instant_death: ["即死", "Instant Death"],
  modify_spell_cast: ["调整施法", "Modify Spell Cast"],
  note: ["规则注记", "Rule Note"],
  override_outcome: ["覆写结果", "Override Outcome"],
  redirect_attack: ["转移攻击目标", "Redirect Attack"],
  remove_condition: ["移除状态", "Remove Condition"],
  remove_effect: ["移除效果", "Remove Effect"],
  replace_oa_with_spell_cast: ["以法术替代借机攻击", "Spell Opportunity Attack"],
  reposition_zone: ["移动区域", "Reposition Zone"],
  resize_zone: ["缩放区域范围", "Resize Zone"],
  resource_change: ["资源变更", "Resource Change"],
  roll_modifier: ["修正掷骰", "Modify Roll"],
  roll_table_dispatch: ["随机表结算", "Roll Table"],
  sense_check: ["感知检定", "Sense Check"],
  spell_save_exemption: ["法术豁免保护", "Spell Save Exemption"],
  summon: ["召唤生物", "Summon"],
  swap_initiative: ["交换先攻", "Swap Initiative"],
  swap_positions: ["交换位置", "Swap Positions"],
  transfer_effect: ["转移效果", "Transfer Effect"],
  transform: ["变形", "Transform"],
  voluntary_move: ["自主移动", "Voluntary Move"],
};

/**
 * Resolve a localized label from a bilingual pair table.
 * @param {Record<string, BilingualPair>} table
 * @param {string} key
 * @param {UniLang} [lang]
 * @returns {string}
 */
export function mechPairLabel(table, key, lang = "zh") {
  const pair = table[key];
  if (!pair) return key;
  return lang === "en" ? pair[1] : pair[0];
}
