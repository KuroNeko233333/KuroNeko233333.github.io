// @ts-check
// Pure-JS monster CR & Summon scaler operating directly on `5etools-uni` normalized `stats`.
// Replaces the legacy hidden-iframe `ScaleCreature` runtime.
import {
  evaluateArithmetic,
  DICE_ZH_PLUS_RE,
  DICE_SPELL_VAR_RE,
  DICE_CLASS_VAR_RE,
  DICE_PB_VAR_RE,
} from "./uni-dice.js?v=b2006b253e6b";

/** @typedef {import("../types/uni.js").EntityRecord} EntityRecord */
/** @typedef {import("../types/uni.js").MonsterScaleOptions} MonsterScaleOptions */
/** @typedef {import("../types/uni.js").MonsterScaleSpec} MonsterScaleSpec */
/** @typedef {import("../types/uni.js").MonsterScaleRenderHooks} MonsterScaleRenderHooks */

const CR_TABLE = [
  {cr: "0", num: 0, pb: 2, ac: 13, hpMid: 3, atk: 3, dprMid: 1, dc: 13, xp: 10},
  {cr: "1/8", num: 0.125, pb: 2, ac: 13, hpMid: 21, atk: 3, dprMid: 2.5, dc: 13, xp: 25},
  {cr: "1/4", num: 0.25, pb: 2, ac: 13, hpMid: 42, atk: 3, dprMid: 4.5, dc: 13, xp: 50},
  {cr: "1/2", num: 0.5, pb: 2, ac: 13, hpMid: 60, atk: 3, dprMid: 7, dc: 13, xp: 100},
  {cr: "1", num: 1, pb: 2, ac: 13, hpMid: 78, atk: 3, dprMid: 11.5, dc: 13, xp: 200},
  {cr: "2", num: 2, pb: 2, ac: 13, hpMid: 93, atk: 3, dprMid: 17.5, dc: 13, xp: 450},
  {cr: "3", num: 3, pb: 2, ac: 13, hpMid: 108, atk: 4, dprMid: 23.5, dc: 13, xp: 700},
  {cr: "4", num: 4, pb: 2, ac: 14, hpMid: 123, atk: 5, dprMid: 29.5, dc: 14, xp: 1100},
  {cr: "5", num: 5, pb: 3, ac: 15, hpMid: 138, atk: 6, dprMid: 35.5, dc: 15, xp: 1800},
  {cr: "6", num: 6, pb: 3, ac: 15, hpMid: 153, atk: 6, dprMid: 41.5, dc: 15, xp: 2300},
  {cr: "7", num: 7, pb: 3, ac: 15, hpMid: 168, atk: 6, dprMid: 47.5, dc: 15, xp: 2900},
  {cr: "8", num: 8, pb: 3, ac: 16, hpMid: 183, atk: 7, dprMid: 53.5, dc: 16, xp: 3900},
  {cr: "9", num: 9, pb: 4, ac: 16, hpMid: 198, atk: 7, dprMid: 59.5, dc: 16, xp: 5000},
  {cr: "10", num: 10, pb: 4, ac: 17, hpMid: 213, atk: 7, dprMid: 65.5, dc: 16, xp: 5900},
  {cr: "11", num: 11, pb: 4, ac: 17, hpMid: 228, atk: 8, dprMid: 71.5, dc: 17, xp: 7200},
  {cr: "12", num: 12, pb: 4, ac: 17, hpMid: 243, atk: 8, dprMid: 77.5, dc: 17, xp: 8400},
  {cr: "13", num: 13, pb: 5, ac: 18, hpMid: 258, atk: 8, dprMid: 83.5, dc: 18, xp: 10000},
  {cr: "14", num: 14, pb: 5, ac: 18, hpMid: 273, atk: 8, dprMid: 89.5, dc: 18, xp: 11500},
  {cr: "15", num: 15, pb: 5, ac: 18, hpMid: 288, atk: 8, dprMid: 95.5, dc: 18, xp: 13000},
  {cr: "16", num: 16, pb: 5, ac: 18, hpMid: 303, atk: 9, dprMid: 101.5, dc: 18, xp: 15000},
  {cr: "17", num: 17, pb: 6, ac: 19, hpMid: 318, atk: 10, dprMid: 107.5, dc: 19, xp: 18000},
  {cr: "18", num: 18, pb: 6, ac: 19, hpMid: 333, atk: 10, dprMid: 113.5, dc: 19, xp: 20000},
  {cr: "19", num: 19, pb: 6, ac: 19, hpMid: 348, atk: 10, dprMid: 119.5, dc: 19, xp: 22000},
  {cr: "20", num: 20, pb: 6, ac: 19, hpMid: 378, atk: 10, dprMid: 131.5, dc: 19, xp: 25000},
  {cr: "21", num: 21, pb: 7, ac: 19, hpMid: 423, atk: 11, dprMid: 149.5, dc: 20, xp: 33000},
  {cr: "22", num: 22, pb: 7, ac: 19, hpMid: 468, atk: 11, dprMid: 167.5, dc: 20, xp: 41000},
  {cr: "23", num: 23, pb: 7, ac: 19, hpMid: 513, atk: 11, dprMid: 185.5, dc: 20, xp: 50000},
  {cr: "24", num: 24, pb: 7, ac: 19, hpMid: 558, atk: 12, dprMid: 203.5, dc: 21, xp: 62000},
  {cr: "25", num: 25, pb: 8, ac: 19, hpMid: 603, atk: 12, dprMid: 221.5, dc: 21, xp: 75000},
  {cr: "26", num: 26, pb: 8, ac: 19, hpMid: 648, atk: 12, dprMid: 239.5, dc: 21, xp: 90000},
  {cr: "27", num: 27, pb: 8, ac: 19, hpMid: 693, atk: 13, dprMid: 257.5, dc: 22, xp: 105000},
  {cr: "28", num: 28, pb: 8, ac: 19, hpMid: 738, atk: 13, dprMid: 275.5, dc: 22, xp: 120000},
  {cr: "29", num: 29, pb: 9, ac: 19, hpMid: 783, atk: 13, dprMid: 293.5, dc: 22, xp: 135000},
  {cr: "30", num: 30, pb: 9, ac: 19, hpMid: 828, atk: 14, dprMid: 311.5, dc: 23, xp: 155000},
];

const BY_CR = new Map(CR_TABLE.map(r => [r.cr, r]));

/** @type {string[]} */
export const CR_STRINGS = CR_TABLE.map(r => r.cr);

/** @type {Record<string, number>} */
const MULTIPLIER_WORDS = {
  once: 1,
  one: 1,
  twice: 2,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  一: 1,
  二: 2,
  两: 2,
  三: 3,
  四: 4,
  五: 5,
  六: 6,
  七: 7,
  八: 8,
  九: 9,
  十: 10,
};

/**
 * Normalize a CR string or numeric CR (`0.125`, `0.25`, `0.5`, `2`)
 * into a canonical `CR_STRINGS` key (`"1/8"`, `"1/4"`, `"1/2"`, `"2"`), or `null`.
 * @param {string | number | null | undefined} raw
 * @returns {string | null}
 */
export function normalizeCrString(raw) {
  if (raw == null || raw === "") return null;
  const s = String(raw).trim();
  if (!s) return null;
  if (BY_CR.has(s)) return s;
  const num = Number(s);
  if (Number.isFinite(num)) {
    const hit = CR_TABLE.find(r => Math.abs(r.num - num) < 1e-6);
    if (hit) return hit.cr;
  }
  return null;
}

/**
 * Inspect a monster entity and return its available CR, spell-level, and class-level scaling options.
 * Single source of truth shared by detail pane controls and encounter scaling.
 * @param {EntityRecord | null | undefined} entity
 * @returns {MonsterScaleSpec}
 */
export function getMonsterScaleSpec(entity) {
  const st = entity?.stats;
  const baseCr = normalizeCrString(st?.cr?.cr);
  const sb = st?.summonedBy || null;
  const rawMinSpell = sb?.summonedBySpellLevel != null ? Number(sb.summonedBySpellLevel) : null;
  const minSpellLevel =
    rawMinSpell != null && Number.isFinite(rawMinSpell) ? Math.max(1, Math.min(9, Math.trunc(rawMinSpell))) : null;
  const extra = st?.extra || null;
  const rawHpSpecial = String(st?.hp?.special || "");
  const hasLevelHpFormula =
    baseCr == null &&
    minSpellLevel == null &&
    /\b(?:your|(?:the\s+)?caregiver['’]s)\s+(?:[\w-]+\s+)?level\b/i.test(rawHpSpecial);
  const hasClassLevel = Boolean(
    sb?.summonedByClass || st?.summonedScaleByPlayerLevel || extra?.summonedScaleByPlayerLevel || hasLevelHpFormula
  );

  const crOptions = baseCr != null ? [...CR_STRINGS] : [];
  const spellOptions =
    minSpellLevel != null ? Array.from({length: 10 - minSpellLevel}, (_, i) => String(minSpellLevel + i)) : [];
  const classLevelOptions = hasClassLevel ? Array.from({length: 20}, (_, i) => String(i + 1)) : [];

  return {
    canScale: Boolean(crOptions.length || spellOptions.length || classLevelOptions.length),
    baseCr,
    crOptions,
    minSpellLevel,
    spellOptions,
    hasClassLevel,
    classLevelOptions,
  };
}

/**
 * @param {string | number | null | undefined} crStr
 * @returns {number}
 */
export function pbForCr(crStr) {
  const norm = normalizeCrString(crStr);
  return (norm ? BY_CR.get(norm)?.pb : null) ?? 2;
}

/**
 * @param {string | number | null | undefined} crStr
 * @returns {string}
 */
export function profDiceForCr(crStr) {
  const pb = pbForCr(crStr);
  return `1d${pb * 2}`;
}

/**
 * @param {string} formula
 * @param {number} ratio
 * @returns {string}
 */
function scaleDiceFormula(formula, ratio) {
  const m = /^(\d+)d(\d+)(?:\s*([+-])\s*(\d+))?$/i.exec(String(formula).trim());
  if (!m) return formula;
  const count = Number(m[1]);
  const faces = Number(m[2]);
  const bonus = m[3] ? (m[3] === "-" ? -Number(m[4]) : Number(m[4])) : 0;
  const avg = count * ((faces + 1) / 2) + bonus;
  const targetAvg = Math.max(1, avg * ratio);
  const perDie = (faces + 1) / 2;
  const newBonus = Math.round(bonus * Math.sqrt(ratio));
  const newCount = Math.max(1, Math.round((targetAvg - newBonus) / perDie));
  const sign = newBonus > 0 ? ` + ${newBonus}` : newBonus < 0 ? ` - ${Math.abs(newBonus)}` : "";
  return `${newCount}d${faces}${sign}`;
}

/**
 * @param {unknown} token
 * @returns {number | null}
 */
function parseMultiplier(token) {
  if (token == null) return null;
  const s = String(token).trim().toLowerCase();
  if (!s) return null;
  if (/^\d+$/.test(s)) return Number(s);
  return Object.hasOwn(MULTIPLIER_WORDS, s) ? MULTIPLIER_WORDS[s] : null;
}

/**
 * Iterate every localized text side (`zh`, `en`, `zhAlts`) on a cloned entity.
 * @param {Record<string, any>} cloned
 * @param {(side: Record<string, any>, isEn: boolean) => void} fn
 */
function forEachTextSide(cloned, fn) {
  const text = cloned?.text;
  if (!text || typeof text !== "object") return;
  if (text.zh && typeof text.zh === "object") fn(text.zh, false);
  if (text.en && typeof text.en === "object") fn(text.en, true);
  if (Array.isArray(text.zhAlts)) {
    for (const alt of text.zhAlts) {
      if (alt && typeof alt === "object") fn(alt, false);
    }
  }
}

/**
 * Flatten an inline AST node or array (strings + inline AST objects) into plain text.
 * @param {unknown} ast
 * @returns {string | null}
 */
function plainInlineAstString(ast) {
  if (typeof ast === "string") return ast || null;
  if (!Array.isArray(ast) || !ast.length) return null;
  /** @param {unknown} node @returns {string} */
  const walk = node => {
    if (typeof node === "string") return node;
    if (Array.isArray(node)) return node.map(walk).join("");
    if (!node || typeof node !== "object") return "";
    const obj = /** @type {Record<string, unknown>} */ (node);
    if (typeof obj.label === "string" && obj.label) return obj.label;
    if (Array.isArray(obj.c)) return walk(obj.c);
    if (typeof obj.formula === "string" && obj.formula) return obj.formula;
    if (obj.t === "dc" && obj.value != null) return `DC ${obj.value}`;
    if (obj.t === "hit" && obj.bonus != null) {
      return typeof obj.bonus === "number" && obj.bonus >= 0 ? `+${obj.bonus}` : String(obj.bonus);
    }
    return "";
  };
  const out = walk(ast);
  return out ? out : null;
}

/**
 * Resolve a scaled `ac[idx].special` entry into numeric `ac` + optional `from` / `condition`,
 * and synchronize `text.{zh,en,zhAlts}.fields.ac[idx]` so `card-renderer.js` never shows stale unscaled AST.
 * @param {Record<string, any>} cloned
 * @param {import("../types/uni.js").MonsterAcEntry[]} acList
 * @param {number} idx
 * @param {number} computedAc
 * @param {string} enRest
 * @param {RegExp} sideSuffixRe
 */
function applyResolvedAc(cloned, acList, idx, computedAc, enRest, sideSuffixRe) {
  const rest = enRest.trim();
  let enFrom = "";
  let enCond = "";
  if (rest) {
    const leadParen = /^(?:\(([^()]+)\)|（([^（）]+)）)\s*(.*)$/.exec(rest);
    if (leadParen) {
      enFrom = (leadParen[1] || leadParen[2] || "").trim();
      enCond = (leadParen[3] || "").trim();
    } else {
      enCond = rest;
    }
  }
  /** @type {import("../types/uni.js").MonsterAcEntry} */
  const nextEntry = {
    t: "flat",
    ac: computedAc,
    ...(enFrom ? {from: [enFrom]} : {}),
    ...(enCond ? {condition: enCond} : {}),
  };
  acList[idx] = nextEntry;

  forEachTextSide(cloned, (side, isEn) => {
    const fields = side.fields;
    if (!fields || typeof fields !== "object" || !Array.isArray(fields.ac)) return;
    const slot = fields.ac[idx];
    if (!slot || typeof slot !== "object") return;

    const origSpec = plainInlineAstString(slot.special);
    /** @type {Record<string, any>} */
    const nextSlot = {...slot};
    delete nextSlot.special;

    if (enFrom || enCond) {
      let sideRest = "";
      if (origSpec) {
        const sm = sideSuffixRe.exec(origSpec.trim());
        if (sm && sm[1]) sideRest = sm[1].trim();
      }
      let sideFrom = "";
      let sideCond = "";
      if (sideRest) {
        const lp = /^(?:\(([^()]+)\)|（([^（）]+)）)\s*(.*)$/.exec(sideRest);
        if (lp) {
          sideFrom = (lp[1] || lp[2] || "").trim();
          sideCond = (lp[3] || "").trim();
        } else {
          sideCond = sideRest;
        }
      }
      if (enFrom) {
        nextSlot.from = [[sideFrom || enFrom]];
      }
      if (enCond) {
        nextSlot.condition = [sideCond || enCond];
      }
    }

    fields.ac[idx] = Object.keys(nextSlot).length ? nextSlot : null;
  });
}

/**
 * Update or delete `fields.hpSpecial` across all localized text sides.
 * @param {Record<string, any>} cloned
 * @param {((origStr: string | null, isEn: boolean) => string | null) | null} transform
 */
function syncScaledHpFields(cloned, transform) {
  forEachTextSide(cloned, (side, isEn) => {
    const fields = side.fields;
    if (!fields || typeof fields !== "object" || !("hpSpecial" in fields)) return;
    if (!transform) {
      delete fields.hpSpecial;
      return;
    }
    const orig = plainInlineAstString(fields.hpSpecial);
    const next = transform(orig, isEn);
    if (next) fields.hpSpecial = [next];
    else delete fields.hpSpecial;
  });
}

const HAS_DICE_RE = /(?:\d|\))d(?:\d|%|\(|f(?![a-z]))|\bd(?:\d|%)/i;

/**
 * Substitute known summon/companion variables (`summonSpellLevel`, `summonClassLevel`, `PB`)
 * inside an action roll formula and fold simple constant arithmetic counts/tails.
 * Leaves formulas without matching variables untouched.
 * @param {string} rawFormula
 * @param {{summonSpellLevel?: number; summonClassLevel?: number; pb?: number}} vars
 * @returns {string}
 */
export function scaleVariableRollFormula(rawFormula, vars) {
  const orig = String(rawFormula || "").trim();
  if (!orig) return orig;
  const hasSpell = vars.summonSpellLevel != null && new RegExp(DICE_SPELL_VAR_RE.source, "i").test(orig);
  const hasClass = vars.summonClassLevel != null && new RegExp(DICE_CLASS_VAR_RE.source, "i").test(orig);
  const hasPb = vars.pb != null && new RegExp(DICE_PB_VAR_RE.source, "i").test(orig);
  if (!hasSpell && !hasClass && !hasPb) return orig;

  let expr = orig
    .replace(/\bplus\b/gi, "+")
    .replace(DICE_ZH_PLUS_RE, " + ");
  if (hasSpell) {
    const v = String(vars.summonSpellLevel);
    expr = expr.replace(new RegExp(DICE_SPELL_VAR_RE.source, "gi"), (m, offset, full) =>
      /^d(?:\d|%|\(|f)/i.test(full.slice(offset + m.length)) ? `(${v})` : v
    );
  }
  if (hasClass) {
    const v = String(vars.summonClassLevel);
    expr = expr.replace(new RegExp(DICE_CLASS_VAR_RE.source, "gi"), (m, offset, full) =>
      /^d(?:\d|%|\(|f)/i.test(full.slice(offset + m.length)) ? `(${v})` : v
    );
  }
  if (hasPb) {
    const v = String(vars.pb);
    expr = expr.replace(new RegExp(DICE_PB_VAR_RE.source, "gi"), (m, offset, full) =>
      /^d(?:\d|%|\(|f)/i.test(full.slice(offset + m.length)) ? `(${v})` : v
    );
  }

  // Fold pure arithmetic inside `(expr)d(sides)` dynamic counts (e.g. `(6 - 4)d4` -> `2d4`, `(4)d6` -> `4d6`)
  expr = expr.replace(/\(([^()]+)\)d(%|\d+|f(?![a-z]))/gi, (full, inner, faces) => {
    if (HAS_DICE_RE.test(inner)) return full;
    try {
      const n = evaluateArithmetic(inner);
      if (Number.isInteger(n) && n >= 1) return `${n}d${faces}`;
    } catch {}
    return full;
  });

  // Fold pure constant expression if no dice remain (e.g. `floor(7 / 2)` -> `3`)
  if (!HAS_DICE_RE.test(expr)) {
    try {
      const val = evaluateArithmetic(expr);
      if (Number.isFinite(val)) return String(val);
    } catch {}
    return expr.replace(/\s+/g, " ").trim();
  }

  // Fold pure constant arithmetic tails on simple `NdF<mods> + a + b` formulas
  const tailMatch = /^(\d*d(?:%|\d+)(?:(?:kh|kl|dh|dl|mi|ma)\d+|(?:ro|r)(?:<=|>=|<|>|=)?-?\d+)*)\s*([+-]\s*.+)$/i.exec(
    expr.trim()
  );
  if (tailMatch && !HAS_DICE_RE.test(tailMatch[2])) {
    try {
      const bonus = evaluateArithmetic(`0 ${tailMatch[2]}`);
      if (Number.isFinite(bonus)) {
        if (bonus === 0) return tailMatch[1];
        return `${tailMatch[1]} ${bonus > 0 ? "+" : "-"} ${Math.abs(bonus)}`;
      }
    } catch {}
  }
  return expr.replace(/\s+/g, " ").trim();
}

const SPELL_AC_RE =
  /^(\d+)\s*(?:\+|＋|plus|加)\s*(?:the spell's level|the level of the spell|1\s+per\s+spell\s+level|法术(?:环阶|等级|环数)|每法术环阶\s*1)(.*)$/i;
const SPELL_AC_SIDE_SUFFIX_RE =
  /^\d+\s*(?:\+|＋|plus|加)\s*(?:the spell's level|the level of the spell|1\s+per\s+spell\s+level|法术(?:环阶|等级|环数)|每法术环阶\s*1)(.*)$/i;
const CLASS_AC_RE = /^(\d+)\s*(?:\+|＋|plus|加)\s*(?:PB|your Proficiency Bonus|(?:你的)?熟练加值)(.*)$/i;
const CLASS_AC_SIDE_SUFFIX_RE =
  /^\d+\s*(?:\+|＋|plus|加)\s*(?:PB|your Proficiency Bonus|你的熟练加值|熟练加值)(.*)$/i;
const HIT_DICE_SUFFIX_RE = /\s*(?:\([^()]*(?:Hit Dice|生命骰)[^()]*\)|（[^（）]*生命骰[^（）]*）)\s*$/i;
const EN_MULT_RE_SRC =
  "(?:(once|twice)\\s+|(\\d+|once|one|twice|two|three|four|five|six|seven|eight|nine|ten)\\s*(?:times|[×x*])\\s*)";
const EN_BASE_MULT_RE = new RegExp(
  `^(\\d+)\\s*(?:\\+|plus)\\s*${EN_MULT_RE_SRC}(?:your|their|(?:the\\s+)?caregiver['’]s)\\s+(?:[\\w\\s-]+?\\s+)?level\\b`,
  "i"
);
const EN_BASE_SINGLE_RE = /^(\d+)\s*(?:\+|plus)\s*(?:your|their|(?:the\s+)?caregiver['’]s)\s+(?:[\w\s-]+?\s+)?level\b/i;
const EN_ONLY_MULT_RE = new RegExp(
  `^${EN_MULT_RE_SRC}(?:your|their|(?:the\\s+)?caregiver['’]s)\\s+(?:[\\w\\s-]+?\\s+)?level\\b`,
  "i"
);
const EN_BASE_PB_RE = /^(\d+)\s*(?:\+|plus)\s*(?:PB|your Proficiency Bonus)$/i;
const EN_BASE_ABIL_LEVEL_RE = new RegExp(
  `^(\\d+)\\s*(?:\\+|plus)\\s*your\\s+(Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma)\\s+modifier\\s*(?:\\+|plus)\\s*${EN_MULT_RE_SRC}?your\\s+(?:[\\w\\s-]+?\\s+)?level(?:\\s+in\\s+this\\s+class)?\\b`,
  "i"
);
const EN_LEVEL_ABIL_RE = new RegExp(
  `^(?:equal\\s+to\\s+)?${EN_MULT_RE_SRC}?your\\s+(?:[\\w\\s-]+?\\s+)?level(?:\\s+in\\s+this\\s+class)?\\s*(?:\\+|plus)\\s*your\\s+(Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma)\\s+modifier$`,
  "i"
);

/**
 * Scale a normalized `5etools-uni` monster entity by CR, spell summon level, or class level.
 * @param {EntityRecord} entity
 * @param {MonsterScaleOptions} [settings]
 * @returns {{entity: EntityRecord, renderHooks: MonsterScaleRenderHooks}}
 */
export function scaleMonsterEntity(entity, settings = {}) {
  const {cr, spell, classLevel} = settings;
  const normCr = normalizeCrString(cr);
  if (normCr == null && (spell == null || spell === "") && (classLevel == null || classLevel === "")) {
    return {entity, renderHooks: {}};
  }
  const cloned = /** @type {EntityRecord} */ (structuredClone(entity));
  const st = /** @type {Record<string, any>} */ (cloned.stats || {});

  // 1) CR Scaling
  if (normCr != null) {
    const baseCrStr = normalizeCrString(st.cr?.cr);
    const fromRow = baseCrStr ? BY_CR.get(baseCrStr) : undefined;
    const toRow = BY_CR.get(normCr);
    if (!fromRow || !toRow || fromRow.cr === toRow.cr) return {entity: cloned, renderHooks: {}};

    const hpRatio = toRow.hpMid / Math.max(1, fromRow.hpMid);
    const dprRatio = toRow.dprMid / Math.max(1, fromRow.dprMid);
    const acDelta = toRow.ac - fromRow.ac;
    const atkDelta = toRow.atk - fromRow.atk;
    const dcDelta = toRow.dc - fromRow.dc;
    const pbDelta = toRow.pb - fromRow.pb;

    st.cr = {...(st.cr || {cr: toRow.cr}), cr: toRow.cr};
    if (Array.isArray(st.ac) && st.ac.length) {
      for (const a of st.ac) {
        if (a.t === "flat") a.ac = Math.max(10, a.ac + acDelta);
      }
    }
    if (st.hp && typeof st.hp.average === "number") {
      st.hp.average = Math.max(1, Math.round(st.hp.average * hpRatio));
      if (st.hp.formula) st.hp.formula = scaleDiceFormula(st.hp.formula, hpRatio);
    }
    if (st.saves) {
      for (const [k, v] of Object.entries(st.saves)) {
        const n = parseInt(String(v), 10);
        if (Number.isFinite(n)) st.saves[k] = `${n + pbDelta >= 0 ? "+" : ""}${n + pbDelta}`;
      }
    }
    if (st.skills) {
      for (const [k, v] of Object.entries(st.skills)) {
        if (k === "other" || k === "special") continue;
        const n = parseInt(String(v), 10);
        if (Number.isFinite(n)) st.skills[k] = `${n + pbDelta >= 0 ? "+" : ""}${n + pbDelta}`;
      }
    }
    forEachTextSide(cloned, (side, isEn) => {
      if (side.name) {
        side.name += isEn ? ` (Scaled to CR ${toRow.cr})` : `（调整为 CR ${toRow.cr}）`;
      }
    });
    return {
      entity: cloned,
      renderHooks: {
        attackDelta: atkDelta,
        dcDelta,
        scaleDamage: expr => scaleDiceFormula(expr, dprRatio),
        scaledCr: toRow.cr,
      },
    };
  }

  // 2) Spell Summon Scaling (`summonedBy.summonedBySpellLevel`)
  if (spell != null && spell !== "") {
    const lvl = Number(spell);
    if (!Number.isFinite(lvl) || lvl < 1) return {entity: cloned, renderHooks: {}};
    const baseLvl = Number(st.summonedBy?.summonedBySpellLevel || 1);
    const above = Math.max(0, lvl - baseLvl);

    if (Array.isArray(st.ac)) {
      st.ac.forEach((a, idx) => {
        if (a.t !== "special") return;
        const sp = a.special.trim();
        if (!sp) return;
        const m = SPELL_AC_RE.exec(sp);
        if (m) {
          applyResolvedAc(cloned, st.ac, idx, Number(m[1]) + lvl, m[2] || "", SPELL_AC_SIDE_SUFFIX_RE);
        }
      });
    }

    if (st.hp?.special) {
      const rawSp = String(st.hp.special).trim();
      const spNoHd = rawSp.replace(HIT_DICE_SUFFIX_RE, "").trim();

      const singleAbove =
        /^(\d+)\s*(?:\+|plus)\s*(\d+)\s*(?:for each|per)\s+spell(?:'s|\s+slot)?(?:\s+level)?\s+above\s*(\d+)(?:st|nd|rd|th)?$/i.exec(spNoHd);
      const perLevel =
        /^(\d+)\s*(?:\+|plus)\s*(\d+)\s*(?:per\s+|[×x*]\s*)(?:the\s+)?spell(?:'s|\s+slot)?(?:\s+level)?$/i.exec(spNoHd) ||
        /^(\d+)\s*(?:times\s+|[×x*]\s*)(?:the\s+)?spell(?:'s|\s+slot)?(?:\s+level)?$/i.exec(spNoHd);
      const multiFormAbove =
        /^(.+?)\s*\+\s*(\d+)\s*for each spell (?:slot )?level above\s*(\d+)(?:st|nd|rd|th)?$/i.exec(spNoHd);

      if (singleAbove) {
        const step = Number(singleAbove[2]);
        const minBase = Number(singleAbove[3]) || baseLvl;
        const v = Number(singleAbove[1]) + step * Math.max(0, lvl - minBase);
        st.hp = {average: v};
        syncScaledHpFields(cloned, null);
      } else if (perLevel) {
        const v =
          perLevel[2] != null
            ? Number(perLevel[1]) + Number(perLevel[2]) * lvl
            : Number(perLevel[1]) * lvl;
        st.hp = {average: v};
        syncScaledHpFields(cloned, null);
      } else if (multiFormAbove && /\d+\s*\(/.test(multiFormAbove[1])) {
        const step = Number(multiFormAbove[2]);
        const minBase = Number(multiFormAbove[3]) || baseLvl;
        const delta = step * Math.max(0, lvl - minBase);
        /** @type {number[]} */
        const scaledNums = [];
        const scaledEn = multiFormAbove[1].trim().replace(/(\d+)(\s*\()/g, (_, nStr, p) => {
          const val = Number(nStr) + delta;
          scaledNums.push(val);
          return `${val}${p}`;
        });
        st.hp = {average: scaledNums[0] ?? 0, special: scaledEn};
        syncScaledHpFields(cloned, (orig, isEn) => {
          if (isEn) return scaledEn;
          if (!orig) return null;
          const trimmed = orig.trim();
          const head = trimmed
            .replace(/\s*(?:[+＋]|[,，]?\s*(?:外加|加上?))\s*(?:[\d\s]+\s*(?:[×x*]\s*)?)?(?:每|高于).*$/, "")
            .trim();
          if (!head || head === trimmed || !/\d+\s*[（(]/.test(head)) return null;
          return head.replace(/(\d+)(\s*[（(])/g, (_, nStr, p) => `${Number(nStr) + delta}${p}`);
        });
      } else {
        // Fallback for zh-only or custom summon HP expressions
        const zhAbove = /^(\d+)\s*[+＋]\s*(?:每(?:个)?(?:比.+?高|高于).+?(\d+)|(\d+)\s*每比)/.exec(spNoHd);
        const zhBasePerLevel = /^(\d+)\s*(?:[+＋]|加上?)\s*(\d+)\s*[×x*]\s*(?:法术(?:位)?环阶|spell level)$/i.exec(spNoHd);
        const zhMult = /^(\d+)\s*[×x*]\s*(?:法术(?:位)?环阶|spell level)$/i.exec(spNoHd);
        if (zhBasePerLevel) {
          const v = Number(zhBasePerLevel[1]) + Number(zhBasePerLevel[2]) * lvl;
          st.hp = {average: v};
          syncScaledHpFields(cloned, null);
        } else if (zhMult) {
          const v = Number(zhMult[1]) * lvl;
          st.hp = {average: v};
          syncScaledHpFields(cloned, null);
        } else if (zhAbove) {
          const step = Number(zhAbove[2] || zhAbove[3]);
          const v = Number(zhAbove[1]) + step * above;
          st.hp = {average: v};
          syncScaledHpFields(cloned, null);
        }
      }
    }

    /** @param {number} n */
    const formatEnOrdinal = n => {
      const mod100 = Math.abs(n) % 100;
      if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
      const mod10 = Math.abs(n) % 10;
      if (mod10 === 1) return `${n}st`;
      if (mod10 === 2) return `${n}nd`;
      if (mod10 === 3) return `${n}rd`;
      return `${n}th`;
    };
    forEachTextSide(cloned, (side, isEn) => {
      if (side.name) {
        side.name += isEn ? ` (${formatEnOrdinal(lvl)}-Level Spell)` : `（${lvl} 环召唤）`;
      }
    });
    return {
      entity: cloned,
      renderHooks: {
        scaleRoll: expr => scaleVariableRollFormula(expr, {summonSpellLevel: lvl}),
        scaledSpellLevel: lvl,
      },
    };
  }

  // 3) Class Level Summon Scaling
  if (classLevel != null && classLevel !== "") {
    const cl = Number(classLevel);
    if (!Number.isFinite(cl) || cl < 1) return {entity: cloned, renderHooks: {}};
    const pb = 2 + Math.floor((Math.max(1, cl) - 1) / 4);
    st.pbNote = `+${pb}`;

    if (Array.isArray(st.ac)) {
      st.ac.forEach((a, idx) => {
        if (a.t !== "special") return;
        const sp = a.special.trim();
        if (!sp) return;
        const m = CLASS_AC_RE.exec(sp);
        if (m) {
          applyResolvedAc(cloned, st.ac, idx, Number(m[1]) + pb, m[2] || "", CLASS_AC_SIDE_SUFFIX_RE);
        }
      });
    }

    if (st.hp?.special) {
      const rawSp = String(st.hp.special).trim();
      const spNoHd = rawSp.replace(HIT_DICE_SUFFIX_RE, "").trim();

      const enBaseMult = EN_BASE_MULT_RE.exec(spNoHd);
      const enBaseSingle = EN_BASE_SINGLE_RE.exec(spNoHd);
      const enOnlyMult = EN_ONLY_MULT_RE.exec(spNoHd);
      const enBasePb = EN_BASE_PB_RE.exec(spNoHd);
      const zhBaseMult =
        /^(\d+)\s*(?:\+|＋|加上?)\s*(?:(\d+)\s*[×x*]\s*(?:你|他们|它们|其|照料者|饲主|主人)(?:的)?.+?等级|([一二两三四五六七八九十\d]+)倍(?:于)?(?:你|他们|它们|其|照料者|饲主|主人)(?:的)?.+?等级|每.+?等级\s*(\d+)|(?:你|他们|它们|其|照料者|饲主|主人)(?:的)?.+?等级\s*(?:[×x*]\s*(\d+)|的([一二两三四五六七八九十\d]+)倍)?)$/.exec(
          spNoHd
        );
      const enBaseAbilLevel = EN_BASE_ABIL_LEVEL_RE.exec(spNoHd);
      const enLevelAbil = EN_LEVEL_ABIL_RE.exec(spNoHd);

      let computedHp = null;
      /** @type {{folded: number; abil: string} | null} */
      let mixedHp = null;

      if (enBaseAbilLevel) {
        const multTok = enBaseAbilLevel[3] || enBaseAbilLevel[4];
        const mult = multTok ? parseMultiplier(multTok) : 1;
        if (mult != null) {
          mixedHp = {folded: Number(enBaseAbilLevel[1]) + mult * cl, abil: enBaseAbilLevel[2]};
        }
      } else if (enLevelAbil) {
        const multTok = enLevelAbil[1] || enLevelAbil[2];
        const mult = multTok ? parseMultiplier(multTok) : 1;
        if (mult != null) {
          mixedHp = {folded: mult * cl, abil: enLevelAbil[3]};
        }
      } else if (enBaseMult) {
        const mult = parseMultiplier(enBaseMult[2] || enBaseMult[3]);
        if (mult != null) computedHp = Number(enBaseMult[1]) + mult * cl;
      } else if (enBaseSingle) {
        computedHp = Number(enBaseSingle[1]) + cl;
      } else if (enOnlyMult) {
        const mult = parseMultiplier(enOnlyMult[1] || enOnlyMult[2]);
        if (mult != null) computedHp = mult * cl;
      } else if (enBasePb) {
        computedHp = Number(enBasePb[1]) + pb;
      } else if (zhBaseMult) {
        const rawMult = zhBaseMult[2] || zhBaseMult[3] || zhBaseMult[4] || zhBaseMult[5] || zhBaseMult[6];
        const mult = rawMult ? parseMultiplier(rawMult) : 1;
        if (mult != null) computedHp = Number(zhBaseMult[1]) + mult * cl;
      }

      if (mixedHp) {
        const enText = `${mixedHp.folded} + your ${mixedHp.abil} modifier`;
        st.hp = {average: mixedHp.folded, special: enText};
        syncScaledHpFields(cloned, (orig, isEn) => {
          if (isEn) return enText;
          const zhMod = orig && /(?:你的)?(?:力量|敏捷|体质|智力|感知|魅力)调整值/.exec(orig);
          return zhMod ? `${mixedHp.folded} + ${zhMod[0]}` : null;
        });
      } else if (computedHp != null) {
        st.hp = {average: computedHp};
        syncScaledHpFields(cloned, null);
      }
    }

    forEachTextSide(cloned, (side, isEn) => {
      if (side.name) {
        side.name += isEn ? ` (Level ${cl})` : `（${cl} 级职业伙伴）`;
      }
    });
    return {
      entity: cloned,
      renderHooks: {
        profBonus: pb,
        profDice: `1d${pb * 2}`,
        scaleRoll: expr => scaleVariableRollFormula(expr, {summonClassLevel: cl, pb}),
        scaledClassLevel: cl,
        scaledPb: pb,
      },
    };
  }

  return {entity: cloned, renderHooks: {}};
}
