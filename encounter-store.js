// @ts-check
import {kvStore} from "./kv-store.js?v=b2006b253e6b";
import {normalizeCrString} from "./monster-scaler.js?v=b2006b253e6b";

/** @typedef {import("../types/uni.js").EncounterItemScale} EncounterItemScale */
/** @typedef {import("../types/uni.js").EncounterItem} EncounterItem */
/** @typedef {import("../types/uni.js").EncounterDoc} EncounterDoc */
/** @typedef {import("../types/uni.js").EncounterSavesDoc} EncounterSavesDoc */
/** @typedef {import("../types/uni.js").EncounterSimplePartyRow} EncounterSimplePartyRow */
/** @typedef {import("../types/uni.js").EncounterAdvancedPartyRow} EncounterAdvancedPartyRow */
/** @typedef {import("../types/uni.js").EncounterCustomShapeGroup} EncounterCustomShapeGroup */

const prefix = "encounter.";

/**
 * @param {string} key
 * @returns {Promise<unknown>}
 */
export async function readSlot(key) {
  return (await kvStore()).getItem(prefix + key);
}

/**
 * @template T
 * @param {string} key
 * @param {T} value
 * @returns {Promise<T>}
 */
export async function writeSlot(key, value) {
  return (await kvStore()).setItem(prefix + key, value);
}

/**
 * @param {unknown} val
 * @param {number} min
 * @param {number} max
 * @returns {number | undefined}
 */
function parseBoundedInt(val, min, max) {
  if (val == null || val === "") return undefined;
  const n = Number(val);
  if (!Number.isInteger(n) || n < min || n > max) return undefined;
  return n;
}

/**
 * Extract normalized structured monster scaling (`{cr?, spell?, classLevel?}`) from an encounter item.
 * Reads structured `item.scale` first; falls back to parsing both canonical 4-part (`id__cr__spell__cl`)
 * and legacy 5-part (`name__source__cr__spell__cl`) `customHashId` strings.
 * @param {{scale?: EncounterItemScale | Record<string, unknown> | null; customHashId?: string | null} | null | undefined} item
 * @returns {EncounterItemScale | null}
 */
export function parseEncounterItemScale(item) {
  if (!item || typeof item !== "object") return null;
  const rawScale = /** @type {Record<string, unknown> | null} */ (
    item.scale && typeof item.scale === "object" ? item.scale : null
  );
  /** @type {unknown} */
  let rawCr = rawScale?.cr;
  /** @type {unknown} */
  let rawSpell = rawScale?.spell;
  /** @type {unknown} */
  let rawClassLevel = rawScale?.classLevel;

  if (
    rawCr == null &&
    rawSpell == null &&
    rawClassLevel == null &&
    typeof item.customHashId === "string" &&
    item.customHashId.includes("__")
  ) {
    const parts = item.customHashId.split("__");
    if (parts.length >= 4) {
      [rawCr, rawSpell, rawClassLevel] = parts.slice(-3);
    }
  }

  const cr = typeof rawCr === "string" || typeof rawCr === "number" ? normalizeCrString(rawCr) : null;
  const spell = parseBoundedInt(rawSpell, 1, 9);
  const classLevel = parseBoundedInt(rawClassLevel, 1, 20);
  if (!cr && spell == null && classLevel == null) return null;
  /** @type {EncounterItemScale} */
  const out = {};
  if (cr) out.cr = cr;
  if (spell != null) out.spell = spell;
  if (classLevel != null) out.classLevel = classLevel;
  return out;
}

/**
 * Format canonical 4-part `customHashId` (`entityId__cr__spell__classLevel`) for cache keys & file/URL export.
 * @param {string} entityId
 * @param {EncounterItemScale | Record<string, unknown> | null | undefined} scale
 * @returns {string | null}
 */
export function formatEncounterCustomHashId(entityId, scale) {
  const norm = parseEncounterItemScale({scale});
  if (!norm || !entityId) return null;
  return `${entityId}__${norm.cr ?? ""}__${norm.spell ?? ""}__${norm.classLevel ?? ""}`;
}

/**
 * @template T
 * @param {Array<T | {entity: T}> | null | undefined} rows
 * @returns {T[]}
 */
const unwrap = rows => (rows || []).map(r => (r && typeof r === "object" && "entity" in r ? r.entity : r));

/**
 * @param {Record<string, unknown> | null | undefined} [raw]
 * @returns {EncounterDoc}
 */
export function readEncounter(raw = {}) {
  const doc = /** @type {Record<string, any>} */ (structuredClone(raw || {}));
  if (doc.l) Object.assign(doc, doc.l);
  if (doc.items != null && !Array.isArray(doc.items)) throw Error("遭遇文件中的怪物列表无效");
  const parties = doc.statePartyComps || {};
  /** @type {EncounterSimplePartyRow[]} */
  const simple = unwrap(parties.custom?.state?.playersSimple || doc.playersSimple || doc.p || [{level: 1, count: 4}]);
  /** @type {EncounterAdvancedPartyRow[]} */
  const advanced = unwrap(
    parties.customAdvanced?.state?.playersAdvanced ||
      doc.playersAdvanced ||
      (Array.isArray(doc.d)
        ? doc.d.map((/** @type {{n?: string; l?: number; x?: unknown[]}} */ r) => ({
            name: r.n || "",
            level: Number(r.l ?? 1),
            extras: (r.x || []).map(value => ({value})),
          }))
        : null) || [{level: 1, name: "", extras: []}]
  );
  /** @type {Array<{name: string; [key: string]: unknown}>} */
  const columns = unwrap(
    parties.customAdvanced?.state?.colsExtraAdvanced ||
      doc.colsExtraAdvanced ||
      (Array.isArray(doc.c) ? doc.c.map((/** @type {string} */ name) => ({name})) : null) || []
  );
  for (const p of [...simple, ...advanced]) {
    if (!Number.isInteger(+p.level) || p.level < 1 || p.level > 20) throw Error("玩家等级应在 1–20 之间");
  }
  for (const p of simple) {
    if (!Number.isInteger(+p.count) || p.count < 1) throw Error("玩家人数无效");
  }
  const items = /** @type {EncounterItem[]} */ (doc.items || []);
  for (const r of items) {
    if (typeof r.h !== "string" || !Number.isSafeInteger(+(r.c ?? 1)) || +(r.c ?? 1) < 1) {
      throw Error("怪物条目或数量无效");
    }
    const sc = parseEncounterItemScale(r);
    if (sc) {
      r.scale = sc;
      const hashId = formatEncounterCustomHashId(r.h, sc);
      if (hashId) r.customHashId = hashId;
    } else {
      delete r.scale;
      delete r.customHashId;
    }
  }
  /** @type {EncounterCustomShapeGroup[]} */
  const customShapeGroups = unwrap(doc.customShapeGroups);
  for (const group of customShapeGroups) {
    for (const key of ["countMinMaxMin", "countMinMaxMax", "ratioPercentage"]) {
      const value = Number(group[key]);
      if (!Number.isSafeInteger(value) || value < 0) throw Error("自定义遭遇数值无效");
      group[key] = value;
    }
    if (group.ratioPercentage > 100 || group.countMinMaxMax < group.countMinMaxMin) throw Error("自定义遭遇数值超出范围");
  }
  const active = doc.activePartyId || (doc.isAdvanced || doc.a ? "customAdvanced" : "custom");
  return {
    ...doc,
    items,
    customShapeGroups,
    saveId: doc.saveId || doc.bestiaryId || crypto.randomUUID(),
    activePartyId: active,
    statePartyComps: {
      ...parties,
      custom: {state: {playersSimple: simple}},
      customAdvanced: {state: {playersAdvanced: advanced, colsExtraAdvanced: columns}},
    },
  };
}

/**
 * @returns {Promise<EncounterSavesDoc>}
 */
export async function namedSaves() {
  const s = /** @type {EncounterSavesDoc | null} */ (await readSlot("listSaveManager"));
  if (s?.state?.saves) return s;
  return {state: {saves: [], activeId: null, isLoadAsCopy: false}};
}

/**
 * @param {EncounterDoc} doc
 * @returns {Promise<void>}
 */
export async function saveNamed(doc) {
  const write = async () => {
    const m = await namedSaves();
    const items = m.state.saves;
    let slot = items.find(x => x.entity.saveId === doc.saveId);
    if (!slot) {
      slot = {id: crypto.randomUUID(), entity: /** @type {EncounterDoc} */ ({})};
      items.push(slot);
    }
    slot.entity = {...structuredClone(doc), manager_isSaved: true};
    m.state.activeId = slot.id;
    await writeSlot("listSaveManager", m);
  };
  return typeof navigator !== "undefined" && navigator.locks
    ? navigator.locks.request("5etools-uni:encounter-saves", write)
    : write();
}
