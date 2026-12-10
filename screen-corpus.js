// DM Screen Corpus Panels — Core Rules (`tools/dmscreen.json`) & Book/Adventure Chapter Embeds
import {el, btn, input} from "./screen-ui.js?v=9704384460ab";
import {getManifest, loadShard, resolveTextSide} from "./data-client.js?v=9704384460ab";
import {renderEntityCard} from "./card-renderer.js?v=9704384460ab";
import {renderAstBlocks} from "./ast-renderer.js?v=9704384460ab";
import {uniStore} from "./uni-store.js?v=9704384460ab";

export async function corpusMenu(view, type, select) {
  const search = input("搜索", "", () => {});
  const list = el("div", "choices");
  search.placeholder = "搜索…";
  view.append(search, list);
  search.focus();

  const m = await getManifest();
  const lang = uniStore.getState().lang;
  const entries = [];

  if (type === 4) {
    const dmData = await loadShard(m.tools.dmscreen);
    for (const [grpLabel, arr, pageSlug] of [
      ["状态", dmData?.conditions || [], "conditionsdiseases"],
      ["战斗动作", dmData?.actions || [], "actions"],
      ["技能与感官", dmData?.skills || [], "variantrules"],
    ]) {
      for (const rec of arr) {
        const nm = resolveTextSide(rec, lang).primary.name;
        const abv = m.sources?.[rec.meta?.source]?.abv || rec.meta?.source;
        entries.push({
          name: `${nm} (${abv})`,
          group: grpLabel,
          content: {t: 4, r: nm, c: {id: rec.id, page: pageSlug}},
        });
      }
    }
  } else {
    const prop = type === 13 ? "a" : "b";
    const shelfKey = type === 13 ? "adventures" : "books";
    const shelves = await loadShard(m.prose.shelves);
    for (const b of shelves?.[shelfKey] || []) {
      const title = lang === "en" ? b.en || b.zh : b.zh || b.en;
      entries.push({
        name: title,
        id: b.slug,
        file: b.file,
        group: b.abv || b.s,
        open: async () => {
          const doc = await loadShard(b.file, 8);
          list.replaceChildren(
            btn("← 返回", update),
            ...(doc?.chapters || []).map((ch, idx) => {
              const chTitle = (lang === "en" ? ch.title?.en || ch.title?.zh : ch.title?.zh || ch.title?.en) || `#${idx + 1}`;
              return btn(chTitle, () => select({t: type, r: `${b.abv} · ${chTitle}`, c: {[prop]: b.slug, file: b.file, c: idx}}));
            })
          );
        },
      });
    }
  }

  function update() {
    const q = search.value.trim().toLowerCase();
    list.replaceChildren(
      ...entries
        .filter(r => `${r.name} ${r.group} ${r.id || ""}`.toLowerCase().includes(q))
        .map(r => btn(`${r.name} · ${r.group}`, r.open || (() => select(r.content))))
    );
  }
  search.oninput = update;
  update();
}

export async function mountCorpus(root, panel, save, signal) {
  const m = await getManifest();
  const lang = uniStore.getState().lang;
  const meta = panel.c || {};

  if (panel.t === 4) {
    const dmData = await loadShard(m.tools.dmscreen);
    const all = [...(dmData?.conditions || []), ...(dmData?.actions || []), ...(dmData?.skills || [])];
    const rec =
      all.find(r => r.id === meta.id) ||
      all.find(r => [r.text?.zh?.name, r.text?.en?.name].includes(meta.h));
    if (!rec) throw new Error("找不到规则：" + (meta.h || meta.id));
    const {table} = renderEntityCard(rec, meta.page || "variantrules", {
      manifest: m,
      preferredLang: lang,
      preview: true,
    });
    const article = el("article", "screen-card");
    article.append(table);
    root.append(article);
    return;
  }

  const shelfKey = panel.t === 13 ? "adventures" : "books";
  const slug = String(meta.a ?? meta.b ?? "").replace(/^(?:book|adventure):/i, "").toLowerCase();
  const relFile = meta.file || `prose/${shelfKey}/${slug}.json`;
  const bookDoc = await loadShard(relFile, 8);
  if (!bookDoc?.chapters?.length) throw new Error("找不到书或模组：" + slug);

  const wrap = el("article", "screen-chapter");
  const nav = el("nav", "chapter-controls");
  root.append(wrap, nav);

  function go(index) {
    const ch = bookDoc.chapters[index];
    if (!ch || signal?.aborted) return;
    const blocks = (lang === "en" ? ch.body?.en || ch.body?.zh : ch.body?.zh || ch.body?.en) || [];
    const part = el("div", "book-part laid-out");
    part.append(
      renderAstBlocks(blocks, {
        lang,
        bookMode: true,
        bookId: bookDoc.id || slug,
        bookSlug: slug,
        chapterIndex: index,
      })
    );
    wrap.replaceChildren(part);
    wrap.scrollTop = 0;

    const prevCh = bookDoc.chapters[index - 1];
    const nextCh = bookDoc.chapters[index + 1];
    const prevBtn = btn("上一章", () => go(index - 1), "chevronLeft");
    const nextBtn = btn("下一章", () => go(index + 1), "chevronRight");
    prevBtn.disabled = !prevCh;
    nextBtn.disabled = !nextCh;
    nav.replaceChildren(
      el("span", "", prevCh?.title?.[lang] || prevCh?.title?.zh || ""),
      prevBtn,
      nextBtn,
      el("span", "", nextCh?.title?.[lang] || nextCh?.title?.zh || "")
    );
    if (meta.c !== index) {
      meta.c = index;
      save();
    }
  }
  go(Number(meta.c) || 0);
}
