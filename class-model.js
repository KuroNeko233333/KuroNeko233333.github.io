// @ts-check
// Class & Subclass Model (`classes.html`) — pure helpers shared by the class tree, growth ledger and subclass matrix.
// No DOM access: safe to import in headless Node environments.

import {classifySourceKind} from "./uni-source.js?v=b2006b253e6b";

/** @typedef {import("../types/uni.js").AstBlockNode} AstBlockNode */
/** @typedef {import("../types/uni.js").ClassIndexEntry} ClassIndexEntry */
/** @typedef {import("../types/uni.js").ClassSubclassIndexEntry} ClassSubclassIndexEntry */
/** @typedef {import("../types/uni.js").ClassTreeFilter} ClassTreeFilter */
/** @typedef {import("../types/uni.js").ClassTreeRow} ClassTreeRow */
/** @typedef {import("../types/uni.js").EntityRecord} EntityRecord */
/** @typedef {import("../types/uni.js").FeatureNameRef} FeatureNameRef */
/** @typedef {import("../types/uni.js").LocalizedTextSide} LocalizedTextSide */
/** @typedef {import("../types/uni.js").SourcesMap} SourcesMap */

/**
 * @param {{s?: string; from2014?: boolean} | null | undefined} sc
 * @param {{s?: string} | null | undefined} clsMeta
 */
export function isSameBookSubclass(sc, clsMeta) {
  const clsSrc = String(clsMeta?.s || "").toLowerCase();
  return Boolean(clsSrc && String(sc?.s || "").toLowerCase() === clsSrc && !sc?.from2014);
}

/**
 * Source kinds in reading order: the edition of the class first, then the other edition, ours and third-party.
 * @param {string | undefined} edition
 * @returns {string[]}
 */
export function subclassGroupOrder(edition) {
  return [...(edition === "24" ? ["off24", "off14"] : ["off14", "off24"]), "ours", "3p"];
}

/**
 * `kind` colours the source label; `group` folds Unearthed Arcana into the official group of its edition.
 * @param {Pick<ClassSubclassIndexEntry, "s" | "oursSrc" | "ed" | "from2014">} sc
 * @param {SourcesMap | undefined} sourcesMap
 * @returns {{kind: string; group: string}}
 */
export function resolveSubclassKind(sc, sourcesMap) {
  const rawKind = classifySourceKind(sc.s, sc.oursSrc, sourcesMap, sc.ed);
  const kind = sc.from2014 && rawKind === "off24" ? "off14" : rawKind;
  return {kind, group: kind === "ua" ? (sc.ed === "24" ? "off24" : "off14") : kind};
}

/**
 * @template {{s?: string; group: string; ed?: string; from2014?: boolean}} T
 * @param {T[]} entries
 * @param {{s?: string; ed?: string} | null | undefined} clsMeta
 * @returns {T[]}
 */
export function sortSubclassEntries(entries, clsMeta) {
  const clsEd = clsMeta?.ed === "24" ? "24" : "14";
  const grpOrder = subclassGroupOrder(clsEd);
  /** @param {string} g */
  const grpRank = g => {
    const idx = grpOrder.indexOf(g);
    return idx === -1 ? grpOrder.length : idx;
  };
  return [...(entries || [])].sort((a, b) => {
    const sameA = isSameBookSubclass(a, clsMeta) ? 0 : 1;
    const sameB = isSameBookSubclass(b, clsMeta) ? 0 : 1;
    if (sameA !== sameB) return sameA - sameB;
    const gDiff = grpRank(a.group) - grpRank(b.group);
    if (gDiff !== 0) return gDiff;
    const edA = a.ed === clsEd ? 0 : 1;
    const edB = b.ed === clsEd ? 0 : 1;
    return edA - edB;
  });
}

/**
 * Class features that only announce "your subclass grants something here", read from the
 * `gainSubclassFeature` flag on `stats.classFeatures` (`Name|Class|Source|Level`).
 * @param {EntityRecord | null | undefined} clsEntity
 * @param {EntityRecord[]} classFeatures
 * @returns {Set<string>}
 */
export function subclassPlaceholderIds(clsEntity, classFeatures) {
  const refs = clsEntity?.stats?.classFeatures;
  /** @type {Set<string>} */
  const keys = new Set();
  for (const ref of Array.isArray(refs) ? refs : []) {
    if (!ref || typeof ref !== "object" || !ref.gainSubclassFeature) continue;
    const [name = "", , , level = ""] = String(ref.classFeature || "").split("|");
    keys.add(`${Number(level)}|${name.trim().toLowerCase()}`);
  }
  /** @type {Set<string>} */
  const ids = new Set();
  if (!keys.size) return ids;
  for (const cf of classFeatures) {
    const level = Number(cf.stats?.level) || 1;
    const names = [cf.text?.en?.name, cf.text?.zh?.name];
    if (names.some(n => n && keys.has(`${level}|${n.trim().toLowerCase()}`))) ids.add(cf.id);
  }
  return ids;
}

/**
 * Outermost inlined sub-feature IDs of a feature body, in reading order.
 * @param {AstBlockNode[] | undefined} blocks
 * @returns {string[]}
 */
function outerInlinedIds(blocks) {
  /** @type {string[]} */
  const out = [];
  /** @param {unknown} arr */
  const walk = arr => {
    if (!Array.isArray(arr)) return;
    for (const raw of arr) {
      if (!raw || typeof raw !== "object") continue;
      const b = /** @type {{inlinedEntityId?: unknown; c?: unknown; items?: unknown}} */ (raw);
      if (b.inlinedEntityId) {
        out.push(String(b.inlinedEntityId));
        continue;
      }
      walk(b.c);
      walk(b.items);
    }
  };
  walk(blocks);
  return out;
}

/**
 * Names a subclass feature contributes to the ledger and matrix. A feature that merely carries the
 * subclass name ("Path of the Berserker") is a container, so the sub-features inlined in it are listed instead.
 * @param {EntityRecord} feature
 * @param {string} scrollId
 * @param {EntityRecord} subclass
 * @param {(id: string) => EntityRecord | null | undefined} resolveFeature
 * @param {(entity: EntityRecord) => LocalizedTextSide} sideOf
 * @returns {FeatureNameRef[]}
 */
export function subclassFeatureNames(feature, scrollId, subclass, resolveFeature, sideOf) {
  const side = sideOf(feature);
  const own = [{id: scrollId, name: side.name || feature.id}];
  /** @param {string | undefined} n */
  const fold = n => String(n || "").trim().toLowerCase();
  const subclassNames = new Set(
    [subclass.text?.zh, subclass.text?.en].flatMap(t => [fold(t?.name), fold(t?.shortName)]).filter(Boolean)
  );
  const isContainer = [feature.text?.zh?.name, feature.text?.en?.name].some(n => subclassNames.has(fold(n)));
  if (!isContainer) return own;
  const inlined = outerInlinedIds(side.entries).flatMap(id => {
    const entity = resolveFeature(id);
    const name = entity ? sideOf(entity).name : "";
    return name ? [{id, name}] : [];
  });
  return inlined.length ? inlined : own;
}

/**
 * Short names that tell the selected subclasses apart; the source is added when a 2014 and a 2024
 * version (or two books) share the same name.
 * @param {Array<{id: string; short: string; abv?: string}>} subclasses
 * @returns {Map<string, string>}
 */
export function subclassLabels(subclasses) {
  const byName = Map.groupBy(subclasses, sc => sc.short);
  return new Map(
    subclasses.map(sc => [sc.id, sc.abv && (byName.get(sc.short)?.length || 0) > 1 ? `${sc.short} ${sc.abv}` : sc.short])
  );
}

/**
 * Whether an `oursLevelFeatures` label represents a generic subclass feature slot
 * (e.g. `"子职特性"`, `"冥术师道途特性"`, `"范型特性"`) that has no standalone base class feature.
 * @param {string} rawName
 * @param {ReadonlySet<string> | ReadonlyMap<string, unknown>} knownFeatureNames
 * @returns {boolean}
 */
export function isOursSubclassSlotName(rawName, knownFeatureNames) {
  const n = String(rawName || "").trim();
  if (!n) return false;
  return n === "子职特性" || (n.endsWith("特性") && !knownFeatureNames.has(n));
}

/**
 * Level columns of the subclass matrix: the levels where the class hands over to its subclass,
 * or every level its subclasses use when the class carries no such marker.
 * @param {EntityRecord[]} classFeatures
 * @param {Set<string>} placeholderIds
 * @param {Array<{entries: Array<{level: number}>}>} subclasses
 * @param {EntityRecord | null} [clsEntity]
 * @returns {number[]}
 */
export function subclassLevelColumns(classFeatures, placeholderIds, subclasses, clsEntity = null) {
  const knownNames = new Set(
    classFeatures
      .flatMap(cf => [cf.text?.zh?.name, cf.text?.en?.name])
      .filter(Boolean)
      .map(s => String(s).trim())
  );
  /** @type {number[]} */
  const oursMarked = [];
  const oursByLv = clsEntity?.stats?.oursLevelFeatures;
  if (oursByLv && typeof oursByLv === "object") {
    for (const [lvKey, names] of Object.entries(oursByLv)) {
      const lv = Number(lvKey);
      if (
        lv >= 2 &&
        Array.isArray(names) &&
        names.some(n => isOursSubclassSlotName(n, knownNames)) &&
        (!subclasses.length || subclasses.some(sc => sc.entries.some(f => f.level === lv)))
      ) {
        oursMarked.push(lv);
      }
    }
  }
  const marked = [
    ...classFeatures.filter(cf => placeholderIds.has(cf.id)).map(cf => Number(cf.stats?.level) || 1),
    ...oursMarked,
  ];
  const levels = marked.length ? marked : subclasses.flatMap(sc => sc.entries.map(f => f.level));
  return [...new Set(levels)].sort((a, b) => a - b);
}

/**
 * Column that shows a feature gained at `level`: the nearest column at or below it.
 * @param {number} level
 * @param {number[]} columns
 */
export function columnForLevel(level, columns) {
  return columns.findLast(c => c <= level) ?? columns[0];
}

/**
 * Narrow the class tree. A class stays when it matches itself or when one of its subclasses does;
 * in the latter case only the matching subclasses are listed and the class is shown expanded.
 * @param {ClassIndexEntry[]} classes
 * @param {ClassTreeFilter} filter
 * @param {{
 *   subsOf: (cls: ClassIndexEntry) => ClassSubclassIndexEntry[];
 *   textOf: (entry: ClassIndexEntry | ClassSubclassIndexEntry) => string;
 * }} lookup
 * @returns {ClassTreeRow[]}
 */
export function filterClassTree(classes, {query = "", src = "", zhOnly = false}, {subsOf, textOf}) {
  const q = query.trim().toLowerCase();
  const narrowed = Boolean(q || src);
  /** @param {{langs?: string[]}} e */
  const hasZh = e => !Array.isArray(e.langs) || e.langs.includes("zh");
  /** @param {ClassIndexEntry | ClassSubclassIndexEntry} e */
  const matches = e => (!src || e.s === src) && (!q || textOf(e).includes(q));
  /** @type {ClassTreeRow[]} */
  const rows = [];
  for (const cls of classes) {
    if (zhOnly && !hasZh(cls)) continue;
    const subs = zhOnly ? subsOf(cls).filter(hasZh) : subsOf(cls);
    const hits = narrowed ? subs.filter(matches) : [];
    if (narrowed && !hits.length && !matches(cls)) continue;
    rows.push({
      cls,
      group: cls.core ? "core" : cls.featured ? "featured" : "other",
      subs: hits.length ? hits : subs,
      revealed: hits.length > 0,
    });
  }
  return rows;
}
