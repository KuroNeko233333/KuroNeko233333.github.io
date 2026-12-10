// Bilingual Term Glossary (`terms.html`) — Built directly on `5etools-uni` aligned entities & vocabularies
import {loadShard, entityUrl} from "./data-client.js?v=9704384460ab";

let cachedTermRows = null;

async function getTermCorpus(manifest) {
  if (cachedTermRows) return cachedTermRows;
  const rows = [];
  const seen = new Set();

  // 1. Controlled vocabularies (`abilities`, `skills`, `conditions`, `damageTypes`, `spellSchools`, `creatureTypes`, `itemProperties`, `itemMasteries`)
  const vocabCats = {
    abilities: "属性",
    skills: "技能",
    senses: "感官",
    conditions: "状态",
    damageTypes: "伤害类型",
    spellSchools: "法术学派",
    creatureTypes: "生物类型",
    rarities: "稀有度",
    itemProperties: "武器属性",
    itemMasteries: "武器精通",
  };
  for (const [vk, catLabel] of Object.entries(vocabCats)) {
    for (const [, pair] of Object.entries(manifest.vocabularies?.[vk] || {})) {
      if (pair?.en && pair?.zh) {
        const key = `voc|${pair.en.toLowerCase()}|${pair.zh}`;
        if (!seen.has(key)) {
          seen.add(key);
          rows.push({en: pair.en, cn: pair.zh, category: catLabel, source: "Core", href: null});
        }
      }
    }
  }

  // 2. Bilingual entries from `search-index.json`
  const docs = await loadShard(manifest.search, 4);
  for (const d of docs || []) {
    if (!d.en || !d.zh || d.en === d.zh) continue;
    const key = `${d.p}|${d.en.toLowerCase()}|${d.zh}|${d.s}`;
    if (seen.has(key)) continue;
    seen.add(key);
    rows.push({
      en: d.en,
      cn: d.zh,
      category: d.kZh || d.p,
      source: manifest.sources?.[d.s]?.abv || d.s,
      rawSource: d.s,
      page: d.p,
      id: d.id,
    });
  }
  rows.sort((a, b) => a.en.localeCompare(b.en, "en", {numeric: true, sensitivity: "base"}));
  cachedTermRows = rows;
  return rows;
}

export async function showTerms({root, manifest, lang = "zh", signal}) {
  const L = (zh, en) => (lang === "en" ? en : zh);
  const wrapper = document.createElement("section");
  wrapper.className = "bk5";
  wrapper.innerHTML = `
    <h1 class="bk5-title">${L("译名术语库", "Bilingual Term Glossary")}</h1>
    <form class="terms-form">
      <input type="search" name="q" placeholder="${L("中文名或英文名", "Chinese or English term")}" aria-label="译名">
      <input name="category" placeholder="${L("类别（如 法术、怪物、专长）", "Category")}">
      <input name="source" placeholder="${L("来源（如 XPHB、PHB）", "Source")}">
      <label><input type="checkbox" name="exact"> ${L("精确匹配", "Exact match")}</label>
      <button type="submit">${L("查询", "Search")}</button>
      <button type="button" class="site-query">${L("全站搜索", "Global Search")}</button>
    </form>
    <p role="status">${L("正在载入双语术语索引…", "Loading bilingual glossary…")}</p>
    <div class="term-results"></div>
  `;
  root.replaceChildren(wrapper);

  const form = wrapper.querySelector("form");
  const out = wrapper.querySelector(".term-results");
  const status = wrapper.querySelector("p[role=status]");
  const saved = new URLSearchParams(location.search);
  for (const k of ["q", "source", "category"]) form.elements[k].value = saved.get(k) || "";
  form.elements.exact.checked = saved.get("exact") === "1";

  const data = await getTermCorpus(manifest);
  if (signal?.aborted) return;

  function paint() {
    out.replaceChildren();
    const q = form.elements.q.value.trim().toLowerCase();
    const cat = form.elements.category.value.trim().toLowerCase();
    const src = form.elements.source.value.trim().toLowerCase();
    const exact = form.elements.exact.checked;

    const hits = data.filter(r => {
      const enLow = r.en.toLowerCase();
      const cnLow = r.cn.toLowerCase();
      const qOk = !q || (exact ? enLow === q || cnLow === q : enLow.includes(q) || cnLow.includes(q));
      const catOk = !cat || r.category.toLowerCase().includes(cat);
      const srcOk =
        !src ||
        r.source.toLowerCase().includes(src) ||
        (r.rawSource && r.rawSource.toLowerCase().includes(src));
      return qOk && catOk && srcOk;
    });

    status.textContent = L(`共匹配 ${hits.length.toLocaleString("zh-CN")} 条中英对照术语`, `${hits.length.toLocaleString()} bilingual terms`);
    let n = 0;
    function more() {
      for (const r of hits.slice(n, n + 40)) {
        const row = document.createElement("article");
        const title = document.createElement("b");
        if (r.id && r.page) {
          const a = document.createElement("a");
          a.href = entityUrl(r.page, r.id);
          a.textContent = `${r.en} · ${r.cn}`;
          title.append(a);
        } else {
          title.textContent = `${r.en} · ${r.cn}`;
        }
        const desc = document.createElement("p");
        desc.textContent = [r.category, r.source].filter(Boolean).join(" · ");
        row.append(title, desc);
        out.append(row);
      }
      n += 40;
      if (n < hits.length) {
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = L("更多结果", "Load More");
        b.onclick = () => {
          b.remove();
          more();
        };
        out.append(b);
      }
    }
    more();
  }

  form.onsubmit = e => {
    e.preventDefault();
    const u = new URL(location.href);
    for (const k of ["q", "category", "source"]) {
      const v = form.elements[k].value.trim();
      if (v) u.searchParams.set(k, v);
      else u.searchParams.delete(k);
    }
    if (form.elements.exact.checked) u.searchParams.set("exact", "1");
    else u.searchParams.delete("exact");
    history.pushState({}, "", u);
    paint();
  };
  wrapper.querySelector(".site-query").onclick = () => {
    document.getElementById("global-query").value = form.elements.q.value;
    document.getElementById("sbsearch").click();
  };
  paint();
}
