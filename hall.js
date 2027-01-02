// @ts-check
// Adventurer's Hall (`index.html`) — Hardcover Entry Portal
import {mediaUrl, tryImageMirror} from "./card-media.js?v=2e41ee97c5a0";
import {iconSvg} from "./kit/uni-icons.js?v=2e41ee97c5a0";

/** @typedef {import("../types/uni.js").UniLang} UniLang */
/** @typedef {import("../types/uni.js").HallStats} HallStats */
/** @typedef {import("./kit/types.js?v=2e41ee97c5a0").UniIconName} UniIconName */
/** @typedef {{href: string; icon: UniIconName; zh: string; en: string; descZh: string; descEn: string; k: string; sub?: string}} HallTileSpec */
/** @typedef {{path: string; slug: string; chapter: number; credit: string; creditEn: string; focus: string; href?: string}} HallArtSpec */
/** @typedef {{path: string; focus: string; crop?: number}} HallThumbSpec */

/** @type {HallTileSpec[]} */
const HALL_TILES = [
  {href: "races.html", icon: "users", zh: "种族", en: "Species", descZh: "种族、血统与种族特质", descEn: "Species, lineages & traits", k: "race"},
  {href: "classes.html", icon: "crown", zh: "职业", en: "Classes", descZh: "职业、子职与成长表", descEn: "Classes, subclasses & progression", k: "class", sub: "subclass"},
  {href: "spells.html", icon: "tome", zh: "法术", en: "Spells", descZh: "按环阶、学派、职业找法术", descEn: "Filter spells by level, school & class", k: "spell"},
  {href: "feats.html", icon: "award", zh: "专长", en: "Feats", descZh: "起源、通用、战斗风格、恩惠", descEn: "Origin, general, fighting style & boons", k: "feat"},
  {href: "backgrounds.html", icon: "portrait", zh: "背景", en: "Backgrounds", descZh: "背景与起源专长", descEn: "Backgrounds & origin feats", k: "background"},
  {href: "optionalfeatures.html", icon: "compass", zh: "职业选项", en: "Class Options", descZh: "魔能祈唤、战技、超魔法……", descEn: "Invocations, maneuvers, metamagic…", k: "optionalfeature"},
  {href: "items.html", icon: "shield", zh: "物品", en: "Items", descZh: "魔法物品、装备与武器", descEn: "Magic items, gear & weapons", k: "item"},
  {href: "bestiary.html", icon: "dragon", zh: "怪物", en: "Bestiary", descZh: "怪物数据卡与数值缩放", descEn: "Monster statblocks & CR scaling", k: "monster"},
  {href: "books.html", icon: "library", zh: "书库", en: "Books", descZh: "整本双语阅读规则书与扩充", descEn: "Read full rulebooks & expansions", k: "books"},
];

/** @type {Array<[[string, string], Array<[string, string, string]>]>} */
const HALL_DIR = [
  [
    ["规则与参考", "Rules & Reference"],
    [
      ["variantrules.html", "术语汇编", "Rules Glossary"],
      ["conditionsdiseases.html", "状态与疾病", "Conditions & Diseases"],
      ["actions.html", "动作", "Actions"],
      ["tables.html", "表格", "Tables"],
      ["languages.html", "语言", "Languages"],
      ["deities.html", "神祇", "Deities"],
      ["quickreference.html", "快速参考", "Quick Reference"],
    ],
  ],
  [
    ["角色", "Character"],
    [
      ["charcreationoptions.html", "其他角色创建选项", "Creation Options"],
      ["statgen.html", "属性生成器", "Ability Generator"],
      ["lifegen.html", "这是你的人生", "This Is Your Life"],
      ["names.html", "命名表", "Names"],
    ],
  ],
  [
    ["主持人", "Dungeon Master"],
    [
      ["adventures.html", "冒险模组", "Adventures"],
      ["bestiary.html?encounter=1", "遭遇构筑器", "Encounter Builder"],
      ["lootgen.html", "战利品生成器", "Loot Generator"],
      ["trapshazards.html", "陷阱与危害", "Traps & Hazards"],
      ["objects.html", "物件", "Objects"],
      ["cultsboons.html", "异教与超自然赠礼", "Cults & Boons"],
      ["rewards.html", "其他奖励", "Rewards"],
      ["vehicles.html", "载具", "Vehicles"],
      ["bastions.html", "据点", "Bastions"],
      ["decks.html", "牌组", "Decks"],
      ["maps.html", "冒险地图集", "Map Gallery"],
    ],
  ],
  [
    ["更多", "More"],
    [
      ["psionics.html", "灵能", "Psionics"],
      ["recipes.html", "食谱", "Recipes"],
      ["homecrafts.html", "手工艺品", "Homecrafts"],
      ["terms.html", "译名术语库", "Term Glossary"],
      ["library.html", "资料库（全部书目）", "Source Library"],
      ["board.html", "站长榜单", "Tier Board"],
    ],
  ],
];

/** @type {HallArtSpec[]} */
export const HALL_ART = [
  {path: "book/XPHB/004-01-005.adventurers-bartering.webp", slug: "xphb", chapter: 1, credit: "《玩家手册》（2024）· 第 1 章", creditEn: "Player's Handbook (2024) · Chapter 1", focus: "58% 46%"},
  {path: "book/XPHB/008-01-009.adventurers-in-combat.webp", slug: "xphb", chapter: 1, credit: "《玩家手册》（2024）· 第 1 章", creditEn: "Player's Handbook (2024) · Chapter 1", focus: "58% 40%"},
  {path: "book/XPHB/009-01-010.displacer-beast-combat.webp", slug: "xphb", chapter: 1, credit: "《玩家手册》（2024）· 第 1 章", creditEn: "Player's Handbook (2024) · Chapter 1", focus: "58% 48%"},
  {path: "book/XPHB/180-07-006.wizard-familiar-shopping.webp", slug: "xphb", chapter: 6, credit: "《玩家手册》（2024）· 装备", creditEn: "Player's Handbook (2024) · Equipment", focus: "65% 48%"},
  {path: "book/XPHB/182-08-002.aasimar-wizard.webp", slug: "xphb", chapter: 7, credit: "《玩家手册》（2024）· 法术", creditEn: "Player's Handbook (2024) · Spells", focus: "53% 42%"},
  {path: "book/XDMG/007-01-002.traveling-party.webp", slug: "xdmg", chapter: 1, credit: "《城主指南》（2024）· 第 2 章", creditEn: "Dungeon Master's Guide (2024) · Chapter 2", focus: "58% 48%"},
  {path: "book/XDMG/008-01-003.party-infiltration.webp", slug: "xdmg", chapter: 1, credit: "《城主指南》（2024）· 第 2 章", creditEn: "Dungeon Master's Guide (2024) · Chapter 2", focus: "56% 45%"},
  {path: "book/XDMG/015-01-010.fantastical-landscapes.webp", slug: "xdmg", chapter: 1, credit: "《城主指南》（2024）· 第 2 章", creditEn: "Dungeon Master's Guide (2024) · Chapter 2", focus: "65% 48%"},
  {path: "book/XDMG/016-01-011.river-party.webp", slug: "xdmg", chapter: 1, credit: "《城主指南》（2024）· 第 2 章", creditEn: "Dungeon Master's Guide (2024) · Chapter 2", focus: "62% 45%"},
  {path: "book/XDMG/107-07-004.crafting-magic-items.webp", slug: "xdmg", chapter: 6, credit: "《城主指南》（2024）· 宝藏", creditEn: "Dungeon Master's Guide (2024) · Treasure", focus: "55% 43%"},
  {path: "book/XMM/090-03-015.adult-copper-dragon.webp", slug: "xmm", chapter: 1, href: "bestiary.html#monster%3Axmm%3Aadult-copper-dragon", credit: "《怪物图鉴》（2025）· 赤铜龙", creditEn: "Monster Manual (2025) · Adult Copper Dragon", focus: "57% 45%"},
  {path: "book/XMM/262-19-013.adult-silver-dragon.webp", slug: "xmm", chapter: 1, href: "bestiary.html#monster%3Axmm%3Aadult-silver-dragon", credit: "《怪物图鉴》（2025）· 银龙", creditEn: "Monster Manual (2025) · Adult Silver Dragon", focus: "55% 42%"},
];

/** @type {Record<string, HallThumbSpec>} */
const HALL_THUMBS = {
  race: {path: "book/XMM/088-03-013.commoners.webp", focus: "20% 50%"},
  class: {path: HALL_ART[5].path, focus: "10% 45%"},
  spell: {path: HALL_ART[4].path, focus: "45% 40%"},
  feat: {path: HALL_ART[1].path, focus: "85% 45%"},
  background: {path: "book/XDMG/024-02-004.seas-of-greyhawk.webp", focus: "38% 48%"},
  optionalfeature: {path: "book/XDMG/107-07-004.crafting-magic-items.webp", focus: "62% 35%"},
  item: {path: "book/XDMG/108-07-005.magic-tome.webp", focus: "50% 62%"},
  monster: {path: "book/XMM/145-07-015.adult-gold-dragon.webp", focus: "18% 32%"},
  books: {path: "covers/XPHB.webp", focus: "50% 60%", crop: 1.34},
};

/**
 * @param {HTMLElement} root
 * @param {HallStats | null | undefined} stats
 * @param {UniLang} [lang]
 * @param {AbortSignal} [signal]
 */
export function showHall(root, stats, lang = "zh", signal) {
  const web = !!document.querySelector('meta[name="catalog-web"]');
  const plain = document.documentElement.dataset.uniPlain === "1";
  /**
   * @param {string} zh
   * @param {string} en
   */
  const L = (zh, en) => (lang === "en" ? en : zh);
  /** @param {string} html */
  const h = html => {
    const t = document.createElement("template");
    t.innerHTML = html.trim();
    return /** @type {HTMLElement} */ (t.content.firstElementChild);
  };

  const hall = h(`
    <section class="uni-hall${plain ? " oh-plain" : ""}">
      <header class="oh-hero">
        ${plain ? "" : `<div class="oh-kicker">${web ? L("网页版", "Web Edition") : L("本地统一语料版 · 断网可用", "Local Unified Corpus · Offline Ready")}</div>`}
        <h1 class="oh-title">${L("冒险者大厅", "Adventurer's Hall")}</h1>
        ${
          plain
            ? ""
            : `<p class="oh-sub">${L(
                "威世智官方规则、中文社区汉化、英文原版书目与我们的扩充已统一整合。顶栏的<b>资料范围</b>决定看哪些书、<b>版本</b>切换 2014 / 2024；右上角<b>设置</b>可切换中英<b>优先语言</b>（不隐藏单语条目）与不同译本显示。",
                "Official rules, Chinese community translations, English originals, and our custom expansions united in one clean corpus. Use the top bar to switch Scope and Edition, and Settings for Preferred Language and translation variants."
              )}</p>`
        }
        ${
          plain
            ? ""
            : `<div class="oh-books"><b data-stat="books">…</b> ${L("本收录书目", "Sources")} · <b data-stat="ourBooks">…</b> ${L("本我们的扩充", "Custom Expansions")}</div>`
        }
      </header>
      <div class="oh-grid">${HALL_TILES.map(
        t => `<a class="oh-card" href="${t.href}">
          <span class="oh-card__ic">${iconSvg(t.icon, {size: 18})}</span>
          <span class="oh-card__body">
            <span class="oh-card__name">${L(t.zh, t.en)}</span>
            ${
              plain
                ? ""
                : `<span class="oh-card__desc">${L(t.descZh, t.descEn)}</span><span class="oh-card__n" data-tile="${t.k}"${
                    t.sub ? ` data-sub="${t.sub}"` : ""
                  }>&nbsp;</span>`
            }
          </span>
        </a>`
      ).join("")}</div>
      <h2 class="oh-h">${L("全部页面", "All Pages")}</h2>
      <div class="oh-dir">${HALL_DIR.map(
        ([[gZh, gEn], items]) =>
          `<div class="oh-dir__col"><div class="oh-dir__h">${L(gZh, gEn)}</div>${items
            .map(([href, nZh, nEn]) => `<a href="${href}">${L(nZh, nEn)}</a>`)
            .join("")}</div>`
      ).join("")}</div>
      <footer class="oh-foot">${L(
        "资料整合自 5etools 英文库、5etools 中文站（tjliqy/5etools-cn）、中文第三方库（tjliqy/homebrew）、5e 不全书汉化组与各位译者；我们的扩充由我们自己整理转换。",
        "Compiled from 5etools, 5etools-cn, community translators, and our own custom expansions."
      )}</footer>
    </section>
  `);
  root.replaceChildren(hall);

  const s = stats || {books: 0, ourBooks: 0, official: {}, brew: {}, ours: {}};
  /** @param {unknown} v */
  const fmt = v => Number(v || 0).toLocaleString(lang === "en" ? "en-US" : "zh-CN");
  for (const [k, v] of /** @type {const} */ ([
    ["books", s.totalSources ?? s.books],
    ["ourBooks", s.ourBooks],
  ])) {
    const el = hall.querySelector(`[data-stat="${k}"]`);
    if (el) el.textContent = fmt(v);
  }
  /** @type {NodeListOf<HTMLElement>} */ (hall.querySelectorAll("[data-tile]")).forEach(el => {
    const k = el.dataset.tile || "";
    if (k === "books") {
      el.innerHTML = L(`官方与模组 · <b>${fmt(s.ourBooks)}</b> 本我们的扩充`, `Official & Brew · <b>${fmt(s.ourBooks)}</b> Ours`);
      return;
    }
    /** @param {string} key */
    const line = key =>
      lang === "en"
        ? `<b>${fmt(s.official?.[key])}</b> Official · <b>${fmt((s.brew?.[key] || 0) + (s.ours?.[key] || 0))}</b> 3P`
        : `<b>${fmt(s.official?.[key])}</b> 官方 · <b>${fmt((s.brew?.[key] || 0) + (s.ours?.[key] || 0))}</b> 第三方`;
    el.innerHTML =
      line(k) +
      (el.dataset.sub ? `<span class="oh-card__sub">${L("子职 ", "Subclasses ")}${line(el.dataset.sub)}</span>` : "");
  });

  const isMobileHall = typeof window !== "undefined" && Boolean(window.matchMedia?.("(max-width: 639px)")?.matches);
  if (plain || isMobileHall) return;

  /**
   * @param {string} path
   * @param {string} focus
   * @param {() => void} ready
   * @param {() => void} failed
   * @param {boolean} [thumb]
   */
  function picture(path, focus, ready, failed, thumb = false) {
    const img = new Image();
    img.alt = "";
    img.decoding = "async";
    img.style.objectPosition = focus;
    if (web) img.fetchPriority = thumb ? "low" : "high";
    img.addEventListener("load", ready, {once: true, signal});
    img.addEventListener(
      "error",
      () => {
        if (!tryImageMirror(img)) failed();
      },
      {signal}
    );
    if (thumb) img.loading = "lazy";
    img.src = mediaUrl(path) || "";
    return img;
  }

  const nextArtLabel = L("换一张插画", "Next artwork");
  const art = h(
    `<div class="oh-art"><div class="oh-art-caption"><a class="oh-art-source"></a><button type="button" class="oh-art-next" title="${nextArtLabel}" aria-label="${nextArtLabel}">${iconSvg(
      "shuffle",
      {size: 13}
    )}</button></div></div>`
  );
  hall.querySelector(".oh-hero")?.append(art);

  /** @param {string} [preferred] */
  function chooseHero(preferred) {
    let prior = "";
    try {
      prior = localStorage.getItem("5etools-uni.hallArt") || "";
    } catch {}
    const choices = HALL_ART.filter(a => a.path !== prior);
    const chosen = HALL_ART.find(x => x.path === preferred) || choices[Math.floor(Math.random() * choices.length)];
    try {
      localStorage.setItem("5etools-uni.hallArt", chosen.path);
    } catch {}
    art.querySelector("img")?.remove();
    art.dataset.state = "pending";
    const img = picture(
      chosen.path,
      chosen.focus,
      () => {
        if (img.parentElement === art) art.dataset.state = "ready";
      },
      () => {
        if (img.parentElement === art) art.dataset.state = "failed";
      }
    );
    art.prepend(img);
    const link = /** @type {HTMLAnchorElement} */ (art.querySelector("a"));
    link.textContent = lang === "en" ? (chosen.creditEn || chosen.credit) : chosen.credit;
    link.href = chosen.href || `book.html#${chosen.slug},${chosen.chapter}`;
  }
  chooseHero(document.documentElement.dataset.hallArt);
  delete document.documentElement.dataset.hallArt;
  const nextArtBtn = /** @type {HTMLButtonElement | null} */ (art.querySelector("button"));
  if (nextArtBtn) nextArtBtn.onclick = () => chooseHero();

  hall.querySelectorAll(".oh-card").forEach((card, i) => {
    const spec = HALL_THUMBS[HALL_TILES[i].k];
    if (!spec) return;
    const thumb = document.createElement("span");
    thumb.className = "oh-thumb";
    thumb.style.setProperty("--oh-thumb-crop", String(spec.crop || 1));
    const img = picture(
      spec.path,
      spec.focus,
      () => thumb.classList.add("is-ready"),
      () => thumb.classList.add("oh-thumb-failed"),
      true
    );
    img.style.transformOrigin = spec.focus;
    thumb.append(img);
    card.prepend(thumb);
  });
}
