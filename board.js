// Tier Chart Board (`board.html`) — Supports canonical `entityId` & legacy review keys
import {boardSources, boardGroups, entryVisible} from "./router.js?v=9704384460ab";
import {el as make} from "./uni-dom.js?v=9704384460ab";
import {createSegmented, renderTierTag} from "./uni-ui.js?v=9704384460ab";

const CLASSES = ["野蛮人", "吟游诗人", "牧师", "德鲁伊", "战士", "武僧", "圣武士", "游侠", "游荡者", "术士", "魔契师", "法师", "奇械师"];
const KINDS = [
  ["spells", "法术"],
  ["backgrounds", "背景"],
  ["races", "种族"],
  ["optionalfeatures", "职业选项"],
  ["items", "物品"],
];
const FEAT_NAMES = {起源: "起源专长", 通用: "通用专长", 战斗风格: "战斗风格专长", 传奇恩惠: "传奇恩惠专长", 其他: "其他专长"};
const VIEWS = [
  ["all", "全部来源"],
  ["official", "只看官方"],
  ["scope", "当前范围"],
];
const DOMAIN_TO_PAGE = {
  feat: "feats",
  spell: "spells",
  background: "backgrounds",
  species: "races",
  subspecies: "races",
  "optional-feature": "optionalfeatures",
  item: "items",
  "base-item": "items",
  "magic-variant": "items",
  subclass: "subclasses",
  "alt-subclass": "subclasses",
};
const cat =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#e2c27a" d="M4.6 9.2 4.4 3.6l4.6 3.3a9.6 9.6 0 0 1 6 0l4.6-3.3-.2 5.6c.9 1.3 1.4 2.8 1.4 4.4 0 4.3-3.9 7.2-8.8 7.2s-8.8-2.9-8.8-7.2c0-1.6.5-3.1 1.4-4.4Z"/><ellipse cx="9" cy="13" rx="1.2" ry="1.6" fill="#270d0c"/><ellipse cx="15" cy="13" rx="1.2" ry="1.6" fill="#270d0c"/><path d="M11.2 16.2h1.6l-.8.8z" fill="#270d0c"/></svg>';

function tierTag(names, tier) {
  return renderTierTag(tier, names) || make("span", "zp-tier-tag", names[tier] || "");
}

function inferKind(key, entry) {
  if (entry?.kind) return entry.kind;
  if (key.includes("|")) return key.split("|", 1)[0];
  return DOMAIN_TO_PAGE[key.split(":", 1)[0]] || key.split(":", 1)[0];
}

function entryHref(key, entry) {
  const kind = inferKind(key, entry);
  const eid = entry.entityId || key;
  if (kind === "subclasses") {
    if (eid.includes(":")) {
      const clsId = entry.classId || `class:${(entry.classSource || "xphb").toLowerCase()}:${entry.classSlug || "fighter"}`;
      return `classes.html#${encodeURIComponent(clsId)},sub:${encodeURIComponent(eid)}`;
    }
    const [, hash, sub] = key.split("|");
    return `classes.html#${hash},state:${sub}=b1`;
  }
  if (eid.includes(":")) return `${kind}.html#${encodeURIComponent(eid)}`;
  const [, hash] = key.split("|");
  return `${kind}.html#${hash}`;
}

function listOf(key, entry, featGroups) {
  const kind = inferKind(key, entry);
  if (kind === "subclasses") return "sub:" + (entry.class_name || "?");
  if (kind === "feats") {
    const eid = entry.entityId || key;
    const grp = featGroups.get(eid) || (key.includes("|") ? featGroups.get(key.split("|")[1]?.toLowerCase()) : null) || "其他";
    return "feat:" + grp;
  }
  return "kind:" + kind;
}

function listName(id) {
  const [type, name] = [id.slice(0, id.indexOf(":")), id.slice(id.indexOf(":") + 1)];
  if (type === "sub") return name + "子职";
  if (type === "feat") return FEAT_NAMES[name] || name;
  return KINDS.find(([k]) => k === name)?.[1] || name;
}

let popup = null;
function closePopup() {
  popup?.remove();
  popup = null;
}

function showCardPreview(card, entry, names) {
  closePopup();
  popup = make("div", "zp-pop zp-board-pop");
  const who = make("div", "zp-pop__who");
  const face = make("span", "zp-avatar sm");
  face.innerHTML = cat;
  who.append(face, make("b", "", "站长"), tierTag(names, entry.tier));
  const words = (entry.body || "").replace(/\s+/g, " ").trim();
  const text = make("div", "zp-pop__text", words.length > 70 ? words.slice(0, 70) + "…" : words);
  popup.append(who, text, make("div", "zp-board-pop__more", "点开看全文"));
  document.body.append(popup);
  const rect = card.getBoundingClientRect();
  const left = Math.max(8, Math.min(rect.left - 10, innerWidth - popup.offsetWidth - 12));
  let top = rect.bottom + 9;
  if (top + popup.offsetHeight > innerHeight - 8) {
    top = rect.top - popup.offsetHeight - 9;
    popup.classList.add("zp-pop--above");
  }
  popup.style.left = left + "px";
  popup.style.top = top + "px";
  popup.style.setProperty("--arrow", Math.min(rect.left - left + 20, popup.offsetWidth - 24) + "px");
}

export async function showBoard(ctx) {
  const {root, signal} = ctx;
  root.replaceChildren();
  root.scrollTop = 0;
  if (!ctx.reviewsOn) {
    root.append(make("p", "zp-board-empty", "站长评价已在设置里关闭。打开「显示站长评价」后可以看榜单。"));
    return;
  }
  const reviews = await import("./reviews.js?v=9704384460ab");
  await reviews.ready();
  if (!document.querySelector('link[href*="reviews.css"]')) {
    const css = make("link");
    css.rel = "stylesheet";
    css.href = new URL("./reviews.css?v=9704384460ab", import.meta.url);
    await new Promise(resolve => {
      css.onload = css.onerror = resolve;
      document.head.append(css);
    });
  }
  const [books, featGroups] = await Promise.all([
    boardSources().catch(() => new Map()),
    boardGroups("feats").catch(() => new Map()),
  ]);
  if (signal.aborted) return;

  const names = reviews.tierNames;
  const params = new URL(location.href).searchParams;
  let view = VIEWS.some(([k]) => k === params.get("view")) ? params.get("view") : "all";

  async function inView(key, entry) {
    const book = books.get((entry.source || "").toLowerCase());
    if (view === "official") return book ? !!book.official : !/^ours/i.test(entry.source || "");
    if (view !== "scope") return true;
    const kind = inferKind(key, entry);
    const eid = entry.entityId || key;
    return entryVisible(kind === "subclasses" ? "classes" : kind, eid).catch(() => true);
  }

  function buildLists() {
    const counts = new Map();
    for (const [key, entry] of Object.entries(reviews.entries())) {
      if (!Number.isInteger(entry.tier)) continue;
      const id = listOf(key, entry, featGroups);
      counts.set(id, (counts.get(id) || 0) + 1);
    }
    const subs = [
      ...CLASSES,
      ...[...counts.keys()].filter(id => id.startsWith("sub:") && !CLASSES.includes(id.slice(4))).map(id => id.slice(4)),
    ];
    const feats = [
      "起源",
      "通用",
      ...[...counts.keys()]
        .filter(id => id.startsWith("feat:") && !["起源", "通用"].includes(id.slice(5)))
        .map(id => id.slice(5)),
    ];
    return {
      counts,
      groups: [
        ["子职", subs.map(n => "sub:" + n)],
        ["专长", feats.map(n => "feat:" + n)],
        ["其他", KINDS.map(([k]) => "kind:" + k)],
      ],
    };
  }

  let painting = 0;
  async function paint() {
    const ticket = ++painting;
    closePopup();
    const {counts, groups} = buildLists();
    const wanted = decodeURIComponent(location.hash.slice(1));
    const allIds = groups.flatMap(([, list]) => list);
    const current = allIds.includes(wanted) ? wanted : allIds.find(id => counts.get(id)) || allIds[0];
    const rated = Object.entries(reviews.entries()).filter(
      ([key, entry]) => Number.isInteger(entry.tier) && listOf(key, entry, featGroups) === current
    );
    const shown = [];
    for (const item of rated) if (await inView(...item)) shown.push(item);
    if (ticket !== painting || signal.aborted) return;

    const board = make("div", "zp-board");
    const side = make("nav", "zp-side");
    side.setAttribute("aria-label", "榜单目录");
    for (const [title, listIds] of groups) {
      side.append(make("h3", "", title));
      for (const id of listIds) {
        const link = make("a", id === current ? "on" : "");
        link.href = `board.html${location.search}#${encodeURIComponent(id)}`;
        if (id === current) link.setAttribute("aria-current", "page");
        link.append(make("span", "", listName(id).replace(/子职$/, "")), make("small", "", counts.get(id) ? `${counts.get(id)} 个` : "待评"));
        side.append(link);
      }
    }

    const main = make("section", "zp-main");
    const head = make("div", "zp-main__head");
    const latest = rated
      .map(([, entry]) => entry.updated || entry.created || "")
      .sort()
      .at(-1);
    const meta = [`${shown.length} 个`, latest && `${latest.slice(0, 10)} 更新`, "红点 = 站长写了点评"].filter(Boolean).join(" · ");
    const {root: tools} = createSegmented({
      cls: "zp-main__tools",
      ariaLabel: "来源",
      valueAttr: "view",
      value: view,
      options: VIEWS.map(([k, label]) => ({value: k, label})),
      onChange(k) {
        view = k;
        const u = new URL(location.href);
        if (k === "all") u.searchParams.delete("view");
        else u.searchParams.set("view", k);
        history.replaceState(history.state, "", u);
        paint();
      },
    });
    head.append(make("h1", "", listName(current)), make("span", "zp-main__meta", meta), tools);

    const chart = make("div", "zp-tiers");
    const editable = reviews.editable();
    const tierRows = names.map((name, tier) => {
      const row = make("div", "zp-tier");
      row.dataset.t = tier;
      row.append(make("div", "zp-tier__label", name), make("div", "zp-tier__cards"));
      return row;
    });

    for (const [key, entry] of shown) {
      const card = make("a", "zp-card");
      card.href = entryHref(key, entry);
      card.dataset.key = key;
      const nm = make("b", "", entry.name);
      if ((entry.body || "").trim()) {
        const dot = make("span", "zp-has");
        dot.title = "站长写了点评";
        nm.append(dot);
        card.onpointerenter = card.onfocus = () => showCardPreview(card, entry, names);
        card.onpointerleave = card.onblur = closePopup;
      }
      const book = books.get((entry.source || "").toLowerCase());
      card.append(nm, make("small", "", book?.abv || ctx.sourceAbbreviation?.(entry.source) || entry.source));
      if (editable) {
        card.draggable = true;
        card.title = "拖到别的档位可以改档";
        card.ondragstart = ev => {
          closePopup();
          ev.dataTransfer.setData("text/x-review", key);
          ev.dataTransfer.effectAllowed = "move";
          board.classList.add("zp-dragging");
        };
        card.ondragend = () => board.classList.remove("zp-dragging");
      }
      tierRows[entry.tier].lastChild.append(card);
    }
    for (const row of tierRows) {
      if (!row.lastChild.childElementCount) {
        row.lastChild.append(make("span", "zp-tier__empty", editable ? "拖卡片到这里" : "—"));
      }
    }
    chart.append(...tierRows);
    main.append(head, chart);

    if (editable) {
      const out = make("div", "zp-tier-out", "拖到这里：移出榜单（点评和批注保留，只清掉档位）");
      out.dataset.t = "";
      chart.after(out);
      main.append(make("p", "zp-board-hint", "站长模式：把卡片拖到别的档位就能改档，改完记得点下面的「发布」。"));
      for (const zone of [...tierRows, out]) {
        zone.ondragover = ev => {
          if (!ev.dataTransfer.types.includes("text/x-review")) return;
          ev.preventDefault();
          zone.classList.add("zp-drop");
        };
        zone.ondragleave = () => zone.classList.remove("zp-drop");
        zone.ondrop = ev => {
          ev.preventDefault();
          zone.classList.remove("zp-drop");
          const k = ev.dataTransfer.getData("text/x-review");
          if (k) reviews.setTier(k, zone.dataset.t === "" ? null : Number(zone.dataset.t));
        };
      }
    }
    if (!rated.length) {
      main.append(make("p", "zp-board-empty", "这个榜还没有评档。在条目的详情页里写站长点评时选一个档位，就会出现在这里。"));
    } else if (!shown.length) {
      main.append(make("p", "zp-board-empty", "当前来源设置下没有条目，换成「全部来源」看看。"));
    }

    board.append(side, main);
    root.replaceChildren(board);
    document.title = `${listName(current)} · 榜单`;
  }

  reviews.show(null, true);
  document.addEventListener("uni-reviews", paint, {signal});
  signal.addEventListener("abort", closePopup);
  await paint();
}
