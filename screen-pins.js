// DM Screen Pinned List Entries Loader
import {el, btn, dialog, fileInput} from "./screen-ui.js?v=9704384460ab";
import {getManifest, loadShard} from "./data-client.js?v=9704384460ab";

export async function selectPinned(db, apply) {
  const m = await getManifest();
  const {body, d} = dialog("固定列表条目");
  const page = el("select");
  const layout = el("select");
  page.setAttribute("aria-label", "选择分类页");

  for (const [key, info] of Object.entries(m.pages || {})) {
    page.add(new Option(info.title?.zh || key, key));
  }
  layout.add(new Option("每格一张面板", "panels"));
  layout.add(new Option("合并为同一面板的多标签", "tabs"));
  layout.setAttribute("aria-label", "排列方式");

  const error = el("output");

  async function load(data) {
    error.textContent = "";
    const key = page.value;
    const pageId = `${key}.html`;
    const items = data?.items ?? data?.l?.items;
    if (!Array.isArray(items) || !items.length) {
      error.textContent = "这个列表没有固定条目。";
      return;
    }
    const cat = await loadShard(m.pages[key]?.catalog, 8);
    const byIdOrHash = new Map();
    for (const row of cat?.rows || []) {
      byIdOrHash.set(row.id, row);
      if (row.h) byIdOrHash.set(row.h, row);
    }
    const tabs = [];
    for (const it of items) {
      const row = byIdOrHash.get(it.h);
      if (!row) {
        error.textContent = "在所选资料页找不到固定条目：" + it.h;
        return;
      }
      const c = {p: pageId, u: row.id, s: row.s};
      let t = 1;
      if (key === "bestiary" && it.customHashId) {
        const parts = it.customHashId.split("__");
        const cr = parts.length >= 4 ? parts[1] : parts[2];
        const spell = parts.length >= 4 ? parts[2] : parts[3];
        const level = parts.length >= 4 ? parts[3] : parts[4];
        if (cr) { c.cr = cr; t = 7; }
        else if (spell) { c.ssl = Number(spell); t = 71; }
        else if (level) { c.csl = Number(level); t = 72; }
      }
      tabs.push({t, c, r: row.zh || row.en});
    }
    if (layout.value === "panels" && !confirm("将每个条目放在独立面板中？格子不足时会增加一行。")) return;
    apply(tabs, layout.value === "tabs");
    d.close();
  }

  body.append(
    page,
    layout,
    btn("从当前遭遇/列表载入", async () => load(await db.getItem(`sublist_${page.value}.html`))),
    fileInput("从文件载入", load),
    error
  );
}
