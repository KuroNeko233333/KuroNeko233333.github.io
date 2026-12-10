// DM Screen Interactive Map Panel — Wired to `tools/maps.json`
import {el, btn, input} from "./screen-ui.js?v=9704384460ab";
import {getManifest, loadShard} from "./data-client.js?v=9704384460ab";
import {mediaUrl, tryImageMirror} from "./card-media.js?v=9704384460ab";

export async function pickMap(root, select) {
  const m = await getManifest();
  const maps = (await loadShard(m.tools.maps)) || [];
  if (!maps.length) {
    root.append(el("p", "", "当前资料版本没有地图目录。"));
    return;
  }
  const byBook = Map.groupBy(maps, x => x.bookId);
  const books = [...byBook.entries()].map(([bookId, items]) => ({
    bookId,
    name: `${items[0].bookZh} (${items[0].source})`,
    items,
  }));

  const search = input("搜索地图所属书籍", "", () => {});
  const list = el("div", "choices");
  search.placeholder = "搜索模组或规则书…";
  root.append(search, list);

  function showBooks() {
    const q = search.value.trim().toLowerCase();
    list.replaceChildren(
      ...books
        .filter(b => `${b.name} ${b.bookId}`.toLowerCase().includes(q))
        .map(b =>
          btn(`${b.name} · ${b.items.length} 张`, () => {
            list.replaceChildren(
              btn("← 返回", showBooks),
              ...b.items.map(mp =>
                btn(mp.title, () => select({t: 21, r: mp.title, s: {state: {name: mp.title, href: mp.path, bookId: mp.bookId, kind: mp.kind, chapter: mp.chapter}}}))
              )
            );
          })
        )
    );
  }
  search.oninput = showBooks;
  showBooks();
}

export async function mountMap(root, saved) {
  const map = saved.state || saved;
  const space = el("div", "screen-map");
  const tools = el("div", "map-controls");
  const stage = el("div", "map-stage");
  stage.style.overflow = "hidden";
  stage.style.display = "grid";
  stage.style.placeItems = "center";

  const img = new Image();
  img.alt = map.name || "Map";
  img.style.maxWidth = "100%";
  img.style.maxHeight = "100%";
  img.style.transformOrigin = "center center";
  img.src = mediaUrl(map.href || map.path || "");
  img.addEventListener("error", () => tryImageMirror(img), {once: true});

  let x = 0, y = 0, zoom = 1, drag = null, moved = false;
  function draw() {
    img.style.transform = `translate(${x}px, ${y}px) scale(${zoom})`;
  }
  function resize(factor) {
    zoom = Math.max(0.2, Math.min(8, zoom * factor));
    draw();
  }

  stage.onpointerdown = e => {
    if (e.button !== 0) return;
    moved = false;
    drag = [e.clientX, e.clientY, x, y];
  };
  stage.onpointermove = e => {
    if (!drag) return;
    const dx = e.clientX - drag[0];
    const dy = e.clientY - drag[1];
    if (Math.abs(dx) + Math.abs(dy) > 3) {
      if (!moved) stage.setPointerCapture(e.pointerId);
      moved = true;
      x = drag[2] + dx;
      y = drag[3] + dy;
      draw();
    }
  };
  stage.onpointerup = stage.onpointercancel = () => {
    drag = null;
  };
  stage.onwheel = e => {
    e.preventDefault();
    resize(e.deltaY < 0 ? 1.2 : 1 / 1.2);
  };

  tools.append(
    btn("缩小", () => resize(1 / 1.2), "−"),
    btn("放大", () => resize(1.2), "+"),
    btn("复位", () => {
      zoom = 1;
      x = y = 0;
      draw();
    })
  );
  stage.append(img);
  space.append(stage, tools);
  root.append(space);
}
