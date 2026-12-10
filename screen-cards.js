// DM Screen Card Search, Note Tag Activation (`Ctrl+Q`), and Card Panel Mounting
import {rollDice} from "./screen-data.js?v=9704384460ab";
import {getManifest, loadEntityById, loadShard, entityUrl} from "./data-client.js?v=9704384460ab";
import {renderEntityCard} from "./card-renderer.js?v=9704384460ab";
import {scaleMonsterEntity} from "./monster-scaler.js?v=9704384460ab";
import {el, input, btn, notice, dialog} from "./screen-ui.js?v=9704384460ab";
import {uniStore} from "./uni-store.js?v=9704384460ab";

const TAG_TO_PAGE = {
  creature: "bestiary",
  monster: "bestiary",
  spell: "spells",
  item: "items",
  race: "races",
  feat: "feats",
  background: "backgrounds",
  optfeature: "optionalfeatures",
  condition: "conditionsdiseases",
  disease: "conditionsdiseases",
  action: "actions",
  variantrule: "variantrules",
  deity: "deities",
  object: "objects",
  trap: "trapshazards",
  hazard: "trapshazards",
  vehicle: "vehicles",
  reward: "rewards",
};

export async function activateNote(field) {
  if (field.selectionStart !== field.selectionEnd) return;
  const token = [...field.value.matchAll(/\[\[([^\[\]]+)\]\]|\{@(\w+)\s+([^{}]+)\}/g)].find(
    m => m.index < field.selectionStart && field.selectionStart <= m.index + m[0].length
  );
  if (!token) return;
  if (token[1]) {
    notice(`${token[1]} = ${await rollDice(token[1])}`);
    return;
  }
  const [name, source] = token[3].split("|");
  if (token[2] === "link") {
    const url = new URL(source || name, location.href);
    if (["https:", "http:"].includes(url.protocol)) window.open(url, "_blank", "noopener");
    return;
  }
  const page = TAG_TO_PAGE[token[2].toLowerCase()];
  if (!page) {
    notice("未找到这个内容标签");
    return;
  }
  const m = await getManifest();
  const cat = await loadShard(m.pages[page]?.catalog, 8);
  const needle = name.trim().toLowerCase();
  const hits = (cat?.rows || []).filter(r => [r.zh, r.en].some(v => v?.toLowerCase() === needle));
  const row = (source && hits.find(r => r.s.toLowerCase() === source.trim().toLowerCase())) || hits[0];
  if (!row) {
    notice("找不到条目：" + name);
    return;
  }
  const {body} = dialog(row.zh || row.en);
  await mountCard(body, {t: 1, c: {p: `${page}.html`, u: row.id, s: row.s}});
}

export function cardSearch(body, select) {
  const query = input("搜索条目", "", () => {});
  const results = el("div", "choices");
  query.placeholder = "搜索法术、怪物、物品、状态…";
  body.append(query, results);
  query.focus();
  let seq = 0;

  query.oninput = async () => {
    const ticket = ++seq;
    const text = query.value.trim().toLowerCase();
    results.replaceChildren();
    if (!text) return;
    try {
      const m = await getManifest();
      const indexDoc = await loadShard(m.search, 4);
      if (ticket !== seq) return;
      const rows = Array.isArray(indexDoc) ? indexDoc : indexDoc?.rows || [];
      const terms = text.split(/\s+/).filter(Boolean);
      const matches = [];
      for (const doc of rows) {
        if (["book", "adventure", "classes"].includes(doc.p)) continue;
        const hay = `${doc.zh || ""} ${doc.en || ""} ${doc.s || ""}`.toLowerCase();
        if (terms.every(t => hay.includes(t))) {
          matches.push(doc);
          if (matches.length >= 60) break;
        }
      }
      for (const doc of matches) {
        const title = doc.zh ? (doc.en ? `${doc.zh} (${doc.en})` : doc.zh) : doc.en;
        results.append(
          btn(`${doc.kZh} · ${title} · ${m.sources?.[doc.s]?.abv || doc.s}`, () =>
            select({t: 1, r: doc.zh || doc.en, c: {p: `${doc.p}.html`, s: doc.s, u: doc.id}})
          )
        );
      }
    } catch (e) {
      notice(e.message);
    }
  };
}

export async function mountCard(root, panelSpec) {
  const {p, u, cr, ssl, csl} = panelSpec.c || {};
  const pageSlug = String(p || "").replace(/\.html$/, "");
  const loaded = await loadEntityById(u, pageSlug);
  if (!loaded?.entity) {
    root.append(el("p", "", "未找到该帷幕卡片条目。"));
    return;
  }
  const m = await getManifest();
  let entity = loaded.entity;
  let renderHooks = {};
  if ([7, 71, 72].includes(panelSpec.t) || cr != null || ssl != null || csl != null) {
    const scaledRes = scaleMonsterEntity(entity, {cr, spell: ssl, classLevel: csl});
    entity = scaledRes.entity;
    renderHooks = scaledRes.renderHooks || {};
  }
  const lang = uniStore.getState().lang;
  const {table} = renderEntityCard(entity, loaded.page || pageSlug, {
    manifest: m,
    preferredLang: lang,
    preview: true,
    renderHooks,
  });
  const content = el("article", "screen-card");
  content.append(table);
  for (const die of content.querySelectorAll("[data-roll]")) {
    die.tabIndex = 0;
    die.setAttribute("role", "button");
  }
  const link = el("a", "", lang === "en" ? "Open Entry" : "打开完整条目");
  link.href = entityUrl(loaded.page || pageSlug, loaded.id);
  root.append(content, link);
}
