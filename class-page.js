// @ts-check
// Hardcover Classes Page (`classes.html`) — Native AST & Normalized Stats Renderer
// Class → subclass tree on the left; growth ledger that doubles as the table of contents beside the body text;
// subclass matrix and side-by-side comparison as in-page views; bilingual toggle (`E`), `Ours*` adaptations and owner reviews.

import {createBacklinksTrigger, hasBacklinkHint} from "./backlinks-trigger.js?v=2e41ee97c5a0";
import {captureListMotion, captureSelections, enter, entryBlocks, openImageLightbox} from "./kit/motion.js?v=2e41ee97c5a0";
import {bindDisclosure, bindDrawer, switchPanels} from "./kit/uni-controls.js?v=2e41ee97c5a0";
import {describeTrail, scrollMemo, flushScrollMemos} from "./trail.js?v=2e41ee97c5a0";
import {hasOpaqueEdges, mediaUrl, tryImageMirror} from "./card-media.js?v=2e41ee97c5a0";
import {
  loadShard,
  loadClassesIndex,
  loadEntityById,
  resolveTextSide,
  displayNames,
  sourceInScope,
  oursInScope,
} from "./data-client.js?v=2e41ee97c5a0";
import {
  renderAstBlocks,
  renderInline,
  makeRoller,
  strip5etoolsTags,
  makeLinkCopyBtn,
  copyHeadingLink,
  scrollAndFlashTarget,
} from "./ast-renderer.js?v=2e41ee97c5a0";
import {
  hasEntityMechanics,
  mechanicsPanels,
  mountInlineFeatureMechanics,
  mountFeatureTreeMechanics,
  unmountInlineFeatureMechanics,
} from "./uni-mechanics-view.js?v=2e41ee97c5a0";
import {el, btn as domBtn, captureScroll, closestEl} from "./kit/uni-dom.js?v=2e41ee97c5a0";
import {icon, iconSvg} from "./kit/uni-icons.js?v=2e41ee97c5a0";
import {createChevron} from "./kit/uni-select.js?v=2e41ee97c5a0";
import {formatClassRouteHash, parseClassRouteHash, parseEntityId} from "./uni-routes.js?v=2e41ee97c5a0";
import {uniStore} from "./uni-store.js?v=2e41ee97c5a0";
import {openModalDialog, isTextEntryTarget, createSegmented} from "./kit/uni-ui.js?v=2e41ee97c5a0";
import {resolveSourceDisplay, setSourceAnchor, renderSourceTag, renderLangBadge, renderTierTag} from "./uni-source.js?v=2e41ee97c5a0";
import {
  isOursSubclassSlotName,
  resolveSubclassKind,
  sortSubclassEntries,
  subclassFeatureNames,
  subclassLabels,
  subclassLevelColumns,
  subclassPlaceholderIds,
} from "./class-model.js?v=2e41ee97c5a0";
import {createClassTree, isPlainClick} from "./class-tree.js?v=2e41ee97c5a0";
import {buildComparisonTable, createSubclassMatrix} from "./class-matrix.js?v=2e41ee97c5a0";
import {
  RATING_TIER_NAMES,
  findRatingList,
  formatRatingBonus,
  formatRatingNum,
  renderRatingMarkdown,
  renderWindowPills,
} from "./ratings.js?v=2e41ee97c5a0";

/** @typedef {import("../types/uni.js").ManifestData} ManifestData */
/** @typedef {import("../types/uni.js").UniLang} UniLang */
/** @typedef {import("../types/uni.js").SourcesMap} SourcesMap */
/** @typedef {import("../types/uni.js").EntityRecord} EntityRecord */
/** @typedef {import("../types/uni.js").LocalizedTextSide} LocalizedTextSide */
/** @typedef {import("../types/uni.js").ResolvedTextSide} ResolvedTextSide */
/** @typedef {import("../types/uni.js").LoadedEntityResult} LoadedEntityResult */
/** @typedef {import("../types/uni.js").ClassIndexEntry} ClassIndexEntry */
/** @typedef {import("../types/uni.js").ClassSubclassIndexEntry} ClassSubclassIndexEntry */
/** @typedef {import("../types/uni.js").ClassIndexDoc} ClassIndexDoc */
/** @typedef {import("../types/uni.js").ClassBundleDoc} ClassBundleDoc */
/** @typedef {import("../types/uni.js").ClassTableCell} ClassTableCell */
/** @typedef {import("../types/uni.js").ClassTableGroup} ClassTableGroup */
/** @typedef {import("../types/uni.js").ClassTreeState} ClassTreeState */
/** @typedef {import("../types/uni.js").ClassTreeHandle} ClassTreeHandle */
/** @typedef {import("../types/uni.js").UniScopeContext} UniScopeContext */
/** @typedef {import("../types/uni.js").ReadingRouteContext} ReadingRouteContext */
/** @typedef {import("../types/uni.js").InlineAst} InlineAst */
/** @typedef {import("../types/uni.js").SubclassDescriptor} SubclassDescriptor */
/** @typedef {import("../types/uni.js").SubclassFeatureEntry} SubclassFeatureEntry */
/** @typedef {import("../types/uni.js").SubclassMatrixState} SubclassMatrixState */
/** @typedef {import("../types/uni.js").ClassViewKind} ClassViewKind */
/** @typedef {import("../types/uni.js").RatingsDataset} RatingsDataset */

const EN_GLYPH_SVG = iconSvg("bilingual", {size: 13});

/**
 * @param {string} cls
 * @param {string} [text]
 * @param {((ev: MouseEvent) => void) | null} [fn]
 * @returns {HTMLButtonElement}
 */
const btn = (cls, text = "", fn = null) => {
  const b = el("button", cls, text);
  b.type = "button";
  b.onclick = fn;
  return b;
};

/**
 * @param {string} srcCode
 * @param {string | null | undefined} oursSrc
 * @param {SourcesMap} sourcesMap
 * @param {string | undefined} edCode
 */
function makeSourceTag(srcCode, oursSrc, sourcesMap, edCode) {
  return renderSourceTag({srcCode, oursSrc, sourcesMap, editionHint: edCode, variant: "nt"});
}

/**
 * @param {string} rawStr
 * @param {UniLang} [lang]
 */
function stripRawTags(rawStr, lang = "zh") {
  return strip5etoolsTags(rawStr, lang);
}

/** @param {unknown} toRoll */
function formatToRollFormula(toRoll) {
  if (!Array.isArray(toRoll)) return "";
  const parts = [];
  for (const r of toRoll) {
    if (!r || typeof r !== "object" || !r.faces || Number(r.faces) <= 0) continue;
    const num = r.number != null ? Number(r.number) : 1;
    const faces = Number(r.faces);
    let term = `${Number.isFinite(num) ? num : 1}d${faces}`;
    if (r.modifier != null && Number(r.modifier) !== 0) {
      const m = Number(r.modifier);
      term += Number.isFinite(m) ? (m > 0 ? `+${m}` : String(m)) : String(r.modifier);
    }
    parts.push(term);
  }
  return parts.join("+");
}

/**
 * @param {ClassTableGroup | null | undefined} group
 * @param {string | null | undefined} colLabelText
 */
function isSpellSlotColumn(group, colLabelText) {
  const txt = String(colLabelText || "").trim();
  if (!txt) return false;
  if (/^(?:[1-9](?:st|nd|rd|th)|[1-9]\s*环|[一二三四五六七八九]\s*环)$/i.test(txt)) return true;
  if (group?.title && /spell\s*slots|法术位/i.test(String(group.title)) && /^[1-9]$/.test(txt)) return true;
  return false;
}

/**
 * @param {string} classId
 * @param {string[]} [selectedSubIds]
 * @param {string} [featId]
 * @param {ClassViewKind} [view]
 * @param {string} [sec]
 */
function buildClassUrl(classId, selectedSubIds = [], featId = "", view = "", sec = "") {
  const u = new URL(location.href);
  u.hash = formatClassRouteHash({target: classId, subs: selectedSubIds, feat: featId, sec, view});
  return u;
}

/**
 * @param {ClassSubclassIndexEntry} scInfo
 * @param {UniScopeContext} ctx
 * @param {SourcesMap | undefined} sourcesMap
 */
function subclassInScope(scInfo, ctx, sourcesMap) {
  return sourceInScope(scInfo.s, [scInfo.s], "classes", ctx, sourcesMap, scInfo.oursSrc);
}

/**
 * @param {string} srcCode
 * @param {SourcesMap | undefined} sourcesMap
 * @param {UniLang} [lang]
 */
export function resolveCanonicalBook(srcCode, sourcesMap, lang = "zh") {
  const info = resolveSourceDisplay(srcCode, {sourcesMap, lang});
  if (!info) return null;
  return {
    id: info.code,
    abv: info.abv,
    title: info.primaryTitle,
  };
}

/**
 * @param {string} featSrc
 * @param {string} clsSrc
 * @param {SourcesMap | undefined} sourcesMap
 * @param {{lang?: UniLang; force?: boolean}} [opts]
 */
export function resolveDistinctFeatureSource(featSrc, clsSrc, sourcesMap, {lang = "zh", force = false} = {}) {
  const featBook = resolveCanonicalBook(featSrc, sourcesMap, lang);
  if (!featBook) return null;
  if (!force) {
    const clsBook = resolveCanonicalBook(clsSrc, sourcesMap, lang);
    if (clsBook && featBook.id.toLowerCase() === clsBook.id.toLowerCase()) return null;
  }
  return featBook;
}

/** @param {string | null | undefined} id */
function isClassFeatureId(id) {
  const parsed = parseEntityId(id);
  return parsed?.kind === "class-feature" || parsed?.kind === "subclass-feature";
}

/**
 * @param {ClassIndexEntry[]} allEntries
 * @param {string} subId
 * @returns {{cls: ClassIndexEntry; sub: ClassSubclassIndexEntry} | null}
 */
function findSubclassInEntries(allEntries, subId) {
  if (!subId) return null;
  const low = subId.toLowerCase();
  for (const c of allEntries || []) {
    const sub = c.subs?.find(s => s.id === subId || s.id.toLowerCase() === low);
    if (sub) return {cls: c, sub};
  }
  return null;
}

/**
 * Resolve `parsedHash` (`{target, subs, feat}`) against `classes/index.json` entries.
 * Handles direct class/subclass IDs, bare `subclass-feature:*` / `alt-subclass-feature:*` /
 * `class-feature:*` / `alt-class-feature:*` hashes, and cross-book `#class:<featSrc>:<slug>,feat:...`.
 * @param {ClassIndexEntry[]} allEntries
 * @param {{target: string; subs: string[]; feat: string; view?: string}} parsedHash
 * @param {(id: string) => Promise<LoadedEntityResult | null>} [loadEntity]
 * @param {string} [edition]
 * @returns {Promise<ClassIndexEntry | null>}
 */
export async function resolveClassRouteTarget(
  allEntries,
  parsedHash,
  loadEntity = id => loadEntityById(id, "classes"),
  edition = ""
) {
  const entries = allEntries || [];
  /** @type {ClassIndexEntry | null} */
  let requested = null;
  const target = parsedHash?.target || "";
  if (target) {
    const tLow = target.toLowerCase();
    requested = entries.find(c => c.id === target || c.id.toLowerCase() === tLow || c.h === tLow) || null;
    if (!requested) {
      const hitSub = findSubclassInEntries(entries, target);
      if (hitSub) {
        requested = hitSub.cls;
        if (!parsedHash.subs.includes(hitSub.sub.id)) parsedHash.subs.push(hitSub.sub.id);
      }
    }
  }

  /**
   * @param {ClassIndexEntry} clsEntry
   * @param {ReturnType<typeof parseEntityId>} parsedFeat
   */
  const matchSubForFeat = (clsEntry, parsedFeat) => {
    if (parsedFeat?.kind !== "subclass-feature" || !parsedFeat.source || !parsedFeat.classSlug || !parsedFeat.subSlug) return null;
    if ((clsEntry.slug || "").toLowerCase() !== parsedFeat.classSlug.toLowerCase()) return null;
    const prefix = `subclass:${parsedFeat.source.toLowerCase()}:${parsedFeat.classSlug.toLowerCase()}:`;
    const suffix = `:${parsedFeat.subSlug.toLowerCase()}`;
    return clsEntry.subs?.find(s => {
      const idLow = s.id.toLowerCase();
      return idLow.startsWith(prefix) && idLow.endsWith(suffix);
    }) || null;
  };

  // Fast synchronous resolution for canonical `subclass-feature:<subSrc>:<clsSlug>:<subSlug>:...`
  const parsedTarget = !requested ? parseEntityId(target) : null;
  if (parsedTarget?.kind === "subclass-feature") {
    /** @type {Array<{cls: ClassIndexEntry; sub: ClassSubclassIndexEntry}>} */
    const matches = [];
    for (const c of entries) {
      const sub = matchSubForFeat(c, parsedTarget);
      if (sub) matches.push({cls: c, sub});
    }
    if (matches.length) {
      const wantModern = edition !== "14";
      const picked = matches.find(m => (m.cls.ed === "24") === wantModern) || matches[0];
      requested = picked.cls;
      if (!parsedHash.subs.includes(picked.sub.id)) parsedHash.subs.push(picked.sub.id);
      if (!parsedHash.feat) parsedHash.feat = target;
    }
  }

  // Fallback via compiled bundle `meta.owner` for bare features & cross-book `class:<featSrc>:<slug>,feat:...`
  const featCandidate = !requested
    ? isClassFeatureId(target)
      ? target
      : isClassFeatureId(parsedHash?.feat)
      ? parsedHash.feat
      : ""
    : "";
  if (!requested && featCandidate) {
    const loaded = await loadEntity(featCandidate);
    const owner = loaded?.entity?.meta?.owner;
    if (owner && typeof owner === "object") {
      if (owner.parentId) {
        const hitSub = findSubclassInEntries(entries, owner.parentId);
        if (hitSub) {
          requested = hitSub.cls;
          if (!parsedHash.subs.includes(hitSub.sub.id)) parsedHash.subs.push(hitSub.sub.id);
        } else {
          const pLow = String(owner.parentId).toLowerCase();
          requested = entries.find(c => c.id === owner.parentId || c.id.toLowerCase() === pLow) || null;
        }
      }
      if (!requested && owner.classSlug) {
        const clsSlugLow = String(owner.classSlug).toLowerCase();
        const clsSrcLow = String(owner.classSource || "").toLowerCase();
        const expectedId = clsSrcLow ? `class:${clsSrcLow}:${clsSlugLow}` : "";
        requested =
          (expectedId ? entries.find(c => c.id.toLowerCase() === expectedId) : null) ||
          entries.find(c => (c.slug || "").toLowerCase() === clsSlugLow) ||
          null;
      }
      if (requested && !parsedHash.feat) parsedHash.feat = featCandidate;
    }
  }

  if (requested && parsedHash?.feat) {
    const hitSub = matchSubForFeat(requested, parseEntityId(parsedHash.feat));
    if (hitSub && !parsedHash.subs.includes(hitSub.id)) parsedHash.subs.push(hitSub.id);
  }

  return requested;
}

// -------------------- Exports for Router & Hover Previews --------------------
/**
 * @param {UniScopeContext & {manifest: ManifestData | null}} ctx
 * @param {string} idOrHash
 */
export async function classVisible(ctx, idOrHash) {
  if (!ctx.manifest?.classes) return false;
  const idxDoc = await loadClassesIndex();
  const parsed = parseClassRouteHash(idOrHash);
  const cls = await resolveClassRouteTarget(idxDoc?.classes || [], parsed, undefined, ctx.edition || "");
  if (!cls) return false;
  if (parsed.subs.length > 0) {
    return parsed.subs.every(subId => {
      const subLow = subId.toLowerCase();
      const sub = cls.subs?.find(s => s.id === subId || s.id.toLowerCase() === subLow);
      return Boolean(sub && subclassInScope(sub, ctx, ctx.manifest?.sources));
    });
  }
  return sourceInScope(cls.s, [cls.s], "classes", ctx, ctx.manifest.sources, cls.oursSrc);
}

/**
 * @param {UniScopeContext & {manifest: ManifestData | null}} ctx
 * @param {string} idOrHash
 */
export async function classPreview(ctx, idOrHash) {
  const loaded = await loadEntityById(idOrHash, "classes");
  if (!loaded?.entity) return null;
  const entity = loaded.entity;
  const lang = ctx.lang || "zh";
  const side = resolveTextSide(entity, lang);
  const wrap = el("div", "ve-rd__b");
  const h3 = el("h3", "ve-rd__h entry-title-inner", side.primary.name || "");
  wrap.append(h3);
  if (entity.kind === "class") {
    const hd = entity.stats?.hd;
    if (hd) wrap.append(el("p", "", `${lang === "en" ? "Hit Die: " : "生命骰："}d${hd.faces || 8}`));
    if (side.primary.fluff?.entries?.[0]) {
      wrap.append(renderAstBlocks([side.primary.fluff.entries[0]], {lang, preview: true}));
    }
  } else if (side.primary.entries?.length) {
    wrap.append(renderAstBlocks(side.primary.entries, {lang, preview: true}));
  }
  const outside = ctx?.mode ? !(await classVisible(ctx, idOrHash)) : false;
  return {cardNode: wrap, page: "classes", outside};
}

// -------------------- Class Facts, Props & Growth Table Builders --------------------
/**
 * @param {EntityRecord} clsEntity
 * @param {ManifestData} manifest
 * @param {UniLang} lang
 * @param {ResolvedTextSide | null} [clsSide]
 */
export function buildClassFactsAndProps(clsEntity, manifest, lang, clsSide = null) {
  const st = clsEntity.stats || {};
  const vocabs = manifest.vocabularies || {};
  /** @param {string} zh @param {string} en */
  const L = (zh, en) => (lang === "en" ? en : zh);
  const astOpts = {lang};
  const primaryFields = clsSide?.primary?.fields || clsEntity.text?.[lang]?.fields || null;
  const fallbackFields = clsSide?.secondary?.fields || clsEntity.text?.[lang === "en" ? "zh" : "en"]?.fields || null;
  /**
   * @param {InlineAst | null | undefined} a
   * @param {InlineAst | null | undefined} b
   */
  const pickAst = (a, b) => (Array.isArray(a) && a.length ? a : Array.isArray(b) && b.length ? b : null);
  /**
   * @param {Array<Node | null | undefined>} nodes
   * @param {string} sep
   */
  const joinFrags = (nodes, sep) => {
    const frag = document.createDocumentFragment();
    let cnt = 0;
    for (const n of nodes) {
      if (!n) continue;
      if (cnt) frag.append(sep);
      frag.append(n);
      cnt++;
    }
    return cnt ? frag : null;
  };
  /** @param {string} ab */
  const abilityLabel = ab => {
    const hit = vocabs.abilities?.[ab];
    return (hit ? (lang === "en" ? hit.en || hit.zh : hit.zh || hit.en) : null) || ab.toUpperCase();
  };

  const facts = el("div", "n4-facts bk-facts");
  /**
   * @param {string} k
   * @param {string | Node | null | undefined} v
   */
  const addFact = (k, v) => {
    if (!v) return;
    const f = el("span", "n4-fact");
    f.append(el("b", "", k + " "), v);
    facts.append(f);
  };

  if (st.hd?.faces) addFact(L("生命骰", "Hit Die"), `${st.hd.number || 1}d${st.hd.faces}`);
  if (Array.isArray(st.primaryAbility) && st.primaryAbility.length) {
    const pTxt = st.primaryAbility
      .map(obj =>
        Object.keys(obj)
          .map(abilityLabel)
          .join(L(" 或 ", " or "))
      )
      .join(" / ");
    addFact(L("主属性", "Primary"), pTxt);
  }
  if (Array.isArray(st.savingThrowProficiencies) && st.savingThrowProficiencies.length) {
    const sv = st.savingThrowProficiencies.map(abilityLabel).join("、");
    addFact(L("豁免", "Saves"), sv);
  }
  const pgVoc = vocabs.proficiencyGroups || {};
  const skVoc = vocabs.skills || {};
  /** @param {string} sk */
  const skillLabel = sk => {
    const low = String(sk || "").trim().toLowerCase();
    const hit = skVoc[sk] || skVoc[low] || skVoc[low.replace(/\s+/g, "-")];
    return hit ? (lang === "en" ? hit.en || hit.zh : hit.zh || hit.en) || sk : sk;
  };
  const sp = st.startingProficiencies || {};
  if (Array.isArray(sp.armor) && sp.armor.length) {
    /** @param {string} code */
    const armLabel = code => {
      const hit = pgVoc[String(code || "").toLowerCase()];
      return hit ? (lang === "en" ? hit.en || hit.zh : hit.zh || hit.en) || "" : "";
    };
    const armNodes = sp.armor.map((a, idx) => {
      const code = typeof a === "string" ? a : a?.proficiency || "";
      const std = armLabel(code);
      if (std && (typeof a === "string" || !a?.full)) return document.createTextNode(std);
      const ast = pickAst(primaryFields?.proficiencyArmor?.[idx], fallbackFields?.proficiencyArmor?.[idx]);
      if (ast) return renderInline(ast, astOpts);
      const raw = typeof a === "string" ? a : a?.full || a?.proficiency || "";
      const txt = stripRawTags(raw, lang);
      return txt ? document.createTextNode(txt) : null;
    });
    const armNode = joinFrags(armNodes, lang === "en" ? ", " : "、");
    if (armNode) addFact(L("护甲", "Armor"), armNode);
  }
  if (Array.isArray(sp.weapons) && sp.weapons.length) {
    /** @param {string} code */
    const wpLabel = code => {
      const low = String(code || "").toLowerCase();
      const hit = pgVoc[low];
      if (!hit) return "";
      if (low === "simple" || low === "martial") return (lang === "en" ? hit.en : `${hit.zh}武器`) || "";
      return (lang === "en" ? hit.en : hit.zh) || "";
    };
    const wpNodes = sp.weapons.map((w, idx) => {
      const code = typeof w === "string" ? w : w?.proficiency || "";
      const std = wpLabel(code);
      if (std) return document.createTextNode(std);
      const ast = pickAst(primaryFields?.proficiencyWeapons?.[idx], fallbackFields?.proficiencyWeapons?.[idx]);
      if (ast) return renderInline(ast, astOpts);
      const txt = stripRawTags(code, lang);
      return txt ? document.createTextNode(txt) : null;
    });
    const wpNode = joinFrags(wpNodes, lang === "en" ? ", " : "、");
    if (wpNode) addFact(L("武器", "Weapons"), wpNode);
  }

  // Expandable `.ntc-props` (`详情`)
  const props = el("div", "ntc-props");
  /**
   * @param {string} k
   * @param {string | Node | null | undefined} valNode
   * @param {boolean} [wide]
   */
  const addProp = (k, valNode, wide = false) => {
    if (!valNode) return;
    const p = el("div", "ntc-prop" + (wide ? " ntc-prop--wide" : ""));
    const vEl = el("div", "ntc-prop__v");
    vEl.append(valNode);
    p.append(el("span", "ntc-prop__k", k), vEl);
    props.append(p);
  };

  if (Array.isArray(sp.skills) && sp.skills.length) {
    const skParts = sp.skills.map(sObj => {
      if (sObj.any) return L(`任选 ${sObj.any} 项技能`, `Choose any ${sObj.any} skills`);
      if (sObj.choose) {
        const cnt = sObj.choose.count || 2;
        const list = (sObj.choose.from || []).map(skillLabel).join("、");
        return L(`从 ${list} 中任选 ${cnt} 项`, `Choose ${cnt} from ${list}`);
      }
      return Object.keys(sObj).map(skillLabel).join("、");
    });
    addProp(L("技能熟练", "Skills"), skParts.join("；"), true);
  }
  if (Array.isArray(sp.tools) && sp.tools.length) {
    /** @param {string} code */
    const toolStdLabel = code => {
      const hit = pgVoc[String(code || "").toLowerCase()];
      return hit ? (lang === "en" ? hit.en || hit.zh : hit.zh || hit.en) || "" : "";
    };
    const toolNodes = sp.tools.map((x, idx) => {
      const code = typeof x === "string" ? x : x?.proficiency || "";
      const std = toolStdLabel(code);
      if (std && (typeof x === "string" || !x?.full)) return document.createTextNode(std);
      const ast = pickAst(primaryFields?.proficiencyTools?.[idx], fallbackFields?.proficiencyTools?.[idx]);
      if (ast) return renderInline(ast, astOpts);
      const rawTool = typeof x === "string" ? x : x?.full || x?.proficiency || "";
      const txt = stripRawTags(String(rawTool || ""), lang);
      return txt ? document.createTextNode(txt) : null;
    });
    const toolFrag = joinFrags(toolNodes, lang === "en" ? ", " : "、");
    if (toolFrag) addProp(L("工具熟练", "Tools"), toolFrag);
  }
  const eq = st.startingEquipment || {};
  const eqLines = /** @type {string[]} */ (eq.entries || eq.default || []);
  if (eqLines.length) {
    const eqAstList = Array.isArray(primaryFields?.startingEquipment) && primaryFields.startingEquipment.length
      ? primaryFields.startingEquipment
      : Array.isArray(fallbackFields?.startingEquipment) && fallbackFields.startingEquipment.length
      ? fallbackFields.startingEquipment
      : null;
    const eqNodes = eqAstList
      ? eqAstList.map((ast, idx) => {
          if (Array.isArray(ast) && ast.length) return renderInline(ast, astOpts);
          const fb = eqLines[idx];
          return fb ? document.createTextNode(stripRawTags(fb, lang)) : null;
        })
      : eqLines.map(x => document.createTextNode(stripRawTags(x, lang)));
    const eqFrag = joinFrags(eqNodes, lang === "en" ? "; " : "；");
    if (eqFrag) addProp(L("起始装备", "Equipment"), eqFrag, true);
  }
  if (st.multiclassing?.requirements) {
    const reqs = Object.entries(st.multiclassing.requirements)
      .filter(([, v]) => typeof v === "number")
      .map(([ab, v]) => `${abilityLabel(ab)} ${v}+`)
      .join("，");
    if (reqs) addProp(L("兼职要求", "Multiclass"), reqs);
  }

  return {facts, props};
}

/**
 * Collect Chinese translation variants across the active class, its class features,
 * and any selected subclasses / subclass features.
 * A variant is marked `（仅简介）` only if every entity contributing that variant carries `variantNote === "仅简介不同"`.
 * @param {EntityRecord} clsEntity
 * @param {EntityRecord[]} clsFeatures
 * @param {Array<{entity: EntityRecord; features?: EntityRecord[]}>} activeSubItems
 * @returns {Array<{key: string; label: string; title: string}>}
 */
export function collectAvailableZhVariants(clsEntity, clsFeatures, activeSubItems) {
  /** @type {Map<string, {key: string; baseLbl: string; rawSource: string; isPrimary: boolean; fluffOnly: boolean; variantNote: string}>} */
  const seen = new Map();
  const entities = [
    clsEntity,
    ...(clsFeatures || []),
    ...activeSubItems.map(s => s.entity),
    ...activeSubItems.flatMap(s => s.features || []),
  ].filter(ent => (ent?.text?.zhAlts || []).length > 0);
  if (!entities.length) return [];
  for (const ent of entities) {
    const zh = ent?.text?.zh;
    if (zh) {
      const k = zh.rawSource || "default";
      const baseLbl = zh.translator || zh.rawSource || "首选译本";
      const existing = seen.get(k);
      if (!existing) {
        seen.set(k, {key: k, baseLbl, rawSource: zh.rawSource || "", isPrimary: true, fluffOnly: false, variantNote: ""});
      } else {
        existing.isPrimary = true;
        existing.fluffOnly = false;
      }
    }
    for (const alt of ent?.text?.zhAlts || []) {
      const k = alt?.rawSource;
      if (!k) continue;
      const baseLbl = alt.translator || k;
      const note = alt.variantNote || "";
      const isFluffOnly = note === "仅简介不同";
      const existing = seen.get(k);
      if (!existing) {
        seen.set(k, {key: k, baseLbl, rawSource: k, isPrimary: false, fluffOnly: isFluffOnly, variantNote: note});
      } else if (!existing.isPrimary && !isFluffOnly) {
        existing.fluffOnly = false;
        existing.variantNote = note;
      }
    }
  }
  if (seen.size <= 1) return [];
  const list = [...seen.values()].map(v => {
    const label = !v.isPrimary && v.fluffOnly ? `${v.baseLbl}（仅简介）` : v.baseLbl;
    const title = v.isPrimary
      ? `${v.baseLbl}（默认首选）`
      : v.fluffOnly
      ? `${v.baseLbl}（仅简介不同）`
      : v.variantNote
      ? `${v.baseLbl}（${v.variantNote}）`
      : v.baseLbl;
    return {key: v.key, label, title, rawSource: v.rawSource};
  });
  /** @type {Map<string, number>} */
  const counts = new Map();
  for (const v of list) counts.set(v.label, (counts.get(v.label) || 0) + 1);
  return list.map(v => ({
    key: v.key,
    label: (counts.get(v.label) || 0) > 1 && v.rawSource ? `${v.label} (${v.rawSource})` : v.label,
    title: v.title,
  }));
}

/**
 * @param {ClassTableCell | null | undefined} cell
 * @param {UniLang} lang
 * @returns {string | Node} An empty string when the class gains nothing at this level.
 */
function renderGrowthCell(cell, lang) {
  if (cell == null || cell === 0 || cell === "") return "";
  if (Array.isArray(cell)) return renderInline(/** @type {InlineAst} */ (cell), {lang});
  if (typeof cell === "number") return String(cell);
  if (typeof cell === "string") return cell.includes("{@") ? stripRawTags(cell, lang) : cell;
  if (typeof cell !== "object") return "";
  if (cell.t !== undefined) return renderInline([cell], {lang});
  if (cell.type === "dice" && Array.isArray(cell.toRoll)) {
    const formula = formatToRollFormula(cell.toRoll);
    return !formula || cell.rollable === false ? formula : makeRoller(formula, formula);
  }
  if (!cell.value) return "";
  if (cell.type === "bonusSpeed") return lang === "en" ? `+${cell.value} ft.` : `+${cell.value} 尺`;
  return `+${cell.value}`;
}

/**
 * Growth ledger: the class table, which is also the table of contents of the body text. Every feature is a
 * jump link. A single selected subclass writes its features into the levels where the class only says
 * "subclass feature"; several get one full-width line each below the level. Values that differ from the level before are marked so the eye can follow the growth.
 * @param {EntityRecord} clsEntity
 * @param {LocalizedTextSide} clsSide
 * @param {EntityRecord[]} classFeatures
 * @param {Array<Pick<SubclassDescriptor, "id" | "entity" | "entries" | "short" | "abv" | "kind">>} activeSubclasses
 * @param {UniLang} lang
 * @param {(featId: string) => void} onJumpFeature
 * @param {{
 *   classId?: string;
 *   zhVariant?: string | null;
 *   placeholderIds?: ReadonlySet<string>;
 *   listsVariant?: (feature: EntityRecord) => boolean;
 * }} [options]
 * @returns {{table: HTMLTableElement; rows: Map<number, HTMLTableRowElement[]>; links: Map<string, HTMLAnchorElement>}}
 */
export function buildGrowthTable(
  clsEntity,
  clsSide,
  classFeatures,
  activeSubclasses,
  lang,
  onJumpFeature,
  {classId = clsEntity.id, zhVariant = null, placeholderIds = new Set(), listsVariant = () => false} = {}
) {
  /** @param {string} zh @param {string} en */
  const L = (zh, en) => (lang === "en" ? en : zh);
  const table = el("table", "class-ledger");
  const labels = subclassLabels(activeSubclasses);
  const isComparing = activeSubclasses.length > 1;
  if (isComparing) {
    // One shared width for the name column lines the features of all subclasses up.
    const widths = [...labels.values()].map(name => [...name].reduce((sum, ch) => sum + (ch > "\u2e80" ? 1 : 0.58), 0));
    table.style.setProperty("--class-owner-w", `${Math.min(9, Math.max(...widths))}em`);
  }

  /** @type {Array<{owner: string; kind: string; label: string; group: ClassTableGroup}>} */
  const groups = [
    ...(clsSide.tableGroups || []).map(group => ({owner: "", kind: "", label: "", group})),
    ...activeSubclasses.flatMap(sc =>
      (resolveTextSide(sc.entity, lang, null, zhVariant).primary.tableGroups || []).map(group => ({
        owner: sc.id,
        kind: sc.kind,
        label: labels.get(sc.id) || sc.short,
        group,
      }))
    ),
  ];
  /** @param {HTMLElement} cell @param {{owner: string; kind: string}} group */
  const markOwner = (cell, {owner, kind}) => {
    if (!owner) return;
    cell.dataset.tableOwner = owner;
    cell.dataset.k = kind;
  };

  const thead = table.createTHead();
  if (groups.some(x => x.group.title)) {
    const groupRow = thead.insertRow();
    groupRow.className = "class-ledger__groups";
    const base = el("td");
    base.colSpan = 3;
    groupRow.append(base);
    for (const entry of groups) {
      const title = entry.group.title ? stripRawTags(entry.group.title, lang) : "";
      const cell = el(title ? "th" : "td", "", title && entry.label ? `${entry.label} · ${title}` : title);
      cell.setAttribute("colspan", String((entry.group.colLabels || []).length || 1));
      markOwner(cell, entry);
      groupRow.append(cell);
    }
  }
  const labelRow = thead.insertRow();
  const pbTh = el("th", "", L("熟练", "PB"));
  pbTh.title = L("熟练加值", "Proficiency Bonus");
  labelRow.append(
    el("th", "class-ledger__level", L("级", "Lv")),
    el("th", "class-ledger__features", L("职业特性", "Features")),
    pbTh
  );
  const slotColumns = groups.map(entry =>
    (entry.group.colLabels || []).map(label => {
      const frag = renderInline(label, {lang});
      const text = (frag.textContent || "").trim();
      const isSlot = isSpellSlotColumn(entry.group, text);
      const th = el("th", isSlot ? "bk-slot-col" : "");
      // Under a "Spell Slots" group title the digit alone is enough and keeps nine columns narrow.
      const digit = isSlot && entry.group.title ? /[1-9]/.exec(text)?.[0] : "";
      if (digit) {
        th.textContent = digit;
        th.title = text;
        th.setAttribute("aria-label", text);
      } else {
        th.append(frag);
      }
      markOwner(th, entry);
      labelRow.append(th);
      return isSlot;
    })
  );
  for (const th of thead.querySelectorAll("th")) th.setAttribute("scope", "col");

  /** @type {Map<string, HTMLAnchorElement>} */
  const links = new Map();
  /**
   * @param {string} id
   * @param {string} name
   * @param {string} cls
   * @param {string} [subId]
   */
  const featureLink = (id, name, cls, subId = "") => {
    const a = el("a", cls, name);
    a.href = buildClassUrl(classId, subId ? [subId] : [], id).href;
    a.dataset.feat = id;
    a.onclick = ev => {
      if (!isPlainClick(ev)) return;
      ev.preventDefault();
      onJumpFeature(id);
    };
    links.set(id, a);
    return a;
  };

  const featuresByLevel = Map.groupBy(classFeatures, cf => Number(cf.stats?.level) || 1);
  /** @type {Map<string, EntityRecord>} */
  const firstCfByName = new Map();
  for (const cf of [...classFeatures].sort((a, b) => (Number(a.stats?.level) || 1) - (Number(b.stats?.level) || 1))) {
    for (const rawName of [cf.text?.zh?.name, cf.text?.en?.name]) {
      const trimmed = String(rawName || "").trim();
      if (trimmed && !firstCfByName.has(trimmed)) firstCfByName.set(trimmed, cf);
    }
  }
  const oursByLv = clsEntity?.stats?.oursLevelFeatures;
  const tbody = table.createTBody();
  /** @type {Map<number, HTMLTableRowElement[]>} */
  const rows = new Map();
  /** @type {string[]} */
  let previous = [];
  for (let lv = 1; lv <= 20; lv++) {
    const tr = tbody.insertRow();
    tr.dataset.level = String(lv);
    tr.dataset.key = `level:${lv}`;
    const levelRows = [tr];
    rows.set(lv, levelRows);
    const levelTh = el("th", "class-ledger__level", String(lv));
    levelTh.scope = "row";
    const featuresTd = el("td", "class-ledger__features");
    tr.append(levelTh, featuresTd);

    const subEntries = activeSubclasses.flatMap(sc => sc.entries.filter(f => f.level === lv).map(entry => ({sc, entry})));
    const own = featuresByLevel.get(lv) || [];
    const base = own.filter(cf => !cf.stats?.isClassFeatureVariant && !(subEntries.length && !isComparing && placeholderIds.has(cf.id)));
    base.forEach((cf, idx) => {
      if (idx) featuresTd.append(L("、", ", "));
      const name = resolveTextSide(cf, lang, null, zhVariant).primary.name || cf.id;
      featuresTd.append(featureLink(cf.id, name, placeholderIds.has(cf.id) ? "is-placeholder" : ""));
    });
    const ownNames = new Set(
      own
        .flatMap(cf => [cf.text?.zh?.name, cf.text?.en?.name])
        .filter(Boolean)
        .map(s => String(s).trim())
    );
    const rawOurs = oursByLv && typeof oursByLv === "object" && Array.isArray(oursByLv[String(lv)]) ? oursByLv[String(lv)] : [];
    /** @type {Set<string>} */
    const seenOurs = new Set();
    for (const rawName of rawOurs) {
      const extraName = String(rawName || "").trim();
      if (!extraName || ownNames.has(extraName) || seenOurs.has(extraName)) continue;
      seenOurs.add(extraName);
      const isSubSlot = lv >= 2 && isOursSubclassSlotName(extraName, firstCfByName);
      if (subEntries.length && !isComparing && isSubSlot) continue;
      if (featuresTd.childNodes.length) featuresTd.append(L("、", ", "));
      const targetCf = firstCfByName.get(extraName);
      if (targetCf) {
        const a = el("a", isSubSlot ? "is-placeholder" : "", extraName);
        a.href = buildClassUrl(classId, [], targetCf.id).href;
        a.dataset.feat = targetCf.id;
        a.onclick = ev => {
          if (!isPlainClick(ev)) return;
          ev.preventDefault();
          onJumpFeature(targetCf.id);
        };
        featuresTd.append(a);
      } else {
        featuresTd.append(el("span", isSubSlot ? "is-placeholder" : "class-ledger__extra-feat", extraName));
      }
    }
    for (const cf of own.filter(f => f.stats?.isClassFeatureVariant && listsVariant(f))) {
      const a = featureLink(cf.id, resolveTextSide(cf, lang, null, zhVariant).primary.name || cf.id, "class-ledger__variant");
      a.prepend(el("small", "", L("变体", "Optional")));
      featuresTd.append(a);
    }
    if (!isComparing) {
      for (const {sc, entry} of subEntries) {
        for (const ref of entry.names) {
          const a = featureLink(ref.id, ref.name, "class-ledger__sub", sc.id);
          a.dataset.k = sc.kind;
          featuresTd.append(a);
        }
      }
    }
    if (!featuresTd.childNodes.length) featuresTd.append(el("span", "is-empty", "·"));

    /** @type {string[]} */
    const current = [];
    /**
     * @param {string | Node} content
     * @param {string} [cls]
     */
    const addValue = (content, cls = "") => {
      const td = el("td", cls);
      td.append(content);
      const text = (td.textContent || "").trim();
      const isEmpty = !text || /^[—–-]$/.test(text);
      if (isEmpty) {
        td.textContent = "·";
        td.classList.add("is-empty");
      } else if (previous[current.length] !== text) {
        td.classList.add("is-changed");
      }
      current.push(isEmpty ? "" : text);
      tr.append(td);
      return td;
    };
    addValue(`+${Math.floor((lv - 1) / 4) + 2}`);
    groups.forEach((entry, gIdx) => {
      const values = entry.group.rows?.[lv - 1] || entry.group.rowsSpellProgression?.[lv - 1] || [];
      slotColumns[gIdx].forEach((isSlot, ci) => {
        markOwner(addValue(renderGrowthCell(values[ci], lang), isSlot ? "bk-slot-col" : ""), entry);
      });
    });
    previous = current;

    if (!isComparing) continue;
    for (const [sc, entries] of Map.groupBy(subEntries, x => x.sc)) {
      const subTr = tbody.insertRow();
      subTr.className = "class-ledger__subrow";
      subTr.dataset.level = String(lv);
      subTr.dataset.key = `level:${lv}:${sc.id}`;
      subTr.dataset.k = sc.kind;
      levelRows.push(subTr);
      const grants = el("span", "class-ledger__grants");
      entries.flatMap(x => x.entry.names).forEach((ref, idx) => {
        if (idx) grants.append(L("、", ", "));
        grants.append(featureLink(ref.id, ref.name, "", sc.id));
      });
      const cell = el("td", "", [el("div", "", [el("span", "class-ledger__owner", labels.get(sc.id)), grants])]);
      cell.setAttribute("colspan", String(1 + current.length));
      subTr.append(cell);
    }
    levelTh.setAttribute("rowspan", String(levelRows.length));
  }
  return {table, rows, links};
}

// -------------------- Main Class View --------------------
/** What travels to its new place when the selection, a body filter or the language repaints the page. */
const MOVING_ITEMS = ".class-pick,.class-ledger tbody tr,.class-level__no,.class-feature,.class-mx-row";
let lastRenderedClassId = "";
/** @type {ClassTreeState} */
const treeState = {
  query: "",
  src: "",
  zhOnly: false,
  filtersOpen: false,
  open: new Set(),
  brute: {open: false, regex: false, caseSensitive: false, activeQuery: "", clsHits: null, subHits: null},
};

// Scroll positions are remembered as `.class-feature` index + offset, because the placeholder heights of
// off-screen `content-visibility: auto` features make a plain `scrollTop` land somewhere else.
/** @param {HTMLElement} root */
function scrollAnchor(root) {
  const top = root.getBoundingClientRect().top;
  const features = root.querySelectorAll(".class-feature");
  for (let i = 0; i < features.length; i++) {
    const b = features[i].getBoundingClientRect();
    if (b.bottom <= top) continue;
    return i || b.top <= top ? {classAnchor: i, classAnchorOffset: top - b.top} : {classAnchor: null};
  }
  return {classAnchor: null};
}

/**
 * Keep `anchor` at `offset` px from the top edge while the features around it get their real heights.
 * Stops as soon as the reader takes over.
 * @param {HTMLElement} root
 * @param {Element} anchor
 * @param {number} offset
 */
function holdAnchor(root, anchor, offset) {
  let left = 8;
  const stop = () => {
    left = 0;
  };
  for (const type of ["wheel", "pointerdown", "keydown", "touchstart"]) {
    document.addEventListener(type, stop, {once: true, passive: true, capture: true});
  }
  const place = () => {
    if (left-- <= 0 || !root.isConnected || !anchor.isConnected) return;
    const off = anchor.getBoundingClientRect().top - root.getBoundingClientRect().top - offset;
    if (Math.abs(off) >= 1) root.scrollTop += off;
    setTimeout(place, 80);
  };
  place();
}

/**
 * @param {HTMLElement} root
 * @param {{classAnchor?: number | null; classAnchorOffset?: number; classScroll?: number}} state
 */
function restoreClassScroll(root, state) {
  const anchor = state.classAnchor != null ? root.querySelectorAll(".class-feature")[state.classAnchor] : null;
  if (anchor) holdAnchor(root, anchor, -(state.classAnchorOffset || 0));
  else root.scrollTop = state.classScroll || 0;
}

/**
 * @param {HTMLElement} list
 * @param {string} classId
 */
const treeNodeOf = (list, classId) =>
  /** @type {HTMLElement | undefined} */ ([...list.children].find(n => /** @type {HTMLElement} */ (n).dataset.key === classId));

/**
 * Put the opened class back where the reader clicked it. Only a row that is completely out of sight, as after
 * following a link from elsewhere, is scrolled into view.
 * @param {HTMLElement} list
 * @param {string} classId
 * @param {number | null} [offset] Distance from the top of the list before the page was rebuilt.
 */
function placeTreeNode(list, classId, offset = null) {
  const node = treeNodeOf(list, classId);
  if (!node || !list.clientHeight) return;
  const top = () => list.getBoundingClientRect().top;
  if (offset !== null) list.scrollTop += node.getBoundingClientRect().top - top() - offset;
  for (const target of [node.querySelector(".class-sub.on"), node.firstElementChild]) {
    if (!target) continue;
    const box = target.getBoundingClientRect();
    if (box.bottom <= top() || box.top >= top() + list.clientHeight) list.scrollTop += box.top - top() - list.clientHeight / 3;
  }
}

/**
 * Fold the class the reader came from, unless that would move the rows on screen: it may go when it lies below the
 * opened class, or when its subclasses have scrolled out of sight above.
 * @param {ClassTreeHandle} tree
 * @param {string} previousId
 * @param {string} openedId
 */
function foldPreviousClass(tree, previousId, openedId) {
  const {list} = tree;
  const previous = treeNodeOf(list, previousId);
  const opened = treeNodeOf(list, openedId);
  if (!previous || !opened) return;
  const box = previous.getBoundingClientRect();
  const listTop = list.getBoundingClientRect().top;
  if (box.top > opened.getBoundingClientRect().top) tree.foldClass(previousId);
  else if (box.bottom <= listTop) {
    const {scrollHeight, scrollTop} = list;
    tree.foldClass(previousId, {animate: false});
    list.scrollTop = scrollTop - (scrollHeight - list.scrollHeight);
  }
}

/** @param {ReadingRouteContext} ctx */
export async function showClasses(ctx) {
  const {root: rawRoot, manifest, edition, lang: globalLang = "zh", signal} = ctx;
  if (!rawRoot || !manifest?.classes) return;
  const root = rawRoot;
  const activeManifest = manifest;
  /** @param {string} zh @param {string} en */
  const L = (zh, en) => (globalLang === "en" ? en : zh);
  const sourcesMap = manifest.sources || {};

  const indexDoc = await loadClassesIndex();
  if (signal.aborted) return;
  const allEntries = indexDoc?.classes || [];

  const inScopeEntries = allEntries.filter(c => sourceInScope(c.s, [c.s], "classes", ctx, sourcesMap, c.oursSrc));
  const baseHash = ctx.route?.kind === "classes" ? ctx.route.classHash : parseClassRouteHash(location.hash);
  const parsedHash = {...baseHash, subs: [...baseHash.subs]};

  const requested = await resolveClassRouteTarget(allEntries, parsedHash, undefined, edition || "");
  if (signal.aborted) return;

  const choices = [...inScopeEntries];
  if (requested && !choices.includes(requested)) choices.push(requested);

  // Merge 2014 & 2024 twins in Core list, picking the preferred edition unless `requested` is explicitly the other twin
  /** @type {Map<string, ClassIndexEntry>} */
  const mergedCore = new Map();
  for (const c of choices.filter(x => x.core)) {
    const prev = mergedCore.get(c.slug);
    const wantModern = edition !== "14";
    if (!prev || c === requested || (prev !== requested && (c.ed === "24") === wantModern)) {
      mergedCore.set(c.slug, c);
    }
  }
  const sidebarList = choices.filter(c => !c.core || mergedCore.get(c.slug) === c);
  const activeClsMeta = requested || sidebarList[0] || allEntries[0];

  const layout = el("div", "class-page");
  const side = el("aside", "class-list");
  side.setAttribute("aria-label", L("职业与子职", "Classes and Subclasses"));
  const drawerLabel = el("span", "class-mobile-switch__lbl");
  const drawerToggle = btn("class-mobile-switch");
  drawerToggle.append(icon("menu", {size: 15}), drawerLabel);
  const drawerBar = el("div", "class-mobile-bar", [drawerToggle]);
  const drawer = bindDrawer(drawerToggle, layout, side, {
    openClass: "list-open",
    scrimCls: "class-list-scrim",
    signal,
    onOpen: () => {
      if (activeClsMeta) placeTreeNode(tree.list, activeClsMeta.id);
    },
  });
  const doc = el("article", "ntc");
  layout.append(drawerBar, side, drawer.scrim, doc);

  if (!activeClsMeta) {
    doc.textContent = L("当前范围下没有可用职业。", "No classes in current scope.");
    root.replaceChildren(layout);
    return;
  }

  // Load full class bundle (`classes/<slug>.json`) with lossless embedded `mechanics`
  const bundle = /** @type {ClassBundleDoc | null} */ (await loadShard(activeClsMeta.bundle));
  if (signal.aborted) return;

  const rawBaseClsEntity = (bundle?.classes || []).find(c => c.id === activeClsMeta.id) || bundle?.classes?.[0];
  if (!bundle || !rawBaseClsEntity) {
    doc.textContent = L("职业数据缺失。", "Class record missing.");
    root.replaceChildren(layout);
    return;
  }
  const baseClsEntity = rawBaseClsEntity;

  // -------------------- Selection & Page State --------------------
  /** @type {RatingsDataset | null} */
  let ratingsData = null;
  let nicheOpen = false;
  const ratingsPromise = ctx.reviewsOn
    ? Promise.all([
        import("./ratings.js?v=2e41ee97c5a0").then(m => m.loadRatings()).catch(() => null),
        import("./reviews.js?v=2e41ee97c5a0").then(m => m.ensureStylesheet()).catch(() => false),
      ])
    : null;
  const showZhAlts = () => uniStore.getState().zhAltsOn;
  /** @type {UniLang | null} Per-page language flip (`E`) */
  let pageLangOverride = null;
  /** @type {string | null} */
  let clsAltSelection = null;
  /** @type {string | null} */
  let zhVariant = null;
  /** @type {Set<string>} */
  const selectedSubIds = new Set(
    parsedHash.subs.flatMap(id => activeClsMeta.subs?.find(s => s.id.toLowerCase() === id.toLowerCase())?.id ?? [])
  );
  /** @type {ClassViewKind} */
  let currentView = parsedHash.view === "subclasses" || parsedHash.view === "isviewactivesccomp" ? parsedHash.view : "";
  let mobileLedgerFolded = false;
  /** @type {SubclassMatrixState} */
  const matrixState = {
    query: "",
    kind: "",
    zhOnly: false,
    showOutside: false,
    open: new Set(),
    brute: {open: false, regex: false, caseSensitive: false, activeQuery: "", hits: null},
  };
  const wantFluff = parsedHash.feat === "__fluff__" || (!parsedHash.feat && Boolean(parsedHash.sec?.startsWith("f")));
  const bodyToggles = {features: true, variant: true, fluff: wantFluff};
  /**
   * Handles of the document on screen; replaced whenever language, translation or adaptation changes.
   * @type {{
   *   syncSelection: () => void;
   *   syncTiers: () => void;
   *   syncRatings: () => void;
   *   syncLedger: () => void;
   *   showView: (view: ClassViewKind) => void;
   *   jumpToFeature: (id: string, sec?: string) => void;
   *   firstFeatureOf: (subId: string) => string;
   * } | null}
   */
  let activeDoc = null;

  const pageUrl = () => buildClassUrl(activeClsMeta.id, [...selectedSubIds], "", currentView);
  const pushPageState = () =>
    history.pushState({...history.state, classScroll: root.scrollTop, classAnchor: null}, "", pageUrl());

  /** @param {ClassViewKind} view */
  function openView(view) {
    if (view === currentView) return;
    flushScrollMemos();
    activeDoc?.showView(view);
    pushPageState();
  }

  /**
   * @param {string[]} subIds
   * @param {ClassViewKind} [view]
   */
  function selectSubclasses(subIds, view = currentView) {
    // An unsaved owner review belongs to the subclass it was opened on; a refusal puts the checkboxes back.
    if (ctx.canLeaveReview?.() !== false) {
      selectedSubIds.clear();
      for (const id of subIds) selectedSubIds.add(id);
      flushScrollMemos();
      if (view !== currentView) activeDoc?.showView(view);
      pushPageState();
    }
    tree.syncSelection();
    activeDoc?.syncSelection();
  }

  /** @param {string} subId */
  const toggleSubclass = subId =>
    selectSubclasses(selectedSubIds.has(subId) ? [...selectedSubIds].filter(id => id !== subId) : [...selectedSubIds, subId]);

  /** @param {string} subId */
  function readSubclass(subId) {
    if (selectedSubIds.size === 1 && selectedSubIds.has(subId)) {
      openView("");
      activeDoc?.jumpToFeature(activeDoc.firstFeatureOf(subId));
      return;
    }
    selectSubclasses([subId], "");
  }

  // -------------------- Class Tree --------------------
  /** @param {ClassSubclassIndexEntry} sub */
  const isOutside = sub => !subclassInScope(sub, ctx, sourcesMap);
  /** @param {ClassIndexEntry} cls @param {{id: string; short: string; s: string}} sub */
  const legacyReviewKey = (cls, sub) =>
    `subclasses|${cls.h}|sub_${encodeURIComponent(sub.short.toLowerCase())}_${sub.s.toLowerCase()}`;
  /** @type {Map<string, ClassSubclassIndexEntry[]>} */
  const scopedSubs = new Map();
  /** @param {ClassIndexEntry} cls */
  function listSubclasses(cls) {
    let subs = scopedSubs.get(cls.id);
    if (!subs) {
      const keyed = (cls.subs || [])
        .filter(sub => !isOutside(sub))
        .map(sub => ({sub, s: sub.s, ed: sub.ed, from2014: sub.from2014, group: resolveSubclassKind(sub, sourcesMap).group}));
      subs = sortSubclassEntries(keyed, cls).map(x => x.sub);
      scopedSubs.set(cls.id, subs);
    }
    if (cls !== activeClsMeta) return subs;
    const outsideSelected = (cls.subs || []).filter(sub => selectedSubIds.has(sub.id) && isOutside(sub));
    return [...subs, ...outsideSelected];
  }

  if (!root.querySelector(".class-page")) {
    Object.assign(treeState, {
      query: "",
      src: "",
      zhOnly: false,
      filtersOpen: false,
      brute: {open: false, regex: false, caseSensitive: false, activeQuery: "", clsHits: null, subHits: null},
    });
    if (lastRenderedClassId !== activeClsMeta.id) treeState.open.delete(lastRenderedClassId);
  }
  if (lastRenderedClassId !== activeClsMeta.id || selectedSubIds.size) treeState.open.add(activeClsMeta.id);
  /** @param {string} subId */
  function ratingTagOf(subId) {
    if (!ctx.reviewsOn || !ratingsData) return null;
    const entry = ratingsData.entryByEntityId.get(subId);
    if (!entry) return null;
    const tag = renderTierTag(entry.tierIndex, [...RATING_TIER_NAMES]);
    if (tag) tag.title = `子职评级 ${entry.tier} · ${entry.score} 分`;
    return tag;
  }

  const tree = createClassTree({
    classes: sidebarList,
    activeId: activeClsMeta.id,
    selected: selectedSubIds,
    state: treeState,
    lang: globalLang,
    manifest: ctx.manifest,
    sourcesMap,
    signal,
    hasTwin: cls => Boolean(cls.core && choices.filter(x => x.core && x.slug === cls.slug).length > 1),
    subsOf: listSubclasses,
    isOutside,
    hrefOf: (classId, subId) => buildClassUrl(classId, subId ? [subId] : []).href,
    tierTagOf: (cls, sub) => ctx.reviewTag?.(sub.id, legacyReviewKey(cls, sub)) || ratingTagOf(sub.id),
    onPick: readSubclass,
    onToggle: toggleSubclass,
    onFollow: () => drawer.setOpen(false),
  });
  side.append(...tree.nodes);

  // Prepare Class & Subclass features by canonical ID (`featureIds`) with `parentId` fallback
  const rawSubsById = new Map((bundle.subclasses || []).map(s => [s.id, s]));
  const cfById = new Map((bundle.classFeatures || []).map(cf => [cf.id, cf]));
  const sfById = new Map((bundle.subclassFeatures || []).map(sf => [sf.id, sf]));
  const altSfById = new Map(
    [
      ...(bundle.subclasses || []).flatMap(s => [...(s.alternatives || []), ...(s.inlinedAlternatives || [])]),
      ...(bundle.classes || []).flatMap(c => (c.alternatives || []).filter(a => a.kind === "subclass-feature")),
    ].map(a => [a.id, a])
  );
  /** @param {string} id */
  const resolveFeatureById = id => cfById.get(id) || sfById.get(id) || altSfById.get(id) || null;
  /** @param {unknown} blocks */
  const collectInlinedEntityIds = blocks => {
    /** @type {string[]} */
    const out = [];
    /** @param {unknown} arr */
    const walk = arr => {
      if (!Array.isArray(arr)) return;
      for (const raw of arr) {
        if (!raw || typeof raw !== "object") continue;
        const b = /** @type {{inlinedEntityId?: unknown; c?: unknown; items?: unknown}} */ (raw);
        if (b.inlinedEntityId) out.push(String(b.inlinedEntityId));
        if (Array.isArray(b.c)) walk(b.c);
        if (Array.isArray(b.items)) walk(b.items);
      }
    };
    walk(blocks);
    return out;
  };
  /**
   * @param {EntityRecord} featEntity
   * @param {LocalizedTextSide | null} [featSide]
   */
  const featureHasAnyMechanics = (featEntity, featSide = null) => {
    if (hasEntityMechanics(featEntity)) return true;
    const entries = featSide?.entries || featEntity?.text?.zh?.entries || featEntity?.text?.en?.entries || [];
    return collectInlinedEntityIds(entries).some(id => hasEntityMechanics(resolveFeatureById(id)));
  };

  const showMechanics = () => uniStore.getState().mechanicsOn;
  const openMechFeatures = new Set(
    showMechanics() && uniStore.getState().mechanicsDefault
      ? [
          ...(bundle.classes || []).filter(c => hasEntityMechanics(c)).map(c => c.id),
          ...(bundle.classFeatures || []).filter(f => featureHasAnyMechanics(f)).map(f => f.id),
          ...(bundle.subclassFeatures || []).filter(f => featureHasAnyMechanics(f)).map(f => f.id),
          ...[...altSfById.values()].filter(f => featureHasAnyMechanics(f)).map(f => f.id),
        ]
      : []
  );
  /** @type {Map<string, EntityRecord[]>} */
  const sfByParentId = new Map();
  for (const sf of bundle.subclassFeatures || []) {
    const pid = sf.meta?.owner?.parentId;
    if (!pid) continue;
    let list = sfByParentId.get(pid);
    if (!list) {
      list = [];
      sfByParentId.set(pid, list);
    }
    list.push(sf);
  }
  for (const list of sfByParentId.values()) {
    list.sort((a, b) => (Number(a.stats?.level) || 0) - (Number(b.stats?.level) || 0));
  }

  /**
   * @param {EntityRecord} clsEntity
   * @returns {EntityRecord[]}
   */
  function resolveClassFeatures(clsEntity) {
    const fids = clsEntity?.meta?.featureIds;
    if (Array.isArray(fids) && fids.length) {
      /** @type {EntityRecord[]} */
      const out = [];
      for (const id of fids) {
        const hit = cfById.get(id);
        if (hit) out.push(hit);
      }
      return out.sort((a, b) => (Number(a.stats?.level) || 1) - (Number(b.stats?.level) || 1));
    }
    return (bundle?.classFeatures || [])
      .filter(cf => cf.meta?.owner?.parentId === clsEntity.id)
      .sort((a, b) => (Number(a.stats?.level) || 1) - (Number(b.stats?.level) || 1));
  }

  /**
   * @param {EntityRecord} scEntity
   * @returns {EntityRecord[]}
   */
  function resolveSubclassFeatures(scEntity) {
    const fids = scEntity?.meta?.featureIds;
    if (Array.isArray(fids) && fids.length) {
      /** @type {EntityRecord[]} */
      const out = [];
      for (const id of fids) {
        const hit = sfById.get(id);
        if (hit) out.push(hit);
      }
      return out.sort((a, b) => (Number(a.stats?.level) || 3) - (Number(b.stats?.level) || 3));
    }
    const fParent = scEntity?.meta?.featureParentId || scEntity?.id;
    return sfByParentId.get(fParent) || [];
  }

  const classFeatures = resolveClassFeatures(baseClsEntity);
  // Build Subclass descriptors (deduplicating 2014 vs `Ours*` 2024 adaptation twins cleanly when in 2024 mode)
  /**
   * @param {UniLang} activeLang
   * @returns {SubclassDescriptor[]}
   */
  function buildSubclassDescriptors(activeLang) {
    /** @param {EntityRecord} entity */
    const sideOf = entity => resolveTextSide(entity, activeLang, null, zhVariant).primary;
    /** @type {SubclassDescriptor[]} */
    const items = [];
    for (const scMeta of activeClsMeta.subs || []) {
      const entity = rawSubsById.get(scMeta.id);
      if (!entity) continue;
      const side = resolveTextSide(entity, activeLang, null, zhVariant);
      const {kind, group} = resolveSubclassKind(scMeta, sourcesMap);
      // In-scope `diverging-subclass-feature` adaptations (e.g. `OotDLPG`, `tgs1`) replace the feature of the same level
      const adaptations = (entity.alternatives || []).filter(
        a => a.kind === "subclass-feature" && oursInScope(ctx, sourcesMap, a.meta?.oursSource || a.meta?.source)
      );
      const entries = resolveSubclassFeatures(entity).map(sf => {
        const adapted = adaptations.find(a => a.stats?.level === sf.stats?.level);
        const shown = adapted || sf;
        /** @type {SubclassFeatureEntry} */
        const entry = {
          id: sf.id,
          entity: shown,
          level: Number(sf.stats?.level) || 3,
          sourceCode: adapted
            ? adapted.meta?.oursSource || adapted.meta?.source || scMeta.oursSrc || scMeta.s
            : scMeta.oursSrc || scMeta.s || sf.meta?.oursSource || sf.meta?.source || "",
          forceSource: !adapted && Boolean(scMeta.from2014),
          names: subclassFeatureNames(shown, sf.id, entity, resolveFeatureById, sideOf),
        };
        return entry;
      });
      const lead = entries[0] ? sideOf(entries[0].entity).entries?.find(x => x.t === "p") : null;
      const tagline = lead?.t === "p" ? (renderInline(lead.c, {lang: activeLang}).textContent || "").slice(0, 72) : "";
      const altNames = /** @type {string[]} */ (
        [
          ...(scMeta.al || []),
          ...(entity.text?.zhAlts || []).flatMap(a => [a?.name, a?.shortName]),
          entity.text?.zh?.name,
          entity.text?.zh?.shortName,
        ].filter(Boolean)
      );
      const srcInfo = resolveSourceDisplay(scMeta.s, {
        oursSrc: scMeta.oursSrc,
        sourcesMap,
        editionHint: scMeta.ed,
        lang: activeLang,
      });
      items.push({
        id: scMeta.id,
        entity,
        entries,
        singleOnly: side.singleOnly,
        name: side.primary.name || scMeta.short || scMeta.id,
        altNames,
        secondary: side.secondary?.name || "",
        short: side.primary.shortName || side.primary.name || scMeta.short,
        s: scMeta.s,
        oursSrc: scMeta.oursSrc,
        abv: srcInfo?.abv || scMeta.oursSrc || scMeta.s,
        fullSource: srcInfo?.primaryTitle || scMeta.s,
        ed: scMeta.ed,
        from2014: scMeta.from2014,
        kind,
        group,
        outside: isOutside(scMeta),
        tagline,
        tagEl: makeSourceTag(scMeta.s, scMeta.oursSrc, sourcesMap, scMeta.ed),
      });
    }
    return sortSubclassEntries(items, activeClsMeta);
  }

  const settleSelections = captureSelections(root);
  const oldList = root.querySelector(".class-links");
  const oldNode = oldList instanceof HTMLElement ? treeNodeOf(oldList, activeClsMeta.id) : null;
  const treeOffset = oldList && oldNode ? oldNode.getBoundingClientRect().top - oldList.getBoundingClientRect().top : null;
  // The bars above the page come and go, so the sticky columns take their height from the reading pane itself.
  const syncViewport = () => {
    layout.style.setProperty("--class-view-top", `${root.getBoundingClientRect().top}px`);
    layout.style.setProperty("--class-view-h", `${root.clientHeight}px`);
    layout.style.setProperty("--class-bar-h", `${layout.querySelector(".class-bar")?.getBoundingClientRect().height || 0}px`);
  };
  syncViewport();
  if (typeof ResizeObserver !== "undefined") {
    const observer = new ResizeObserver(syncViewport);
    observer.observe(root);
    signal.addEventListener("abort", () => observer.disconnect(), {once: true});
  }
  if (typeof window !== "undefined") window.addEventListener("resize", syncViewport, {signal});
  root.replaceChildren(layout);
  placeTreeNode(tree.list, activeClsMeta.id, treeOffset);
  if (lastRenderedClassId !== activeClsMeta.id) foldPreviousClass(tree, lastRenderedClassId, activeClsMeta.id);

  // A feature that has not been painted yet only has the placeholder height of `content-visibility: auto`. Rebuilt
  // features start from the height they had, so positions measured right after a repaint are the real ones.
  /** @type {Map<string, number>} */
  const featureHeights = new Map();
  function rememberFeatureHeights() {
    for (const sec of /** @type {NodeListOf<HTMLElement>} */ (doc.querySelectorAll(".class-feature"))) {
      const {height} = sec.getBoundingClientRect();
      if (height && sec.dataset.scrollId) featureHeights.set(sec.dataset.scrollId, height);
    }
  }
  /** Lay out the features on screen now instead of in the next frame. */
  function layOutVisibleFeatures() {
    const {top, bottom} = root.getBoundingClientRect();
    for (const sec of /** @type {NodeListOf<HTMLElement>} */ (doc.querySelectorAll(".class-feature"))) {
      const box = sec.getBoundingClientRect();
      if (box.top > bottom) break;
      if (box.bottom >= top) sec.style.contentVisibility = "visible";
    }
  }

  // Render right-hand document (`doc`) reactively on language / adaptation / translation changes
  function renderClassDocument(keepScroll = false) {
    const savedAnchor = keepScroll ? {classScroll: root.scrollTop, ...scrollAnchor(root)} : null;
    const docScrollSnap = keepScroll ? captureScroll(doc, {includeRoot: false}) : null;
    rememberFeatureHeights();
    const settleRepaint = keepScroll ? [captureListMotion(doc, MOVING_ITEMS), captureSelections(doc)] : [];

    // Resolve class adaptation if `baseClsEntity.alternatives` has same-kind class adaptations
    const clsAlts = (baseClsEntity.alternatives || []).filter(a => a.kind === "class");
    const defaultOursAlt = clsAlts.find(a => oursInScope(ctx, sourcesMap, a.meta?.oursSource || a.meta?.source));
    const activeClsEntity =
      clsAltSelection === "base"
        ? baseClsEntity
        : clsAltSelection
        ? clsAlts.find(a => a.id === clsAltSelection) || baseClsEntity
        : defaultOursAlt || baseClsEntity;
    const activeClassFeatures =
      activeClsEntity === baseClsEntity
        ? classFeatures
        : resolveClassFeatures(activeClsEntity).length
        ? resolveClassFeatures(activeClsEntity)
        : classFeatures;

    const side = resolveTextSide(activeClsEntity, globalLang, pageLangOverride, showZhAlts() ? zhVariant : null);
    const activeLang = side.lang;
    /** @param {string} zh @param {string} en */
    const Lc = (zh, en) => (activeLang === "en" ? en : zh);

    doc.replaceChildren();

    // 1. Hero Header
    const head = el("header", "ntc-head bk-hero");
    const headRow = el("div", "ntc-head__row");
    const titleH1 = el("h1", "ntc-title", side.primary.name || "");
    if (side.secondary?.name && side.secondary.name !== side.primary.name) {
      titleH1.append(el("span", "ntc-title__en", side.secondary.name));
    }

    const edBox = el("div", "n4-ed");
    const twins = choices.filter(c => c.core && c.slug === activeClsMeta.slug && c.id !== activeClsMeta.id);
    if (twins.length) {
      const sw = el("div", "n4-edsw motion-segments");
      sw.dataset.seg = `edition:${activeClsMeta.slug}`;
      sw.setAttribute("role", "group");
      sw.setAttribute("aria-label", Lc("规则版本", "Edition"));
      for (const c of [activeClsMeta, ...twins].sort((a, b) => Number(b.ed === "24") - Number(a.ed === "24"))) {
        const tab = el("a", c.id === activeClsMeta.id ? "on" : "", c.ed === "24" ? "2024" : "2014");
        tab.href = buildClassUrl(c.id).href;
        tab.dataset.ed = c.ed || "";
        if (c.id === activeClsMeta.id) tab.setAttribute("aria-current", "page");
        sw.append(tab);
      }
      edBox.append(sw);
    }
    const heroSrcTag = makeSourceTag(activeClsMeta.s, activeClsEntity.meta?.oursSource, sourcesMap, activeClsMeta.ed);
    const heroSrcInfo = resolveSourceDisplay(activeClsMeta.s, {
      oursSrc: activeClsEntity.meta?.oursSource || null,
      sourcesMap,
      editionHint: activeClsMeta.ed,
      lang: activeLang,
    });
    heroSrcTag.tabIndex = 0;
    if (heroSrcInfo?.primaryTitle) heroSrcTag.setAttribute("aria-label", heroSrcInfo.primaryTitle);
    edBox.append(heroSrcTag);
    const zhSwitchHost = el("div", "uni-zh-host");

    /** @param {SubclassDescriptor[]} activeSubItems */
    function paintZhVariantSwitcher(activeSubItems) {
      zhSwitchHost.replaceChildren();
      if (!showZhAlts() || activeLang !== "zh") {
        if (zhVariant) zhVariant = null;
        return;
      }
      const variants = collectAvailableZhVariants(
        activeClsEntity,
        activeClassFeatures,
        activeSubItems.map(sc => ({entity: sc.entity, features: sc.entries.map(f => f.entity)}))
      );
      if (!variants.length) {
        if (zhVariant) zhVariant = null;
        return;
      }
      const primaryKey = variants[0].key;
      const activeKey = zhVariant && variants.some(v => v.key === zhVariant) ? zhVariant : primaryKey;
      const {root: zhSeg} = createSegmented({
        cls: "n4-edsw",
        ariaLabel: Lc("中文译本", "Chinese Translation"),
        valueAttr: "uniZh",
        value: activeKey,
        options: variants.map(v => ({value: v.key, label: v.label, title: v.title || ""})),
        onClickOption(key) {
          if (key !== activeKey) {
            zhVariant = key === primaryKey ? null : key;
            renderClassDocument(true);
          }
          return false;
        },
      });
      zhSeg.dataset.seg = "zh";
      zhSwitchHost.append(el("span", "uni-zh-label", Lc("译本：", "Translation:")), zhSeg);
    }

    // Class-level adaptation switcher pill (e.g. `OursWoW` vs `WoW`)
    if (clsAlts.length) {
      const activeAlt = activeClsEntity === baseClsEntity ? "base" : activeClsEntity.id;
      const {root: altSeg} = createSegmented({
        cls: "n4-edsw",
        ariaLabel: Lc("职业版本", "Class Version"),
        valueAttr: "alt",
        value: activeAlt,
        options: [
          ...clsAlts.map(a => ({value: a.id, label: `${Lc("改编", "Adapted")} (${a.meta?.oursSource || a.meta?.source})`})),
          {value: "base", label: Lc("原版", "Original")},
        ],
        onClickOption(key) {
          if (key !== activeAlt) {
            clsAltSelection = key;
            renderClassDocument(true);
          }
          return false;
        },
      });
      altSeg.dataset.seg = "alt";
      edBox.append(altSeg);
    }

    const baseSide =
      activeClsEntity === baseClsEntity
        ? side
        : resolveTextSide(baseClsEntity, globalLang, pageLangOverride, showZhAlts() ? zhVariant : null);
    const {facts, props} = buildClassFactsAndProps(baseClsEntity, activeManifest, activeLang, baseSide);
    const moreBtn = btn("n4-more");
    moreBtn.append(el("span", "", Lc("详情", "Details")), createChevron());
    bindDisclosure(moreBtn, props, {
      labels: {open: Lc("收起详情", "Hide Details"), closed: Lc("展开详情", "Show Details")},
      onToggle: open => head.classList.toggle("n4-open", open),
    });
    facts.append(moreBtn);

    /**
     * Structured rules of the class or of one feature. They are built on first use and taken out again when folded.
     * @param {string} cls
     * @param {HTMLElement} host
     * @param {string} entityId
     * @param {() => void} mount
     */
    function createStructureButton(cls, host, entityId, mount) {
      const button = btn(cls, Lc("结构", "Structure"));
      bindDisclosure(
        button,
        open => {
          if (open && !host.dataset.structureOpen) mount();
          return mechanicsPanels(host);
        },
        {
          open: openMechFeatures.has(entityId),
          labels: {open: Lc("收起规则结构", "Hide Structure"), closed: Lc("展开规则结构", "Show Structure")},
          onToggle: open => openMechFeatures[open ? "add" : "delete"](entityId),
          onSettled: open => {
            if (!open) unmountInlineFeatureMechanics(host);
          },
        }
      );
      return button;
    }

    /** @type {HTMLElement | null} */
    let clsMechHost = null;
    if (showMechanics() && hasEntityMechanics(activeClsEntity)) {
      const hostEl = el("div", "uni-mech-feat-host");
      clsMechHost = hostEl;
      const primaryTrack = activeClsEntity.mechanics?.blueprint?.basis?.primaryTrack || "zh";
      facts.append(
        createStructureButton("n4-more", hostEl, activeClsEntity.id, () =>
          mountInlineFeatureMechanics(hostEl, activeClsEntity, {
            manifest,
            lang: activeLang,
            isPrimaryTrack: activeLang === primaryTrack && !zhVariant,
            cjkSpacing: uniStore.getState().cjkSpacing,
          })
        )
      );
    }

    const actions = el("div", "ntc-actions");
    const actionGroup = el("div", "class-actions-group");
    if (side.bilingual) {
      const langBtn = el("button", "english-original-button");
      langBtn.type = "button";
      langBtn.title = "快捷键 E：切换英文原文 / 中文";
      langBtn.setAttribute("aria-pressed", String(activeLang !== globalLang));
      langBtn.innerHTML = EN_GLYPH_SVG;
      langBtn.append(
        el("span", "", globalLang === "zh" ? (activeLang === "en" ? "回中文" : "原文") : activeLang === "zh" ? "Original" : "中文")
      );
      langBtn.onclick = () => {
        pageLangOverride = activeLang === "en" ? "zh" : "en";
        renderClassDocument(true);
      };
      actionGroup.append(langBtn);
    } else if (side.singleOnly) {
      const badge = renderLangBadge(side.singleOnly, {lang: activeLang});
      if (badge) {
        const sep = el("span", "english-tool-sep");
        sep.setAttribute("aria-hidden", "true");
        actionGroup.append(badge, sep);
      }
    }
    const heroCopyBtn = domBtn(
      Lc("复制链接", "Copy link"),
      () => {
        copyHeadingLink(heroCopyBtn, pageUrl().href, activeLang, 14);
      },
      {cls: "bk-cls-copy", icon: icon("link", {size: 14})}
    );
    const heroBlBtn = createBacklinksTrigger(activeClsEntity.id, activeClsEntity.backlinks, {
      variant: "toolbar",
      cls: "bk-cls-copy bk-cls-bl",
      size: 14,
      lang: activeLang,
      kind: "class",
    });
    actionGroup.append(
      heroCopyBtn,
      ...(heroBlBtn ? [heroBlBtn] : []),
      btn("class-original", Lc("查看原文", "Full Text"), openFullText)
    );
    actions.append(actionGroup);

    headRow.append(titleH1, edBox, facts, actions);
    head.append(headRow, props);
    if (clsMechHost) head.append(clsMechHost);

    // 2. View Bar: reading view / subclass matrix / comparison, plus the selected subclasses
    const subDescriptors = buildSubclassDescriptors(activeLang);
    const subById = new Map(subDescriptors.map(s => [s.id, s]));
    const inScopeSubs = subDescriptors.filter(s => !s.outside);
    const selectedSubs = () => [...selectedSubIds].flatMap(id => subById.get(id) ?? []);
    const adaptedPlaceholders = subclassPlaceholderIds(activeClsEntity, activeClassFeatures);
    const placeholderIds = adaptedPlaceholders.size ? adaptedPlaceholders : subclassPlaceholderIds(baseClsEntity, activeClassFeatures);

    const readPanel = el("div", "class-reading");
    const matrixPanel = el("div");
    const comparePanel = el("div");
    /** @type {Array<{view: ClassViewKind; label: string; panel: HTMLElement; count: (() => number) | null}>} */
    const viewDefs = [
      {view: "", label: Lc("成长表与正文", "Table & Features"), panel: readPanel, count: null},
      {view: "subclasses", label: Lc("子职总表", "Subclass Matrix"), panel: matrixPanel, count: () => inScopeSubs.length},
      {view: "isviewactivesccomp", label: Lc("并排对比", "Compare"), panel: comparePanel, count: () => selectedSubs().length},
    ];
    const viewSeg = createSegmented({
      cls: "class-views",
      ariaLabel: Lc("视图", "View"),
      valueAttr: "view",
      onClickOption(view) {
        openView(/** @type {ClassViewKind} */ (view));
        return false;
      },
    });
    const picks = el("div", "class-picks");
    const viewBar = el("div", "class-bar", [viewSeg.root, picks]);
    viewBar.hidden = !subDescriptors.length;

    // 3. Reading View: growth ledger (also the outline) beside the body text
    const ledgerPane = el("aside", "class-ledger-pane");
    ledgerPane.setAttribute("aria-label", Lc("成长表与目录", "Class table and outline"));
    ledgerPane.dataset.scrollPreserve = `class-ledger:${activeClsMeta.id}`;
    const textTools = el("div", "class-text-tools");
    const bodyFilters = el("div", "class-body-filters");
    /** @type {Array<["features" | "variant" | "fluff", string, string]>} */
    const toggleDefs = [
      ["features", "特性", "Features"],
      ["variant", "变体", "Optional"],
      ["fluff", "简介", "Lore"],
    ];
    const toggleBtns = toggleDefs.map(([key, zhLbl, enLbl]) => {
      const button = btn("", Lc(zhLbl, enLbl), () => {
        bodyToggles[key] = !bodyToggles[key];
        moveItems(() => paintReading(true));
      });
      bodyFilters.append(button);
      return {key, button};
    });
    textTools.append(zhSwitchHost, bodyFilters);

    const bodyHost = el("div", "class-body");
    bodyHost.onclick = ev => {
      const copyBtn = /** @type {HTMLButtonElement | null} */ (
        closestEl(ev.target, "button[data-copy-feat], button[data-copy-anchor]")
      );
      if (!copyBtn) return;
      ev.preventDefault();
      ev.stopPropagation();
      const secAnchor = copyBtn.dataset.copyAnchor || "";
      const featId =
        copyBtn.dataset.copyFeat ||
        closestEl(copyBtn, "[data-inlined-entity-id]")?.getAttribute("data-inlined-entity-id") ||
        closestEl(copyBtn, "[data-scroll-id]")?.getAttribute("data-scroll-id") ||
        "";
      if (!featId && !secAnchor) return;
      const subId = closestEl(copyBtn, "[data-sub]")?.getAttribute("data-sub") || "";
      copyHeadingLink(copyBtn, buildClassUrl(activeClsMeta.id, subId ? [subId] : [], featId, "", secAnchor).href, activeLang);
    };
    readPanel.append(ledgerPane, el("div", "class-text", [textTools, bodyHost]));
    doc.append(head, viewBar, readPanel, matrixPanel, comparePanel);

    // Portrait illustration (in-flow Grid cell inside `.bk-hero`, height-locked & ratio-flexible)
    const clsImages = side.primary.fluff?.images || side.secondary?.fluff?.images || [];
    const skipHeroArt = typeof window !== "undefined" && Boolean(window.matchMedia?.("(max-width: 600px)")?.matches);
    if (clsImages[0]?.path && !skipHeroArt) {
      const artName = side.primary.name || "";
      const img = new Image();
      img.alt = Lc(`${artName} 插图`, `${artName} illustration`);
      img.decoding = "async";
      const fig = btn("bk-class-art", "", () => openImageLightbox(img, {alt: img.alt}));
      fig.title = Lc("查看大图", "View full image");
      fig.setAttribute("aria-label", Lc(`查看${artName}大图`, `View ${artName} illustration`));
      const applyReady = () => {
        if (fig.dataset.kind === "ready" || !img.naturalWidth) return;
        fig.toggleAttribute("data-framed", hasOpaqueEdges(img));
        fig.dataset.kind = "ready";
      };
      img.onload = applyReady;
      img.onerror = () => {
        if (!tryImageMirror(img)) fig.remove();
      };
      fig.append(img);
      head.prepend(fig);
      img.src = mediaUrl(clsImages[0].path) || "";
      if (img.complete && img.naturalWidth > 0) applyReady();
    }

    /** Ledger rows and links of the table on screen, used by the scroll spy. */
    let ledger = {rows: /** @type {Map<number, HTMLElement[]>} */ (new Map()), links: /** @type {Map<string, HTMLElement>} */ (new Map())};

    /** @param {string} id */
    const findFeature = id =>
      /** @type {HTMLElement | null} */ (
        bodyHost.querySelector(`[data-scroll-id="${CSS.escape(id)}"]`) ||
          bodyHost.querySelector(`[data-inlined-entity-id="${CSS.escape(id)}"]`)
      );

    /**
     * @param {string} id
     * @param {string} [sec]
     */
    function jumpToFeature(id, sec = "") {
      if (currentView) openView("");
      let container = id ? findFeature(id) : bodyHost;
      if (!container && resolveFeatureById(id)) {
        // The feature is folded away by a body toggle: the reader asked for it, so bring it back.
        bodyToggles.features = true;
        bodyToggles.variant = true;
        paintReading();
        container = findFeature(id);
      }
      if (!container) return;
      const target = sec ? container.querySelector(`[data-heading="${CSS.escape(sec)}"]`) || container : container;
      if (!(target instanceof HTMLElement)) return;
      const outerFeat = target.closest(".class-feature");
      if (outerFeat instanceof HTMLElement) outerFeat.style.contentVisibility = "visible";
      target.style.contentVisibility = "visible";
      const {scrollTop} = root;
      scrollAndFlashTarget(target, {block: "start"});
      // Fade only: `holdAnchor` and `syncLedger` read positions while this runs.
      if (Math.abs(root.scrollTop - scrollTop) > 4) enter(bodyHost, {ms: 220, from: 0.35});
      syncLedger();
    }

    /** Mark the level row and feature link the reader is at. */
    function syncLedger() {
      if (currentView) return;
      // Jumps stop at the scroll margin that clears the sticky bars; what sits just below it is being read.
      const firstFeature = bodyHost.querySelector(".class-feature");
      if (!firstFeature) return;
      const line = root.getBoundingClientRect().top + (parseFloat(getComputedStyle(firstFeature).scrollMarginTop) || 12) + 40;
      /** @param {Iterable<Element>} nodes */
      const lastAbove = nodes => {
        /** @type {HTMLElement | null} */
        let hit = null;
        for (const n of nodes) {
          if (n.getBoundingClientRect().top > line) break;
          hit = /** @type {HTMLElement} */ (n);
        }
        return hit;
      };
      const feature = lastAbove(bodyHost.querySelectorAll(".class-feature"));
      const inlined = feature ? lastAbove([...feature.querySelectorAll("[data-inlined-entity-id]")].filter(n => ledger.links.has(n.getAttribute("data-inlined-entity-id") || ""))) : null;
      const levelRows = ledger.rows.get(Number(feature?.dataset.level)) || [];
      const link = ledger.links.get(inlined?.getAttribute("data-inlined-entity-id") || feature?.dataset.scrollId || "");
      for (const n of [...[...ledger.rows.values()].flat(), ...ledger.links.values()]) {
        if (n === link || levelRows.includes(n)) n.setAttribute("aria-current", "location");
        else n.removeAttribute("aria-current");
      }
      const lastRow = levelRows.at(-1);
      if (typeof window !== "undefined" && window.innerWidth <= 860) return;
      if (!lastRow || ledgerPane.scrollHeight <= ledgerPane.clientHeight) return;
      const pane = ledgerPane.getBoundingClientRect();
      const top = levelRows[0].getBoundingClientRect().top;
      const bottom = lastRow.getBoundingClientRect().bottom;
      // Follow the reader only once the level is out of sight; a row they just clicked is still partly visible.
      if (bottom <= pane.top + 48) ledgerPane.scrollTop += top - pane.top - 48;
      else if (top >= pane.bottom) ledgerPane.scrollTop += bottom - pane.bottom + 8;
    }

    /** @param {() => void} repaint */
    function moveItems(repaint) {
      const settle = captureListMotion(doc, MOVING_ITEMS);
      repaint();
      settle();
    }

    /** @param {SubclassDescriptor} sc */
    const subTierTag = sc => ctx.reviewTag?.(sc.id, legacyReviewKey(activeClsMeta, sc)) || ratingTagOf(sc.id);

    /** @type {HTMLElement | null} */
    let tierStrip = null;
    /** @type {HTMLElement | null} */
    let ratingStrip = null;
    /** @type {HTMLElement | null} */
    let nichePanel = null;
    /** @type {HTMLElement | null} */
    let ratingCard = null;
    function paintViewBar() {
      const active = selectedSubs();
      viewSeg.setOptions(viewDefs.map(({view, label, count}) => ({value: view, label, count: count?.()})), currentView, {animate: true});

      picks.replaceChildren();
      for (const sc of active) {
        const name = btn("class-pick__name", sc.short, () => jumpToFeature(sc.entries[0]?.id || ""));
        name.title = [sc.name, sc.tagline].filter(Boolean).join("\n");
        const tier = subTierTag(sc);
        if (tier) name.prepend(tier);
        const src = el("span", "class-pick__source", sc.abv);
        setSourceAnchor(src, {code: sc.tagEl.dataset.sourceCode || sc.s, oursSource: sc.tagEl.dataset.oursSource || null});
        const drop = domBtn(Lc(`移除${sc.short}`, `Remove ${sc.short}`), () => toggleSubclass(sc.id), {
          cls: "class-pick__drop",
          icon: icon("close", {size: 11}),
        });
        const pick = el("span", "class-pick", [name, src, ...(sc.from2014 ? [el("span", "class-sub__note", "2014")] : []), drop]);
        pick.dataset.k = sc.kind;
        pick.dataset.key = sc.id;
        picks.append(pick);
      }
      if (active.length === 1 && hasBacklinkHint(active[0].entity.backlinks)) {
        const subBl = createBacklinksTrigger(active[0].id, active[0].entity.backlinks, {
          variant: "toolbar",
          cls: "bk-sub-bl",
          size: 14,
          lang: activeLang,
          kind: "subclass",
          subject: active[0].short || active[0].name,
        });
        if (subBl) picks.append(subBl);
      }

      // 站长榜 strip & 子职评级 strip
      tierStrip?.remove();
      tierStrip = null;
      ratingStrip?.remove();
      ratingStrip = null;
      nichePanel?.remove();
      nichePanel = null;
      /** @type {HTMLElement[]} */
      const strips = [];

      const tNames = ctx.tierNames?.() || [];
      /** @type {[string[], string[], string[]]} */
      const topByTier = [[], [], []];
      for (const sc of inScopeSubs) {
        const t = ctx.reviewTierOf?.(sc.id, legacyReviewKey(activeClsMeta, sc));
        if (t != null && t < 3) topByTier[t].push(sc.short);
      }
      if (topByTier.some(arr => arr.length)) {
        const strip = el("div", "zp-strip");
        tierStrip = strip;
        strip.append(el("span", "zp-strip__t", "站长榜"));
        topByTier.forEach((arr, t) => {
          if (!arr.length) return;
          const g = el("span", "zp-strip__g");
          const tg = renderTierTag(t, tNames);
          if (tg) g.append(tg);
          g.append(arr.slice(0, 4).join("、"));
          if (arr.length > 4) g.append(el("small", "", `等 ${arr.length} 个`));
          strip.append(g);
        });
        const more = el("a", "zp-strip__more", "看完整榜单 ›");
        more.href = `board.html#${encodeURIComponent("sub:" + (activeClsMeta.zh || activeClsMeta.en || ""))}`;
        strip.append(more);
        strips.push(strip);
      }

      const ratingList = ctx.reviewsOn ? findRatingList(ratingsData, activeClsMeta.id, activeClsMeta.slug) : null;
      if (ratingList) {
        /** @type {[string[], string[]]} */
        const topRatingByTier = [[], []];
        /** @type {Set<number>} */
        const seenRanks = new Set();
        let inScopeRatedCount = 0;
        for (const sc of inScopeSubs) {
          const entry = ratingsData?.entryByEntityId.get(sc.id);
          if (!entry || seenRanks.has(entry.rank)) continue;
          seenRanks.add(entry.rank);
          inScopeRatedCount++;
          if (entry.tierIndex < 2) topRatingByTier[entry.tierIndex].push(sc.short);
        }
        if (inScopeRatedCount > 0) {
          const strip = el("div", "zp-strip zp-strip--rating");
          ratingStrip = strip;
          strip.append(el("span", "zp-strip__t", "子职评级"));
          topRatingByTier.forEach((arr, t) => {
            if (!arr.length) return;
            const g = el("span", "zp-strip__g");
            const tg = renderTierTag(t, [...RATING_TIER_NAMES]);
            if (tg) g.append(tg);
            g.append(arr.slice(0, 4).join("、"));
            if (arr.length > 4) g.append(el("small", "", `等 ${arr.length} 个`));
            strip.append(g);
          });
          const nicheBtn = btn("zp-strip__toggle");
          nicheBtn.append(el("span", "", "职业生态位"), createChevron());
          const panel = el("section", "zp-niche-panel");
          panel.setAttribute("aria-label", ratingList.nicheTitle || "职业生态位");
          if (ratingList.nicheTitle) panel.append(el("h3", "zp-niche-panel__h", ratingList.nicheTitle));
          if (ratingList.niche) panel.append(renderRatingMarkdown(ratingList.niche));
          if (ratingList.summary) {
            panel.append(el("h4", "zp-niche-panel__subh", "总览与选卡结论"));
            panel.append(renderRatingMarkdown(ratingList.summary));
          }
          bindDisclosure(nicheBtn, panel, {
            open: nicheOpen,
            onToggle: open => {
              nicheOpen = open;
            },
          });
          nichePanel = panel;
          const more = el("a", "zp-strip__more", "看完整榜单 ›");
          more.href = `board.html#${encodeURIComponent("sub:" + ratingList.class)}`;
          strip.append(nicheBtn, more);
          strips.push(strip, panel);
        }
      }

      if (strips.length) viewBar.after(...strips);

      const names = [displayNames(activeClsMeta, globalLang).primary, active.map(sc => sc.short).join(L("、", ", "))];
      drawerLabel.textContent = names.filter(Boolean).join(" / ");
      syncViewport();
    }

    function paintSingleSubclassRatingCard() {
      const singleSc = selectedSubIds.size === 1 ? subById.get([...selectedSubIds][0]) : null;
      const entry = ctx.reviewsOn && singleSc && ratingsData ? ratingsData.entryByEntityId.get(singleSc.id) : null;
      const ratingList = entry ? findRatingList(ratingsData, activeClsMeta.id, activeClsMeta.slug) : null;
      if (!singleSc || !entry || !ratingList) {
        ratingCard?.remove();
        ratingCard = null;
        return;
      }
      const card = el("section", "zp-rating-card");
      card.setAttribute("aria-label", `子职强度评级 · ${entry.zh}`);

      const headRow = el("div", "zp-rating-card__head");
      const tag = renderTierTag(entry.tierIndex, [...RATING_TIER_NAMES]);
      if (tag) headRow.append(tag);
      headRow.append(
        el("b", "zp-rating-card__title", `子职强度评级 · ${entry.zh}`),
        el("span", "zp-rating-rank", `#${entry.rank}`),
        el(
          "span",
          "zp-rating-formula",
          `总分 ${formatRatingNum(entry.score)}（基础 ${formatRatingNum(entry.base)} + 搭配 ${formatRatingBonus(entry.bonus)}）`
        )
      );
      const boardLink = el("a", "zp-strip__more zp-rating-card__more", "看完整榜单 ›");
      boardLink.href = `board.html#${encodeURIComponent("sub:" + ratingList.class)}`;
      headRow.append(boardLink);

      card.append(headRow, renderWindowPills(entry.windows, ratingList.weights));
      if (entry.from || entry.combo || entry.evidence) {
        const meta = el("div", "zp-rating-card__meta");
        if (entry.from) meta.append(el("span", "", entry.from));
        if (entry.combo) {
          const comboEl = el("span", "");
          comboEl.append(el("strong", "", "搭配："), document.createTextNode(entry.combo));
          meta.append(comboEl);
        }
        if (entry.evidence) {
          const evEl = el("span", "");
          evEl.append(el("strong", "", "证据："), document.createTextNode(entry.evidence));
          meta.append(evEl);
        }
        card.append(meta);
      }
      if (entry.detail) card.append(renderRatingMarkdown(entry.detail));

      ratingCard?.remove();
      ratingCard = card;
      textTools.after(card);
    }

    function paintSingleSubclassReview() {
      paintSingleSubclassRatingCard();
      const singleSc = selectedSubIds.size === 1 ? subById.get([...selectedSubIds][0]) : null;
      if (!singleSc) {
        ctx.paintReview?.(null);
        return;
      }
      ctx.paintReview?.({
        anchor: textTools,
        after: true,
        key: singleSc.id,
        legacyKey: legacyReviewKey(activeClsMeta, singleSc),
        metadata: {
          kind: "subclasses",
          entityId: singleSc.id,
          classId: activeClsMeta.id,
          classSlug: activeClsMeta.slug,
          classSource: activeClsMeta.s,
          name: singleSc.name,
          source: singleSc.oursSrc || singleSc.s,
          class_name: activeClsMeta.zh || activeClsMeta.en || "",
        },
        noteScope: bodyHost,
        textRoots: () =>
          /** @type {HTMLElement[]} */ ([...bodyHost.querySelectorAll(`.class-feature[data-sub="${CSS.escape(singleSc.id)}"]`)]),
      });
    }

    /**
     * Optional class features follow the source scope; the class's own book always counts as in scope.
     * @param {EntityRecord} cf
     */
    const featureListed = cf => {
      if (cf.stats?.isClassFeatureVariant && !bodyToggles.variant) return false;
      const src = cf.meta?.source || "";
      return src === activeClsMeta.s || sourceInScope(src, [src], "classes", ctx, sourcesMap);
    };

    /**
     * Selecting a subclass adds text above the reader as well as below. Remember the feature under the top
     * edge so it can be put back there after the body is rebuilt.
     * @returns {() => void}
     */
    function holdReadingPlace() {
      const {scrollTop} = root;
      const {classAnchor, classAnchorOffset = 0} = scrollAnchor(root);
      const held = classAnchor != null ? root.querySelectorAll(".class-feature")[classAnchor] : null;
      if (!(held instanceof HTMLElement)) return () => { root.scrollTop = scrollTop; };
      const {scrollId = "", level = ""} = held.dataset;
      return () => {
        const next = findFeature(scrollId) || findFeature(`level:${level}`);
        if (next) holdAnchor(root, next, -classAnchorOffset);
      };
    }

    /** @param {boolean} [stayInPlace] */
    function paintReading(stayInPlace = false) {
      rememberFeatureHeights();
      const ledgerSnap = captureScroll(ledgerPane);
      const keepPlace = stayInPlace ? holdReadingPlace() : null;
      const activeSubItems = selectedSubs();
      const labels = subclassLabels(activeSubItems);
      paintZhVariantSwitcher(activeSubItems);
      for (const {key, button} of toggleBtns) button.setAttribute("aria-pressed", String(bodyToggles[key]));

      const {table, rows, links} = buildGrowthTable(activeClsEntity, side.primary, activeClassFeatures, activeSubItems, activeLang, jumpToFeature, {
        classId: activeClsMeta.id,
        zhVariant,
        placeholderIds,
        listsVariant: featureListed,
      });
      ledger = {rows, links};
      const ledgerToggle = btn("class-ledger-toggle", "", () => {
        mobileLedgerFolded = !mobileLedgerFolded;
        ledgerToggle.setAttribute("aria-expanded", String(!mobileLedgerFolded));
        ledgerPane.classList.toggle("is-folded", mobileLedgerFolded);
      });
      ledgerToggle.setAttribute("aria-expanded", String(!mobileLedgerFolded));
      ledgerToggle.append(el("span", "", Lc("成长表与目录（1–20 级）", "Progression & Outline (Lv 1–20)")), createChevron());
      const ledgerScroll = el("div", "class-ledger-scroll", [table]);
      ledgerPane.classList.toggle("is-folded", mobileLedgerFolded);
      ledgerPane.replaceChildren(ledgerToggle, ledgerScroll);

      bodyHost.replaceChildren();

      if (bodyToggles.fluff && side.primary.fluff?.entries?.length) {
        const fluffSec = el("section", "class-feature");
        fluffSec.dataset.scrollId = "__fluff__";
        fluffSec.append(renderAstBlocks(side.primary.fluff.entries, {lang: activeLang, copySectionLinks: true}));
        bodyHost.append(fluffSec);
      }

      const clsSrc =
        activeClsEntity.meta?.oursSource ||
        activeClsEntity.meta?.source ||
        activeClsMeta.oursSrc ||
        activeClsMeta.s ||
        "";

      /**
       * @param {{
       *   entity: EntityRecord;
       *   scrollId?: string;
       *   level: number;
       *   owner?: {name: string; label: string} | null;
       *   isPlaceholder?: boolean;
       *   sourceCode?: string;
       *   forceSource?: boolean;
       *   subId?: string;
       *   subKind?: string;
       * }} opts
       * @returns {HTMLElement}
       */
      function renderFeatureSection({
        entity,
        scrollId = entity.id,
        level,
        owner = null,
        isPlaceholder = false,
        sourceCode = "",
        forceSource = false,
        subId = "",
        subKind = "",
      }) {
        const featSide = resolveTextSide(entity, activeLang, null, zhVariant).primary;
        const featName = featSide.name || "";
        // A subclass often opens with a feature named after itself; saying the name once is enough.
        const featureTitle = !owner ? featName : featName === owner.name ? owner.label : `${owner.label} · ${featName}`;
        const sec = el("section", "class-feature");
        sec.dataset.level = String(level);
        sec.dataset.scrollId = scrollId;
        const knownHeight = featureHeights.get(scrollId);
        if (knownHeight) sec.style.containIntrinsicBlockSize = `auto ${knownHeight}px`;
        if (subId) sec.dataset.sub = subId;
        if (subKind) sec.dataset.subKind = subKind;
        sec.classList.toggle("is-placeholder", isPlaceholder);

        const wrap = el("div", "ve-rd__b");
        const h2 = el("h2", "ve-rd__h ve-rd__h--1");
        const featCopyBtn = makeLinkCopyBtn(Lc("复制特性链接", "Copy feature link"), {copyFeat: scrollId});
        const ownBl = hasBacklinkHint(entity.backlinks);
        const featBlId = ownBl ? entity.id : scrollId;
        const featBlHint = ownBl ? entity.backlinks : resolveFeatureById(scrollId)?.backlinks;
        const featBlBtn = createBacklinksTrigger(featBlId, featBlHint, {
          variant: "heading",
          lang: activeLang,
          kind: "feature",
        });
        h2.append(
          el("span", "entry-title-inner", featureTitle),
          featCopyBtn,
          ...(featBlBtn ? [featBlBtn] : [])
        );

        const distinctSrc = resolveDistinctFeatureSource(sourceCode, clsSrc, sourcesMap, {
          lang: activeLang,
          force: forceSource,
        });
        if (distinctSrc) {
          const srcNode = el("span", "class-feature-source", distinctSrc.abv);
          setSourceAnchor(srcNode, {code: distinctSrc.id});
          srcNode.tabIndex = 0;
          if (distinctSrc.title) srcNode.setAttribute("aria-label", distinctSrc.title);
          h2.append(srcNode);
        }

        const featAstOpts = {
          lang: activeLang,
          copyFeatureLinks: true,
          copySectionLinks: true,
          resolveFeatureBacklink: (/** @type {string} */ fid) => resolveFeatureById(fid)?.backlinks,
        };
        if (showMechanics() && featureHasAnyMechanics(entity, featSide)) {
          const host = el("div", "uni-mech-feat-host");
          host.append(renderAstBlocks(featSide.entries, featAstOpts, 1));
          h2.append(
            createStructureButton("uni-mech-feat-btn", host, entity.id, () =>
              mountFeatureTreeMechanics(host, entity, resolveFeatureById, {
                manifest,
                lang: activeLang,
                isPrimaryTrack: !zhVariant ? undefined : false,
                cjkSpacing: uniStore.getState().cjkSpacing,
              })
            )
          );
          wrap.append(h2, host);
        } else {
          wrap.append(h2, renderAstBlocks(featSide.entries, featAstOpts, 1));
        }

        sec.append(wrap);
        return sec;
      }
      for (let lv = 1; lv <= 20; lv++) {
        /** @type {HTMLElement[]} */
        const features = [];
        const subEntries = activeSubItems.flatMap(sc => sc.entries.filter(f => f.level === lv).map(entry => ({sc, entry})));
        if (bodyToggles.features) {
          for (const cf of activeClassFeatures) {
            if ((Number(cf.stats?.level) || 1) !== lv || !featureListed(cf)) continue;
            features.push(
              renderFeatureSection({
                entity: cf,
                level: lv,
                isPlaceholder: subEntries.length > 0 && placeholderIds.has(cf.id),
                sourceCode: cf.meta?.oursSource || cf.meta?.source || "",
              })
            );
          }
        }
        for (const {sc, entry} of subEntries) {
          features.push(
            renderFeatureSection({
              entity: entry.entity,
              scrollId: entry.id,
              level: lv,
              owner: activeSubItems.length > 1 ? {name: sc.short, label: labels.get(sc.id) || sc.short} : null,
              sourceCode: entry.sourceCode,
              forceSource: entry.forceSource,
              subId: sc.id,
              subKind: sc.kind,
            })
          );
        }
        if (!features.length) continue;
        const levelNo = el("div", "class-level__no", activeLang === "en" ? [el("small", "class-level__lead", "Lv"), String(lv)] : [String(lv), el("small", "", "级")]);
        levelNo.dataset.key = `level:${lv}`;
        const block = el("section", "class-level", [levelNo, el("div", "class-level__features", features)]);
        block.dataset.scrollId = `level:${lv}`;
        block.setAttribute("aria-label", Lc(`等级 ${lv}`, `Level ${lv}`));
        bodyHost.append(block);
      }

      paintSingleSubclassReview();
      ledgerSnap.restore();
      keepPlace?.();
      layOutVisibleFeatures();
      syncLedger();
    }

    /** @type {ReturnType<typeof createSubclassMatrix> | null} */
    let matrix = null;
    function paintCurrentView() {
      switchPanels(viewDefs.map(def => def.panel), viewDefs.find(def => def.view === currentView)?.panel);
      if (currentView === "isviewactivesccomp") comparePanel.replaceChildren(buildComparisonTable(selectedSubs(), activeLang, zhVariant));
      if (currentView !== "subclasses" || matrix) return;
      matrix = createSubclassMatrix({
        subclasses: subDescriptors,
        columns: subclassLevelColumns(activeClassFeatures, placeholderIds, inScopeSubs.length ? inScopeSubs : subDescriptors, activeClsEntity),
        edition: activeClsMeta.ed,
        selected: selectedSubIds,
        state: matrixState,
        lang: activeLang,
        zhVariant,
        signal,
        tierTagOf: subTierTag,
        onToggle: toggleSubclass,
        onClear: () => selectSubclasses([]),
        onRead: readSubclass,
      });
      matrixPanel.replaceChildren(matrix.root);
    }

    /** @type {Map<ClassViewKind, {classScroll: number; classAnchor?: number | null; classAnchorOffset?: number}>} */
    const viewScroll = new Map();
    /** @param {ClassViewKind} view */
    function showView(view) {
      viewScroll.set(currentView, {classScroll: root.scrollTop, ...scrollAnchor(root)});
      currentView = view;
      paintViewBar();
      paintCurrentView();
      const saved = viewScroll.get(view);
      if (saved) restoreClassScroll(root, saved);
      else {
        // The bar sticks to the top edge, so its resting place is read from the hero above it.
        const barTop = head.getBoundingClientRect().bottom - root.getBoundingClientRect().top + root.scrollTop + 8;
        root.scrollTop = Math.min(root.scrollTop, barTop);
      }
      syncLedger();
    }

    function openFullText() {
      const content = el("div", "class-original-text");
      const propsClone = /** @type {HTMLElement} */ (props.cloneNode(true));
      propsClone.hidden = false;
      content.append(propsClone);
      for (const block of bodyHost.children) {
        const clone = /** @type {HTMLElement} */ (block.cloneNode(true));
        clone.querySelectorAll(".bk-h-action, .bk-h-tools--runin").forEach(n => n.remove());
        content.append(clone);
      }
      const {dialog: modal, head: mHead} = openModalDialog({
        title: side.primary.name || "",
        cls: "class-reading-dialog",
        closeLabel: Lc("关闭", "Close"),
        body: content,
      });
      mHead?.classList.add("class-modal-head");
      signal.addEventListener("abort", () => modal.remove(), {once: true});
    }

    activeDoc = {
      syncSelection() {
        moveItems(() => {
          paintViewBar();
          paintReading(true);
          matrix?.syncSelection();
          paintCurrentView();
        });
        if (currentView === "isviewactivesccomp") enter(comparePanel, {ms: 200, from: 0.35});
      },
      syncTiers() {
        paintViewBar();
        matrix?.paint();
      },
      syncRatings() {
        paintViewBar();
        matrix?.paint();
        paintSingleSubclassRatingCard();
      },
      syncLedger,
      showView,
      jumpToFeature,
      firstFeatureOf: subId => subById.get(subId)?.entries[0]?.id || "",
    };
    paintViewBar();
    paintCurrentView();
    paintReading(false);

    if (keepScroll && savedAnchor) {
      restoreClassScroll(root, savedAnchor);
      docScrollSnap?.restore();
    } else if (!currentView && (parsedHash.feat || parsedHash.sec)) {
      jumpToFeature(parsedHash.feat, parsedHash.sec);
    } else if (history.state?.classScroll) {
      restoreClassScroll(root, history.state);
    } else {
      root.scrollTop = 0;
    }
    syncLedger();
    layOutVisibleFeatures();
    for (const settle of settleRepaint) settle();

    if (!keepScroll && parsedHash.view === "isviewactivebook") openFullText();
  }

  // Bind `E` keyboard shortcut for bilingual class flip
  document.addEventListener(
    "keydown",
    ev => {
      if (ev.key.toLowerCase() !== "e" || ev.ctrlKey || ev.metaKey || ev.altKey) return;
      if (isTextEntryTarget(ev.target)) return;
      if (document.querySelector("dialog[open]")) return;
      const btnEl = doc.querySelector(".english-original-button");
      if (btnEl instanceof HTMLElement) {
        ev.preventDefault();
        btnEl.click();
      }
    },
    {signal}
  );
  ctx.onReviewTiers?.(() => {
    tree.paint();
    activeDoc?.syncTiers();
  });
  const unsubPrefs = uniStore.subscribe(["zhAltsOn", "cjkSpacing", "backlinksFuzzy"], () => {
    if (!showZhAlts()) zhVariant = null;
    renderClassDocument(true);
  });
  signal.addEventListener("abort", unsubPrefs, {once: true});
  let spyFrame = 0;
  root.addEventListener(
    "scroll",
    () => {
      spyFrame ||= requestAnimationFrame(() => {
        spyFrame = 0;
        if (!signal.aborted) activeDoc?.syncLedger();
      });
    },
    {signal, passive: true}
  );
  root.addEventListener(
    "scroll",
    scrollMemo(() => {
      if (!signal.aborted) {
        history.replaceState({...history.state, classScroll: root.scrollTop, ...scrollAnchor(root)}, "");
      }
    }),
    {signal, passive: true}
  );

  renderClassDocument(false);
  if (ratingsPromise) {
    ratingsPromise.then(([ds]) => {
      if (signal.aborted || !ds) return;
      ratingsData = ds;
      tree.paint();
      activeDoc?.syncRatings();
    });
  }
  settleSelections();
  describeTrail("classes", activeClsMeta.zh || activeClsMeta.en || "", activeClsMeta.en || "");
  if (lastRenderedClassId && lastRenderedClassId !== activeClsMeta.id) {
    const bodyEl = doc.querySelector(".class-body");
    if (bodyEl instanceof HTMLElement) entryBlocks(bodyEl);
  }
  lastRenderedClassId = activeClsMeta.id;
}
