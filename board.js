// @ts-check
// Tier Chart Board (`board.html`) — Supports canonical `entityId` & legacy review keys
import {captureListMotion, captureSelections, enter, exitLayer} from "./kit/motion.js?v=2e41ee97c5a0";
import {bindDisclosure} from "./kit/uni-controls.js?v=2e41ee97c5a0";
import {boardSources, boardGroups, entryVisible} from "./router.js?v=2e41ee97c5a0";
import {el as make, preserveScroll} from "./kit/uni-dom.js?v=2e41ee97c5a0";
import {icon} from "./kit/uni-icons.js?v=2e41ee97c5a0";
import {inferReviewKind, parseReviewKey, buildEntityHref, parseRouteState} from "./uni-routes.js?v=2e41ee97c5a0";
import {createChevron} from "./kit/uni-select.js?v=2e41ee97c5a0";
import {createSegmented} from "./kit/uni-ui.js?v=2e41ee97c5a0";
import {renderTierTag, setSourceAnchor} from "./uni-source.js?v=2e41ee97c5a0";
import {
  RATING_TIER_NAMES,
  formatRatingBonus,
  formatRatingNum,
  loadRatings,
  renderRatingMarkdown,
  renderWindowPills,
} from "./ratings.js?v=2e41ee97c5a0";

/** @typedef {import("../types/uni.js").SourceBookMeta} SourceBookMeta */
/** @typedef {import("../types/uni.js").ParsedRouteState} ParsedRouteState */
/** @typedef {import("../types/uni.js").BoardViewMode} BoardViewMode */
/** @typedef {import("../types/uni.js").SubclassRatingEntry} SubclassRatingEntry */
/** @typedef {import("../types/uni.js").SubclassRatingList} SubclassRatingList */
/** @typedef {import("../types/uni.js").UniLang} UniLang */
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
 *   lang?: UniLang;
 *   sourceAbbreviation?: (code: string) => string;
 * }} BoardContext
 */

const CLASSES = ["野蛮人", "吟游诗人", "牧师", "德鲁伊", "战士", "武僧", "圣武士", "游侠", "游荡者", "术士", "魔契师", "法师", "奇械师"];
/** @type {Record<string, string>} */
const CLASSES_EN = {
  野蛮人: "Barbarian",
  吟游诗人: "Bard",
  牧师: "Cleric",
  德鲁伊: "Druid",
  战士: "Fighter",
  武僧: "Monk",
  圣武士: "Paladin",
  游侠: "Ranger",
  游荡者: "Rogue",
  术士: "Sorcerer",
  魔契师: "Warlock",
  法师: "Wizard",
  奇械师: "Artificer",
};
/** @type {Array<[string, string, string]>} */
const KINDS = [
  ["spells", "法术", "Spells"],
  ["backgrounds", "背景", "Backgrounds"],
  ["races", "种族", "Species"],
  ["optionalfeatures", "职业选项", "Optional Features"],
  ["items", "物品", "Items"],
];
/** @type {Record<string, string>} */
const FEAT_NAMES = {起源: "起源专长", 通用: "通用专长", 战斗风格: "战斗风格专长", 传奇恩惠: "传奇恩惠专长", 其他: "其他专长"};
/** @type {Record<string, string>} */
const FEAT_NAMES_EN = {起源: "Origin Feats", 通用: "General Feats", 战斗风格: "Fighting Style Feats", 传奇恩惠: "Epic Boon Feats", 其他: "Other Feats"};
/** @type {Array<[string, string, string]>} */
const VIEWS = [
  ["all", "全部来源", "All Sources"],
  ["official", "只看官方", "Official Only"],
  ["scope", "当前范围", "Current Scope"],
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
 * @param {UniLang} [lang]
 * @returns {string}
 */
function listName(id, lang = "zh") {
  const [type, name] = [id.slice(0, id.indexOf(":")), id.slice(id.indexOf(":") + 1)];
  if (type === "sub") {
    return lang === "en" ? `${CLASSES_EN[name] || name} Subclasses` : name + "子职";
  }
  if (type === "feat") {
    return (lang === "en" ? FEAT_NAMES_EN[name] : FEAT_NAMES[name]) || name;
  }
  const hit = KINDS.find(([k]) => k === name);
  return hit ? (lang === "en" ? hit[2] : hit[1]) : name;
}

/**
 * @param {string} id
 * @param {UniLang} [lang]
 * @returns {string}
 */
function shortListName(id, lang = "zh") {
  const [type, name] = [id.slice(0, id.indexOf(":")), id.slice(id.indexOf(":") + 1)];
  if (type === "sub") return lang === "en" ? CLASSES_EN[name] || name : name;
  return listName(id, lang);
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
 * @param {HTMLElement} pop
 * @param {HTMLElement} card
 */
function placePopup(pop, card) {
  document.body.append(pop);
  const rect = card.getBoundingClientRect();
  const left = Math.max(8, Math.min(rect.left - 10, window.innerWidth - pop.offsetWidth - 12));
  let top = rect.bottom + 9;
  if (top + pop.offsetHeight > window.innerHeight - 8) {
    top = rect.top - pop.offsetHeight - 9;
    pop.classList.add("zp-pop--above");
  }
  const minTop = Math.max(8, Math.ceil((document.getElementById("bar")?.getBoundingClientRect().bottom || 52) + 8));
  top = Math.max(minTop, top);
  pop.style.left = left + "px";
  pop.style.top = top + "px";
  pop.style.setProperty("--arrow", Math.min(rect.left - left + 20, pop.offsetWidth - 24) + "px");
  enter(pop, {y: 6, ms: 180});
}

/**
 * @param {HTMLElement} card
 * @param {BoardReviewEntry} entry
 * @param {string[]} names
 * @param {string} catSvg
 * @param {{interactive?: boolean; key?: string; editable?: boolean; lang?: UniLang; onTier?: ((tier: number | null) => void) | null}} [opts]
 */
function showCardPreview(card, entry, names, catSvg, {interactive = false, editable = false, lang = "zh", onTier = null} = {}) {
  /** @param {string} zh @param {string} en */
  const L = (zh, en) => (lang === "en" ? en : zh);
  closePopup();
  const pop = make("div", "zp-pop zp-board-pop" + (interactive ? " zp-board-pop--interactive" : ""));
  popup = pop;
  popupCard = card;
  const who = make("div", "zp-pop__who");
  const face = make("span", "zp-avatar sm");
  face.innerHTML = catSvg;
  who.append(face, make("b", "", L("站长", "Owner")), tierTag(names, entry.tier ?? 0));
  if (interactive) {
    const closeBtn = make("button", "zp-pop__close");
    closeBtn.type = "button";
    closeBtn.setAttribute("aria-label", L("关闭", "Close"));
    closeBtn.append(icon("close", {size: 13}));
    closeBtn.onclick = () => closePopup();
    who.append(closeBtn);
  }
  const words = (entry.body || "").replace(/\s+/g, " ").trim();
  const text = make(
    "div",
    "zp-pop__text",
    words
      ? words.length > 140 && interactive
        ? words.slice(0, 140) + "…"
        : !interactive && words.length > 70
        ? words.slice(0, 70) + "…"
        : words
      : L("（无正文点评）", "(No written review)")
  );
  pop.append(who, text);
  if (interactive) {
    const go = make("a", "zp-board-pop__go", L("查看条目详情 →", "View entry details →"));
    go.href = card.getAttribute("href") || "";
    pop.append(go);
    if (editable && onTier) {
      const sel = document.createElement("select");
      sel.className = "zp-board-pop__tier";
      sel.setAttribute("aria-label", L("调整档位", "Change tier"));
      names.forEach((n, idx) => sel.add(new Option(n, String(idx))));
      sel.add(new Option(L("移出榜单", "Remove from board"), ""));
      sel.value = entry.tier != null ? String(entry.tier) : "";
      sel.onchange = () => {
        onTier(sel.value === "" ? null : Number(sel.value));
        closePopup();
      };
      pop.append(sel);
    }
  } else {
    pop.append(make("div", "zp-board-pop__more", L("点开看全文", "Click to read full review")));
  }
  placePopup(pop, card);
}

/**
 * @param {HTMLElement} card
 * @param {SubclassRatingEntry} entry
 * @param {readonly [number, number, number, number]} weights
 * @param {{interactive?: boolean; href?: string; lang?: UniLang}} [opts]
 */
function showRatingPreview(card, entry, weights, {interactive = false, href = "", lang = "zh"} = {}) {
  /** @param {string} zh @param {string} en */
  const L = (zh, en) => (lang === "en" ? en : zh);
  const title = lang === "en" ? entry.en || entry.zh : entry.zh;
  closePopup();
  const pop = make("div", "zp-pop zp-board-pop zp-board-pop--rating" + (interactive ? " zp-board-pop--interactive" : ""));
  popup = pop;
  popupCard = card;
  const who = make("div", "zp-pop__who");
  who.append(
    tierTag([...RATING_TIER_NAMES], entry.tierIndex),
    make("b", "", title),
    make("span", "zp-pop__n", L(`总分 ${entry.score.toFixed(1)}`, `Score ${entry.score.toFixed(1)}`))
  );
  if (interactive) {
    const closeBtn = make("button", "zp-pop__close");
    closeBtn.type = "button";
    closeBtn.setAttribute("aria-label", L("关闭", "Close"));
    closeBtn.append(icon("close", {size: 13}));
    closeBtn.onclick = () => closePopup();
    who.append(closeBtn);
  }
  pop.append(who, renderWindowPills(entry.windows, weights));
  if (entry.combo) {
    const combo = make("div", "zp-pop__text zp-board-pop__combo");
    combo.append(make("strong", "", L("搭配：", "Synergy: ")), document.createTextNode(entry.combo));
    pop.append(combo);
  }
  if (interactive) {
    const go = make("a", "zp-board-pop__go", L("查看子职详情 →", "View subclass details →"));
    go.href = href || card.getAttribute("href") || "";
    pop.append(go);
  } else {
    pop.append(make("div", "zp-board-pop__more", L("点开看详情", "Click for details")));
  }
  placePopup(pop, card);
}

/**
 * @param {string} title
 * @param {HTMLElement} bodyEl
 * @param {{open?: boolean; cls?: string}} [opts]
 * @returns {HTMLElement}
 */
function buildRatingSection(title, bodyEl, {open = true, cls = ""} = {}) {
  const sec = make("section", "zp-rating-sec" + (cls ? " " + cls : ""));
  const toggle = make("button", "zp-rating-sec__toggle");
  toggle.type = "button";
  toggle.append(make("span", "zp-rating-sec__title", title), createChevron());
  const content = make("div", "zp-rating-sec__body");
  content.append(bodyEl);
  bindDisclosure(toggle, content, {open});
  sec.append(toggle, content);
  return sec;
}

/**
 * @param {SubclassRatingList} ratingList
 * @param {SubclassRatingEntry[]} shown
 * @param {UniLang} [lang]
 * @returns {HTMLElement}
 */
function buildRatingEntriesSection(ratingList, shown, lang = "zh") {
  /** @param {string} zh @param {string} en */
  const L = (zh, en) => (lang === "en" ? en : zh);
  const itemsWrap = make("div", "zp-rating-items");
  const sorted = [...shown].sort((a, b) => a.rank - b.rank);
  for (const entry of sorted) {
    const item = make("article", "zp-rating-item");
    const href = buildEntityHref({page: "classes", id: entry.primaryEntityId, clsId: ratingList.classId, baseUrl: null});
    const primary = lang === "en" ? entry.en || entry.zh : entry.zh;
    const secondary = lang === "en" ? (entry.zh && entry.zh !== primary ? entry.zh : "") : entry.en && entry.en !== primary ? entry.en : "";

    const head = make("div", "zp-rating-item__head");
    head.append(
      make("span", "zp-rating-rank", `#${entry.rank}`),
      tierTag([...RATING_TIER_NAMES], entry.tierIndex),
      make("b", "zp-rating-item__zh", primary)
    );
    if (secondary) head.append(make("span", "zp-rating-item__en", secondary));
    if (entry.from) head.append(make("span", "zp-rating-item__from", entry.from));
    const go = make("a", "zp-rating-item__go", L("查看子职 ›", "View subclass ›"));
    go.href = href;
    head.append(go);

    const scoreRow = make("div", "zp-rating-item__scores");
    const formula = make("span", "zp-rating-formula");
    formula.append(
      document.createTextNode(L("总分 ", "Score ")),
      make("b", "", formatRatingNum(entry.score)),
      document.createTextNode(
        L(
          ` = 基础 ${formatRatingNum(entry.base)} + 搭配 ${formatRatingBonus(entry.bonus)}`,
          ` = Base ${formatRatingNum(entry.base)} + Synergy ${formatRatingBonus(entry.bonus)}`
        )
      )
    );
    scoreRow.append(formula, renderWindowPills(entry.windows, ratingList.weights));
    item.append(head, scoreRow);

    if (entry.combo || entry.evidence) {
      const meta = make("div", "zp-rating-item__meta");
      if (entry.combo) {
        const comboSpan = make("span", "zp-rating-item__combo");
        comboSpan.append(make("strong", "", L("搭配：", "Synergy: ")), document.createTextNode(entry.combo));
        meta.append(comboSpan);
      }
      if (entry.evidence) {
        const evSpan = make("span", "zp-rating-item__evidence");
        evSpan.append(make("strong", "", L("证据：", "Evidence: ")), document.createTextNode(entry.evidence));
        meta.append(evSpan);
      }
      item.append(meta);
    }

    if (entry.detail) {
      const openLbl = L("收起详评", "Hide full review");
      const closedLbl = L("展开详评", "Show full review");
      const detailToggle = make("button", "zp-rating-item__toggle");
      detailToggle.type = "button";
      detailToggle.append(make("span", "", closedLbl), createChevron());
      const detailBody = make("div", "zp-rating-item__detail");
      detailBody.append(renderRatingMarkdown(entry.detail));
      bindDisclosure(detailToggle, detailBody, {
        open: false,
        labels: {open: openLbl, closed: closedLbl},
        onToggle: open => {
          const lbl = detailToggle.firstElementChild;
          if (lbl) lbl.textContent = open ? openLbl : closedLbl;
        },
      });
      item.append(detailToggle, detailBody);
    }

    itemsWrap.append(item);
  }
  return buildRatingSection(
    L(`全子职分项评析（${shown.length}）`, `All Subclass Reviews (${shown.length})`),
    itemsWrap,
    {open: true, cls: "zp-rating-sec--items"}
  );
}

/** @param {BoardContext} ctx */
export async function showBoard(ctx) {
  const {root, signal} = ctx;
  const lang = ctx.lang === "en" ? "en" : "zh";
  /** @param {string} zh @param {string} en */
  const L = (zh, en) => (lang === "en" ? en : zh);
  if (!ctx.reviewsOn) {
    root.replaceChildren(
      make(
        "p",
        "zp-board-empty",
        L(
          "站长评价已在设置里关闭。打开「显示站长评价」后可以看榜单。",
          'Owner reviews are turned off in Settings. Enable "Show owner reviews" to view tier boards.'
        )
      )
    );
    root.scrollTop = 0;
    return;
  }
  const reviews = await import("./reviews.js?v=2e41ee97c5a0");
  await reviews.ready();
  await reviews.ensureStylesheet();
  const [books, featGroups, ratings] = await Promise.all([
    boardSources().catch(() => /** @type {Map<string, SourceBookMeta>} */ (new Map())),
    boardGroups("feats").catch(() => /** @type {Map<string, string>} */ (new Map())),
    loadRatings().catch(() => null),
  ]);
  if (signal.aborted) return;

  /** @type {string[]} */
  const names = reviews.tierNames;
  const initRoute = ctx.route?.kind === "board" ? ctx.route : parseRouteState(location.href);
  /** @type {BoardViewMode} */
  let view = initRoute.kind === "board" ? initRoute.view : "all";
  /** @type {Map<string, "rating" | "review">} */
  const modeByList = new Map();
  let emptyOpen = false;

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

  /**
   * @param {SubclassRatingEntry} entry
   * @returns {Promise<boolean>}
   */
  async function inRatingView(entry) {
    if (view === "official") {
      return entry.entityIds.some(eid => {
        const code = (eid.split(":")[1] || "").toLowerCase();
        const book = books.get(code);
        return book ? Boolean(book.official) : !/^ours/i.test(code);
      });
    }
    if (view !== "scope") return true;
    for (const eid of entry.entityIds) {
      if (await entryVisible("classes", eid).catch(() => true)) return true;
    }
    return false;
  }

  function buildLists() {
    /** @type {Map<string, number>} */
    const reviewCounts = new Map();
    for (const [key, entry] of /** @type {Array<[string, BoardReviewEntry]>} */ (Object.entries(reviews.entries()))) {
      if (!Number.isInteger(entry.tier)) continue;
      const id = listOf(key, entry, featGroups);
      reviewCounts.set(id, (reviewCounts.get(id) || 0) + 1);
    }
    /** @type {Map<string, number>} */
    const ratingCounts = new Map();
    for (const list of ratings?.subclassLists || []) {
      ratingCounts.set("sub:" + list.class, list.entries.length);
    }
    /** @type {Map<string, number>} */
    const counts = new Map();
    for (const [id, n] of reviewCounts) counts.set(id, n);
    for (const [id, n] of ratingCounts) {
      if (n > 0 || !counts.has(id)) counts.set(id, n);
    }

    const extraSubNames = [...counts.keys()].filter(id => id.startsWith("sub:") && !CLASSES.includes(id.slice(4))).map(id => id.slice(4));
    const subs = [...CLASSES, ...extraSubNames];
    const feats = [
      "起源",
      "通用",
      ...[...counts.keys()]
        .filter(id => id.startsWith("feat:") && !["起源", "通用"].includes(id.slice(5)))
        .map(id => id.slice(5)),
    ];
    /** @type {Array<[string, string[]]>} */
    const groups = [
      [L("子职", "Subclasses"), subs.map(n => "sub:" + n)],
      [L("专长", "Feats"), feats.map(n => "feat:" + n)],
      [L("其他", "Other"), KINDS.map(([k]) => "kind:" + k)],
    ];
    return {counts, reviewCounts, groups};
  }

  /** @type {Map<string, {card: HTMLElement; entry: BoardReviewEntry; editable: boolean}>} */
  const cardMetaMap = new Map();
  /** @type {Map<string, {card: HTMLElement; entry: SubclassRatingEntry; weights: readonly [number, number, number, number]; href: string}>} */
  const ratingCardMap = new Map();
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
    const ratingEl = e.target instanceof Element ? e.target.closest(".zp-card[data-rating-key]") : null;
    if (ratingEl instanceof HTMLElement) {
      if (popupCard === ratingEl && popup?.classList.contains("zp-board-pop--interactive")) return;
      const rMeta = ratingCardMap.get(ratingEl.dataset.ratingKey || "");
      if (!rMeta) return;
      e.preventDefault();
      e.stopPropagation();
      showRatingPreview(ratingEl, rMeta.entry, rMeta.weights, {interactive: true, href: rMeta.href, lang});
      return;
    }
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
      lang,
      onTier: tier => reviews.setTier(cardEl.dataset.key || "", tier),
    });
  }, {capture: true, signal});

  let painting = 0;
  async function paint({preserveRoot = true} = {}) {
    const ticket = ++painting;
    closePopup();
    const {counts, groups} = buildLists();
    const editable = reviews.editable();
    const curRoute = parseRouteState(location.href);
    const wanted = curRoute.kind === "board" ? curRoute.listId : "";
    const allIds = groups.flatMap(([, list]) => list);
    const current = allIds.includes(wanted) ? wanted : allIds.find(id => counts.get(id)) || allIds[0];

    const ratingList = current.startsWith("sub:") ? ratings?.listByClass.get(current.slice(4)) || null : null;
    const rated = /** @type {Array<[string, BoardReviewEntry]>} */ (Object.entries(reviews.entries())).filter(
      ([key, entry]) => Number.isInteger(entry.tier) && listOf(key, entry, featGroups) === current
    );
    const showModeToggle = Boolean(ratingList && (editable || rated.length > 0));
    /** @type {"rating" | "review"} */
    const activeMode = ratingList ? (showModeToggle ? modeByList.get(current) || "rating" : "rating") : "review";

    /** @type {Array<[string, BoardReviewEntry]>} */
    const shownReviews = [];
    /** @type {SubclassRatingEntry[]} */
    const shownRatings = [];
    if (activeMode === "rating" && ratingList) {
      for (const entry of ratingList.entries) if (await inRatingView(entry)) shownRatings.push(entry);
    } else {
      for (const item of rated) if (await inView(item[0], item[1])) shownReviews.push(item);
    }
    if (ticket !== painting || signal.aborted) return;

    const board = make("div", "zp-board");
    const side = make("nav", "zp-side");
    side.dataset.scrollPreserve = "board-side";
    side.setAttribute("aria-label", L("榜单目录", "Board directory"));
    const sideSummary = make("button", "zp-side-summary", L(`榜单目录：${listName(current, lang)}`, `Board: ${listName(current, lang)}`));
    sideSummary.type = "button";
    sideSummary.append(createChevron());
    const sideList = make("div", "zp-side__list");
    const sideFold = bindDisclosure(sideSummary, sideList);
    side.append(sideSummary, sideList);

    /** @param {string} id */
    const makeSideLink = id => {
      const link = make("a", id === current ? "on" : "");
      link.href = `board.html${location.search}#${encodeURIComponent(id)}`;
      if (id === current) link.setAttribute("aria-current", "page");
      link.addEventListener("click", () => sideFold.setOpen(false));
      const cnt = counts.get(id) || 0;
      link.append(make("span", "", shortListName(id, lang)), make("small", "", cnt ? L(`${cnt} 个`, String(cnt)) : L("待评", "Unrated")));
      return link;
    };

    /** @type {Array<[string, string[]]>} */
    const emptyGroups = [];
    /** @type {string[]} */
    const emptyIds = [];
    for (const [title, listIds] of groups) {
      const primary = listIds.filter(id => (counts.get(id) || 0) > 0 || id === current);
      const empty = listIds.filter(id => !((counts.get(id) || 0) > 0 || id === current));
      if (primary.length) {
        sideList.append(make("h3", "", title));
        for (const id of primary) sideList.append(makeSideLink(id));
      }
      if (empty.length) {
        emptyGroups.push([title, empty]);
        emptyIds.push(...empty);
      }
    }
    if (emptyIds.length) {
      const emptyWrap = make("div", "zp-side__empty");
      const emptyToggle = make("button", "zp-side__empty-toggle");
      emptyToggle.type = "button";
      emptyToggle.append(make("span", "", L(`待评榜单（${emptyIds.length}）`, `Unrated (${emptyIds.length})`)), createChevron());
      const emptyList = make("div", "zp-side__empty-list");
      for (const [title, listIds] of emptyGroups) {
        emptyList.append(make("h4", "", title));
        for (const id of listIds) emptyList.append(makeSideLink(id));
      }
      bindDisclosure(emptyToggle, emptyList, {
        open: emptyOpen || editable || emptyIds.includes(current),
        onToggle: open => {
          emptyOpen = open;
        },
      });
      emptyWrap.append(emptyToggle, emptyList);
      sideList.append(emptyWrap);
    }

    const main = make("section", "zp-main");
    const head = make("div", "zp-main__head");
    const latest = rated
      .map(([, entry]) => entry.updated || entry.created || "")
      .sort()
      .at(-1);
    const meta =
      activeMode === "rating" && ratingList
        ? [
            L(`${shownRatings.length} 个`, `${shownRatings.length} entries`),
            L(`权重 ${ratingList.weights.map(w => `${Math.round(w * 100)}%`).join(" / ")}`, `Weights ${ratingList.weights.map(w => `${Math.round(w * 100)}%`).join(" / ")}`),
            L("只读强度评级", "Read-only strength ratings"),
          ].join(" · ")
        : [
            L(`${shownReviews.length} 个`, `${shownReviews.length} entries`),
            latest && L(`${latest.slice(0, 10)} 更新`, `Updated ${latest.slice(0, 10)}`),
            L("红点 = 站长写了点评", "Red dot = owner review"),
          ]
            .filter(Boolean)
            .join(" · ");

    const {root: tools} = createSegmented({
      cls: "zp-main__tools",
      ariaLabel: L("来源", "Source"),
      valueAttr: "view",
      value: view,
      options: VIEWS.map(([k, zhLbl, enLbl]) => ({value: k, label: L(zhLbl, enLbl)})),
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
    head.append(make("h1", "", listName(current, lang)), make("span", "zp-main__meta", meta));

    if (showModeToggle && ratingList) {
      const {root: modeSeg} = createSegmented({
        cls: "zp-main__tools zp-main__modes",
        ariaLabel: L("榜单视图", "Board view"),
        valueAttr: "mode",
        value: activeMode,
        options: [
          {value: "rating", label: L(`强度评级 (${ratingList.entries.length})`, `Strength Ratings (${ratingList.entries.length})`)},
          {value: "review", label: L("站长自评", "Owner Reviews")},
        ],
        onClickOption(k) {
          if (k === activeMode) return false;
          modeByList.set(current, /** @type {"rating" | "review"} */ (k));
          paint();
          return false;
        },
      });
      modeSeg.dataset.seg = "mode";
      head.append(modeSeg);
    }
    head.append(tools);

    const chart = make("div", "zp-tiers");
    cardMetaMap.clear();
    ratingCardMap.clear();

    if (activeMode === "rating" && ratingList) {
      const tierRows = RATING_TIER_NAMES.map((name, tier) => {
        const row = make("div", "zp-tier");
        row.dataset.t = String(tier);
        row.append(make("div", "zp-tier__label", name), make("div", "zp-tier__cards"));
        return row;
      });
      for (const entry of shownRatings) {
        const href = buildEntityHref({page: "classes", id: entry.primaryEntityId, clsId: ratingList.classId, baseUrl: null});
        const card = make("a", "zp-card zp-card--rating");
        card.href = href;
        card.dataset.ratingKey = entry.primaryEntityId;
        const nm = make("b", "", lang === "en" ? entry.en || entry.zh : entry.zh);
        const book = books.get(entry.sourceCode.toLowerCase());
        const srcEl = make("small", "", book?.abv || ctx.sourceAbbreviation?.(entry.sourceCode) || entry.sourceCode);
        srcEl.title = "";
        setSourceAnchor(srcEl, {code: book?.code || entry.sourceCode});
        const scoreEl = make("span", "zp-score", entry.score.toFixed(1));
        const metaRow = make("span", "zp-card__meta");
        metaRow.append(srcEl, scoreEl);
        card.append(nm, metaRow);

        ratingCardMap.set(entry.primaryEntityId, {card, entry, weights: ratingList.weights, href});
        card.onpointerenter = e => {
          if (e.pointerType !== "touch" && window.innerWidth > 760) showRatingPreview(card, entry, ratingList.weights, {href, lang});
        };
        card.onpointerleave = e => {
          if (e.pointerType !== "touch" && window.innerWidth > 760) closePopup();
        };
        card.onfocus = () => {
          if (window.innerWidth > 760 && !window.matchMedia?.("(pointer: coarse), (hover: none)")?.matches) {
            showRatingPreview(card, entry, ratingList.weights, {href, lang});
          }
        };
        card.onblur = () => {
          if (!popup?.classList.contains("zp-board-pop--interactive")) closePopup();
        };

        tierRows[entry.tierIndex]?.lastElementChild?.append(card);
      }
      for (const row of tierRows) {
        const bucket = row.lastElementChild;
        if (bucket && !bucket.childElementCount) bucket.append(make("span", "zp-tier__empty", "—"));
      }
      chart.append(...tierRows);
      main.append(head, chart);

      if (!ratingList.entries.length) {
        main.append(make("p", "zp-board-empty", L("这个榜还没有评级数据。", "No rating data for this board yet.")));
      } else if (!shownRatings.length) {
        main.append(
          make(
            "p",
            "zp-board-empty",
            L("当前来源设置下没有条目，换成「全部来源」看看。", 'No entries match the current source filter. Switch to "All Sources".')
          )
        );
      }

      if (ratingList.summary) main.append(buildRatingSection(L("总览与选卡结论", "Overview & Picks"), renderRatingMarkdown(ratingList.summary), {open: true}));
      if (ratingList.niche) main.append(buildRatingSection(lang === "en" ? "Class Niche" : ratingList.nicheTitle || "职业生态位", renderRatingMarkdown(ratingList.niche), {open: true}));
      main.append(buildRatingEntriesSection(ratingList, shownRatings, lang));
    } else {
      const tierRows = names.map((name, tier) => {
        const row = make("div", "zp-tier");
        row.dataset.t = String(tier);
        row.append(make("div", "zp-tier__label", name), make("div", "zp-tier__cards"));
        return row;
      });
      for (const [key, entry] of shownReviews) {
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
          dot.title = L("站长写了点评", "Owner wrote a review");
          nm.append(dot);
          card.onpointerenter = e => {
            if (e.pointerType !== "touch" && window.innerWidth > 760) showCardPreview(card, entry, names, reviews.REVIEW_CAT_SVG, {lang});
          };
          card.onpointerleave = e => {
            if (e.pointerType !== "touch" && window.innerWidth > 760) closePopup();
          };
          card.onfocus = () => {
            if (window.innerWidth > 760 && !window.matchMedia?.("(pointer: coarse), (hover: none)")?.matches) {
              showCardPreview(card, entry, names, reviews.REVIEW_CAT_SVG, {lang});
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
          card.title = L("拖到别的档位可以改档", "Drag to another tier to re-rank");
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
          bucket.append(make("span", "zp-tier__empty", editable ? L("拖卡片到这里", "Drop a card here") : "—"));
        }
      }
      chart.append(...tierRows);
      main.append(head, chart);

      if (editable) {
        const out = make(
          "div",
          "zp-tier-out",
          L("拖到这里：移出榜单（点评和批注保留，只清掉档位）", "Drop here to remove from board (review and highlights are kept)")
        );
        out.dataset.t = "";
        chart.after(out);
        main.append(
          make(
            "p",
            "zp-board-hint",
            L(
              "站长模式：把卡片拖到别的档位就能改档，改完记得点下面的「发布」。",
              "Owner mode: drag cards between tiers to re-rank, then click Publish below."
            )
          )
        );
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
        main.append(
          make(
            "p",
            "zp-board-empty",
            L(
              "这个榜还没有评档。在条目的详情页里写站长点评时选一个档位，就会出现在这里。",
              "This board has no tiered entries yet. Pick a tier while writing an owner review on an entry page."
            )
          )
        );
      } else if (!shownReviews.length) {
        main.append(
          make(
            "p",
            "zp-board-empty",
            L("当前来源设置下没有条目，换成「全部来源」看看。", 'No entries match the current source filter. Switch to "All Sources".')
          )
        );
      }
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
    document.title = `${listName(current, lang)} · ${L("榜单", "Tier Boards")}`;
  }

  reviews.show(null, true);
  document.addEventListener("uni-reviews", () => paint(), {signal});
  signal.addEventListener("abort", closePopup);
  await paint({preserveRoot: false});
}
