// @ts-check
// Tier Chart Board (`board.html`) — Supports canonical `entityId` & legacy review keys
import {captureListMotion, captureSelections, enter, exitLayer} from "./kit/motion.js?v=b2006b253e6b";
import {bindDisclosure} from "./kit/uni-controls.js?v=b2006b253e6b";
import {boardSources, boardGroups, entryVisible} from "./router.js?v=b2006b253e6b";
import {el as make, preserveScroll} from "./kit/uni-dom.js?v=b2006b253e6b";
import {inferReviewKind, parseReviewKey, buildEntityHref, parseRouteState} from "./uni-routes.js?v=b2006b253e6b";
import {createChevron} from "./kit/uni-select.js?v=b2006b253e6b";
import {createSegmented} from "./kit/uni-ui.js?v=b2006b253e6b";
import {renderTierTag, setSourceAnchor} from "./uni-source.js?v=b2006b253e6b";

/** @typedef {import("../types/uni.js").SourceBookMeta} SourceBookMeta */
/** @typedef {import("../types/uni.js").ParsedRouteState} ParsedRouteState */
/** @typedef {import("../types/uni.js").BoardViewMode} BoardViewMode */
/**
 * @typedef {{
 *   kind?: string;
 *   entityId?: string;
 *   name?: string;
 *   source?: string;
 *   tier?: number | null;
 *   body?: string;
 *   created?: string;
 *   updated?: string;
 *   classId?: string;
 *   classSlug?: string;
 *   classSource?: string;
 *   class_name?: string;
 * }} BoardReviewEntry
 */
/**
 * @typedef {{
 *   root: HTMLElement;
 *   signal: AbortSignal;
 *   route?: ParsedRouteState;
 *   reviewsOn?: boolean;
 *   sourceAbbreviation?: (code: string) => string;
 * }} BoardContext
 */

const CLASSES = ["野蛮人", "吟游诗人", "牧师", "德鲁伊", "战士", "武僧", "圣武士", "游侠", "游荡者", "术士", "魔契师", "法师", "奇械师"];
/** @type {Array<[string, string]>} */
const KINDS = [
  ["spells", "法术"],
  ["backgrounds", "背景"],
  ["races", "种族"],
  ["optionalfeatures", "职业选项"],
  ["items", "物品"],
];
/** @type {Record<string, string>} */
const FEAT_NAMES = {起源: "起源专长", 通用: "通用专长", 战斗风格: "战斗风格专长", 传奇恩惠: "传奇恩惠专长", 其他: "其他专长"};
/** @type {Array<[string, string]>} */
const VIEWS = [
  ["all", "全部来源"],
  ["official", "只看官方"],
  ["scope", "当前范围"],
];

/**
 * @param {string[]} names
 * @param {number} tier
 * @returns {HTMLElement}
 */
function tierTag(names, tier) {
  return renderTierTag(tier, names) || make("span", "zp-tier-tag", names[tier] || "");
}

/**
 * @param {string} key
 * @param {BoardReviewEntry} entry
 * @returns {string}
 */
function entryHref(key, entry) {
  const kind = inferReviewKind(key, entry);
  const parsedKey = parseReviewKey(key);
  if (!entry.entityId && parsedKey?.kind === "legacy") {
    if (parsedKey.reviewKind === "subclasses") {
      const [hash, sub] = parsedKey.segments;
      return `classes.html#${hash},state:${sub}=b1`;
    }
    return `${parsedKey.reviewKind}.html#${parsedKey.segments[0]}`;
  }
  const eid = entry.entityId || key;
  const clsId =
    kind === "subclasses"
      ? entry.classId || (entry.classSlug ? `class:${(entry.classSource || "xphb").toLowerCase()}:${entry.classSlug}` : null)
      : null;
  return buildEntityHref({
    page: kind === "subclasses" ? "classes" : kind,
    id: eid,
    clsId,
    baseUrl: null,
  });
}

/**
 * @param {string} key
 * @param {BoardReviewEntry} entry
 * @param {Map<string, string>} featGroups
 * @returns {string}
 */
function listOf(key, entry, featGroups) {
  const kind = inferReviewKind(key, entry);
  if (kind === "subclasses") return "sub:" + (entry.class_name || "?");
  if (kind === "feats") {
    const eid = entry.entityId || key;
    const parsedKey = parseReviewKey(key);
    const legacyKey = parsedKey?.kind === "legacy" ? parsedKey.segments[0].toLowerCase() : "";
    const grp = featGroups.get(eid) || (legacyKey ? featGroups.get(legacyKey) : null) || "其他";
    return "feat:" + grp;
  }
  return "kind:" + kind;
}

/**
 * @param {string} id
 * @returns {string}
 */
function listName(id) {
  const [type, name] = [id.slice(0, id.indexOf(":")), id.slice(id.indexOf(":") + 1)];
  if (type === "sub") return name + "子职";
  if (type === "feat") return FEAT_NAMES[name] || name;
  return KINDS.find(([k]) => k === name)?.[1] || name;
}

/** @type {HTMLDivElement | null} */
let popup = null;
/** @type {HTMLElement | null} */
let popupCard = null;
function closePopup() {
  exitLayer(popup);
  popup = null;
  popupCard = null;
}

/**
 * @param {HTMLElement} card
 * @param {BoardReviewEntry} entry
 * @param {string[]} names
 * @param {string} catSvg
 * @param {{interactive?: boolean; key?: string; editable?: boolean; onTier?: ((tier: number | null) => void) | null}} [opts]
 */
function showCardPreview(card, entry, names, catSvg, {interactive = false, editable = false, onTier = null} = {}) {
  closePopup();
  const pop = make("div", "zp-pop zp-board-pop" + (interactive ? " zp-board-pop--interactive" : ""));
  popup = pop;
  popupCard = card;
  const who = make("div", "zp-pop__who");
  const face = make("span", "zp-avatar sm");
  face.innerHTML = catSvg;
  who.append(face, make("b", "", "站长"), tierTag(names, entry.tier ?? 0));
  if (interactive) {
    const closeBtn = make("button", "zp-pop__close", "✕");
    closeBtn.type = "button";
    closeBtn.setAttribute("aria-label", "关闭");
    closeBtn.onclick = () => closePopup();
    who.append(closeBtn);
  }
  const words = (entry.body || "").replace(/\s+/g, " ").trim();
  const text = make("div", "zp-pop__text", words ? (words.length > 140 && interactive ? words.slice(0, 140) + "…" : !interactive && words.length > 70 ? words.slice(0, 70) + "…" : words) : "（无正文点评）");
  pop.append(who, text);
  if (interactive) {
    const go = make("a", "zp-board-pop__go", "查看条目详情 →");
    go.href = card.getAttribute("href") || "";
    pop.append(go);
    if (editable && onTier) {
      const sel = document.createElement("select");
      sel.className = "zp-board-pop__tier";
      sel.setAttribute("aria-label", "调整档位");
      names.forEach((n, idx) => sel.add(new Option(n, String(idx))));
      sel.add(new Option("移出榜单", ""));
      sel.value = entry.tier != null ? String(entry.tier) : "";
      sel.onchange = () => {
        onTier(sel.value === "" ? null : Number(sel.value));
        closePopup();
      };
      pop.append(sel);
    }
  } else {
    pop.append(make("div", "zp-board-pop__more", "点开看全文"));
  }
  document.body.append(pop);
  const rect = card.getBoundingClientRect();
  const left = Math.max(8, Math.min(rect.left - 10, window.innerWidth - pop.offsetWidth - 12));
  let top = rect.bottom + 9;
  if (top + pop.offsetHeight > window.innerHeight - 8) {
    top = rect.top - pop.offsetHeight - 9;
    pop.classList.add("zp-pop--above");
  }
  top = Math.max(60, top);
  pop.style.left = left + "px";
  pop.style.top = top + "px";
  pop.style.setProperty("--arrow", Math.min(rect.left - left + 20, pop.offsetWidth - 24) + "px");
  enter(pop, {y: 6, ms: 180});
}

/** @param {BoardContext} ctx */
export async function showBoard(ctx) {
  const {root, signal} = ctx;
  if (!ctx.reviewsOn) {
    root.replaceChildren(make("p", "zp-board-empty", "站长评价已在设置里关闭。打开「显示站长评价」后可以看榜单。"));
    root.scrollTop = 0;
    return;
  }
  const reviews = await import("./reviews.js?v=b2006b253e6b");
  await reviews.ready();
  await reviews.ensureStylesheet();
  const [books, featGroups] = await Promise.all([
    boardSources().catch(() => /** @type {Map<string, SourceBookMeta>} */ (new Map())),
    boardGroups("feats").catch(() => /** @type {Map<string, string>} */ (new Map())),
  ]);
  if (signal.aborted) return;

  /** @type {string[]} */
  const names = reviews.tierNames;
  const initRoute = ctx.route?.kind === "board" ? ctx.route : parseRouteState(location.href);
  /** @type {BoardViewMode} */
  let view = initRoute.kind === "board" ? initRoute.view : "all";

  /**
   * @param {string} key
   * @param {BoardReviewEntry} entry
   * @returns {Promise<boolean>}
   */
  async function inView(key, entry) {
    const book = books.get((entry.source || "").toLowerCase());
    if (view === "official") return book ? !!book.official : !/^ours/i.test(entry.source || "");
    if (view !== "scope") return true;
    const kind = inferReviewKind(key, entry);
    const eid = entry.entityId || key;
    return entryVisible(kind === "subclasses" ? "classes" : kind, eid).catch(() => true);
  }

  function buildLists() {
    /** @type {Map<string, number>} */
    const counts = new Map();
    for (const [key, entry] of /** @type {Array<[string, BoardReviewEntry]>} */ (Object.entries(reviews.entries()))) {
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
    /** @type {Array<[string, string[]]>} */
    const groups = [
      ["子职", subs.map(n => "sub:" + n)],
      ["专长", feats.map(n => "feat:" + n)],
      ["其他", KINDS.map(([k]) => "kind:" + k)],
    ];
    return {counts, groups};
  }

  /** @type {Map<string, {card: HTMLElement; entry: BoardReviewEntry; editable: boolean}>} */
  const cardMetaMap = new Map();
  let lastPointerType = "mouse";
  window.addEventListener("pointerdown", e => {
    lastPointerType = e.pointerType || "mouse";
    const t = e.target instanceof Node ? e.target : null;
    if (popup && !popup.contains(t) && !popupCard?.contains(t)) closePopup();
  }, {capture: true, signal});
  root.addEventListener("scroll", closePopup, {passive: true, signal});
  window.addEventListener("resize", closePopup, {signal});
  window.addEventListener("click", e => {
    const isTouch = lastPointerType === "touch" || window.innerWidth <= 760 || Boolean(window.matchMedia?.("(pointer: coarse), (hover: none)")?.matches);
    if (!isTouch) return;
    const cardEl = e.target instanceof Element ? e.target.closest('.zp-card[data-has-body="1"]') : null;
    if (!(cardEl instanceof HTMLElement)) return;
    if (popupCard === cardEl && popup?.classList.contains("zp-board-pop--interactive")) return;
    const meta = cardMetaMap.get(cardEl.dataset.key || "");
    if (!meta) return;
    e.preventDefault();
    e.stopPropagation();
    showCardPreview(cardEl, meta.entry, names, reviews.REVIEW_CAT_SVG, {
      interactive: true,
      editable: meta.editable,
      onTier: tier => reviews.setTier(cardEl.dataset.key || "", tier),
    });
  }, {capture: true, signal});

  let painting = 0;
  async function paint({preserveRoot = true} = {}) {
    const ticket = ++painting;
    closePopup();
    const {counts, groups} = buildLists();
    const curRoute = parseRouteState(location.href);
    const wanted = curRoute.kind === "board" ? curRoute.listId : "";
    const allIds = groups.flatMap(([, list]) => list);
    const current = allIds.includes(wanted) ? wanted : allIds.find(id => counts.get(id)) || allIds[0];
    const rated = /** @type {Array<[string, BoardReviewEntry]>} */ (Object.entries(reviews.entries())).filter(
      ([key, entry]) => Number.isInteger(entry.tier) && listOf(key, entry, featGroups) === current
    );
    /** @type {Array<[string, BoardReviewEntry]>} */
    const shown = [];
    for (const item of rated) if (await inView(item[0], item[1])) shown.push(item);
    if (ticket !== painting || signal.aborted) return;

    const board = make("div", "zp-board");
    const side = make("nav", "zp-side");
    side.dataset.scrollPreserve = "board-side";
    side.setAttribute("aria-label", "榜单目录");
    const sideSummary = make("button", "zp-side-summary", `榜单目录：${listName(current)}`);
    sideSummary.type = "button";
    sideSummary.append(createChevron());
    const sideList = make("div", "zp-side__list");
    const sideFold = bindDisclosure(sideSummary, sideList);
    side.append(sideSummary, sideList);
    for (const [title, listIds] of groups) {
      sideList.append(make("h3", "", title));
      for (const id of listIds) {
        const link = make("a", id === current ? "on" : "");
        link.href = `board.html${location.search}#${encodeURIComponent(id)}`;
        if (id === current) link.setAttribute("aria-current", "page");
        link.addEventListener("click", () => sideFold.setOpen(false));
        link.append(make("span", "", listName(id).replace(/子职$/, "")), make("small", "", counts.get(id) ? `${counts.get(id)} 个` : "待评"));
        sideList.append(link);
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
      onClickOption(k) {
        if (k === view) return false;
        view = /** @type {BoardViewMode} */ (k);
        const u = new URL(location.href);
        if (k === "all") u.searchParams.delete("view");
        else u.searchParams.set("view", k);
        history.replaceState(history.state, "", u);
        paint();
        return false;
      },
    });
    tools.dataset.seg = "view";
    head.append(make("h1", "", listName(current)), make("span", "zp-main__meta", meta), tools);

    const chart = make("div", "zp-tiers");
    const editable = reviews.editable();
    const tierRows = names.map((name, tier) => {
      const row = make("div", "zp-tier");
      row.dataset.t = String(tier);
      row.append(make("div", "zp-tier__label", name), make("div", "zp-tier__cards"));
      return row;
    });

    cardMetaMap.clear();
    for (const [key, entry] of shown) {
      const card = make("a", "zp-card");
      card.href = entryHref(key, entry);
      card.dataset.key = key;
      const nm = make("b", "", entry.name);
      const hasBody = Boolean((entry.body || "").trim());
      if (hasBody || editable) {
        card.dataset.hasBody = "1";
        cardMetaMap.set(key, {card, entry, editable});
      }
      if (hasBody) {
        const dot = make("span", "zp-has");
        dot.title = "站长写了点评";
        nm.append(dot);
        card.onpointerenter = e => {
          if (e.pointerType !== "touch" && window.innerWidth > 760) showCardPreview(card, entry, names, reviews.REVIEW_CAT_SVG);
        };
        card.onpointerleave = e => {
          if (e.pointerType !== "touch" && window.innerWidth > 760) closePopup();
        };
        card.onfocus = () => {
          if (window.innerWidth > 760 && !window.matchMedia?.("(pointer: coarse), (hover: none)")?.matches) {
            showCardPreview(card, entry, names, reviews.REVIEW_CAT_SVG);
          }
        };
        card.onblur = () => {
          if (!popup?.classList.contains("zp-board-pop--interactive")) closePopup();
        };
      }
      const srcCode = entry.source || "";
      const book = books.get(srcCode.toLowerCase());
      const srcEl = make("small", "", book?.abv || ctx.sourceAbbreviation?.(srcCode) || srcCode);
      srcEl.title = "";
      setSourceAnchor(srcEl, {code: book?.code || srcCode});
      card.append(nm, srcEl);
      if (editable) {
        card.draggable = true;
        card.title = "拖到别的档位可以改档";
        card.ondragstart = ev => {
          closePopup();
          ev.dataTransfer?.setData("text/x-review", key);
          if (ev.dataTransfer) ev.dataTransfer.effectAllowed = "move";
          board.classList.add("zp-dragging");
        };
        card.ondragend = () => board.classList.remove("zp-dragging");
      }
      const tierBucket = entry.tier != null ? tierRows[entry.tier]?.lastElementChild : null;
      tierBucket?.append(card);
    }
    for (const row of tierRows) {
      const bucket = row.lastElementChild;
      if (bucket && !bucket.childElementCount) {
        bucket.append(make("span", "zp-tier__empty", editable ? "拖卡片到这里" : "—"));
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
          if (!ev.dataTransfer?.types.includes("text/x-review")) return;
          ev.preventDefault();
          zone.classList.add("zp-drop");
        };
        zone.ondragleave = () => zone.classList.remove("zp-drop");
        zone.ondrop = ev => {
          ev.preventDefault();
          zone.classList.remove("zp-drop");
          const k = ev.dataTransfer?.getData("text/x-review");
          if (k) reviews.setTier(k, zone.dataset.t === "" ? null : Number(zone.dataset.t));
        };
      }
    }
    if (!rated.length) {
      main.append(make("p", "zp-board-empty", "这个榜还没有评档。在条目的详情页里写站长点评时选一个档位，就会出现在这里。"));
    } else if (!shown.length) {
      main.append(make("p", "zp-board-empty", "当前来源设置下没有条目，换成「全部来源」看看。"));
    }

    const settle = [captureSelections(root), captureListMotion(root, ".zp-card")];
    board.append(side, main);
    preserveScroll(
      root,
      () => {
        root.replaceChildren(board);
        if (!preserveRoot) root.scrollTop = 0;
      },
      {includeRoot: preserveRoot}
    );
    for (const finish of settle) finish();
    document.title = `${listName(current)} · 榜单`;
  }

  reviews.show(null, true);
  document.addEventListener("uni-reviews", () => paint(), {signal});
  signal.addEventListener("abort", closePopup);
  await paint({preserveRoot: false});
}
