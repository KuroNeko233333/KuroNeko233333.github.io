// This Is Your Life Generator (`lifegen.html`) — Background, Class & Special Trinket Motivations
import {resolveTextSide} from "./data-client.js?v=9704384460ab";

function pickOne(arr) {
  if (!Array.isArray(arr) || !arr.length) return "";
  return arr[Math.floor(Math.random() * arr.length)];
}

function cleanTags(text) {
  return String(text || "").replace(/\{@[a-zA-Z0-9_]+\s+([^|}]+)(?:\|[^}]*)?\}/g, "$1");
}

export function showLifegen(root, records, lang = "zh") {
  const L = (zh, en) => (lang === "en" ? en : zh);
  const bgs = (records || []).filter(r => r.kind === "life-background");
  const classes = (records || []).filter(r => r.kind === "life-class");
  const trinkets = (records || []).filter(r => r.kind === "life-trinket");

  const wrap = document.createElement("section");
  wrap.className = "bk5";
  wrap.innerHTML = `
    <div class="bk5-head">
      <h1 class="bk5-title">${L("这是你的人生（身世生成器）", "This Is Your Life")}</h1>
      <span class="bk5-n">${L("基于《珊娜萨的万事指南》背景动机、职业契机与特色饰品随机表", "XGE Background, Class & Trinket Prompts")}</span>
    </div>
    <div style="display:flex;gap:12px;flex-wrap:wrap;align-items:center;margin:20px 0;padding:16px;background:var(--v3-card);border-radius:4px;box-shadow:inset 0 0 0 1px var(--v3-rule)">
      <label>${L("背景：", "Background: ")} <select id="life-bg" class="chip"></select></label>
      <label>${L("职业：", "Class: ")} <select id="life-cls" class="chip"></select></label>
      <label>${L("特色饰品：", "Trinket: ")} <select id="life-trk" class="chip"></select></label>
      <button type="button" id="life-roll" class="chip on">${L("🎲 生成角色过往", "🎲 Roll Backstory")}</button>
      <button type="button" id="life-rand" class="chip">${L("全部随机抽取", "Randomize All")}</button>
    </div>
    <div id="life-out" style="display:grid;gap:12px"></div>
  `;
  root.replaceChildren(wrap);

  const bgSel = wrap.querySelector("#life-bg");
  const clsSel = wrap.querySelector("#life-cls");
  const trkSel = wrap.querySelector("#life-trk");

  for (const r of bgs) bgSel.add(new Option(resolveTextSide(r, lang).primary.name, r.id));
  for (const r of classes) clsSel.add(new Option(resolveTextSide(r, lang).primary.name, r.id));
  trkSel.add(new Option(L("不抽取", "None"), ""));
  for (const r of trinkets) trkSel.add(new Option(resolveTextSide(r, lang).primary.name, r.id));

  const out = wrap.querySelector("#life-out");

  function generate() {
    const bgRec = bgs.find(r => r.id === bgSel.value) || bgs[0];
    const clsRec = classes.find(r => r.id === clsSel.value) || classes[0];
    const trkRec = trinkets.find(r => r.id === trkSel.value);

    const card = document.createElement("article");
    card.style.cssText = "padding:18px 20px;background:var(--v3-card);border-radius:4px;box-shadow:inset 0 0 0 1px var(--v3-rule);line-height:1.7";

    const addLine = (heading, body) => {
      if (!body) return;
      const p = document.createElement("p");
      p.style.margin = "6px 0";
      const b = document.createElement("b");
      b.style.color = "var(--v3-red)";
      b.textContent = heading + "：";
      p.append(b, cleanTags(body));
      card.append(p);
    };

    if (bgRec) {
      addLine(
        `${L("背景动机", "Background")}（${resolveTextSide(bgRec, lang).primary.name}）`,
        pickOne(bgRec.stats?.reasons)
      );
    }
    if (clsRec) {
      addLine(
        `${L("踏上职业之路", "Class Origin")}（${resolveTextSide(clsRec, lang).primary.name}）`,
        pickOne(clsRec.stats?.reasons)
      );
      if (clsRec.stats?.other) {
        for (const [k, vals] of Object.entries(clsRec.stats.other)) {
          if (Array.isArray(vals) && vals.length) addLine(k, pickOne(vals));
        }
      }
    }
    if (trkRec) {
      addLine(
        `${L("随身信物", "Trinket")}（${resolveTextSide(trkRec, lang).primary.name}）`,
        pickOne(trkRec.stats?.items)
      );
    }
    out.prepend(card);
  }

  wrap.querySelector("#life-roll").onclick = generate;
  wrap.querySelector("#life-rand").onclick = () => {
    if (bgs.length) bgSel.selectedIndex = Math.floor(Math.random() * bgs.length);
    if (classes.length) clsSel.selectedIndex = Math.floor(Math.random() * classes.length);
    if (trinkets.length) trkSel.selectedIndex = 1 + Math.floor(Math.random() * trinkets.length);
    generate();
  };
  generate();
}
