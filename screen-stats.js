// Native Initiative Tracker Extra Columns (`AC`, `PP`, Ability Scores, Legendary Actions, Token, Checkboxes)
import {monsters, entityToTrackerModel} from "./screen-data.js?v=9704384460ab";
import {loadShard} from "./data-client.js?v=9704384460ab";
import {mediaUrl} from "./card-media.js?v=9704384460ab";
import {el, input} from "./screen-ui.js?v=9704384460ab";

const COLUMN_GROUPS = [
  [
    "防御与感官",
    [
      {p: "ac", name: "护甲等级 (AC)", abv: "AC"},
      {p: "pp", name: "被动察觉 (PP)", abv: "PP"},
      {p: "speed", name: "速度", abv: "SPD"},
      {p: "legendaryActions", name: "传奇动作次数", abv: "LA"},
      {p: "image", name: "指示物头像 (Token)", abv: "IMG"},
    ],
  ],
  [
    "六维属性",
    [
      {p: "str", name: "力量 (STR)", abv: "STR"},
      {p: "dex", name: "敏捷 (DEX)", abv: "DEX"},
      {p: "con", name: "体质 (CON)", abv: "CON"},
      {p: "int", name: "智力 (INT)", abv: "INT"},
      {p: "wis", name: "感知 (WIS)", abv: "WIS"},
      {p: "cha", name: "魅力 (CHA)", abv: "CHA"},
    ],
  ],
  [
    "回合追踪勾选框",
    [
      {p: "cbNeutral", name: "手动勾选框", abv: "✓"},
      {p: "cbAutoLow", name: "反应 / 回合开始清零", abv: "RCT"},
      {p: "cbAutoRoundLow", name: "每轮开始清零", abv: "RND"},
    ],
  ],
];

export async function columnOptions(select) {
  for (const [grpLabel, cols] of COLUMN_GROUPS) {
    const grp = el("optgroup");
    grp.label = grpLabel;
    for (const c of cols) {
      const opt = new Option(c.name, c.p);
      opt.dataset.abbreviation = c.abv;
      grp.append(opt);
    }
    select.append(grp);
  }
}

function initialCellFor(col, mon) {
  const p = col.p || "";
  if (p.startsWith("cb")) return {id: col.id, v: false};
  if (p === "legendaryActions") {
    const max = mon?.legendaryActions || 0;
    return {id: col.id, cur: max, max};
  }
  if (p === "image") {
    return {id: col.id, urlt: mon?.tokenUrl ? mediaUrl(mon.tokenUrl) : ""};
  }
  if (!mon) return {id: col.id, v: ""};
  if (p === "ac") return {id: col.id, v: mon.ac?.[0]?.ac ?? mon.ac?.[0]?.value ?? 10};
  if (p === "pp") return {id: col.id, v: mon.passive ?? 10};
  if (p === "speed") return {id: col.id, v: mon.speed?.walk ?? 30};
  if (["str", "dex", "con", "int", "wis", "cha"].includes(p)) {
    return {id: col.id, v: mon.abilities?.[p] ?? 10};
  }
  return {id: col.id, v: ""};
}

export async function fillColumns(columns, row, mon) {
  if (!columns.length) return;
  row.k ||= [];
  for (const col of columns) {
    if (row.k.some(c => c.id === col.id)) continue;
    row.k.push(initialCellFor(col, mon));
  }
}

export async function modelFor(row) {
  if (!row.s) return null;
  const cat = await monsters();
  const entry = cat.rows.find(r => r.s === row.s && (r.n === row.n || r.zh === row.n || r.en === row.n));
  if (!entry) return null;
  const pack = await loadShard(cat.packs[entry.p]);
  const entity = pack?.[entry.id];
  if (!entity) return null;
  return entityToTrackerModel(entity, {cr: row.n_scr, spell: row.n_ssp, classLevel: row.n_scl});
}

export async function rerollModifier(state, row) {
  if (!row.s) {
    const dexCol = state.c.find(c => c.p === "dex");
    const cell = dexCol && row.k?.find(c => c.id === dexCol.id);
    if (cell && Number.isFinite(Number(cell.v))) return Math.floor((Number(cell.v) - 10) / 2);
    return 0;
  }
  const mon = await modelFor(row);
  if (!mon) return 0;
  return Math.floor(((mon.dex ?? 10) - 10) / 2);
}

export function renderCell(col, row, save) {
  const cell = (row.k ||= []).find(c => c.id === col.id) || {id: col.id};
  if (!row.k.includes(cell)) row.k.push(cell);
  const disabled = !!row.s && !col.e;

  if (col.p?.startsWith("cb")) {
    const box = el("input", "stat");
    box.type = "checkbox";
    box.setAttribute("aria-label", col.a || "勾选框");
    box.checked = !!cell.v;
    box.disabled = disabled;
    box.onchange = () => {
      cell.v = box.checked;
      save();
    };
    return box;
  }
  if (col.p === "image") {
    const image = el("img", "stat-token");
    image.alt = "Token";
    if (cell.urlt) image.src = cell.urlt;
    return image;
  }
  if (col.p === "legendaryActions") {
    const pair = el("span", "stat-resource");
    for (const key of ["cur", "max"]) {
      if (key === "max") pair.append("/");
      const field = input(col.a, cell[key], v => {
        cell[key] = v === "" ? null : Number(v);
        save();
      });
      field.type = "number";
      field.disabled = disabled;
      pair.append(field);
    }
    return pair;
  }
  const field = input(col.a, cell.v, v => {
    cell.v = v;
    save();
  });
  field.className = "stat";
  field.disabled = disabled;
  return field;
}

export function advanceColumns(state, newRound) {
  for (const row of state.r) {
    for (const cell of row.k || []) {
      const p = state.c.find(c => c.id === cell.id)?.p;
      if (newRound && p === "legendaryActions") cell.cur = cell.max;
      if (newRound && p?.startsWith("cbAutoRound")) cell.v = p === "cbAutoRoundHigh";
      if (row.a && ["cbAutoHigh", "cbAutoLow"].includes(p)) cell.v = p === "cbAutoHigh";
    }
  }
}
