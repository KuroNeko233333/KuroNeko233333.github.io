// Loot Generator (`lootgen.html`) — Individual Treasure, Hoard, Gems, Art Objects & Magic Item Tables
import {evaluateRoll} from "./item-interactions.js?v=9704384460ab";
import {resolveTextSide} from "./data-client.js?v=9704384460ab";

function rollExpr(expr) {
  if (!expr) return 0;
  if (typeof expr === "number") return expr;
  return evaluateRoll(String(expr)).total;
}

function d100() {
  return 1 + Math.floor(Math.random() * 100);
}

function renderTaggedLine(rawStr) {
  const frag = document.createDocumentFragment();
  const re = /\{@([a-zA-Z0-9_]+)\s+([^|}]+)(?:\|([^|}]+))?(?:\|([^}]*))?\}/g;
  let last = 0;
  let m;
  const text = String(rawStr || "");
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) frag.append(text.slice(last, m.index));
    const [, tag, name, src, disp] = m;
    const label = disp || name;
    if (tag.toLowerCase() === "item") {
      const slug = name.trim().toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]+/g, "-").replace(/^-|-$/g, "");
      const s = (src || "dmg").trim().toLowerCase();
      const id = `item:${s}:${slug}`;
      const a = document.createElement("a");
      a.href = `items.html#${encodeURIComponent(id)}`;
      a.dataset.entityId = id;
      a.textContent = label;
      frag.append(a);
    } else {
      frag.append(label);
    }
    last = m.index + m[0].length;
  }
  if (last < text.length) frag.append(text.slice(last));
  return frag;
}

export function showLootgen(root, records, lang = "zh") {
  const L = (zh, en) => (lang === "en" ? en : zh);
  const indiv = (records || []).filter(r => r.kind === "individual-treasure").sort((a, b) => (a.stats?.crMin || 0) - (b.stats?.crMin || 0));
  const hoards = (records || []).filter(r => r.kind === "hoard-treasure").sort((a, b) => (a.stats?.crMin || 0) - (b.stats?.crMin || 0));
  const gemsByVal = new Map((records || []).filter(r => r.kind === "gems" && r.meta?.source === "DMG").map(r => [Number(r.stats?.type), r]));
  const artByVal = new Map((records || []).filter(r => r.kind === "art-objects" && r.meta?.source === "DMG").map(r => [Number(r.stats?.type), r]));
  const magicByType = new Map((records || []).filter(r => r.kind === "magic-item-table").map(r => [String(r.stats?.type), r]));

  const wrap = document.createElement("section");
  wrap.className = "bk5";
  wrap.innerHTML = `
    <div class="bk5-head">
      <h1 class="bk5-title">${L("战利品生成器", "Loot Generator")}</h1>
      <span class="bk5-n">${L("基于《地下城主指南》个体财宝、宝库、宝石、艺术品与魔法物品表 A–I", "DMG Individual, Hoard, Gems, Art & Magic Item Tables")}</span>
    </div>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:18px;margin-top:20px">
      <div style="padding:18px;background:var(--v3-card);border-radius:4px;box-shadow:inset 0 0 0 1px var(--v3-rule)">
        <h3 style="margin:0 0 12px;color:var(--v3-red)">${L("按挑战等级生成财宝", "Roll by Challenge Rating")}</h3>
        <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:12px">
          <label>${L("挑战等级分段：", "CR Tier: ")}
            <select id="loot-cr" class="chip">
              <option value="0">CR 0–4</option>
              <option value="5">CR 5–10</option>
              <option value="11">CR 11–16</option>
              <option value="17">CR 17+</option>
            </select>
          </label>
          <button type="button" id="roll-indiv" class="chip">${L("掷个体财宝", "Roll Individual")}</button>
          <button type="button" id="roll-hoard" class="chip on">${L("掷宝库财宝 (Hoard)", "Roll Treasure Hoard")}</button>
        </div>
        <h3 style="margin:18px 0 10px;color:var(--v3-red)">${L("单独抽取子表", "Roll Specific Table")}</h3>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
          <select id="loot-sub" class="chip" style="max-width:260px"></select>
          <button type="button" id="roll-sub" class="chip">${L("抽取一次", "Roll Once")}</button>
          <button type="button" id="loot-clear" class="chip">${L("清空记录", "Clear")}</button>
        </div>
      </div>
      <div id="loot-log" style="padding:18px;background:var(--v3-card);border-radius:4px;box-shadow:inset 0 0 0 1px var(--v3-rule);min-height:240px;max-height:70vh;overflow-y:auto">
        <p class="ve-muted" id="loot-placeholder">${L("点击左侧按钮掷骰生成战利品…", "Click a button on the left to generate treasure…")}</p>
      </div>
    </div>
  `;
  root.replaceChildren(wrap);

  const subSelect = wrap.querySelector("#loot-sub");
  for (const r of records || []) {
    if (["gems", "art-objects", "magic-item-table"].includes(r.kind)) {
      const nm = resolveTextSide(r, lang).primary.name;
      subSelect.add(new Option(`${nm} (${r.meta?.source})`, r.id));
    }
  }

  const logBox = wrap.querySelector("#loot-log");
  const addResultCard = (title, lines) => {
    wrap.querySelector("#loot-placeholder")?.remove();
    const card = document.createElement("div");
    card.style.cssText = "padding:10px 12px;margin-bottom:10px;border-left:3px solid var(--v3-gold);background:var(--v3-paper);color:var(--v3-ink);border-radius:3px";
    const h = document.createElement("div");
    h.style.fontWeight = "700";
    h.style.marginBottom = "6px";
    h.textContent = title;
    const ul = document.createElement("ul");
    ul.style.cssText = "margin:0;padding-left:20px;line-height:1.65";
    for (const ln of lines) {
      const li = document.createElement("li");
      if (typeof ln === "string") li.textContent = ln;
      else li.append(ln);
      ul.append(li);
    }
    card.append(h, ul);
    logBox.prepend(card);
  };

  wrap.querySelector("#roll-indiv").onclick = () => {
    const crMin = Number(wrap.querySelector("#loot-cr").value);
    const tbl = indiv.find(x => (x.stats?.crMin ?? 0) === crMin) || indiv[0];
    if (!tbl) return;
    const roll = d100();
    const row = (tbl.stats?.table || []).find(r => roll >= r.min && roll <= r.max) || tbl.stats?.table?.[0];
    const coins = Object.entries(row?.coins || {}).map(([coin, expr]) => `${rollExpr(expr).toLocaleString()} ${coin}`);
    addResultCard(`${resolveTextSide(tbl, lang).primary.name} (d100 = ${roll})`, coins.length ? coins : ["—"]);
  };

  wrap.querySelector("#roll-hoard").onclick = () => {
    const crMin = Number(wrap.querySelector("#loot-cr").value);
    const tbl = hoards.find(x => (x.stats?.crMin ?? 0) === crMin) || hoards[0];
    if (!tbl) return;
    const lines = [];
    const baseCoins = Object.entries(tbl.stats?.coins || {}).map(([coin, expr]) => `${rollExpr(expr).toLocaleString()} ${coin}`);
    if (baseCoins.length) lines.push(`${L("钱币：", "Coins: ")}${baseCoins.join("，")}`);

    const roll = d100();
    const row = (tbl.stats?.table || []).find(r => roll >= r.min && roll <= r.max);
    if (row?.gems) {
      const cnt = rollExpr(row.gems.amount || 1);
      const gTbl = gemsByVal.get(Number(row.gems.type));
      const gList = gTbl?.stats?.table || [];
      for (let i = 0; i < cnt; i++) {
        const pick = gList[Math.floor(Math.random() * gList.length)] || `${row.gems.type} gp gem`;
        const frag = document.createDocumentFragment();
        frag.append(`[${row.gems.type} gp ${L("宝石", "Gem")}] `, renderTaggedLine(pick));
        lines.push(frag);
      }
    }
    if (row?.artObjects) {
      const cnt = rollExpr(row.artObjects.amount || 1);
      const aTbl = artByVal.get(Number(row.artObjects.type));
      const aList = aTbl?.stats?.table || [];
      for (let i = 0; i < cnt; i++) {
        const pick = aList[Math.floor(Math.random() * aList.length)] || `${row.artObjects.type} gp art`;
        const frag = document.createDocumentFragment();
        frag.append(`[${row.artObjects.type} gp ${L("艺术品", "Art")}] `, renderTaggedLine(pick));
        lines.push(frag);
      }
    }
    for (const mi of row?.magicItems || []) {
      const cnt = rollExpr(mi.amount || 1);
      const mTbl = magicByType.get(String(mi.type));
      for (let i = 0; i < cnt; i++) {
        const mr = d100();
        const mRow = (mTbl?.stats?.table || []).find(x => mr >= (x.min ?? x.exact) && mr <= (x.max ?? x.exact)) || mTbl?.stats?.table?.[0];
        if (mRow?.item) {
          const frag = document.createDocumentFragment();
          frag.append(`[${L("魔法物品表", "Table")} ${mi.type}, d100=${mr}] `, renderTaggedLine(mRow.item));
          lines.push(frag);
        }
      }
    }
    addResultCard(`${resolveTextSide(tbl, lang).primary.name} (d100 = ${roll})`, lines.length ? lines : [L("无额外宝物", "No additional items")]);
  };

  wrap.querySelector("#roll-sub").onclick = () => {
    const rec = (records || []).find(r => r.id === subSelect.value);
    if (!rec) return;
    const nm = resolveTextSide(rec, lang).primary.name;
    const list = rec.stats?.table || [];
    if (!list.length) return;
    if (rec.kind === "magic-item-table") {
      const mr = d100();
      const hit = list.find(x => mr >= (x.min ?? x.exact) && mr <= (x.max ?? x.exact)) || list[0];
      addResultCard(`${nm} (d100 = ${mr})`, [renderTaggedLine(hit?.item || "—")]);
    } else {
      const idx = Math.floor(Math.random() * list.length);
      addResultCard(`${nm} (#${idx + 1})`, [renderTaggedLine(list[idx])]);
    }
  };

  wrap.querySelector("#loot-clear").onclick = () => {
    logBox.replaceChildren();
  };
}
