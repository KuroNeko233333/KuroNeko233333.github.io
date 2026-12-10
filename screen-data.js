// DM Screen Data Adapter — Connects Initiative Tracker & DM Screen panels directly to `5etools-uni`
import {newRow, sameGroup, initiativeBonus} from "./initiative-state.js?v=9704384460ab";
import {readEncounter} from "./encounter-store.js?v=9704384460ab";
import {getManifest, loadShard, loadEntityById, resolveTextSide} from "./data-client.js?v=9704384460ab";
import {scaleMonsterEntity} from "./monster-scaler.js?v=9704384460ab";
import {extractMonsterToken} from "./card-renderer.js?v=9704384460ab";
import {roll} from "./statgen-dice.js?v=9704384460ab";
import {uniStore} from "./uni-store.js?v=9704384460ab";

export const manifest = () => getManifest();
export const object = relPath => loadShard(relPath);

export function entityToTrackerModel(entity, scaledOpts = {}) {
  const scaled =
    scaledOpts.cr != null || scaledOpts.spell != null || scaledOpts.classLevel != null
      ? scaleMonsterEntity(entity, scaledOpts).entity
      : entity;
  const st = scaled.stats || {};
  const side = resolveTextSide(scaled, uniStore.getState().lang);
  return {
    id: scaled.id,
    name: (entity.text?.zh?.name || entity.text?.en?.name || ""),
    _displayName: side.primary.name,
    source: entity.meta?.source || "",
    hp: st.hp || {average: 10},
    ac: st.ac || [{ac: 10}],
    cr: st.cr || {cr: "0"},
    dex: st.abilities?.dex ?? 10,
    abilities: st.abilities || {},
    passive: st.passivePerception ?? 10,
    speed: st.speed || {},
    initiative: st.initiative || null,
    legendaryActions: st.legendaryActionsCount || (side.primary.legendary?.length ? 3 : 0),
    tokenUrl: extractMonsterToken(scaled),
    _scaledCr: scaledOpts.cr != null ? Number(String(scaledOpts.cr).split("/").reduce((a, b) => a / b)) : undefined,
    _scaledSpellSummonLevel: scaledOpts.spell != null ? Number(scaledOpts.spell) : undefined,
    _scaledClassSummonLevel: scaledOpts.classLevel != null ? Number(scaledOpts.classLevel) : undefined,
  };
}

let cachedMonstersAdapter = null;
export async function monsters() {
  if (cachedMonstersAdapter) return cachedMonstersAdapter;
  const m = await getManifest();
  const cat = await loadShard(m.pages.bestiary.catalog, 8);
  cachedMonstersAdapter = {
    packs: cat.packs,
    rows: cat.rows.map(r => ({
      ...r,
      h: r.id,
      n: r.zh || r.en,
      e: r.en || "",
      type: r.typeZh || r.type,
    })),
  };
  return cachedMonstersAdapter;
}

export async function monsterModel(cat, row) {
  const pack = await loadShard(cat.packs[row.p]);
  const entity = pack?.[row.id];
  if (!entity) throw new Error("未找到生物详情：" + row.id);
  return entityToTrackerModel(entity);
}

export async function scaleScreenMonster(entityOrWrapper, options) {
  const entity = entityOrWrapper.entity || entityOrWrapper;
  return {
    model: entityToTrackerModel(entity, options || {}),
    entity: scaleMonsterEntity(entity, options || {}).entity,
  };
}

export async function rollDice(formula) {
  const res = await roll(null, formula, 1, () => {}, new AbortController().signal);
  return res[0].total;
}

export const d20 = (modifier = 0) => 1 + Math.floor(Math.random() * 20) + modifier;

export async function monsterRow(state, mon, previous, scores = {}) {
  const hp = scores.hp ?? (state.m && mon.hp?.formula ? await rollDice(mon.hp.formula) : mon.hp?.average ?? null);
  const row = newRow({
    n: mon.name,
    s: mon.source,
    v: !state.piV,
    h: state.wId ? 0 : hp,
    g: hp,
    i: scores.i ?? (state.ri ? d20(initiativeBonus(mon)) : null),
  });
  Object.assign(row, {
    n_d: mon._displayName,
    n_scr: mon._scaledCr,
    n_ssp: mon._scaledSpellSummonLevel,
    n_scl: mon._scaledClassSummonLevel,
  });
  row.o = 1 + Math.max(0, ...previous.filter(r => sameGroup(row, r)).map(r => r.o ?? 1));
  if (state.c.length) {
    const {fillColumns} = await import("./screen-stats.js?v=9704384460ab");
    await fillColumns(state.c, row, mon);
  }
  return row;
}

export async function importEncounter(state, raw, chooseColumns) {
  const enc = readEncounter(raw);
  const rows = [];
  const party = enc.statePartyComps[enc.activePartyId]?.state;
  let columns;

  if (state.p && !state.rdp.length && party) {
    if (enc.activePartyId === "customAdvanced") {
      const extras = party.colsExtraAdvanced || [];
      columns = extras.map(c => (c.name?.toLowerCase() === "hp" ? null : {id: crypto.randomUUID(), a: c.name, v: 2, e: true, p: ""}));
      for (const p of party.playersAdvanced) {
        const row = newRow({n: p.name || ""});
        extras.forEach((_, i) => {
          const v = p.extras?.[i]?.value;
          if (columns[i]) row.k.push({id: columns[i].id, v: v || ""});
          else if (v != null && String(v).trim()) {
            const n = Number(String(v).split("/")[0]);
            if (Number.isFinite(n)) row.h = row.g = n;
          }
        });
        rows.push(row);
      }
    } else {
      for (const p of party.playersSimple || []) {
        for (let i = 0; i < p.count; i++) rows.push(newRow());
      }
    }
  }

  for (const group of enc.items) {
    const loaded = await loadEntityById(group.h, "bestiary");
    if (!loaded?.entity) throw new Error("书库中找不到遭遇条目：" + group.h);
    let mon = entityToTrackerModel(loaded.entity);
    if (group.customHashId) {
      const parts = group.customHashId.split("__");
      const cr = parts.length >= 4 ? parts[1] : parts[2];
      const spell = parts.length >= 4 ? parts[2] : parts[3];
      const cl = parts.length >= 4 ? parts[3] : parts[4];
      mon = entityToTrackerModel(loaded.entity, {cr: cr || null, spell: spell || null, classLevel: cl || null});
    }
    let scores = {};
    for (let i = 0; i < Number(group.c || 1); i++) {
      const row = await monsterRow(state, mon, rows, scores);
      rows.push(row);
      if (state.g) scores = {hp: row.g, i: row.i};
    }
  }

  if (columns?.some(Boolean)) {
    const choice = await chooseColumns();
    if (choice === "cancel") return false;
    if (choice === "yes") {
      state.c = columns.filter(Boolean);
      state.k = true;
    }
  }
  if (state.c.length) {
    const {fillColumns} = await import("./screen-stats.js?v=9704384460ab");
    for (const row of rows.filter(r => !r.s)) await fillColumns(state.c, row, null);
  }
  if (!state.a) {
    state.s = "NUMBER";
    state.d = "DESC";
    state.n = 1;
  }
  state.r = [...(state.a ? state.r : structuredClone(state.rdp).map(r => ({...r, id: crypto.randomUUID()}))), ...rows];
}
