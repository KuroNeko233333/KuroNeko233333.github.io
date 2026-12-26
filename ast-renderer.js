// @ts-check
// Stateless Rich-Text AST -> DOM renderer for `5etools-uni`.
// Preserves exact hardcover tome CSS classes (`.ve-rd__b`, `.ve-rd__h`, `.ve-rd__table`, `.ve-rd__b-inset`, `.render-roller`).

import {createBacklinksTrigger} from "./backlinks-trigger.js?v=b2006b253e6b";
import {mediaUrl, tryImageMirror} from "./card-media.js?v=b2006b253e6b";
import {motionOn, openImageLightbox} from "./kit/motion.js?v=b2006b253e6b";
import {btn, copyTextWithFeedback, el} from "./kit/uni-dom.js?v=b2006b253e6b";
import {bindDisclosure} from "./kit/uni-controls.js?v=b2006b253e6b";
import {icon} from "./kit/uni-icons.js?v=b2006b253e6b";
import {buildEntityHref, resolveEntityPage} from "./uni-routes.js?v=b2006b253e6b";
import {uniStore} from "./uni-store.js?v=b2006b253e6b";

/** @typedef {import("../types/uni.js").UniLang} UniLang */
/** @typedef {import("../types/uni.js").BacklinkHint} BacklinkHint */
/** @typedef {import("../types/uni.js").AstRenderOptions} AstRenderOptions */
/** @typedef {import("../types/ast.js").AstInlineNode} AstInlineNode */
/** @typedef {import("../types/ast.js").InlineAst} InlineAst */
/** @typedef {import("../types/ast.js").AstBlockNode} AstBlockNode */
/** @typedef {import("../types/ast.js").AstTableHeaderCell} AstTableHeaderCell */
/** @typedef {import("../types/ast.js").AstTableCell} AstTableCell */
/** @typedef {import("../types/ast.js").AstTableRow} AstTableRow */
/** @typedef {{node: Text, styled: boolean}} CjkTextRunItem */

const CJK_SKIP_TAGS = new Set([
  "CODE", "PRE", "KBD", "SAMP", "SCRIPT", "STYLE", "SVG", "BUTTON", "SELECT", "INPUT", "TEXTAREA",
]);
const CJK_SKIP_CLASSES = [
  "uni-chnote__badge",
  "source-badge",
  "feature-badge",
  "bk-card-tag",
  "uni-mech-badge",
  "uni-mech-chip__cat",
  "uni-mech-pill",
];
const CJK_BLOCK_TAGS = new Set([
  "P", "DIV", "SECTION", "ARTICLE", "HEADER", "FOOTER", "ASIDE", "BLOCKQUOTE",
  "UL", "OL", "LI", "TABLE", "THEAD", "TBODY", "TFOOT", "TR", "TD", "TH",
  "H1", "H2", "H3", "H4", "H5", "H6", "FIGURE", "FIGCAPTION", "DT", "DD", "HR", "BR",
]);
const CJK_STYLED_INLINE_TAGS = new Set(["A", "U"]);
const RE_HAS_CJK = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/;
const RE_CJK_END = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]$/;
const RE_CJK_START = /^[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/;
const RE_ASCII_START = /^(?:[A-Za-z0-9]|[+＋-]\d)/;
const RE_ASCII_END = /(?:[A-Za-z0-9%]|\d[+＋-])$/;
const RE_ADD_CJK_ASCII = /([\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff])([A-Za-z0-9]|[+＋-]\d)/g;
const RE_ADD_ASCII_CJK = /([A-Za-z0-9%]|\d[+＋-])([\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff])/g;
const RE_DEL_CJK_ASCII = /([\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff])[ ]+([A-Za-z0-9]|[+＋-]\d)/g;
const RE_DEL_ASCII_CJK = /([A-Za-z0-9%]|\d[+＋-])[ ]+([\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff])/g;

/**
 * @param {CjkTextRunItem[]} run
 * @param {boolean} enabled
 */
function flushCjkSpacingRun(run, enabled) {
  if (!run.length) return;
  let hasCjk = false;
  for (const item of run) {
    if (RE_HAS_CJK.test(item.node.data)) {
      hasCjk = true;
      break;
    }
  }
  if (!hasCjk) return;

  for (const item of run) {
    let d = item.node.data;
    if (enabled) {
      d = d.replace(RE_ADD_CJK_ASCII, "$1 $2").replace(RE_ADD_ASCII_CJK, "$1 $2");
    } else {
      d = d.replace(RE_DEL_CJK_ASCII, "$1$2").replace(RE_DEL_ASCII_CJK, "$1$2");
    }
    if (d !== item.node.data) item.node.data = d;
  }

  for (let i = 0; i + 1 < run.length; i++) {
    const prev = run[i];
    const next = run[i + 1];
    const pData = prev.node.data;
    const nData = next.node.data;
    if (!pData || !nData) continue;
    const pTrim = pData.replace(/[ ]+$/, "");
    const nTrim = nData.replace(/^[ ]+/, "");
    if (!pTrim || !nTrim) continue;
    const isBoundary =
      (RE_CJK_END.test(pTrim) && RE_ASCII_START.test(nTrim)) ||
      (RE_ASCII_END.test(pTrim) && RE_CJK_START.test(nTrim));
    if (!isBoundary) continue;

    if (enabled) {
      if (!pData.endsWith(" ") && !nData.startsWith(" ")) {
        if (!prev.styled) {
          prev.node.data = `${pData} `;
        } else if (!next.styled) {
          next.node.data = ` ${nData}`;
        } else {
          prev.node.data = `${pData} `;
        }
      }
    } else {
      if (pData !== pTrim) prev.node.data = pTrim;
      if (nData !== nTrim) next.node.data = nTrim;
    }
  }
}

/**
 * Normalize Pangu CJK <-> Latin/digit spacing in-place across a DOM subtree or DocumentFragment.
 * Pure `childNodes` / `Text.data` recursion (no `TreeWalker`) so headless Node DOM stubs work natively.
 * @template {Node | null | undefined} T
 * @param {T} root
 * @param {boolean} [enabled]
 * @returns {T}
 */
export function formatCjkSpacingInDom(root, enabled = true) {
  if (!root || !root.childNodes) return root;
  /** @type {CjkTextRunItem[]} */
  const run = [];
  const flush = () => {
    if (run.length) {
      flushCjkSpacingRun(run, enabled);
      run.length = 0;
    }
  };
  /**
   * @param {Node | null | undefined} node
   * @param {boolean} styled
   */
  const walk = (node, styled) => {
    if (!node) return;
    if (node.nodeType === 3) {
      const textNode = /** @type {Text} */ (node);
      if (typeof textNode.data === "string" && textNode.data.length) {
        run.push({node: textNode, styled});
      }
      return;
    }
    if (node.nodeType === 1) {
      const elNode = /** @type {HTMLElement} */ (node);
      const tag = String(elNode.tagName || "").toUpperCase();
      if (CJK_SKIP_TAGS.has(tag)) {
        flush();
        return;
      }
      if (elNode.classList && CJK_SKIP_CLASSES.some(c => elNode.classList.contains(c))) {
        flush();
        return;
      }
      if (elNode.dataset?.noAutospace != null) {
        flush();
        return;
      }
      const isBlock = CJK_BLOCK_TAGS.has(tag);
      if (isBlock) flush();
      const nextStyled =
        styled ||
        CJK_STYLED_INLINE_TAGS.has(tag) ||
        Boolean(elNode.classList && elNode.classList.contains("render-roller"));
      const kids = elNode.childNodes || [];
      for (let i = 0; i < kids.length; i++) {
        walk(kids[i], nextStyled);
      }
      if (isBlock) flush();
      return;
    }
    const kids = node.childNodes || [];
    for (let i = 0; i < kids.length; i++) {
      walk(kids[i], styled);
    }
  };
  walk(root, false);
  flush();
  return root;
}

const AST_BLOCK_TYPES = new Set([
  "p", "chnote", "hr", "group", "section", "list", "table", "inset",
  "ability-formula", "ability-generic", "ref-option", "ref-feature",
  "options", "image", "gallery", "embed", "block",
]);

/**
 * @param {InlineAst | AstBlockNode[]} arr
 * @returns {arr is AstBlockNode[]}
 */
function isAstBlockArray(arr) {
  return arr.some(n => Boolean(n && typeof n === "object" && AST_BLOCK_TYPES.has(n.t)));
}

/** @type {Record<string, {zh: string, en: string}>} */
const ABILITY_LABELS = {
  str: {zh: "力量", en: "Strength"},
  dex: {zh: "敏捷", en: "Dexterity"},
  con: {zh: "体质", en: "Constitution"},
  int: {zh: "智力", en: "Intelligence"},
  wis: {zh: "感知", en: "Wisdom"},
  cha: {zh: "魅力", en: "Charisma"},
};

/** @type {Record<string, {zh: string, en: string}>} */
const SKILL_LABELS = {
  acrobatics: {zh: "体操", en: "Acrobatics"},
  "animal handling": {zh: "驯兽", en: "Animal Handling"},
  arcana: {zh: "奥秘", en: "Arcana"},
  athletics: {zh: "运动", en: "Athletics"},
  deception: {zh: "欺瞒", en: "Deception"},
  history: {zh: "历史", en: "History"},
  insight: {zh: "洞悉", en: "Insight"},
  intimidation: {zh: "威吓", en: "Intimidation"},
  investigation: {zh: "调查", en: "Investigation"},
  medicine: {zh: "医药", en: "Medicine"},
  nature: {zh: "自然", en: "Nature"},
  perception: {zh: "察觉", en: "Perception"},
  performance: {zh: "表演", en: "Performance"},
  persuasion: {zh: "说服", en: "Persuasion"},
  religion: {zh: "宗教", en: "Religion"},
  "sleight of hand": {zh: "巧手", en: "Sleight of Hand"},
  stealth: {zh: "隐匿", en: "Stealth"},
  survival: {zh: "求生", en: "Survival"},
};

/** @type {Record<string, {zh: string, en: string}>} */
const ITEM_PROPERTY_LABELS = {
  a: {zh: "弹药", en: "Ammunition"},
  af: {zh: "弹药", en: "Ammunition"},
  bf: {zh: "扫射", en: "Burst Fire"},
  f: {zh: "灵巧", en: "Finesse"},
  h: {zh: "重型", en: "Heavy"},
  l: {zh: "轻型", en: "Light"},
  ld: {zh: "装填", en: "Loading"},
  r: {zh: "触及", en: "Reach"},
  rld: {zh: "装弹", en: "Reload"},
  s: {zh: "特殊", en: "Special"},
  t: {zh: "投掷", en: "Thrown"},
  "2h": {zh: "双手", en: "Two-Handed"},
  v: {zh: "多用", en: "Versatile"},
};

/** @type {Record<string, string>} */
const SPELL_CASTER_FILTER_MAP = {
  artificer: "artificer",
  "奇械师": "artificer",
  bard: "bard",
  "吟游诗人": "bard",
  cleric: "cleric",
  "牧师": "cleric",
  druid: "druid",
  "德鲁伊": "druid",
  paladin: "paladin",
  "圣武士": "paladin",
  ranger: "ranger",
  "游侠": "ranger",
  sorcerer: "sorcerer",
  "术士": "sorcerer",
  warlock: "warlock",
  "魔契师": "warlock",
  wizard: "wizard",
  "法师": "wizard",
};

/** @type {Record<string, string>} */
const SPELL_SCHOOL_FILTER_MAP = {
  a: "abjuration",
  abjuration: "abjuration",
  "防护": "abjuration",
  c: "conjuration",
  conjuration: "conjuration",
  "咒法": "conjuration",
  d: "divination",
  divination: "divination",
  "预言": "divination",
  e: "enchantment",
  enchantment: "enchantment",
  "惑控": "enchantment",
  v: "evocation",
  evocation: "evocation",
  "塑能": "evocation",
  i: "illusion",
  illusion: "illusion",
  "幻术": "illusion",
  n: "necromancy",
  necromancy: "necromancy",
  "死灵": "necromancy",
  t: "transmutation",
  transmutation: "transmutation",
  "变化": "transmutation",
};

/** @type {Record<string, {zh: string, en: string}>} */
const OPTFEATURE_TYPE_FILTER_LABELS = {
  EI: {zh: "魔能祈唤", en: "Eldritch Invocation"},
  MM: {zh: "超魔法", en: "Metamagic"},
  "MV:B": {zh: "战技", en: "Maneuver, Battle Master"},
  ED: {zh: "元素法门", en: "Elemental Discipline"},
};

/** @type {Record<string, string>} */
const ITEM_RARITY_FILTER_MAP = {
  common: "common",
  uncommon: "uncommon",
  rare: "rare",
  "very rare": "very-rare",
  "very-rare": "very-rare",
  legendary: "legendary",
  artifact: "artifact",
  unique: "unique",
  varies: "varies",
  unknown: "unknown",
  none: "none",
};

const THIRD_SLOT_DISPLAY_TAGS = new Set([
  "spell", "item", "creature", "monster", "class", "feat", "race", "background",
  "optfeature", "optionalfeature", "condition", "disease", "status", "action",
  "variantrule", "deity", "table", "deck", "card", "reward", "boon", "cult",
  "psionic", "vehicle", "vehupgrade", "object", "trap", "hazard", "facility",
  "language", "recipe", "homecraft", "charoption", "legroup", "creatureFluff", "itemMastery",
  "skill", "sense", "cite",
]);

/**
 * @param {string} body
 * @returns {string[]}
 */
function splitTopLevelPipes(body) {
  const parts = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (ch === "{") depth++;
    else if (ch === "}" && depth > 0) depth--;
    else if (ch === "|" && depth === 0) {
      parts.push(body.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(body.slice(start));
  return parts;
}

/**
 * @param {unknown} raw
 * @returns {string}
 */
function formatSignedBonus(raw) {
  const s = String(raw ?? "").trim();
  if (!s) return "";
  const n = Number(s.replace(/^\+/, ""));
  if (!Number.isFinite(n)) return s;
  return n >= 0 ? `+${n}` : String(n);
}

/**
 * @param {string} tag
 * @param {string[]} parts
 * @param {UniLang} lang
 * @returns {{label: string, rollFormula: string | null}}
 */
function parseRollTagDisplay(tag, parts, lang) {
  const expr = String(parts[0] || "").trim();
  const custom = parts[1] ? strip5etoolsTags(parts[1], lang).trim() : "";
  const tokens = expr.split(/\s+/).filter(Boolean);
  if (tag === "skillCheck") {
    let bonus = "";
    if (tokens.length > 1 && /^[+-]?\d+$/.test(tokens[tokens.length - 1])) {
      bonus = formatSignedBonus(tokens.pop());
    }
    const rawSkill = tokens.join(" ").replace(/_/g, " ").trim();
    const mapped = SKILL_LABELS[rawSkill.toLowerCase()];
    const skillName = mapped
      ? mapped[lang] || mapped.en
      : rawSkill && /^[a-z0-9'\s-]+$/.test(rawSkill)
      ? rawSkill.replace(/\b[a-z]/g, ch => ch.toUpperCase())
      : rawSkill;
    const label = custom || (bonus ? `${skillName} ${bonus}`.trim() : skillName);
    return {label, rollFormula: bonus ? `1d20${bonus}` : null};
  }
  if (tag === "ability") {
    const scoreRaw = tokens[tokens.length - 1];
    const score = /^[+-]?\d+$/.test(scoreRaw || "") ? Number(scoreRaw) : NaN;
    if (Number.isFinite(score)) {
      const mod = Math.floor((score - 10) / 2);
      const signed = mod >= 0 ? `+${mod}` : String(mod);
      return {label: custom || `${score} (${signed})`, rollFormula: `1d20${signed}`};
    }
    return {label: custom || expr, rollFormula: null};
  }
  if (tag === "savingThrow") {
    const bonusRaw = tokens[tokens.length - 1];
    if (/^[+-]?\d+$/.test(bonusRaw || "")) {
      const signed = formatSignedBonus(bonusRaw);
      return {label: custom || signed, rollFormula: `1d20${signed}`};
    }
    return {label: custom || expr, rollFormula: null};
  }
  return {label: custom || expr, rollFormula: null};
}

/**
 * Balanced-brace 5etools `{@tag ...}` stripper for plain-text stat/header contexts.
 * Supports arbitrary brace nesting and tag-specific display-slot conventions.
 * @param {unknown} text
 * @param {UniLang} [lang]
 * @returns {string}
 */
export function strip5etoolsTags(text, lang = "zh") {
  const s = String(text ?? "");
  if (!s.includes("{@")) return s;
  let out = "";
  let pos = 0;
  const n = s.length;
  while (pos < n) {
    const idx = s.indexOf("{@", pos);
    if (idx === -1) {
      out += s.slice(pos);
      break;
    }
    if (idx > pos) out += s.slice(pos, idx);
    let depth = 1;
    let cur = idx + 2;
    while (cur < n && depth > 0) {
      const ch = s[cur];
      if (ch === "{") depth++;
      else if (ch === "}") depth--;
      cur++;
    }
    if (depth !== 0) {
      out += s.slice(idx);
      break;
    }
    const inner = s.slice(idx + 2, cur - 1);
    let sep = inner.length;
    for (let j = 0; j < inner.length; j++) {
      if (/\s/.test(inner[j]) || inner[j] === "|") {
        sep = j;
        break;
      }
    }
    const tag = inner.slice(0, sep);
    const body = sep < inner.length ? inner.slice(sep + 1) : "";
    if (!tag) {
      out += s.slice(idx, cur);
      pos = cur;
      continue;
    }
    const parts = splitTopLevelPipes(body).map(p => p.trim());
    let rendered = "";
    if (tag === "h") rendered = lang === "en" ? "Hit: " : "命中：";
    else if (tag === "m") rendered = lang === "en" ? "Miss: " : "失手：";
    else if (tag === "hom") rendered = lang === "en" ? "Hit or Miss: " : "命中或失手：";
    else if (tag === "dc") rendered = `DC ${strip5etoolsTags(parts[0] || "", lang)}`;
    else if (tag === "hit") rendered = parts[1] ? strip5etoolsTags(parts[1], lang) : formatSignedBonus(parts[0]);
    else if (tag === "damage" || tag === "dice" || tag === "d20") rendered = strip5etoolsTags(parts[1] || parts[0] || "", lang);
    else if (tag === "scaledamage" || tag === "scaledice") rendered = strip5etoolsTags(parts[3] || parts[0] || "", lang);
    else if (tag === "chance") rendered = parts[1] ? strip5etoolsTags(parts[1], lang) : parts[0] ? `${parts[0]}%` : "";
    else if (tag === "recharge") {
      const min = Number(parts[0] || 6);
      rendered = !Number.isFinite(min) || min >= 6 ? (lang === "en" ? "(Recharge 6)" : "（充能 6）") : lang === "en" ? `(Recharge ${min}–6)` : `（充能 ${min}–6）`;
    } else if (tag === "hitYourSpellAttack") {
      rendered = strip5etoolsTags(parts[0] || "", lang) || (lang === "en" ? "your spell attack modifier" : "你的法术攻击加值");
    } else if (tag === "dcYourSpellSave") {
      rendered = strip5etoolsTags(parts[0] || "", lang) || (lang === "en" ? "your spell save DC" : "你的法术豁免 DC");
    } else if (tag === "classFeature" || tag === "subclass") {
      rendered = strip5etoolsTags(parts[4] || parts[0] || "", lang);
    } else if (tag === "subclassFeature") {
      rendered = strip5etoolsTags(parts[6] || parts[0] || "", lang);
    } else if (tag === "itemProperty") {
      const code = (parts[0] || "").toLowerCase();
      rendered = strip5etoolsTags(parts[2] || "", lang) || ITEM_PROPERTY_LABELS[code]?.[lang] || parts[0] || "";
    } else if (tag === "skillCheck" || tag === "ability" || tag === "savingThrow") {
      rendered = parseRollTagDisplay(tag, parts, lang).label;
    } else if (THIRD_SLOT_DISPLAY_TAGS.has(tag)) {
      rendered = strip5etoolsTags(parts[2] || parts[0] || "", lang);
    } else {
      rendered = strip5etoolsTags(parts[0] || "", lang);
    }
    out += rendered;
    pos = cur;
  }
  return out;
}

/**
 * @param {unknown} rawPage
 * @param {unknown} rawFilters
 * @param {UniLang} [lang]
 * @returns {string}
 */
function buildFilterHref(rawPage, rawFilters, lang = "zh") {
  const page = String(rawPage || "items").replace(/\.html$/, "").toLowerCase();
  const u = new URL(page + ".html", document.baseURI);
  if (!Array.isArray(rawFilters) || !rawFilters.length) return u.href;
  /** @type {Array<Record<string, unknown>>} */
  const rules = [];
  /** @type {string[]} */
  const rarities = [];
  for (const clause of rawFilters) {
    const str = String(clause || "").trim();
    const eq = str.indexOf("=");
    if (eq <= 0) continue;
    const key = str.slice(0, eq).trim().toLowerCase();
    const rawVal = str.slice(eq + 1).trim();
    if (!rawVal) continue;
    const vals = rawVal.split(";").map(v => v.trim()).filter(Boolean);
    if (page === "spells") {
      if (key === "level") {
        for (const v of vals) {
          const exclude = v.startsWith("!");
          const clean = (exclude ? v.slice(1) : v).trim();
          if (/^[0-9]$/.test(clean)) {
            rules.push(exclude ? {key: "level", value: clean, exclude: true} : {key: "level", value: clean, quick: true});
          }
        }
      } else if (key === "class" || key === "classes") {
        for (const v of vals) {
          const exclude = v.startsWith("!");
          const clean = (exclude ? v.slice(1) : v).trim().toLowerCase();
          const mapped = clean.startsWith("class:") ? clean : SPELL_CASTER_FILTER_MAP[clean];
          if (mapped) {
            rules.push(exclude ? {key: "caster", value: mapped, exclude: true} : {key: "caster", value: mapped, quick: true});
          }
        }
      } else if (key === "school") {
        for (const v of vals) {
          const exclude = v.startsWith("!");
          const clean = (exclude ? v.slice(1) : v).trim().toLowerCase();
          const mapped = SPELL_SCHOOL_FILTER_MAP[clean];
          if (mapped) {
            rules.push(exclude ? {key: "school", value: mapped, exclude: true} : {key: "school", value: mapped, quick: true});
          }
        }
      }
    } else if (page === "optionalfeatures") {
      if (key === "feature type" || key === "type") {
        for (const v of vals) {
          const exclude = v.startsWith("!");
          const clean = (exclude ? v.slice(1) : v).trim();
          if (!clean) continue;
          const up = clean.toUpperCase();
          const mapped = OPTFEATURE_TYPE_FILTER_LABELS[up]?.[lang] || up;
          rules.push(exclude ? {key: "ft", value: mapped, exclude: true} : {key: "ft", value: mapped, quick: true});
        }
      }
    } else if (page === "items") {
      if (key === "rarity") {
        for (const v of vals) {
          const clean = v.replace(/^!/, "").trim().toLowerCase();
          const mapped = ITEM_RARITY_FILTER_MAP[clean];
          if (!v.startsWith("!") && mapped) rarities.push(mapped);
        }
      }
    }
  }
  if (rules.length || rarities.length) {
    /** @type {{rules: Array<Record<string, unknown>>, rarity?: string[]}} */
    const state = {rules};
    if (rarities.length) state.rarity = rarities;
    u.searchParams.set("filters", JSON.stringify(state));
  }
  return u.href;
}

/** @type {Record<string, string>} */
const ATK_LABELS_ZH = {
  mw: "近战武器攻击：",
  rw: "远程武器攻击：",
  "mw,rw": "近战或远程武器攻击：",
  ms: "近战法术攻击：",
  rs: "远程法术攻击：",
  "ms,rs": "近战或远程法术攻击：",
  m: "近战攻击检定：",
  r: "远程攻击检定：",
  "m,r": "近战或远程攻击检定：",
  g: "魔法攻击检定：",
};

/** @type {Record<string, string>} */
const ATK_LABELS_EN = {
  mw: "Melee Weapon Attack: ",
  rw: "Ranged Weapon Attack: ",
  "mw,rw": "Melee or Ranged Weapon Attack: ",
  ms: "Melee Spell Attack: ",
  rs: "Ranged Spell Attack: ",
  "ms,rs": "Melee or Ranged Spell Attack: ",
  m: "Melee Attack Roll: ",
  r: "Ranged Attack Roll: ",
  "m,r": "Melee or Ranged Attack Roll: ",
  g: "Magical Attack Roll: ",
};

/**
 * @param {string | undefined} domain
 * @param {string | undefined} kind
 * @param {string | null | undefined} targetId
 * @param {AstRenderOptions} [opts]
 * @returns {string}
 */
export function refHref(domain, kind, targetId, opts = {}) {
  return buildEntityHref({
    domain,
    kind,
    tag: kind,
    id: targetId,
    baseUrl: typeof document !== "undefined" ? document.baseURI : undefined,
  });
}

/**
 * @param {string} displayText
 * @param {string} formula
 * @param {{entry?: Record<string, unknown>, profBonus?: number, profDice?: string, rawBonus?: number | null}} [opts]
 * @returns {HTMLSpanElement}
 */
export function makeRoller(displayText, formula, opts = {}) {
  const span = el("span", "render-roller", displayText);
  span.dataset.roll = formula;
  span.dataset.rollEntry = JSON.stringify(opts.entry || {});
  span.tabIndex = 0;
  span.setAttribute("role", "button");
  if (opts.profBonus && opts.profDice && opts.rawBonus != null) {
    const base = opts.rawBonus - opts.profBonus;
    const sign = base >= 0 ? `+${base}` : `${base}`;
    const bonusSpan = el("span", "ve-rd__roller--roll-prof-bonus", displayText);
    const diceText = `${opts.profDice}${base === 0 ? "" : sign}`;
    const diceSpan = el("span", "ve-rd__roller--roll-prof-dice", diceText);
    diceSpan.hidden = true;
    span.textContent = "";
    span.append(bonusSpan, diceSpan);
    span.dataset.bonusRoll = formula;
    span.dataset.profRoll = `1d20+${opts.profDice}${base === 0 ? "" : sign}`;
  }
  return span;
}

/**
 * @param {InlineAst | string | null | undefined} spans
 * @param {AstRenderOptions} [opts]
 * @returns {DocumentFragment}
 */
export function renderInline(spans, opts = {}) {
  const frag = document.createDocumentFragment();
  if (!Array.isArray(spans)) {
    if (spans != null) frag.append(String(spans));
    return frag;
  }
  const lang = opts.lang || "zh";

  for (const s of spans) {
    if (typeof s === "string") {
      frag.append(s);
      continue;
    }
    if (!s || typeof s !== "object") continue;

    switch (s.t) {
      case "b":
      case "i":
      case "u":
      case "s":
      case "code":
      case "sup":
      case "sub": {
        const tag = el(s.t);
        if (s.title) tag.title = s.title;
        tag.append(renderInline(s.c, opts));
        frag.append(tag);
        break;
      }
      case "span": {
        const sp = el("span", "uni-clause-span");
        if (s.id) sp.dataset.spanId = s.id;
        sp.append(renderInline(s.c, opts));
        frag.append(sp);
        break;
      }
      case "note": {
        const small = el("small", "ve-muted");
        small.append(renderInline(s.c, opts));
        frag.append(small);
        break;
      }
      case "chnote": {
        const wrap = el("span", "uni-chnote");
        wrap.append(el("span", "uni-chnote__badge", lang === "en" ? "CHM Note" : "不全书译注"));
        const body = el("span", "uni-chnote__body");
        body.append(renderInline(s.c, opts));
        wrap.append(body);
        frag.append(wrap);
        break;
      }
      case "tip": {
        const tip = el("span", "ve-underline");
        if (s.title) tip.title = s.title;
        tip.append(renderInline(s.c, opts));
        frag.append(tip);
        break;
      }
      case "color": {
        const col = el("span");
        if (s.color && /^[#a-z0-9(),.\s%-]+$/i.test(s.color)) col.style.color = s.color;
        col.append(renderInline(s.c, opts));
        frag.append(col);
        break;
      }
      case "hit-prefix":
        frag.append(el("i", "", lang === "en" ? "Hit: " : "命中："));
        break;
      case "miss-prefix":
        frag.append(el("i", "", lang === "en" ? "Miss: " : "失手："));
        break;
      case "hit-or-miss-prefix":
        frag.append(el("i", "", lang === "en" ? "Hit or Miss: " : "命中或失手："));
        break;
      case "atk": {
        const key = (s.codes || []).join(",");
        const txt = (lang === "en" ? ATK_LABELS_EN[key] : ATK_LABELS_ZH[key]) || `${key}: `;
        frag.append(el("i", "", txt));
        break;
      }
      case "act-save": {
        const ab = ABILITY_LABELS[s.ability]?.[lang] || s.ability || "";
        frag.append(el("i", "", lang === "en" ? `${ab} Saving Throw: ` : `${ab}豁免检定：`));
        break;
      }
      case "act-save-fail":
        frag.append(el("i", "", lang === "en" ? "Failure: " : "失败："));
        break;
      case "act-save-fail-by":
        frag.append(el("i", "", lang === "en" ? `Failure by ${s.amount} or More: ` : `失败差值达 ${s.amount} 或更多：`));
        break;
      case "act-save-success":
        frag.append(el("i", "", lang === "en" ? "Success: " : "成功："));
        break;
      case "act-save-either":
        frag.append(el("i", "", lang === "en" ? "Failure or Success: " : "失败或成功："));
        break;
      case "act-trigger":
        frag.append(el("i", "", lang === "en" ? "Trigger: " : "触发："));
        break;
      case "act-response":
        frag.append(el("i", "", lang === "en" ? "Response: " : "响应："));
        break;
      case "roll": {
        const origFormula = String(s.formula || "").trim();
        let formula = origFormula;
        let didScale = false;
        if (opts.scaleRoll && (s.kind === "damage" || s.kind === "dice")) {
          const next = opts.scaleRoll(formula);
          if (typeof next === "string" && next !== formula) {
            formula = next;
            didScale = true;
          }
        } else if (opts.scaleDamage && s.kind === "damage") {
          formula = opts.scaleDamage(formula);
          didScale = true;
        }
        const label = didScale ? formula : s.label || formula;
        const rollExpr = s.kind === "d20" ? `1d20${formula.startsWith("-") || formula.startsWith("+") ? formula : "+" + formula}` : formula;
        frag.append(makeRoller(label, rollExpr));
        break;
      }
      case "hit": {
        const raw = typeof s.bonus === "number" ? s.bonus + (opts.attackDelta || 0) : s.bonus;
        const sign = typeof raw === "number" && raw >= 0 ? `+${raw}` : String(raw);
        const label = opts.attackDelta ? sign : s.label || sign;
        frag.append(
          makeRoller(label, `1d20${sign}`, {
            profBonus: opts.profBonus,
            profDice: opts.profDice,
            rawBonus: typeof raw === "number" ? raw : null,
          })
        );
        break;
      }
      case "dc": {
        const val = typeof s.value === "number" ? s.value + (opts.dcDelta || 0) : s.value;
        if (opts.profBonus && opts.profDice && typeof val === "number") {
          const base = val - opts.profBonus;
          const sign = base > 0 ? `+${base}` : base < 0 ? `${base}` : "";
          const diceExpr = `${opts.profDice}${sign}`;
          const wrap = el("span", "");
          const bTxt = el("b", "ve-rd__dc--rollable-text", `DC ${val}`);
          const dTxt = el("span", "ve-rd__dc--rollable-dice");
          dTxt.hidden = true;
          dTxt.append("DC ", makeRoller(diceExpr, diceExpr));
          wrap.append(bTxt, dTxt);
          frag.append(wrap);
        } else {
          frag.append(el("b", "", `DC ${val}`));
        }
        break;
      }
      case "recharge": {
        const min = s.min || 6;
        const txt = min >= 6 ? (lang === "en" ? "(Recharge 6)" : "（充能 6）") : lang === "en" ? `(Recharge ${min}–6)` : `（充能 ${min}–6）`;
        frag.append(" ", makeRoller(txt, "1d6"));
        break;
      }
      case "chance": {
        frag.append(makeRoller(s.label || `${s.pct}%`, "1d100"));
        break;
      }
      case "vocab": {
        const prefix = s.vocab === "skills" ? "skill" : "sense";
        const targetId = s.id ? `${prefix}:xphb:${s.id}` : null;
        if (targetId) {
          const a = el("a", "", s.label || s.id);
          a.href = refHref("variant-rules", prefix, targetId, opts);
          a.dataset.entityId = targetId;
          a.dataset.hoverPage = "variantrules";
          frag.append(a);
        } else {
          frag.append(s.label || "");
        }
        break;
      }
      case "ref": {
        const label = s.label || s.rawRef || "";
        if (s.targetId) {
          const a = el("a", "", label);
          a.href = refHref(s.domain, s.kind, s.targetId, opts);
          a.dataset.entityId = s.targetId;
          a.dataset.hoverPage = resolveEntityPage({domain: s.domain, kind: s.kind, id: s.targetId});
          frag.append(a);
        } else {
          frag.append(el("span", "ve-muted", label));
        }
        break;
      }
      case "link": {
        const href = String(s.href || "").trim();
        const a = el("a", "", s.label || href);
        if (/^https?:\/\//i.test(href)) {
          a.href = href;
          a.target = "_blank";
          a.rel = "noopener noreferrer";
        } else if (/^[a-z0-9_-]+\.html(?:[?#][^\s"<>]*)?$/i.test(href)) {
          a.href = new URL(href, document.baseURI).href;
        } else {
          a.textContent = s.label || href || "";
        }
        frag.append(a);
        break;
      }
      case "filter": {
        const page = String(s.page || "items").replace(/\.html$/, "");
        const a = el("a", "", s.label || page);
        a.href = buildFilterHref(page, s.filters, lang);
        frag.append(a);
        break;
      }
      case "tag": {
        if (s.tag === "area" && Array.isArray(s.args) && s.args[1] && (typeof opts.resolveAreaHref === "function" || opts.bookId != null)) {
          const a = el("a", "", s.label || s.args[0] || "");
          a.href =
            typeof opts.resolveAreaHref === "function"
              ? opts.resolveAreaHref(s.args[1])
              : `#${opts.bookSlug || opts.bookId},${opts.chapterIndex ?? 0},${encodeURIComponent(s.args[1]).toLowerCase()}`;
          frag.append(a);
        } else if (s.tag === "hitYourSpellAttack") {
          frag.append(s.label || (lang === "en" ? "your spell attack modifier" : "你的法术攻击加值"));
        } else if (s.tag === "dcYourSpellSave") {
          frag.append(s.label || (lang === "en" ? "your spell save DC" : "你的法术豁免 DC"));
        } else if (s.tag === "itemProperty") {
          const code = String(s.args?.[0] || "").toLowerCase();
          const disp = s.args?.[2]
            ? strip5etoolsTags(s.args[2], lang)
            : ITEM_PROPERTY_LABELS[code]?.[lang] || s.label || code;
          frag.append(disp);
        } else if (s.tag === "skillCheck" || s.tag === "ability" || s.tag === "savingThrow") {
          const parsed = parseRollTagDisplay(s.tag, Array.isArray(s.args) ? s.args : [s.label || ""], lang);
          const lbl = parsed.label || s.label || "";
          if (parsed.rollFormula && lbl) frag.append(makeRoller(lbl, parsed.rollFormula));
          else frag.append(lbl);
        } else if (Array.isArray(s.c) && s.c.length) {
          frag.append(renderInline(s.c, opts));
        } else {
          frag.append(s.label || "");
        }
        break;
      }
      case "quickref":
      case "5etools":
        if (s.label) frag.append(String(s.label));
        break;
      default: {
        /** @type {{label?: string; c?: InlineAst}} */
        const fallback = s;
        if (fallback.label) frag.append(String(fallback.label));
        else if (fallback.c) frag.append(renderInline(fallback.c, opts));
        break;
      }
    }
  }
  return frag;
}

/**
 * @param {HTMLElement} spanEl
 * @param {UniLang} lang
 */
function splitBilingualHeading(spanEl, lang) {
  if (lang !== "zh") return;
  for (const n of [...spanEl.childNodes]) {
    if (n.nodeType === Node.TEXT_NODE) {
      const txt = /** @type {Text} */ (n);
      const m = txt.data.match(/\s+[A-Za-z][A-Za-z0-9\s'’(),/-]*$/);
      if (!m || m.index == null) continue;
      const en = el("i", "bk-opt-en bk-doc-en en");
      en.append(txt.splitText(m.index));
      spanEl.append(en);
    }
  }
}

/**
 * Build a hover/focus-visible linear link-copy icon button.
 * @param {string} label
 * @param {Record<string, string | undefined>} dataset
 * @param {{cls?: string; size?: number}} [opts]
 * @returns {HTMLButtonElement}
 */
export function makeLinkCopyBtn(label, dataset, {cls = "", size = 13} = {}) {
  return btn(label, null, {
    cls: cls ? `bk-h-action ${cls}` : "bk-h-action",
    icon: icon("link", {size}),
    dataset,
  });
}

/**
 * Copy a shareable link with consistent bilingual icon and tooltip feedback.
 * @param {HTMLElement} buttonEl
 * @param {string} urlStr
 * @param {UniLang} [lang]
 * @param {number} [iconSize]
 */
export function copyHeadingLink(buttonEl, urlStr, lang = "zh", iconSize = 13) {
  const idleLabel = buttonEl.getAttribute("aria-label") || (lang === "en" ? "Copy link" : "复制链接");
  return copyTextWithFeedback(buttonEl, urlStr, {
    copiedLabel: lang === "en" ? "Link copied" : "已复制链接",
    idleLabel,
    copiedIcon: icon("check", {size: iconSize}),
    restoreIcon: icon("link", {size: iconSize}),
    fallbackPrompt: idleLabel,
  });
}

/** @type {Record<string, [string, string]>} */
const HEADING_COPY_LABELS = {
  chapter: ["复制章节链接", "Copy chapter link"],
  section: ["复制小节链接", "Copy section link"],
  feature: ["复制特性链接", "Copy feature link"],
  table: ["复制表格链接", "Copy table link"],
  list: ["复制列表链接", "Copy list link"],
};

/**
 * @param {"chapter" | "section" | "feature" | "table" | "list"} kind
 * @param {UniLang} lang
 */
function copyKindLabel(kind, lang) {
  const pair = HEADING_COPY_LABELS[kind] || HEADING_COPY_LABELS.section;
  return lang === "en" ? pair[1] : pair[0];
}

/**
 * Resolve an optional heading backlinks trigger for an AST block (inlined class feature or book section).
 * @param {{inlinedEntityId?: string; anchor?: string}} block
 * @param {AstRenderOptions} opts
 * @param {UniLang} lang
 * @param {string} [cls]
 */
function makeBlockBacklink(block, opts, lang, cls) {
  if (opts.copyFeatureLinks && block.inlinedEntityId) {
    const id = String(block.inlinedEntityId);
    return createBacklinksTrigger(id, opts.resolveFeatureBacklink?.(id), {variant: "heading", cls, lang, kind: "feature"});
  }
  const sec = opts.bookMode && block.anchor ? opts.resolveSectionBacklink?.(block.anchor) : null;
  return sec ? createBacklinksTrigger(sec.targetId, sec.hint, {variant: "heading", cls, lang, kind: "section"}) : null;
}

/**
 * Append the right-aligned heading action group (hover link-copy button, optional backlinks link,
 * and optional page number) inside book/adventure/quickref reader headings.
 * @param {HTMLElement} headingEl
 * @param {string} anchor
 * @param {{lang?: UniLang; page?: number | null; chapter?: boolean; kind?: "chapter" | "section" | "table" | "list"; backlink?: {targetId: string; hint: BacklinkHint} | null}} [options]
 */
export function appendBookHeadingTools(headingEl, anchor, {lang = "zh", page = null, chapter = false, kind = "section", backlink = null} = {}) {
  const effectiveKind = chapter ? "chapter" : kind;
  const tools = el("span", "bk-h-tools", [makeLinkCopyBtn(copyKindLabel(effectiveKind, lang), {copyAnchor: anchor})]);
  const bl = backlink ? createBacklinksTrigger(backlink.targetId, backlink.hint, {variant: "heading", lang, kind: effectiveKind}) : null;
  if (bl) tools.append(bl);
  if (page != null) tools.append(el("span", "ve-rd__title-link", `p${page}`));
  headingEl.append(tools);
}

/**
 * Mark a heading or run-in paragraph with `data-heading` and attach a section-link copy button when enabled outside previews.
 * @param {HTMLElement} host
 * @param {string | undefined} anchor
 * @param {AstRenderOptions} opts
 * @param {{runIn?: boolean}} [extra]
 */
export function attachSectionAnchor(host, anchor, opts, {runIn = false} = {}) {
  if (!anchor) return;
  host.dataset.heading = anchor;
  if (!((opts.bookMode || opts.copySectionLinks) && !opts.preview)) return;
  if (runIn) host.classList.add("uni-runin-anchor");
  host.append(
    makeLinkCopyBtn(copyKindLabel("section", opts.lang || "zh"), {copyAnchor: anchor}, runIn ? {cls: "bk-h-action--runin"} : undefined)
  );
}

/** @type {WeakMap<HTMLElement, ReturnType<typeof setTimeout>>} */
const flashTimers = new WeakMap();

/**
 * Scroll a target anchor block/heading into view and apply a brief gold focus flash when motion is enabled.
 * @param {HTMLElement | null | undefined} targetEl
 * @param {{block?: ScrollLogicalPosition}} [options]
 */
export function scrollAndFlashTarget(targetEl, {block = "center"} = {}) {
  if (!targetEl) return;
  const hRaw = targetEl.querySelector?.(".ve-rd__h");
  const h = hRaw instanceof HTMLElement ? hRaw : targetEl;
  h.scrollIntoView({block});
  if (motionOn()) {
    const prev = flashTimers.get(h);
    if (prev) clearTimeout(prev);
    h.classList.remove("class-focus");
    void h.offsetWidth;
    h.classList.add("class-focus");
    flashTimers.set(
      h,
      setTimeout(() => {
        h.classList.remove("class-focus");
        flashTimers.delete(h);
      }, 800)
    );
  }
}

/**
 * @param {AstBlockNode | string | null | undefined} block
 * @param {AstRenderOptions} [opts]
 * @param {number} [depth]
 * @returns {HTMLElement | null}
 */
export function renderAstBlock(block, opts = {}, depth = 0) {
  if (!block || typeof block !== "object") return null;
  const lang = opts.lang || "zh";
  const copyAnchors = Boolean((opts.bookMode || opts.copySectionLinks) && !opts.preview);

  switch (block.t) {
    case "p": {
      const p = el("p");
      const firstInline = Array.isArray(block.c) && block.c.length === 1 ? block.c[0] : null;
      if (firstInline && typeof firstInline === "object" && firstInline.t === "chnote") {
        p.className = "uni-chnote-block";
      }
      p.append(renderInline(block.c, opts));
      return p;
    }
    case "chnote": {
      const p = el("p", "uni-chnote-block");
      p.append(renderInline([block], opts));
      return p;
    }
    case "hr":
      return el("hr", "ve-divider");
    case "group": {
      const div = el("div", "ve-rd__b");
      div.append(renderAstBlocks(block.c, opts, depth));
      return div;
    }
    case "section": {
      const sec = el("div", "ve-rd__b");
      if (block.inlinedEntityId) sec.dataset.inlinedEntityId = String(block.inlinedEntityId);
      const nameText = block.name ? renderInline(block.name, opts) : null;
      const plainHeading = nameText ? nameText.textContent.trim() : "";

      if (opts.isSpell && /^(?:升环施法|At Higher Levels|Using a Higher-Level Spell Slot|Cantrip Upgrade)/i.test(plainHeading)) {
        sec.classList.add("l5-upcast");
      }

      const childBlocks = block.c || [];
      const firstChild = childBlocks[0];
      // Inline run-in heading for explicit `runIn`, compact cards (`!bookMode`), or deep `depth >= 3` book entries whose first child is a paragraph
      const inlineRunIn =
        (Boolean(block.runIn) || (!opts.bookMode ? depth >= 0 : depth >= 3)) &&
        plainHeading &&
        firstChild?.t === "p" &&
        block.kind !== "section";

      if (inlineRunIn && firstChild?.t === "p") {
        const firstP = el("p");
        if (block.anchor) firstP.dataset.heading = block.anchor;
        const titleWrap = el("span", "ve-rd__h");
        const inner = el("span", "entry-title-inner");
        inner.append(renderInline(block.name, opts));
        if (!/[.。:：!！?？]$/.test(plainHeading)) {
          inner.append(lang === "en" ? ". " : "。");
        } else if (lang === "en") {
          inner.append(" ");
        }
        splitBilingualHeading(inner, lang);
        titleWrap.append(inner);
        firstP.append(titleWrap, renderInline(firstChild.c, opts));
        if (!opts.preview) {
          const runinCopy =
            opts.copyFeatureLinks && block.inlinedEntityId
              ? {kind: /** @type {const} */ ("feature"), dataset: {copyFeat: String(block.inlinedEntityId)}}
              : copyAnchors && block.anchor
              ? {kind: /** @type {const} */ ("section"), dataset: {copyAnchor: block.anchor}}
              : null;
          const runinBl = makeBlockBacklink(block, opts, lang, "bk-h-action--runin");
          if (runinCopy) {
            const copyBtn = makeLinkCopyBtn(copyKindLabel(runinCopy.kind, lang), runinCopy.dataset, {cls: "bk-h-action--runin"});
            firstP.classList.add("uni-runin-anchor");
            if (runinBl) {
              firstP.classList.add("uni-runin-anchor--pair");
              firstP.append(el("span", "bk-h-tools bk-h-tools--runin", [copyBtn, runinBl]));
            } else {
              firstP.append(copyBtn);
            }
          }
        }
        sec.append(firstP);
        if (childBlocks.length > 1) {
          sec.append(renderAstBlocks(childBlocks.slice(1), opts, depth + 1));
        }
        return sec;
      }

      if (plainHeading) {
        const hTag = opts.bookMode ? (depth === 0 ? "h2" : depth === 1 ? "h3" : "h4") : "h3";
        const hCls = `ve-rd__h ve-rd__h--${Math.min(2, depth)}`;
        const h = el(hTag, hCls);
        const inner = el("span", "entry-title-inner");
        if (nameText) inner.append(nameText);
        splitBilingualHeading(inner, lang);
        h.append(inner);

        if (block.anchor) h.dataset.heading = block.anchor;
        else if (opts.bookMode) h.dataset.heading = plainHeading;

        if (opts.bookMode) {
          const pageNum = block.page != null && depth <= 1 ? block.page : null;
          if (opts.preview) {
            if (pageNum != null) h.append(el("span", "ve-rd__title-link", `p${pageNum}`));
          } else {
            const secAnchor = h.dataset.heading || plainHeading;
            appendBookHeadingTools(h, secAnchor, {
              lang,
              page: pageNum,
              backlink: opts.resolveSectionBacklink?.(secAnchor) || null,
            });
          }
        } else if (!opts.preview) {
          if (opts.copyFeatureLinks && block.inlinedEntityId) {
            h.append(makeLinkCopyBtn(copyKindLabel("feature", lang), {copyFeat: String(block.inlinedEntityId)}));
            const featBl = makeBlockBacklink(block, opts, lang);
            if (featBl) h.append(featBl);
          } else if (copyAnchors && block.anchor) {
            h.append(makeLinkCopyBtn(copyKindLabel("section", lang), {copyAnchor: block.anchor}));
          }
          const toggle = el("span", "ve-rd__h-toggle");
          toggle.append(icon("chevron", {size: 12, cls: "uni-icon uni-chevron"}));
          bindDisclosure(toggle, () => /** @type {HTMLElement[]} */ ([...sec.children]).filter(ch => !ch.contains(toggle)), {
            open: true,
            labels: lang === "en" ? {open: "Collapse section", closed: "Expand section"} : {open: "收起段落", closed: "展开段落"},
          });
          toggle.addEventListener("click", ev => ev.stopPropagation());
          h.append(toggle);
        }
        sec.append(h);
      }

      sec.append(renderAstBlocks(childBlocks, opts, depth + 1));
      return sec;
    }

    case "list": {
      const styleStr = String(block.style || "");
      const startNum = block.start != null ? Number(block.start) : null;
      const isOrdered = Boolean(block.ordered || styleStr.includes("decimal") || (Number.isInteger(startNum) && startNum !== 1));
      const clsParts = ["ve-rd__list"];
      if (styleStr.includes("hang-notitle")) clsParts.push("ve-rd__list-hang-notitle");
      else if (/\blist-hang\b/.test(styleStr)) clsParts.push("ve-rd__list-hang");
      if (styleStr.includes("no-bullets")) clsParts.push("ve-rd__list-no-bullets");
      const cols = Number(block.columns);
      if (Number.isInteger(cols) && cols >= 2 && cols <= 6) clsParts.push(`ve-rd__list-cols-${cols}`);
      const ul = el(isOrdered ? "ol" : "ul", clsParts.join(" "));
      if (isOrdered && typeof startNum === "number" && Number.isInteger(startNum) && startNum !== 1) {
        /** @type {HTMLOListElement} */ (ul).start = startNum;
      }
      /** @type {HTMLLIElement | null} */
      let lastLi = null;
      for (const item of block.items || []) {
        if (!item || typeof item !== "object") continue;
        if (item.t === "list") {
          const subList = renderAstBlock(item, opts, depth + 1);
          if (!subList) continue;
          if (lastLi) {
            lastLi.append(subList);
          } else {
            const holder = el("li", "ve-rd__li ve-rd__li--sublist");
            holder.append(subList);
            ul.append(holder);
          }
          continue;
        }
        const liCls =
          "ve-rd__li" +
          (item.kind === "itemSub" ? " ve-rd__li--sub" : "") +
          (item.kind === "itemSpell" ? " ve-rd__li--spell" : "");
        const li = el("li", liCls);
        if (item.anchor) li.dataset.heading = item.anchor;
        const kids = item.c || [];
        const firstKid = kids[0];
        if (item.name) {
          const nm = el("span", "ve-rd__list-item-name entry-title-inner");
          nm.append(renderInline(item.name, opts));
          const txt = nm.textContent.trim();
          if (txt && !/[.。:：!！?？]$/.test(txt)) nm.append(lang === "en" ? ". " : "：");
          else if (lang === "en" || /:$/.test(txt)) nm.append(" ");
          splitBilingualHeading(nm, lang);
          if (kids.length === 1 && firstKid?.t === "p") {
            li.append(nm, renderInline(firstKid.c, opts));
          } else if (kids.length > 1 && firstKid?.t === "p") {
            const firstP = el("p");
            firstP.append(nm, renderInline(firstKid.c, opts));
            li.append(firstP, renderAstBlocks(kids.slice(1), opts, depth + 1));
          } else {
            li.append(nm, renderAstBlocks(kids, opts, depth + 1));
          }
        } else if (kids.length === 1 && firstKid?.t === "p") {
          li.append(renderInline(firstKid.c, opts));
        } else {
          li.append(renderAstBlocks(kids, opts, depth + 1));
        }
        ul.append(li);
        lastLi = li;
      }
      if (Array.isArray(block.name) && block.name.length) {
        const wrap = el("div", "ve-rd__list-wrap");
        if (block.anchor) wrap.dataset.heading = block.anchor;
        const withCopy = Boolean(copyAnchors && block.anchor);
        const titleEl = el("div", withCopy ? "ve-rd__list-name uni-h-row" : "ve-rd__list-name entry-title-inner");
        const nameHost = withCopy ? el("span", "entry-title-inner") : titleEl;
        nameHost.append(renderInline(block.name, opts));
        splitBilingualHeading(nameHost, lang);
        if (withCopy && block.anchor) {
          titleEl.append(nameHost);
          appendBookHeadingTools(titleEl, block.anchor, {
            lang,
            kind: "list",
            backlink: opts.bookMode ? opts.resolveSectionBacklink?.(block.anchor) || null : null,
          });
        }
        wrap.append(titleEl, ul);
        return wrap;
      }
      if (block.anchor) ul.dataset.heading = block.anchor;
      return ul;
    }

    case "table": {
      const tbl = el("table", "ve-rd__table");
      if (block.spanId) tbl.dataset.spanId = block.spanId;
      if (block.anchor) tbl.dataset.heading = block.anchor;
      if (block.caption) {
        const cap = document.createElement("caption");
        if (copyAnchors && block.anchor) {
          const row = el("span", "uni-h-row");
          const inner = el("span", "entry-title-inner");
          inner.append(renderInline(block.caption, opts));
          row.append(inner);
          appendBookHeadingTools(row, block.anchor, {
            lang,
            kind: "table",
            backlink: opts.bookMode ? opts.resolveSectionBacklink?.(block.anchor) || null : null,
          });
          cap.append(row);
        } else {
          cap.append(renderInline(block.caption, opts));
        }
        tbl.append(cap);
      }
      const styles = block.colStyles || [];
      const headerRows =
        Array.isArray(block.headerRows) && block.headerRows.length
          ? block.headerRows
          : block.headers?.length
          ? [block.headers]
          : [];
      if (headerRows.length) {
        const thead = tbl.createTHead();
        for (const hRow of headerRows) {
          const tr = thead.insertRow();
          let ci = 0;
          for (const hdr of hRow || []) {
            const th = el("th");
            const cellHdr = hdr && typeof hdr === "object" && !Array.isArray(hdr) && hdr.t === "th" ? hdr : null;
            const span = cellHdr && Number.isInteger(Number(cellHdr.width)) && Number(cellHdr.width) > 1 ? Number(cellHdr.width) : 1;
            if (span > 1) th.colSpan = span;
            const cellStyle = cellHdr ? String(cellHdr.style || "") : "";
            const colStyle = span === 1 ? String(styles[ci] || "") : "";
            const mergedStyle = `${colStyle} ${cellStyle}`;
            if (mergedStyle.includes("text-center") || cellStyle.includes("th-skewer")) th.style.textAlign = "center";
            else if (mergedStyle.includes("text-right")) th.style.textAlign = "right";
            if (cellStyle.includes("th-skewer")) th.classList.add("ve-rd__th-skewer");
            const hdrContent = cellHdr ? cellHdr.c : Array.isArray(hdr) ? hdr : null;
            if (Array.isArray(hdrContent)) {
              const plain = hdrContent.map(x => (typeof x === "string" ? x : "")).join("").trim();
              if (/^d\d+(?:\s*\+\s*d?\d+)*$/i.test(plain)) {
                th.append(makeRoller(plain, "1" + plain.toLowerCase()));
              } else {
                th.append(renderInline(hdrContent, opts));
              }
            } else if (hdrContent) {
              const sub = renderAstBlock(hdrContent, opts, depth + 1);
              if (sub) th.append(sub);
            }
            tr.append(th);
            ci += span;
          }
        }
      }
      const tbody = tbl.createTBody();
      const rowSpanIds = Array.isArray(block.rowSpanIds) ? block.rowSpanIds : null;
      (block.rows || []).forEach((r, rIdx) => {
        const tr = tbody.insertRow();
        if (rowSpanIds && rowSpanIds[rIdx]) tr.dataset.spanId = String(rowSpanIds[rIdx]);
        if (!Array.isArray(r) && r?.style) {
          for (const tok of String(r.style).split(/\s+/)) {
            if (tok) tr.classList.add(`ve-rd__${tok}`);
          }
        }
        const cells = Array.isArray(r) ? r : r.cells || [];
        cells.forEach((cell, ci) => {
          const td = tr.insertCell();
          if (styles[ci]?.includes("text-center")) td.style.textAlign = "center";
          if (styles[ci]?.includes("text-right")) td.style.textAlign = "right";
          let hasBlockChildren = false;
          if (Array.isArray(cell)) {
            if (isAstBlockArray(cell)) {
              hasBlockChildren = true;
              td.append(renderAstBlocks(cell, opts, depth + 1));
            } else {
              td.append(renderInline(cell, opts));
            }
          } else if (cell && typeof cell === "object" && cell.t === "cell") {
            if (cell.width) td.colSpan = cell.width;
            if (cell.roll) {
              const lo = cell.roll.exact ?? cell.roll.min;
              const hi = cell.roll.exact ?? cell.roll.max;
              if (lo != null) td.dataset.rollMin = String(lo);
              if (hi != null) td.dataset.rollMax = String(hi);
              if (!cell.c?.length && lo != null) {
                td.textContent = lo === hi ? String(lo) : `${lo}–${hi}`;
              }
            }
            if (Array.isArray(cell.c)) {
              if (isAstBlockArray(cell.c)) {
                hasBlockChildren = true;
                td.append(renderAstBlocks(cell.c, opts, depth + 1));
              } else {
                td.append(renderInline(cell.c, opts));
              }
            }
          }
          const plainCell = (td.textContent || "").trim();
          if (
            td.dataset.rollMin != null ||
            (!hasBlockChildren &&
              plainCell.length >= 1 &&
              plainCell.length <= 12 &&
              /^(?:[+-]?\d[\d\s,./–—%-]*|\d*d\d+(?:\s*[+-]\s*\d+)?)$/i.test(plainCell))
          ) {
            td.classList.add("ve-rd__cell-num");
          }
        });
      });
      if (block.footnotes?.length) {
        const wrap = el("div", "ve-rd__b");
        const tblWrap = el("div", "ve-rd__table-wrap");
        tblWrap.append(tbl);
        wrap.append(tblWrap, renderAstBlocks(block.footnotes, opts, depth + 1));
        return wrap;
      }
      const tblWrap = el("div", "ve-rd__table-wrap");
      tblWrap.append(tbl);
      return tblWrap;
    }

    case "inset": {
      if (block.kind === "quote") {
        const box = el("blockquote", "ve-rd__b ve-rd__quote");
        if (block.anchor) box.dataset.heading = block.anchor;
        box.append(renderAstBlocks(block.c, opts, depth + 1));
        if (block.by || block.from) {
          const cite = el("cite", "ve-rd__quote-by");
          cite.append("— ");
          if (block.by) cite.append(renderInline(block.by, opts));
          if (block.by && block.from) cite.append(", ");
          if (block.from) {
            const i = el("i");
            i.append(renderInline(block.from, opts));
            cite.append(i);
          }
          box.append(cite);
        }
        return box;
      }
      const isReadaloud = block.kind === "insetReadaloud";
      const box = el("div", "ve-rd__b ve-rd__b-inset" + (isReadaloud ? " ve-rd__b-inset--readaloud" : ""));
      if (block.anchor) box.dataset.heading = block.anchor;
      if (isReadaloud && lang === "en") box.dataset.lang = "en";
      if (block.name) {
        const h = el("h4", "ve-rd__h ve-rd__h--2-inset");
        const inner = el("span", "entry-title-inner");
        inner.append(renderInline(block.name, opts));
        h.append(inner);
        if (copyAnchors && block.anchor) {
          appendBookHeadingTools(h, block.anchor, {
            lang,
            backlink: opts.bookMode ? opts.resolveSectionBacklink?.(block.anchor) || null : null,
          });
        }
        box.append(h);
      }
      box.append(renderAstBlocks(block.c, opts, depth + 1));
      if (block.by || block.from) {
        const cite = el("p", "ve-muted");
        cite.append("— ");
        if (block.by) cite.append(renderInline(block.by, opts));
        if (block.by && block.from) cite.append(", ");
        if (block.from) {
          const i = el("i");
          i.append(renderInline(block.from, opts));
          cite.append(i);
        }
        box.append(cite);
      }
      return box;
    }

    case "ability-formula": {
      const p = el("p", "ve-bold");
      if (block.spanId) p.dataset.spanId = block.spanId;
      const abText = (block.abilities || [])
        .map((/** @type {string} */ a) => ABILITY_LABELS[a]?.[lang] || a.toUpperCase())
        .join(lang === "en" ? " or " : "或");
      if (block.kind === "dc") {
        p.textContent =
          lang === "en"
            ? `${block.name || "Spell"} save DC = 8 + your proficiency bonus + your ${abText} modifier`
            : `${block.name || "法术"}豁免 DC = 8 + 你的熟练加值 + 你的${abText}调整值`;
      } else {
        p.textContent =
          lang === "en"
            ? `${block.name || "Spell"} attack modifier = your proficiency bonus + your ${abText} modifier`
            : `${block.name || "法术"}攻击加值 = 你的熟练加值 + 你的${abText}调整值`;
      }
      return p;
    }

    case "ability-generic": {
      const p = el("p", "ve-bold");
      if (block.spanId) p.dataset.spanId = block.spanId;
      if (block.name) p.append(`${block.name} = `);
      if (block.text) p.append(renderInline(block.text, opts));
      if (block.abilities?.length) {
        const abText = block.abilities
          .map((/** @type {string} */ a) => ABILITY_LABELS[a]?.[lang] || a.toUpperCase())
          .join(lang === "en" ? " or " : "或");
        const curTxt = p.textContent || "";
        if (lang === "en") {
          const sep = curTxt && !/\s$/.test(curTxt) ? " " : "";
          p.append(`${sep}${abText} modifier`);
        } else {
          p.append(`${abText}调整值`);
        }
      }
      return p;
    }

    case "ref-option": {
      const p = el("p");
      if (block.spanId) p.dataset.spanId = block.spanId;
      const label = block.label || block.rawRef || "";
      if (block.targetId) {
        const a = el("a", "", label);
        a.href = refHref(block.domain || "optional-features", block.kind || "optfeature", block.targetId, opts);
        a.dataset.entityId = block.targetId;
        a.dataset.hoverPage = resolveEntityPage({domain: block.domain || "optional-features", kind: block.kind || "optfeature", id: block.targetId});
        p.append(a);
      } else if (label) {
        p.append(el("span", "ve-muted", label));
      }
      return p.childNodes.length ? p : null;
    }

    case "options": {
      const wrap = el("div", "ve-rd__b");
      const children = Array.isArray(block.c) ? block.c : [];
      /** @type {HTMLUListElement | null} */
      let optList = null;
      const flushList = () => {
        if (optList && optList.childElementCount) wrap.append(optList);
        optList = null;
      };
      for (const ch of children) {
        if (ch && typeof ch === "object" && ch.t === "ref-option") {
          if (!optList) optList = el("ul", "ve-rd__list bk-opt-refs");
          const li = el("li", "ve-rd__li");
          const label = ch.label || ch.rawRef || "";
          if (ch.targetId) {
            const a = el("a", "", label);
            a.href = refHref(ch.domain || "optional-features", ch.kind || "optfeature", ch.targetId, opts);
            a.dataset.entityId = ch.targetId;
            a.dataset.hoverPage = resolveEntityPage({domain: ch.domain || "optional-features", kind: ch.kind || "optfeature", id: ch.targetId});
            li.append(a);
          } else if (label) {
            li.append(el("span", "ve-muted", label));
          }
          if (li.childNodes.length) optList.append(li);
        } else {
          flushList();
          const node = renderAstBlock(ch, opts, depth + 1);
          if (node) wrap.append(node);
        }
      }
      flushList();
      return wrap.childNodes.length ? wrap : null;
    }

    case "image": {
      if (!block.path) return null;
      const url = mediaUrl(block.path);
      if (!url) return null;
      const fig = el("figure", "bk-img-native-body");
      if (block.anchor) fig.dataset.heading = block.anchor;
      const img = new Image();
      img.className = "ve-rd__image";
      img.loading = "lazy";
      img.decoding = "async";
      img.src = url;
      const titleStr = block.title ? renderInline(block.title, opts).textContent.trim() : "";
      img.alt = titleStr || "插图";
      img.addEventListener("error", () => tryImageMirror(img), {once: true});
      img.style.cursor = "zoom-in";
      img.onclick = () => openImageLightbox(img);
      fig.append(img);
      const hasCredit = Array.isArray(block.credit) ? block.credit.length > 0 : Boolean(block.credit);
      if (block.title || hasCredit) {
        const cap = el("figcaption", "ve-rd__image-title ve-muted");
        if (block.title) cap.append(renderInline(block.title, opts));
        if (block.title && hasCredit) cap.append(" · ");
        if (hasCredit) cap.append(Array.isArray(block.credit) ? renderInline(block.credit, opts) : strip5etoolsTags(block.credit, lang));
        fig.append(cap);
      }
      return fig;
    }

    case "gallery": {
      const wrap = el("div", "ve-rd__gallery");
      for (const im of block.images || []) {
        const node = renderAstBlock(im, opts, depth + 1);
        if (node) wrap.append(node);
      }
      return wrap;
    }

    case "embed": {
      const hasBody = Array.isArray(block.c) && block.c.length > 0;
      if (!block.targetId && !block.name && !hasBody) return null;
      const box = el("div", block.targetId ? "ve-rd__b bk5-embed" : "ve-rd__b ve-rd__b-inset");
      if (block.anchor) box.dataset.heading = block.anchor;
      if (block.targetId) {
        box.dataset.bookEmbed = block.targetId;
        if (block.fluff) box.dataset.bookEmbedMode = "fluff";
        if (opts.bookMode) box.dataset.statblockHash = block.targetId;
        const embedTag = String(block.prop || "").replace(/Fluff$/, "") || undefined;
        const a = el("a", "ve-bold bk5-embed__placeholder", block.name || block.targetId);
        a.href = refHref(block.domain, embedTag, block.targetId, opts);
        a.dataset.entityId = block.targetId;
        a.dataset.hoverPage = resolveEntityPage({domain: block.domain, kind: embedTag, tag: embedTag, id: block.targetId});
        box.append(a);
      } else if (block.name) {
        box.append(el("b", "", `${block.name}${block.source ? ` (${block.source})` : ""}`));
      }
      if (hasBody) {
        box.append(renderAstBlocks(block.c, opts, depth + 1));
      }
      return box;
    }

    case "ref-feature": {
      if (!block.ref) return null;
      const p = el("p", "ve-muted", block.ref);
      if (block.spanId) p.dataset.spanId = block.spanId;
      return p;
    }

    case "block": {
      if (block.kind === "spellcasting" && Array.isArray(block.spellGroups)) {
        const wrap = el("div", "ve-rd__b");
        const headerBlocks = Array.isArray(block.headerEntries) ? block.headerEntries : [];
        const firstHdr = headerBlocks[0];
        if (block.name?.length) {
          const p = el("p");
          const nm = el("span", "ve-rd__h");
          const inner = el("span", "entry-title-inner");
          inner.append(renderInline(block.name, opts), lang === "en" ? ". " : "。");
          nm.append(inner);
          if (firstHdr?.t === "p") {
            p.append(nm, renderInline(firstHdr.c, opts));
            wrap.append(p);
            if (headerBlocks.length > 1) wrap.append(renderAstBlocks(headerBlocks.slice(1), opts, depth + 1));
          } else {
            p.append(nm);
            wrap.append(p);
            if (headerBlocks.length) wrap.append(renderAstBlocks(headerBlocks, opts, depth + 1));
          }
        } else if (headerBlocks.length) {
          wrap.append(renderAstBlocks(headerBlocks, opts, depth + 1));
        }

        const ul = el("ul", "ve-rd__list ve-rd__list-hang-notitle");
        /** @type {Record<string, {zh: string, en: string}>} */
        const freqUnitMap = {
          daily: {zh: "每日", en: "day"},
          rest: {zh: "每次休息", en: "rest"},
          weekly: {zh: "每周", en: "week"},
          yearly: {zh: "每年", en: "year"},
        };
        for (const grp of block.spellGroups) {
          if (!Array.isArray(grp?.spells) || !grp.spells.length) continue;
          let lbl = "";
          if (grp.kind === "constant") lbl = lang === "en" ? "Constant" : "常驻";
          else if (grp.kind === "will") lbl = lang === "en" ? "At will" : "随意";
          else if (grp.kind === "ritual") lbl = lang === "en" ? "Ritual" : "仪式";
          else if (grp.kind === "recharge") {
            const num = String(grp.key || "6").replace(/e$/i, "");
            lbl = lang === "en" ? `Recharge ${num}–6` : `充能 ${num}–6`;
          } else if (grp.kind === "spells") {
            const lv = Number(grp.level);
            if (lv === 0) lbl = lang === "en" ? "Cantrips (at will)" : "戏法（随意）";
            else if (grp.slots != null) lbl = lang === "en" ? `Level ${grp.level} (${grp.slots} slots)` : `${grp.level} 环（${grp.slots} 法术位）`;
            else lbl = lang === "en" ? `Level ${grp.level}` : `${grp.level} 环`;
          } else if (freqUnitMap[grp.kind]) {
            const kStr = String(grp.key || "1");
            const each = kStr.endsWith("e");
            const num = each ? kStr.slice(0, -1) : kStr;
            const u = freqUnitMap[grp.kind];
            lbl = lang === "en" ? `${num}/${u.en}${each ? " each" : ""}` : `${u.zh} ${num} 次${each ? "每项" : ""}`;
          }
          const li = el("li", "ve-rd__li");
          if (lbl) li.append(el("b", "", lbl + (lang === "en" ? ": " : "：")));
          grp.spells.forEach((spNodes, si) => {
            if (si) li.append(lang === "en" ? ", " : "、");
            li.append(renderInline(spNodes, opts));
          });
          ul.append(li);
        }
        if (ul.childElementCount) wrap.append(ul);
        if (Array.isArray(block.footerEntries) && block.footerEntries.length) {
          wrap.append(renderAstBlocks(block.footerEntries, opts, depth + 1));
        }
        return wrap.childNodes.length ? wrap : null;
      }

      const wrap = el("div", "ve-rd__b");
      if (block.name) {
        const h = el("h4", "ve-rd__h");
        h.append(renderInline(block.name, opts));
        wrap.append(h);
      }
      if (Array.isArray(block.c)) {
        wrap.append(renderAstBlocks(block.c, opts, depth + 1));
      }
      return wrap.childNodes.length ? wrap : null;
    }

    default: {
      /** @type {{name?: InlineAst; c?: AstBlockNode[]}} */
      const fallback = block;
      const wrap = el("div", "ve-rd__b");
      if (fallback.name) {
        const h = el("h4", "ve-rd__h");
        h.append(renderInline(fallback.name, opts));
        wrap.append(h);
      }
      if (Array.isArray(fallback.c)) {
        wrap.append(renderAstBlocks(fallback.c, opts, depth + 1));
      }
      return wrap.childNodes.length ? wrap : null;
    }
  }
}

/**
 * @param {Array<AstBlockNode | string> | null | undefined} blocks
 * @param {AstRenderOptions} [opts]
 * @param {number} [depth]
 * @returns {DocumentFragment}
 */
export function renderAstBlocks(blocks, opts = {}, depth = 0) {
  const frag = document.createDocumentFragment();
  if (!Array.isArray(blocks)) return frag;
  for (const b of blocks) {
    const node = renderAstBlock(b, opts, depth);
    if (node) frag.append(node);
  }
  if (depth === 0) {
    const spacingOn = opts.cjkSpacing ?? uniStore.getState().cjkSpacing;
    formatCjkSpacingInDom(frag, spacingOn);
  }
  return frag;
}
