// Pure-JS monster CR & Summon scaler operating directly on `5etools-uni` normalized `stats`.
// Replaces the legacy hidden-iframe `ScaleCreature` runtime.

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

export function pbForCr(crStr) {
  return BY_CR.get(String(crStr))?.pb ?? 2;
}

export function profDiceForCr(crStr) {
  const pb = pbForCr(crStr);
  return `1d${pb * 2}`;
}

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

export function scaleMonsterEntity(entity, settings = {}) {
  const {cr, spell, classLevel} = settings;
  if (cr == null && spell == null && classLevel == null) {
    return {entity, renderHooks: {}};
  }
  const cloned = structuredClone(entity);
  const st = cloned.stats || {};

  // 1) CR Scaling
  if (cr != null) {
    const baseCrStr = st.cr?.cr ?? st.cr;
    const fromRow = BY_CR.get(String(baseCrStr));
    const toRow = BY_CR.get(String(cr));
    if (!fromRow || !toRow || fromRow.cr === toRow.cr) return {entity: cloned, renderHooks: {}};

    const hpRatio = toRow.hpMid / Math.max(1, fromRow.hpMid);
    const dprRatio = toRow.dprMid / Math.max(1, fromRow.dprMid);
    const acDelta = toRow.ac - fromRow.ac;
    const atkDelta = toRow.atk - fromRow.atk;
    const dcDelta = toRow.dc - fromRow.dc;
    const pbDelta = toRow.pb - fromRow.pb;

    st.cr = {...(typeof st.cr === "object" ? st.cr : {}), cr: toRow.cr};
    if (Array.isArray(st.ac) && st.ac.length) {
      for (const a of st.ac) {
        if (typeof a.ac === "number") a.ac = Math.max(10, a.ac + acDelta);
        if (typeof a.value === "number") a.value = Math.max(10, a.value + acDelta);
      }
    }
    if (st.hp && typeof st.hp.average === "number") {
      st.hp.average = Math.max(1, Math.round(st.hp.average * hpRatio));
      if (st.hp.formula) st.hp.formula = scaleDiceFormula(st.hp.formula, hpRatio);
    }
    if (st.saves) {
      for (const [k, v] of Object.entries(st.saves)) {
        const n = parseInt(v, 10);
        if (Number.isFinite(n)) st.saves[k] = `${n + pbDelta >= 0 ? "+" : ""}${n + pbDelta}`;
      }
    }
    if (st.skills) {
      for (const [k, v] of Object.entries(st.skills)) {
        if (k === "other") continue;
        const n = parseInt(v, 10);
        if (Number.isFinite(n)) st.skills[k] = `${n + pbDelta >= 0 ? "+" : ""}${n + pbDelta}`;
      }
    }
    for (const side of ["zh", "en"]) {
      if (cloned.text?.[side]?.name) {
        cloned.text[side].name += side === "zh" ? `（调整为 CR ${toRow.cr}）` : ` (Scaled to CR ${toRow.cr})`;
      }
    }
    return {
      entity: cloned,
      renderHooks: {
        attackDelta: atkDelta,
        dcDelta,
        scaleDamage: expr => scaleDiceFormula(expr, dprRatio),
      },
    };
  }

  // 2) Spell Summon Scaling (`summonedBySpellLevel`)
  if (spell != null) {
    const lvl = Number(spell);
    const baseLvl = Number(st.summonedBy?.summonedBySpellLevel || 1);
    const above = Math.max(0, lvl - baseLvl);
    if (Array.isArray(st.ac)) {
      for (const a of st.ac) {
        const sp = String(a.special || "");
        const m = /^(\d+)\s*\+\s*(?:the level of the spell|法术(?:环阶|等级|环数)|每法术环阶\s*1)(.*)$/i.exec(sp);
        if (m) {
          a.ac = Number(m[1]) + lvl;
          delete a.special;
          if (m[2].trim()) a.from = [m[2].trim().replace(/^[（(]|[)）]$/g, "")];
        }
      }
    }
    if (st.hp?.special) {
      const sp = String(st.hp.special);
      const baseMatch = /^(\d+)/.exec(sp);
      const perMatch = /(?:(\d+)\s*(?:for each spell level above|每比.*?高.*?)(\d+)?|(\d+)\s*[×x]\s*(?:spell level|法术位环阶))/i.exec(sp);
      if (perMatch?.[3]) {
        const v = Number(perMatch[3]) * lvl;
        st.hp = {average: v, special: String(v)};
      } else if (baseMatch && perMatch?.[1]) {
        const v = Number(baseMatch[1]) + Number(perMatch[1]) * above;
        st.hp = {average: v, special: String(v)};
      }
    }
    for (const side of ["zh", "en"]) {
      if (cloned.text?.[side]?.name) {
        cloned.text[side].name += side === "zh" ? `（${lvl} 环召唤）` : ` (${lvl}th-Level Spell)`;
      }
    }
    return {entity: cloned, renderHooks: {}};
  }

  // 3) Class Level Summon Scaling
  if (classLevel != null) {
    const cl = Number(classLevel);
    const pb = 2 + Math.floor((Math.max(1, cl) - 1) / 4);
    st.pbNote = `+${pb}`;
    if (st.hp?.special) {
      const baseMatch = /^(\d+)/.exec(String(st.hp.special));
      const multMatch = /(\d+)\s*(?:times your .* level|[×x]\s*你的.*?等级)/i.exec(String(st.hp.special));
      if (baseMatch && multMatch) {
        const v = Number(baseMatch[1]) + Number(multMatch[1]) * cl;
        st.hp = {average: v, special: String(v)};
      }
    }
    for (const side of ["zh", "en"]) {
      if (cloned.text?.[side]?.name) {
        cloned.text[side].name += side === "zh" ? `（${cl} 级职业伙伴）` : ` (Level ${cl})`;
      }
    }
    return {entity: cloned, renderHooks: {}};
  }

  return {entity: cloned, renderHooks: {}};
}
