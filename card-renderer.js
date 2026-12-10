// Native Hardcover Tome Card Renderers (`bk-mon`, `bk-item`, `bk-spell`, `bk-opt`, `card-supplement`)
// Renders directly from `5etools-uni` normalized `stats` + Rich-Text AST `text.{zh,en}` in < 2ms.

import {renderAstBlocks, renderInline, makeRoller, refHref} from "./ast-renderer.js?v=9704384460ab";
import {mediaUrl, tryImageMirror} from "./card-media.js?v=9704384460ab";
import {bindCardActions} from "./card-actions.js?v=9704384460ab";
import {resolveTextSide, sourceInScope, getClassesLookupSync} from "./data-client.js?v=9704384460ab";
import {pbForCr, profDiceForCr} from "./monster-scaler.js?v=9704384460ab";
import {showImageDialog} from "./motion.js?v=9704384460ab";
import {el} from "./uni-dom.js?v=9704384460ab";
import {icon} from "./uni-icons.js?v=9704384460ab";

const ITEM_ICONS = {
  sword: '<path d="M15 3h6v6L9 21l-6-6zM15 3l6 6M4 10l10 10M7 17l-4 4"/>',
  bow: '<path d="M5 3c17 0 17 18 0 18L13 12zM3 12h18M18 9l3 3-3 3"/>',
  arrow: '<path d="M4 20L16 8M3 13l4 4 4 1M6 10l4 4 4 1"/><path d="M20 4l-2 7-5-5z" fill="currentColor"/>',
  armor: '<path d="M8 3c0 4 8 4 8 0l5 4-3 5v9H6v-9L3 7zM9 12h6M9 16h6"/>',
  shield: '<path d="M12 3l8 3v6c0 4-4 7-8 9-4-2-8-5-8-9V6zM12 7v10M8 11h8"/>',
  potion: '<path d="M9 3h6M10 3v6l-5 8a3 3 0 0 0 3 4h8a3 3 0 0 0 3-4l-5-8V3M8 14h8"/><circle cx="12" cy="17" r="1"/>',
  ring: '<circle cx="12" cy="14" r="7"/><path d="M8 5l2-3h4l2 3-4 4z"/>',
  rod: '<circle cx="12" cy="6" r="3.2"/><path d="M12 9.2v11M8.5 11h7M9.5 21h5"/>',
  staff: '<path d="M11.5 22V11M11.5 11C6 10 5 6 7 3M11.5 11C17 10 18 6 16 3M11.5 2L14 5l-2.5 3L9 5z"/>',
  wand: '<path d="M4 21L16 9M12 13l3 3M18 2v4M20 7h3M12 4l2 2M19 11l2 2"/>',
  scroll: '<path d="M6 4h12a3 3 0 0 1 0 6h-2M6 4a3 3 0 0 0 0 6h2V7M8 7v12a2 2 0 0 0 4 0V7h6M10 21h8a3 3 0 0 0 3-3H12M11 11h4M11 14h4"/>',
  wondrous: '<path d="M5 4h14l3 6-10 11L2 10zM2 10h20M8 4l-2 6 6 11 6-11-2-6M6 10h12"/>',
  tool: '<path d="M4 5l5-3 6 6-4 4zM10 11L4 21h4l6-9M14 7l3-3 4 4-3 3"/>',
  instrument: '<path d="M5 3h14M7 3v12c0 5 12 7 12-12M10 5v12M13 5v13M16 5v11M5 21h14"/>',
  gear: '<rect x="5" y="6" width="14" height="16" rx="3"/><path d="M9 6V4a3 3 0 0 1 6 0v2M5 11h14M8 15h8v4H8zM3 9v8M21 9v8"/>',
  coins: '<ellipse cx="9" cy="6" rx="6" ry="3"/><path d="M3 6v8c0 4 12 4 12 0V6M3 10c0 4 12 4 12 0M15 11c8-2 9 4 3 5M21 14v5c0 3-9 4-12 1"/>',
  vehicle: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2"/><path d="M12 3v7M12 14v7M3 12h7M14 12h7M6 6l5 5M13 13l5 5M6 18l5-5M13 11l5-5"/>',
  generic: '<path d="M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z"/>',
};

const SCHOOL_SIGILS = {
  abjuration: '<path d="M12 3l8 3.5v5.5c0 4.8-3.4 8.2-8 10-4.6-1.8-8-5.2-8-10V6.5z"/><circle cx="12" cy="12" r="3"/>',
  conjuration: '<polygon points="12,2 15,9 22,12 15,15 12,22 9,15 2,12 9,9"/><circle cx="12" cy="12" r="2"/>',
  divination: '<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6-10-6-10-6z"/><circle cx="12" cy="12" r="3"/>',
  enchantment: '<path d="M12 21s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.5-7 10-7 10z"/>',
  evocation: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  illusion: '<circle cx="10" cy="12" r="6"/><circle cx="14" cy="12" r="6"/>',
  necromancy: '<circle cx="12" cy="10" r="6"/><path d="M9 15v5h6v-5M10 10h.01M14 10h.01"/>',
  transmutation: '<polygon points="12,3 21,19 3,19"/><circle cx="12" cy="14" r="3"/>',
};

const RARITY_CSS_KEY = {
  common: "common",
  uncommon: "uncommon",
  rare: "rare",
  "very rare": "very",
  legendary: "legendary",
  artifact: "artifact",
};

function svgIcon(paths) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
}

function itemIconKey(stats) {
  const tc = String(stats?.typeCode || "").split("|")[0];
  if (tc === "R") return "bow";
  if (tc === "M" || stats?.weapon) return "sword";
  if (tc === "A" || tc === "AF") return "arrow";
  if (tc === "S" || stats?.armor?.shield) return "shield";
  if (["LA", "MA", "HA"].includes(tc) || stats?.armor) return "armor";
  if (tc === "P") return "potion";
  if (tc === "SC") return "scroll";
  if (tc === "RG") return "ring";
  if (tc === "RD") return "rod";
  if (tc === "ST") return "staff";
  if (tc === "WD") return "wand";
  if (tc === "INS") return "instrument";
  if (["AT", "T", "GS"].includes(tc)) return "tool";
  if (["$", "$A", "$C", "$G"].includes(tc)) return "coins";
  if (["MNT", "VEH", "SHP", "AIR", "SPC", "TAH"].includes(tc)) return "vehicle";
  if (stats?.wondrous || stats?.partition === "ring-wondrous") return "wondrous";
  if (tc === "G") return "gear";
  return "generic";
}

function artPresentation(img) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 2;
  const ctx = canvas.getContext("2d", {willReadFrequently: true});
  try {
    for (const x of [0, 1]) {
      for (const y of [0, 1]) {
        ctx.drawImage(img, x * (img.naturalWidth - 1), y * (img.naturalHeight - 1), 1, 1, x, y, 1, 1);
      }
    }
    const rgba = ctx.getImageData(0, 0, 2, 2).data;
    return [3, 7, 11, 15].every(i => rgba[i] < 10) ? "cutout" : "photo";
  } catch {
    return "photo";
  }
}

export function extractEntityImages(entity) {
  const paths = [];
  const seen = new Set();
  const add = p => {
    if (p && typeof p === "string" && !seen.has(p)) {
      seen.add(p);
      paths.push(p);
    }
  };
  for (const side of ["zh", "en"]) {
    for (const im of entity?.text?.[side]?.fluff?.images || []) {
      if (im?.path) add(im.path);
    }
  }
  const media = entity?.stats?.media;
  if (media?.token?.url) add(media.token.url);
  else if (media?.tokenUrl) add(media.tokenUrl);
  return paths;
}

export function extractMonsterToken(entity) {
  const media = entity?.stats?.media;
  if (media?.tokenUrl) return media.tokenUrl;
  if (media?.token?.url) return media.token.url;
  if (media?.hasToken) {
    const enName = entity?.text?.en?.name || entity?.text?.zh?.name;
    const src = entity?.meta?.source;
    if (enName && src) return `bestiary/tokens/${src}/${enName}.webp`;
  }
  return null;
}

function mountArt(slot, path, kind, name, activate) {
  const url = mediaUrl(path);
  if (!url) return;
  const img = new Image();
  img.alt = name + " 插图";
  img.loading = "lazy";
  img.decoding = "async";
  const status = el("span", "bk-img-status");
  const spinner = el("span", "bk-img-indicator");
  const message = el("span", "bk-img-message");
  status.append(spinner, message);
  slot.append(img, status);

  function load() {
    slot.dataset.bkImg = "loading";
    slot.dataset.bkImgVisible = "";
    message.textContent = "图片加载中";
    img.hidden = false;
    img.src = url;
  }
  img.onload = () => {
    status.remove();
    delete slot.dataset.bkImg;
    slot.dataset.kind = kind;
    if (kind === "fluff" || kind === "token") slot.dataset.presentation = artPresentation(img);
    if (img.naturalWidth > 1.15 * img.naturalHeight && slot.classList.contains("bk-opt-portrait")) {
      img.classList.add("bk-opt-landscape");
    }
    if (!activate) return;
    slot.removeAttribute("aria-hidden");
    slot.tabIndex = 0;
    slot.title = "查看大图";
    slot.setAttribute("role", "button");
    slot.onclick = () => activate(img);
    slot.onkeydown = e => {
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        activate(img);
      }
    };
  };
  img.onerror = () => {
    if (tryImageMirror(img)) return;
    slot.dataset.bkImg = "failed";
    img.hidden = true;
    if (["fluff", "token"].includes(kind) && !slot.querySelector(".bk-mon-flower")) {
      slot.prepend(el("span", "bk-mon-flower"));
    }
    message.textContent = "图片暂时无法加载";
    const retry = el("button", "bk-img-retry", "重试");
    retry.type = "button";
    retry.onclick = ev => {
      ev.stopPropagation();
      retry.remove();
      load();
    };
    status.append(retry);
  };
  load();
}

function sourceBadge(entity, manifest) {
  const src = entity?.meta?.oursSource || entity?.meta?.source || "";
  const canonSrc = entity?.meta?.source || src;
  const sm = manifest?.sources?.[canonSrc] || {};
  const abv = entity?.meta?.oursSource ? entity.meta.oursSource : sm.abv || canonSrc;
  const wrap = el("div", "stats__wrp-h-source");
  const sp = el("span", `stats__h-source-abbreviation ve-source__${canonSrc.toLowerCase()}`, abv);
  sp.title = sm.zh || sm.en || src;
  wrap.append(sp);
  if (entity?.meta?.page != null) {
    wrap.append(el("span", "stats__h-source-page", `p.${entity.meta.page}`));
  }
  return wrap;
}

function formatSourceFooter(entity, manifest, lang, activeZhSide = null) {
  const canonSrc = entity?.meta?.source || "";
  const sm = manifest?.sources?.[canonSrc] || {};
  const title = lang === "en" ? sm.en || sm.zh || canonSrc : sm.zh || sm.en || canonSrc;
  const pg = entity?.meta?.page != null ? (lang === "en" ? `, page ${entity.meta.page}` : `，第 ${entity.meta.page} 页`) : "";
  const trVal = (activeZhSide || entity?.text?.zh)?.translator;
  const tr = trVal && lang === "zh" ? ` · 译者：${trVal}` : "";
  return `${lang === "en" ? "Source: " : "来源："}${title}${pg}${tr}`;
}

function formatValueCp(cp, lang) {
  if (cp == null || !Number.isFinite(cp)) return "";
  if (cp === 0) return "0 cp";
  if (cp % 100 === 0) return `${(cp / 100).toLocaleString()} gp`;
  if (cp % 10 === 0) return `${(cp / 10).toLocaleString()} sp`;
  return `${cp.toLocaleString()} cp`;
}

// -------------------- 1. Spell Card (`.bk-spell option-card`) --------------------
function formatCastingTime(times, lang) {
  if (!Array.isArray(times) || !times.length) return "—";
  const unitZh = {action: "动作", bonus: "附赠动作", reaction: "反应", minute: "分钟", hour: "小时", round: "轮"};
  return times
    .map(t => {
      const n = t.number ?? 1;
      const u = lang === "en" ? `${n} ${t.unit}${n > 1 ? "s" : ""}` : `${n} ${unitZh[t.unit] || t.unit}`;
      const cond = t.condition ? (lang === "en" ? ` (${t.condition})` : `（${t.condition}）`) : "";
      return u + cond;
    })
    .join(lang === "en" ? " or " : " 或 ");
}

const SPELL_AREA_SHAPES = {
  cone: ["锥状", "Cone"],
  cube: ["立方", "Cube"],
  cylinder: ["柱状", "Cylinder"],
  emanation: ["光环", "Emanation"],
  hemisphere: ["半球", "Hemisphere"],
  line: ["线状", "Line"],
  radius: ["半径", "Radius"],
  sphere: ["球状", "Sphere"],
};

const SPELL_DIST_UNITS_ZH = {
  feet: "尺",
  ft: "尺",
  mile: "里",
  miles: "里",
  hour: "小时",
  squares: "格",
  "standard galactic units": "标准银河单位",
};

export function formatSpellRange(r, lang) {
  if (!r || typeof r !== "object") return "—";
  const dist = r.distance || {};
  if (r.type === "special") return lang === "en" ? "Special" : "特殊";

  if (r.type && r.type !== "point") {
    const [shapeZh, shapeEn] = SPELL_AREA_SHAPES[r.type] || [r.type, r.type];
    if (dist.amount != null && dist.amount > 0) {
      const unitZh = dist.type === "self" ? "尺" : SPELL_DIST_UNITS_ZH[dist.type] || dist.type || "尺";
      const adjEn =
        dist.type === "self" || dist.type === "feet" || dist.type === "ft"
          ? "foot"
          : dist.type === "miles" || dist.type === "mile"
          ? "mile"
          : dist.type || "foot";
      return lang === "en" ? `Self (${dist.amount}-${adjEn} ${shapeEn})` : `自身（${dist.amount} ${unitZh}${shapeZh}）`;
    }
    return lang === "en" ? `Self (${shapeEn})` : `自身（${shapeZh}）`;
  }

  if (dist.type === "self") return lang === "en" ? "Self" : "自身";
  if (dist.type === "touch") return lang === "en" ? "Touch" : "触碰";
  if (dist.type === "sight") return lang === "en" ? "Sight" : "视野";
  if (dist.type === "unlimited") return lang === "en" ? "Unlimited" : "无限";
  if (dist.type === "plane") return lang === "en" ? "Same plane" : "同一位面";
  if (dist.type === "5 feet") return lang === "en" ? "5 feet" : "5 尺";
  if (dist.amount != null) {
    if (lang === "en") {
      if (dist.type === "feet" || dist.type === "ft") return `${dist.amount} ${dist.amount === 1 ? "foot" : "feet"}`;
      if (dist.type === "miles" || dist.type === "mile") return `${dist.amount} ${dist.amount === 1 ? "mile" : "miles"}`;
      return `${dist.amount} ${dist.type}`;
    }
    return `${dist.amount} ${SPELL_DIST_UNITS_ZH[dist.type] || dist.type}`;
  }
  return dist.type || "—";
}

function formatSpellDuration(durs, conc, lang) {
  if (!Array.isArray(durs) || !durs.length) return "—";
  const unitZh = {round: "轮", minute: "分钟", hour: "小时", day: "天", year: "年"};
  return durs
    .map(d => {
      if (d.type === "instant") return lang === "en" ? "Instantaneous" : "立即";
      if (d.type === "permanent") return lang === "en" ? "Until dispelled" : "直至被解除";
      if (d.type === "special") return lang === "en" ? "Special" : "特殊";
      if (d.type === "timed" && d.duration) {
        const amt = d.duration.amount ?? 1;
        const u = d.duration.type || "minute";
        const base = lang === "en" ? `${amt} ${u}${amt > 1 ? "s" : ""}` : `${amt} ${unitZh[u] || u}`;
        if (d.concentration || conc) {
          return lang === "en" ? `Concentration, up to ${base}` : `专注，至多 ${base}`;
        }
        return base;
      }
      return d.type || "—";
    })
    .join(" / ");
}

const CORE_CLASS_ZH = {
  artificer: "奇械师",
  barbarian: "野蛮人",
  bard: "吟游诗人",
  cleric: "牧师",
  druid: "德鲁伊",
  fighter: "战士",
  monk: "武僧",
  paladin: "圣武士",
  ranger: "游侠",
  rogue: "游荡者",
  sorcerer: "术士",
  warlock: "魔契师",
  wizard: "法师",
};

const casterZhCollator = new Intl.Collator("zh-Hans-CN-u-co-pinyin", {numeric: true, sensitivity: "base"});
const casterEnCollator = new Intl.Collator("en", {numeric: true, sensitivity: "base"});

function slugifyKey(s) {
  return String(s || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function sourceAbvOf(srcCode, oursSrc, manifest) {
  if (oursSrc) return manifest?.sources?.[oursSrc]?.abv || oursSrc;
  return manifest?.sources?.[srcCode]?.abv || srcCode;
}

export function resolveSpellCasters(entity, {manifest, classesLookup = null, scopeState = null, lang = "zh"} = {}) {
  const lookup = classesLookup || getClassesLookupSync();
  const gb = entity?.meta?.grantedBy || {};
  const st = entity?.stats || {};
  const sourcesMap = manifest?.sources || {};
  const edPref = scopeState?.edition || "";
  const cmpStr = (a, b) => (lang === "en" ? casterEnCollator : casterZhCollator).compare(a, b);

  // 1. Main classes
  const rawClasses = [];
  for (const [cSrc, cMap] of Object.entries(gb.class || {})) {
    if (!cMap || typeof cMap !== "object") continue;
    for (const cName of Object.keys(cMap)) {
      const cSrcLow = cSrc.toLowerCase();
      const cNameLow = cName.toLowerCase();
      const slug = slugifyKey(cName);
      const clsRec = lookup?.byClass?.get(`${cSrcLow}|${cNameLow}`) || lookup?.byClass?.get(`class:${cSrcLow}:${slug}`) || null;
      const cid = clsRec?.id || `class:${cSrcLow}:${slug}`;
      const oursSrc = clsRec?.oursSrc || null;
      const official = Boolean(sourcesMap[cSrc]?.official);
      const ed = clsRec?.ed || (cSrcLow === "xphb" || cSrcLow === "efa" ? "24" : "14");
      const inScope = !scopeState || sourceInScope(cSrc, [cSrc], "classes", scopeState, sourcesMap, oursSrc);
      const dispName = lang === "en" ? clsRec?.en || cName : clsRec?.zh || CORE_CLASS_ZH[cNameLow] || cName;
      const abv = sourceAbvOf(cSrc, oursSrc, manifest);
      rawClasses.push({
        id: cid,
        cNameLow,
        cSrc,
        official,
        isExt: !official,
        ed,
        inScope,
        label: `${dispName} (${abv})`,
        linkable: true,
      });
    }
  }
  if (!rawClasses.length && st.declaredCasters?.classes?.fromClassList) {
    for (const ce of st.declaredCasters.classes.fromClassList) {
      if (!ce?.name) continue;
      const cName = ce.name;
      const cSrc = ce.source || "";
      const cNameLow = cName.toLowerCase();
      const clsRec = cSrc ? lookup?.byClass?.get(`${cSrc.toLowerCase()}|${cNameLow}`) : null;
      const official = !cSrc || Boolean(sourcesMap[cSrc]?.official);
      const dispName = lang === "en" ? clsRec?.en || cName : clsRec?.zh || CORE_CLASS_ZH[cNameLow] || cName;
      const abv = cSrc ? sourceAbvOf(cSrc, clsRec?.oursSrc || null, manifest) : "";
      rawClasses.push({
        id: clsRec?.id || "",
        cNameLow,
        cSrc,
        official,
        isExt: !official,
        ed: clsRec?.ed || "14",
        inScope: true,
        label: abv ? `${dispName} (${abv})` : dispName,
        linkable: Boolean(clsRec?.id),
      });
    }
  }

  let pickedClasses = rawClasses.some(x => x.inScope) ? rawClasses.filter(x => x.inScope) : rawClasses;
  if (edPref === "24" || edPref === "14") {
    const byOfficialName = new Map();
    for (const item of pickedClasses) {
      if (!item.official) continue;
      const arr = byOfficialName.get(item.cNameLow) || [];
      arr.push(item);
      byOfficialName.set(item.cNameLow, arr);
    }
    const dropIds = new Set();
    for (const group of byOfficialName.values()) {
      if (group.some(x => x.ed === edPref)) {
        for (const x of group) {
          if (x.ed !== edPref) dropIds.add(x);
        }
      }
    }
    if (dropIds.size) pickedClasses = pickedClasses.filter(x => !dropIds.has(x));
  }
  pickedClasses.sort((a, b) => Number(b.official) - Number(a.official) || cmpStr(a.label, b.label));

  // 2. Subclasses
  const rawSubs = [];
  for (const [cSrc, cMap] of Object.entries(gb.subclass || {})) {
    if (!cMap || typeof cMap !== "object") continue;
    const cSrcLow = cSrc.toLowerCase();
    for (const [cName, sMap] of Object.entries(cMap)) {
      if (!sMap || typeof sMap !== "object") continue;
      const cNameLow = cName.toLowerCase();
      for (const [sSrc, subs] of Object.entries(sMap)) {
        if (!subs || typeof subs !== "object") continue;
        const sSrcLow = sSrc.toLowerCase();
        for (const [sKey, sInfo] of Object.entries(subs)) {
          const sKeyLow = sKey.toLowerCase();
          const sSlug = slugifyKey(sKey);
          const sName = typeof sInfo === "object" && sInfo?.name ? sInfo.name : "";
          const hit =
            lookup?.bySub?.get(`${cSrcLow}|${cNameLow}|${sSrcLow}|${sKeyLow}`) ||
            lookup?.bySub?.get(`${cSrcLow}|${cNameLow}|${sSrcLow}|${sSlug}`) ||
            (sName ? lookup?.bySub?.get(`${cSrcLow}|${cNameLow}|${sSrcLow}|${sName.toLowerCase()}`) : null) ||
            null;
          const clsRec = hit?.cls || lookup?.byClass?.get(`${cSrcLow}|${cNameLow}`) || null;
          const subRec = hit?.sub || null;
          const inScope =
            !scopeState ||
            (sourceInScope(cSrc, [cSrc], "classes", scopeState, sourcesMap, clsRec?.oursSrc || null) &&
              sourceInScope(sSrc, [sSrc], "classes", scopeState, sourcesMap, subRec?.oursSrc || null));
          if (!inScope) continue;

          const clsDisp = lang === "en" ? clsRec?.en || cName : clsRec?.zh || CORE_CLASS_ZH[cNameLow] || cName;
          const subDisp = lang === "en" ? subRec?.en || sName || sKey : subRec?.zh || subRec?.en || sName || sKey;
          const subAbv = sourceAbvOf(sSrc, subRec?.oursSrc || null, manifest);
          const official = Boolean(sourcesMap[sSrc]?.official && sourcesMap[cSrc]?.official);
          const clsEd = clsRec?.ed || (cSrcLow === "xphb" || cSrcLow === "efa" ? "24" : "14");
          const subEd = subRec?.ed || (sSrcLow === "xphb" || sSrcLow === "efa" ? "24" : "14");
          const isCoreSubSrc = sSrcLow === "xphb" || sSrcLow === "phb";
          const dedupKey = `${cNameLow}|${String(subRec?.short || sKey).toLowerCase()}|${isCoreSubSrc ? "core" : sSrcLow}`;
          rawSubs.push({
            id: subRec?.id || "",
            clsId: clsRec?.id || `class:${cSrcLow}:${slugifyKey(cName)}`,
            dedupKey,
            isCoreSubSrc,
            clsEd,
            subEd,
            official,
            isExt: !official,
            label: `${clsDisp} · ${subDisp} (${subAbv})`,
          });
        }
      }
    }
  }

  const subBuckets = new Map();
  for (const item of rawSubs) {
    const arr = subBuckets.get(item.dedupKey) || [];
    arr.push(item);
    subBuckets.set(item.dedupKey, arr);
  }
  const pickedSubs = [];
  for (const group of subBuckets.values()) {
    if (group.length === 1) {
      pickedSubs.push(group[0]);
      continue;
    }
    const isCore = group[0].isCoreSubSrc;
    if (!isCore) {
      const wantEd = edPref || "24";
      pickedSubs.push(group.find(x => x.clsEd === wantEd) || group[0]);
    } else if (edPref === "24" || edPref === "14") {
      const match = group.find(x => x.subEd === edPref) || group.find(x => x.clsEd === edPref) || group[0];
      pickedSubs.push(match);
    } else {
      const seenId = new Set();
      for (const item of group) {
        const k = item.id || item.label;
        if (seenId.has(k)) continue;
        seenId.add(k);
        pickedSubs.push(item);
      }
    }
  }
  pickedSubs.sort((a, b) => Number(b.official) - Number(a.official) || cmpStr(a.label, b.label));

  return {classes: pickedClasses, subclasses: pickedSubs};
}

export function renderSpellCard(entity, opts = {}) {
  const {manifest, preferredLang = "zh", overrideLang = null, zhVariant = null, preview = false} = opts;
  const side = resolveTextSide(entity, preferredLang, overrideLang, zhVariant);
  const lang = side.lang;
  const st = entity.stats || {};
  const vocabs = manifest?.vocabularies || {};
  const schoolVoc = vocabs.spellSchools?.[st.school] || {zh: st.school || "", en: (st.school || "").replace(/^./, c => c.toUpperCase())};
  const schoolName = lang === "en" ? schoolVoc.en : schoolVoc.zh;
  const lvl = st.level ?? 0;

  const tbl = el("table", "option-card bk-spell");
  const tbody = tbl.createTBody();

  // Header row
  const thRow = tbody.insertRow();
  const th = el("th", "ve-stats__th-name");
  th.colSpan = 6;
  const head = el("div", "bk-spell-head");
  const sigil = el("span", "bk-sigil");
  sigil.innerHTML = svgIcon(SCHOOL_SIGILS[st.school] || ITEM_ICONS.generic);

  const nameCol = el("div", "bk-spell-name ve-flex-col");
  nameCol.append(el("span", "ve-stats__h-name", side.primary.name));
  if (side.secondary?.name && side.secondary.name !== side.primary.name) {
    nameCol.append(el("span", "ve-stats__eh-name", side.secondary.name));
  }
  const typeLine = el("div", "bk-spell-type");
  typeLine.append(
    el(
      "i",
      "",
      lang === "en"
        ? lvl === 0
          ? `${schoolName} Cantrip`
          : `Level ${lvl} ${schoolName}`
        : lvl === 0
        ? `${schoolName} 戏法`
        : `${lvl}环 ${schoolName}`
    )
  );
  if (st.ritual) typeLine.append(el("span", "bk-spell-tag", lang === "en" ? "Ritual" : "仪式"));
  if (st.concentration) typeLine.append(el("span", "bk-spell-tag", lang === "en" ? "Concentration" : "专注"));
  nameCol.append(typeLine);

  head.append(sigil, nameCol, sourceBadge(entity, manifest));
  th.append(head);
  thRow.append(th);

  // 4-cell properties grid
  const propsRow = tbody.insertRow();
  propsRow.className = "bk-spell-props-row";
  const propsTd = propsRow.insertCell();
  propsTd.colSpan = 6;
  const infoWrap = el("div", "bk-spell-info");
  const cells = el("div", "bk-spell-cells");

  const compParts = [];
  if (st.components?.vocal) compParts.push(lang === "en" ? "V" : "言语");
  if (st.components?.somatic) compParts.push(lang === "en" ? "S" : "姿势");
  if (st.components?.material) compParts.push(lang === "en" ? "M" : "材料");
  if (st.components?.royalty) compParts.push(lang === "en" ? "R" : "皇权");
  const compNode = document.createDocumentFragment();
  compNode.append(compParts.join(lang === "en" ? ", " : "、") || "—");
  if (side.primary.materialText?.length) {
    const mSmall = el("small", "ve-muted");
    mSmall.style.display = "block";
    mSmall.style.fontWeight = "400";
    mSmall.style.fontSize = "12px";
    mSmall.append(lang === "en" ? "(" : "（", renderInline(side.primary.materialText, {lang}), lang === "en" ? ")" : "）");
    compNode.append(mSmall);
  }

  for (const [lbl, val] of [
    [lang === "en" ? "Casting Time" : "施法时间", formatCastingTime(st.castingTime, lang)],
    [lang === "en" ? "Range" : "射程", formatSpellRange(st.range, lang)],
    [lang === "en" ? "Components" : "法术成分", compNode],
    [lang === "en" ? "Duration" : "持续时间", formatSpellDuration(st.duration, st.concentration, lang)],
  ]) {
    const cell = el("div", "bk-spell-cell");
    cell.append(el("small", "", lbl));
    if (typeof val === "string") cell.append(val);
    else cell.append(val);
    cells.append(cell);
  }
  infoWrap.append(cells);
  propsTd.append(infoWrap);

  // Body AST
  const bodyTd = tbody.insertRow().insertCell();
  bodyTd.colSpan = 6;
  const astOpts = {lang, preview, isSpell: true};
  bodyTd.append(renderAstBlocks(side.primary.entries, astOpts));
  if (side.primary.higherLevel?.length) {
    bodyTd.append(renderAstBlocks(side.primary.higherLevel, astOpts));
  }

  // GrantedBy Casters, Subclasses & Source Footer
  const {classes: casterClasses, subclasses: casterSubs} = resolveSpellCasters(entity, {
    manifest,
    classesLookup: opts.classesLookup,
    scopeState: opts.scopeState,
    lang,
  });
  const sep = lang === "en" ? ", " : "、";
  const makeLinkNode = (item, kindTag) => {
    if (!item.id) return document.createTextNode(item.label);
    const a = el("a", item.isExt ? "is-ext" : "", item.label);
    a.href = refHref("classes", kindTag, item.id);
    a.dataset.entityId = item.id;
    return a;
  };

  const footTd = tbody.insertRow().insertCell();
  footTd.colSpan = 6;
  let hasFoot = false;

  if (casterClasses.length) {
    const fRow = el("div", "bk-spell-foot bk-spell-foot-first");
    fRow.append(el("span", "", lang === "en" ? "Classes:\u00a0" : "可用职业："));
    const valSpan = el("span", "bk-spell-foot-value");
    casterClasses.forEach((item, idx) => {
      if (idx) valSpan.append(sep);
      valSpan.append(makeLinkNode(item, "class"));
    });
    fRow.append(valSpan);
    footTd.append(fRow);
    hasFoot = true;
  }

  if (casterSubs.length) {
    const sRow = el("div", "bk-spell-foot" + (hasFoot ? "" : " bk-spell-foot-first"));
    if (hasFoot) sRow.style.marginTop = "4px";
    sRow.append(el("span", "", lang === "en" ? "Subclasses:\u00a0" : "可用子职："));
    const valSpan = el("span", "bk-spell-foot-value");
    const limit = preview ? 6 : 8;
    const initial = casterSubs.slice(0, limit);
    const rest = casterSubs.slice(limit);
    initial.forEach((item, idx) => {
      if (idx) valSpan.append(sep);
      valSpan.append(makeLinkNode(item, "subclass"));
    });
    if (rest.length) {
      if (preview) {
        valSpan.append(sep, el("span", "ve-muted", lang === "en" ? `+${rest.length} more` : `等共 ${casterSubs.length} 个子职`));
      } else {
        const moreBtn = el("button", "bk-foot-more", lang === "en" ? `+${rest.length} more` : `＋其余 ${rest.length} 个子职`);
        moreBtn.type = "button";
        moreBtn.onclick = () => {
          const frag = document.createDocumentFragment();
          rest.forEach(item => {
            frag.append(sep, makeLinkNode(item, "subclass"));
          });
          moreBtn.replaceWith(frag);
        };
        valSpan.append(" ", moreBtn);
      }
    }
    sRow.append(valSpan);
    footTd.append(sRow);
    hasFoot = true;
  }

  const srcFoot = el("div", "bk-spell-source" + (hasFoot ? "" : " bk-spell-foot-first"), formatSourceFooter(entity, manifest, lang, side.lang === "zh" ? side.primary : null));
  if (hasFoot) srcFoot.style.marginTop = "4px";
  footTd.append(srcFoot);

  if (!preview && opts.container) {
    bindCardActions(opts.container, tbl, entity, "spells");
  }
  return {table: tbl, side};
}

// -------------------- 2. Item Card (`.bk-item`) --------------------
export function renderItemCard(entity, opts = {}) {
  const {manifest, preferredLang = "zh", overrideLang = null, zhVariant = null, preview = false, openImages} = opts;
  const side = resolveTextSide(entity, preferredLang, overrideLang, zhVariant);
  const lang = side.lang;
  const st = entity.stats || {};
  const vocabs = manifest?.vocabularies || {};

  const rarity = st.rarity || "none";
  const rarCss = RARITY_CSS_KEY[rarity] || "none";
  const rarVoc = vocabs.rarities?.[rarity] || {zh: rarity, en: rarity};
  const rarLabel = lang === "en" ? rarVoc.en : rarVoc.zh;

  const tbl = el("table", "bk-item" + (preview ? " bk-item-preview" : ""));
  tbl.dataset.bkRarity = rarCss;
  const tbody = tbl.createTBody();

  // Header
  const th = el("th", "ve-stats__th-name");
  th.colSpan = 6;
  const head = el("div", "bk-item-head");
  const artSlot = el("span", "bk-item-art");
  const iconKey = itemIconKey(st);
  artSlot.innerHTML = svgIcon(ITEM_ICONS[iconKey] || ITEM_ICONS.generic);
  artSlot.dataset.icon = iconKey;
  artSlot.dataset.kind = "placeholder";
  artSlot.setAttribute("aria-hidden", "true");

  const images = extractEntityImages(entity);
  if (images.length && !preview) {
    mountArt(artSlot, images[0], "image", side.primary.name, img => {
      const dlg = document.getElementById("image-view");
      if (!dlg) return openImages?.();
      const large = dlg.querySelector("img");
      large.src = img.currentSrc || img.src;
      large.alt = side.primary.name;
      showImageDialog(dlg, img);
    });
  }

  const nameBox = el("div", "bk-item-name ve-flex-col");
  nameBox.append(el("span", "ve-stats__h-name", side.primary.name));
  if (side.secondary?.name && side.secondary.name !== side.primary.name) {
    nameBox.append(el("span", "ve-stats__eh-name", side.secondary.name));
  }

  const typeMeta = el("div", "bk-item-type");
  const tcRaw = String(st.typeCode || "").split("|")[0];
  const typeEntry = vocabs.itemTypes?.[tcRaw] || vocabs.itemTypes?.[(st.typeCode || "").toLowerCase()];
  const typeText = typeEntry
    ? lang === "en"
      ? typeEntry.en
      : typeEntry.zh
    : st.wondrous
    ? lang === "en"
      ? "Wondrous Item"
      : "奇物"
    : entity.kind === "magic-variant"
    ? lang === "en"
      ? "Generic Variant"
      : "通用魔法变体"
    : "";
  if (typeText) typeMeta.append(typeText, " ");
  if (rarCss !== "none" && rarLabel) {
    const rBadge = el("span", "tag bk-item-tag bk-item-rarity", rarLabel);
    rBadge.dataset.bkRarity = rarCss;
    typeMeta.append(rBadge, " ");
  }
  if (st.reqAttune) {
    const attStr =
      typeof st.reqAttune === "string"
        ? lang === "en"
          ? `(requires attunement ${st.reqAttune})`
          : `（需同调：${st.reqAttune}）`
        : lang === "en"
        ? "(requires attunement)"
        : "（需同调）";
    typeMeta.append(el("span", "tag bk-item-tag bk-item-attune", attStr));
  }
  nameBox.append(typeMeta);

  head.append(artSlot, nameBox, sourceBadge(entity, manifest));
  th.append(head);
  tbody.insertRow().append(th);

  // Properties cells (`价值 / 重量`, `伤害 / 护甲等级`, `物品属性`)
  const propCells = [];
  const valWeight = [
    formatValueCp(st.valueCp, lang),
    st.weightLb != null ? (lang === "en" ? `${st.weightLb} lb.` : `${st.weightLb} 磅`) : "",
  ].filter(Boolean);
  if (valWeight.length) {
    propCells.push([lang === "en" ? "Value / Weight" : "价值 / 重量", document.createTextNode(valWeight.join(" · "))]);
  }
  if (st.weapon?.dmg1 || st.armor?.ac != null) {
    const frag = document.createDocumentFragment();
    if (st.weapon?.dmg1) {
      const dtVoc = vocabs.damageTypes?.[st.weapon.dmgType] || {};
      const dtText = lang === "en" ? dtVoc.en || st.weapon.dmgType || "" : dtVoc.zh || st.weapon.dmgType || "";
      frag.append(makeRoller(st.weapon.dmg1, st.weapon.dmg1), dtText ? ` ${dtText}` : "");
      if (st.weapon.dmg2) {
        frag.append(" (", makeRoller(st.weapon.dmg2, st.weapon.dmg2), ")");
      }
    }
    if (st.armor?.ac != null) {
      if (st.weapon?.dmg1) frag.append(" · ");
      frag.append(`${st.armor.shield ? "+" : "AC "}${st.armor.ac}`);
    }
    const label = st.weapon?.dmg1
      ? st.armor?.ac != null
        ? lang === "en"
          ? "Damage / AC"
          : "伤害 / 护甲等级"
        : lang === "en"
        ? "Damage"
        : "伤害"
      : lang === "en"
      ? "Armor Class"
      : "护甲等级";
    propCells.push([label, frag]);
  }
  const propList = [];
  for (const p of st.weapon?.properties || []) {
    const pCode = typeof p === "string" ? p : p?.uid || "";
    const base = pCode.split("|")[0];
    const pVoc = vocabs.itemProperties?.[base] || vocabs.itemProperties?.[pCode.toLowerCase()];
    propList.push(pVoc ? (lang === "en" ? pVoc.en : pVoc.zh) : base);
  }
  if (st.weapon?.range) propList.push(lang === "en" ? `Range ${st.weapon.range} ft.` : `射程 ${st.weapon.range} 尺`);
  for (const m of st.weapon?.mastery || []) {
    const mCode = typeof m === "string" ? m : m?.uid || "";
    const base = mCode.split("|")[0];
    const mVoc = vocabs.itemMasteries?.[base.toLowerCase()] || vocabs.itemMasteries?.[mCode.toLowerCase()];
    propList.push((lang === "en" ? "Mastery: " : "精通：") + (mVoc ? (lang === "en" ? mVoc.en : mVoc.zh) : base));
  }
  if (st.armor?.strength) propList.push(lang === "en" ? `Str ${st.armor.strength}` : `力量 ${st.armor.strength}`);
  if (st.armor?.stealthDisadvantage) propList.push(lang === "en" ? "Stealth Disadvantage" : "隐匿劣势");
  if (propList.length) {
    propCells.push([lang === "en" ? "Properties" : "物品属性", document.createTextNode(propList.join("、"))]);
  }

  if (propCells.length) {
    const pTr = tbody.insertRow();
    pTr.className = "l5-props-tr";
    const pTd = pTr.insertCell();
    pTd.colSpan = 6;
    const info = el("div", "bk-item-info");
    const grid = el("div", "l5-props bk-item-cells");
    grid.style.setProperty("--bk-item-columns", String(propCells.length));
    for (const [lbl, content] of propCells) {
      const cell = el("div", "l5-prop bk-item-cell");
      cell.append(el("small", "", lbl));
      const sp = el("span");
      sp.append(content);
      cell.append(sp);
      grid.append(cell);
    }
    info.append(grid);
    pTd.append(info);
  }

  // Body AST
  const bTd = tbody.insertRow().insertCell();
  bTd.colSpan = 6;
  const astOpts = {lang, preview};
  if (side.primary.entries?.length) bTd.append(renderAstBlocks(side.primary.entries, astOpts));
  if (side.primary.additionalEntries?.length) bTd.append(renderAstBlocks(side.primary.additionalEntries, astOpts));

  // Footer
  const fTd = tbody.insertRow().insertCell();
  fTd.colSpan = 6;
  fTd.className = "bk-item-foot";
  fTd.textContent = formatSourceFooter(entity, manifest, lang, side.lang === "zh" ? side.primary : null);

  if (!preview && opts.container) {
    bindCardActions(opts.container, tbl, entity, "items");
  }
  return {table: tbl, side};
}

// -------------------- 3. Monster Card (`.bk-mon`) --------------------
function formatMonsterAc(acList, lang) {
  if (!Array.isArray(acList) || !acList.length) return [10, ""];
  const first = acList[0];
  const num = first.ac ?? first.value ?? null;
  const parts = acList.map((a, idx) => {
    if (a.special) return a.special;
    const v = a.ac ?? a.value ?? 10;
    const frm = a.from?.length ? ` (${a.from.join(", ").replace(/\{@[^}|]+\s+([^}|]+)(?:\|[^}]*)?\}/g, "$1")})` : "";
    const cond = a.condition ? ` ${a.condition.replace(/\{@[^}|]+\s+([^}|]+)(?:\|[^}]*)?\}/g, "$1")}` : "";
    return (idx === 0 ? "" : `${v}`) + frm + cond;
  });
  return [num, parts.join("; ").trim()];
}

function formatMonsterSpeed(spd, lang) {
  if (!spd || typeof spd !== "object") return ["30 尺"];
  const modes = [
    ["walk", "", ""],
    ["burrow", "掘穴 ", "burrow "],
    ["climb", "攀爬 ", "climb "],
    ["fly", "飞行 ", "fly "],
    ["swim", "游泳 ", "swim "],
  ];
  const out = [];
  for (const [k, zhP, enP] of modes) {
    const v = spd[k];
    if (v == null) continue;
    const num = typeof v === "object" ? v.number : v;
    const cond = typeof v === "object" && v.condition ? ` ${v.condition}` : k === "fly" && spd.canHover ? (lang === "en" ? " (hover)" : "（悬浮）") : "";
    out.push(lang === "en" ? `${enP}${num} ft.${cond}` : `${zhP}${num} 尺${cond}`);
  }
  return out.length ? out : [lang === "en" ? "0 ft." : "0 尺"];
}

function formatDamageList(list, vocabs, lang) {
  if (!Array.isArray(list) || !list.length) return "";
  return list
    .map(item => {
      if (typeof item === "string") {
        const dv = vocabs.damageTypes?.[item];
        return dv ? (lang === "en" ? dv.en : dv.zh) : item;
      }
      if (item?.special) return item.special;
      if (item?.types) {
        const sub = formatDamageList(item.types, vocabs, lang);
        const pre = item.preNote ? item.preNote + " " : "";
        const note = item.note ? " " + item.note : "";
        return `${pre}${sub}${note}`;
      }
      return "";
    })
    .filter(Boolean)
    .join(lang === "en" ? "; " : "；");
}

function formatConditionImmList(list, vocabs, lang) {
  if (!Array.isArray(list) || !list.length) return "";
  return list
    .map(item => {
      if (typeof item === "string") {
        const cv = vocabs.conditions?.[item];
        return cv ? (lang === "en" ? cv.en : cv.zh) : item;
      }
      if (item?.special) return item.special;
      if (item?.conditions) {
        return formatConditionImmList(item.conditions, vocabs, lang) + (item.note ? " " + item.note : "");
      }
      return "";
    })
    .filter(Boolean)
    .join(lang === "en" ? ", " : "、");
}

const ALIGN_MAP_ZH = {
  L: "守序", N: "中立", C: "混乱", G: "善良", E: "邪恶", U: "无阵营", A: "任意阵营",
  NX: "中立（守序/混乱轴）", NY: "中立（善恶轴）",
};

function formatAlignment(align, prefix, lang) {
  if (!Array.isArray(align) || !align.length) return "";
  const pre = prefix ? prefix + " " : "";
  if (lang === "en") return pre + align.map(a => (typeof a === "string" ? a : a?.special || "")).join(" ");
  if (align.length === 2 && align[0] === "N" && align[1] === "N") return pre + "绝对中立";
  return (
    pre +
    align
      .map(a => (typeof a === "string" ? ALIGN_MAP_ZH[a] || a : a?.special || ""))
      .join("")
  );
}

export function renderMonsterCard(entity, opts = {}) {
  const {manifest, preferredLang = "zh", overrideLang = null, zhVariant = null, preview = false, openImages, renderHooks = {}} = opts;
  const side = resolveTextSide(entity, preferredLang, overrideLang, zhVariant);
  const lang = side.lang;
  const st = entity.stats || {};
  const vocabs = manifest?.vocabularies || {};

  const crStr = st.cr?.cr ?? st.cr ?? "Unknown";
  const pb = pbForCr(crStr);
  const profDice = profDiceForCr(crStr);
  const astOpts = {
    lang,
    preview,
    profBonus: pb,
    profDice,
    ...renderHooks,
  };

  const tbl = el("table", "bk-mon" + (preview ? " bk-mon-preview" : ""));
  const tbody = tbl.createTBody();

  // Header row (`.bk-mon-row > th.ve-stats__th-name > .bk-mon-head`)
  const headRow = el("tr", "bk-mon-row");
  const th = el("th", "ve-stats__th-name");
  th.colSpan = 6;
  const head = el("div", "bk-mon-head mon");
  const metaBar = el("div", "bk-mon-meta");
  const srcEl = sourceBadge(entity, manifest);
  srcEl.className = "bk-mon-source";
  metaBar.append(srcEl);
  if (crStr && crStr !== "Unknown") {
    metaBar.append(el("span", "bk-mon-badge", `CR ${crStr}`));
  }
  if (side.primary.legendary?.length || entity.legendaryGroup) {
    metaBar.append(el("span", "bk-mon-badge", lang === "en" ? "Legendary" : "传奇"));
  }

  const main = el("div", "bk-mon-main");
  const nameLine = el("div", "bk-mon-name");
  nameLine.append(el("span", "ve-stats__h-name", side.primary.name));
  if (side.secondary?.name && side.secondary.name !== side.primary.name) {
    nameLine.append(el("span", "ve-stats__eh-name", side.secondary.name));
  }
  const clip = st.media?.soundClip;
  if (clip && !preview) {
    const clipUrl = mediaUrl(clip.type === "internal" ? "audio/" + clip.path : clip.url);
    if (clipUrl) {
      const btn = el("button", "card-pronounce");
      btn.type = "button";
      btn.title = "播放读音";
      btn.setAttribute("aria-label", "播放读音");
      btn.append(icon("volume", {size: 13}));
      let audio;
      btn.onclick = () => {
        audio ||= new Audio(clipUrl);
        audio.currentTime = 0;
        audio.play().catch(() => {});
      };
      nameLine.append(btn);
    }
  }

  // Size, Creature Type, Alignment
  const sizes = (st.sizes || []).map(s => vocabs.sizes?.[s]?.[lang] || s).join("/");
  const ctPrimary = st.creatureType?.primary || "";
  const ctLabel = vocabs.creatureTypes?.[ctPrimary]?.[lang] || ctPrimary;
  const ctTags = (st.creatureType?.tags || []).map(t => (typeof t === "string" ? t : t?.tag || "")).filter(Boolean);
  const ctFull = ctLabel + (ctTags.length ? ` (${ctTags.join(", ")})` : "");
  const alignTxt = formatAlignment(st.alignment, st.alignmentPrefix, lang);
  const typeLine = el("div", "bk-mon-type", [sizes, ctFull, alignTxt].filter(Boolean).join(lang === "en" ? ", " : " · "));

  // Vitals (`AC` + Initiative, `HP`, `Speed`)
  const vitals = el("div", "bk-mon-vitals vitals");
  const [acNum, acDetail] = formatMonsterAc(st.ac, lang);
  const acBox = el("div", "bk-mon-vital");
  acBox.append(el("small", "", lang === "en" ? "Armor Class" : "护甲等级 AC"));
  const acVal = el("div", "bk-mon-value");
  if (acNum != null) acVal.append(el("b", "bk-mon-number", String(acNum)), acDetail ? " " + acDetail : "");
  else acVal.append(acDetail || "10");

  // Initiative roller on AC box
  const dexScore = typeof st.abilities?.dex === "number" ? st.abilities.dex : 10;
  const dexMod = Math.floor((dexScore - 10) / 2);
  const initBonus =
    typeof st.initiative?.proficiency === "number"
      ? dexMod + st.initiative.proficiency * pb
      : dexMod;
  const initSign = initBonus >= 0 ? `+${initBonus}` : String(initBonus);
  const initSpan = el("span", "bk-mon-extra");
  initSpan.append(" · ", lang === "en" ? "Init " : "先攻 ", makeRoller(initSign, `1d20${initSign}`));
  acBox.append(acVal, initSpan);

  const hpBox = el("div", "bk-mon-vital");
  hpBox.append(el("small", "", lang === "en" ? "Hit Points" : "生命值 HP"));
  const hpVal = el("div", "bk-mon-value");
  if (st.hp?.special) {
    hpVal.append(el("b", "bk-mon-number", String(st.hp.average || st.hp.special.match(/^\d+/)?.[0] || "—")));
    if (!/^\d+$/.test(String(st.hp.special))) hpVal.append(` (${st.hp.special})`);
  } else {
    hpVal.append(el("b", "bk-mon-number", String(st.hp?.average ?? "—")));
    if (st.hp?.formula) hpVal.append(" (", makeRoller(st.hp.formula, st.hp.formula), ")");
  }
  hpBox.append(hpVal);

  const spdBox = el("div", "bk-mon-vital bk-mon-speed");
  spdBox.append(el("small", "", lang === "en" ? "Speed" : "速度"));
  const spdVal = el("div", "bk-mon-value");
  formatMonsterSpeed(st.speed, lang).forEach((part, idx) => {
    spdVal.append(el("span", "bk-mon-speed-part", idx ? `，${part}` : part));
  });
  spdBox.append(spdVal);
  vitals.append(acBox, hpBox, spdBox);

  // 6 Ability Score mini-tables
  const abilGrid = el("div", "bk-mon-abil abil");
  for (const ab of ["str", "dex", "con", "int", "wis", "cha"]) {
    const rawScore = st.abilities?.[ab];
    const score = typeof rawScore === "number" ? rawScore : 10;
    const mod = Math.floor((score - 10) / 2);
    const modStr = mod >= 0 ? `+${mod}` : String(mod);
    const saveRaw = st.saves?.[ab];
    const saveNum = saveRaw != null ? parseInt(saveRaw, 10) : mod;
    const saveStr = saveRaw != null ? String(saveRaw) : modStr;

    const abTbl = el("table", "bk-mon-ability");
    const abBody = abTbl.createTBody();
    const lTr = el("tr", "bk-mon-ability-label");
    const lTh = el("th", "", vocabs.abilities?.[ab]?.[lang] || ab.toUpperCase());
    lTh.colSpan = 2;
    lTr.append(lTh);

    const sTr = el("tr", "bk-mon-score");
    const sTd = el("td");
    sTd.colSpan = 2;
    sTd.append(el("b", "bk-mon-number", typeof rawScore === "object" ? rawScore.special || "—" : String(score)));
    sTr.append(sTd);

    const rTr = el("tr", "bk-mon-rolls");
    const mTd = el("td");
    mTd.append(el("span", "", lang === "en" ? "mod " : "调整 "), makeRoller(modStr, `1d20${modStr}`));
    const svTd = el("td");
    svTd.append(
      el("span", "", lang === "en" ? "save " : "豁免 "),
      makeRoller(saveStr, `1d20${saveStr}`, {
        profBonus: saveRaw != null ? pb : null,
        profDice: saveRaw != null ? profDice : null,
        rawBonus: saveRaw != null && Number.isFinite(saveNum) ? saveNum : null,
      })
    );
    rTr.append(mTd, svTd);
    abBody.append(lTr, sTr, rTr);
    abilGrid.append(abTbl);
  }

  // Key-Value rows (Skills, Resistances, Immunities, Senses, Languages, CR)
  const kv = el("div", "bk-mon-kv kv");
  const addKv = (label, content) => {
    if (!content) return;
    const d = el("div");
    d.append(el("strong", "", label + " "));
    if (typeof content === "string") d.append(content);
    else d.append(content);
    kv.append(d);
  };

  if (st.skills && Object.keys(st.skills).length) {
    const frag = document.createDocumentFragment();
    let first = true;
    for (const [sk, bonus] of Object.entries(st.skills)) {
      if (sk === "other") continue;
      if (!first) frag.append(lang === "en" ? ", " : "、");
      first = false;
      const skLbl = vocabs.skills?.[sk]?.[lang] || sk;
      const bNum = parseInt(bonus, 10);
      frag.append(
        skLbl + " ",
        makeRoller(String(bonus), `1d20${bonus}`, {
          profBonus: pb,
          profDice,
          rawBonus: Number.isFinite(bNum) ? bNum : null,
        })
      );
    }
    if (!first) addKv(lang === "en" ? "Skills" : "技能", frag);
  }
  addKv(lang === "en" ? "Vulnerabilities" : "伤害易伤", formatDamageList(st.vulnerabilities, vocabs, lang));
  addKv(lang === "en" ? "Resistances" : "伤害抗性", formatDamageList(st.resistances, vocabs, lang));
  addKv(lang === "en" ? "Immunities" : "伤害免疫", formatDamageList(st.immunities, vocabs, lang));
  addKv(lang === "en" ? "Condition Immunities" : "状态免疫", formatConditionImmList(st.conditionImmunities, vocabs, lang));

  const senseParts = (st.senses || []).map(s => {
    if (s.raw && lang === "en") return s.raw;
    const sv = vocabs.senses?.[s.sense]?.[lang] || s.sense || "";
    return s.rangeFt ? `${sv} ${s.rangeFt} ${lang === "en" ? "ft." : "尺"}` : s.raw || sv;
  });
  senseParts.push((lang === "en" ? "Passive Perception " : "被动察觉 ") + (st.passivePerception ?? 10));
  addKv(lang === "en" ? "Senses" : "感官", senseParts.join(lang === "en" ? ", " : "，"));

  const langsTxt = (side.primary.languagesText || []).join(lang === "en" ? ", " : "、") || "—";
  addKv(lang === "en" ? "Languages" : "语言", langsTxt);

  const xpVal = manifest?.tools ? "" : "";
  addKv(lang === "en" ? "CR" : "挑战等级", `${crStr}（PB +${pb}）`);

  main.append(nameLine, typeLine, vitals, abilGrid, kv);
  head.append(metaBar, main);

  // Portrait / Token
  if (!preview) {
    const images = extractEntityImages(entity);
    const token = extractMonsterToken(entity);
    const artPath = images[0] || token;
    if (artPath) {
      const fig = el("figure", "bk-mon-portrait");
      head.append(fig);
      mountArt(fig, artPath, images.length ? "fluff" : "token", side.primary.name, img => {
        if (images.length && openImages) return openImages();
        const dlg = document.getElementById("image-view");
        if (!dlg) return;
        const large = dlg.querySelector("img");
        large.src = img.currentSrc || img.src;
        large.alt = side.primary.name;
        showImageDialog(dlg, img);
      });
    }
  }

  th.append(head);
  headRow.append(th);
  tbody.append(headRow);

  // Helper to append a monster feature section (`trait`, `spellcasting`, `action`, `bonus`, `reaction`, `legendary`, `mythic`)
  const addSection = (titleText, headerBlocks, items) => {
    if (!items?.length && !headerBlocks?.length) return;
    if (titleText) {
      const hTd = tbody.insertRow().insertCell();
      hTd.colSpan = 6;
      hTd.append(el("h3", "ve-stats__sect-header-inner sect", titleText));
    }
    const cTd = tbody.insertRow().insertCell();
    cTd.colSpan = 6;
    if (headerBlocks?.length) cTd.append(renderAstBlocks(headerBlocks, astOpts));
    for (const item of items || []) {
      const block = el("div", "ve-rd__b");
      const firstEntry = item.entries?.[0];
      const nameSpan = el("span", "entry-title-inner bk-mon-action");
      nameSpan.append(renderInline(item.name, astOpts));
      const nmPlain = nameSpan.textContent.trim();
      if (nmPlain && !/[.。:：]$/.test(nmPlain)) nameSpan.append(lang === "en" ? ". " : "。");
      else if (lang === "en") nameSpan.append(" ");

      if (firstEntry?.t === "p") {
        const p = el("p");
        p.append(nameSpan, renderInline(firstEntry.c, astOpts));
        block.append(p);
        if (item.entries.length > 1) block.append(renderAstBlocks(item.entries.slice(1), astOpts, 1));
      } else {
        const p = el("p");
        p.append(nameSpan);
        block.append(p, renderAstBlocks(item.entries, astOpts, 1));
      }
      cTd.append(block);
    }
  };

  addSection(null, null, side.primary.trait);

  // Spellcasting blocks (merging localized `side.primary.spellcasting` with normalized `st.spellcasting` spell lists)
  if (side.primary.spellcasting?.length) {
    const scTd = tbody.insertRow().insertCell();
    scTd.colSpan = 6;
    side.primary.spellcasting.forEach((scText, idx) => {
      const scStat = st.spellcasting?.[idx] || {};
      const block = el("div", "ve-rd__b");
      const p = el("p");
      const nm = el("span", "entry-title-inner bk-mon-action");
      nm.append(renderInline(scText.name, astOpts), lang === "en" ? ". " : "。");
      p.append(nm);
      if (scText.headerEntries?.[0]?.t === "p") {
        p.append(renderInline(scText.headerEntries[0].c, astOpts));
        block.append(p);
        if (scText.headerEntries.length > 1) block.append(renderAstBlocks(scText.headerEntries.slice(1), astOpts, 1));
      } else {
        block.append(p, renderAstBlocks(scText.headerEntries, astOpts, 1));
      }

      const ul = el("ul", "ve-rd__list ve-rd__list-hang-notitle");
      const appendSpellRow = (label, spArr) => {
        if (!Array.isArray(spArr) || !spArr.length) return;
        const li = el("li", "ve-rd__li");
        li.append(el("b", "", label + (lang === "en" ? ": " : "：")));
        spArr.forEach((sp, si) => {
          if (si) li.append(lang === "en" ? ", " : "、");
          if (typeof sp === "string" && sp.startsWith("spell:")) {
            const nameGuess = sp.split(":").at(-1).replace(/-/g, " ");
            const a = el("a", "", nameGuess);
            a.href = refHref("spells", "spell", sp);
            a.dataset.entityId = sp;
            li.append(a);
          } else if (sp?.spellId) {
            const cleanRaw = String(sp.raw || "").replace(/\{@spell\s+([^|}]+)(?:\|[^}]*)?\}/gi, "$1");
            const a = el("a", "", cleanRaw || sp.spellId);
            a.href = refHref("spells", "spell", sp.spellId);
            a.dataset.entityId = sp.spellId;
            li.append(a);
          } else {
            li.append(String(sp?.raw || sp).replace(/\{@[^}|]+\s+([^}|]+)(?:\|[^}]*)?\}/g, "$1"));
          }
        });
        ul.append(li);
      };

      appendSpellRow(lang === "en" ? "Constant" : "常驻", scStat.constant);
      appendSpellRow(lang === "en" ? "At will" : "随意", scStat.will);
      for (const [k, v] of Object.entries(scStat.daily || {})) {
        const num = k.replace("e", "");
        const each = k.endsWith("e") ? (lang === "en" ? " each" : " 每项") : "";
        appendSpellRow(lang === "en" ? `${num}/day${each}` : `每日 ${num} 次${each}`, v);
      }
      for (const [lvlKey, lvlObj] of Object.entries(scStat.spellsByLevel || {})) {
        const lv = Number(lvlKey);
        const lbl =
          lv === 0
            ? lang === "en"
              ? "Cantrips (at will)"
              : "戏法（随意）"
            : lang === "en"
            ? `Level ${lv} (${lvlObj.slots ?? "?"} slots)`
            : `${lv} 环（${lvlObj.slots ?? "?"} 法术位）`;
        appendSpellRow(lbl, lvlObj.spells);
      }
      if (ul.childElementCount) block.append(ul);
      if (scText.footerEntries?.length) block.append(renderAstBlocks(scText.footerEntries, astOpts, 1));
      scTd.append(block);
    });
  }

  addSection(lang === "en" ? "Actions" : "动作", side.primary.actionHeader, side.primary.action);
  addSection(lang === "en" ? "Bonus Actions" : "附赠动作", side.primary.bonusHeader, side.primary.bonus);
  addSection(lang === "en" ? "Reactions" : "反应", side.primary.reactionHeader, side.primary.reaction);
  addSection(lang === "en" ? "Legendary Actions" : "传奇动作", side.primary.legendaryHeader, side.primary.legendary);
  addSection(lang === "en" ? "Mythic Actions" : "神话动作", side.primary.mythicHeader, side.primary.mythic);

  // Legendary Group (`lairActions`, `regionalEffects`)
  if (entity.legendaryGroup && !preview) {
    const lgSide = resolveTextSide(entity.legendaryGroup, preferredLang, overrideLang).primary;
    if (lgSide?.lairActions?.length) {
      addSection(lang === "en" ? "Lair Actions" : "巢穴动作", lgSide.lairActions, null);
    }
    if (lgSide?.regionalEffects?.length) {
      addSection(lang === "en" ? "Regional Effects" : "区域效应", lgSide.regionalEffects, null);
    }
  }

  if (!preview && opts.container) {
    bindCardActions(opts.container, tbl, entity, "bestiary");
  }
  return {table: tbl, side};
}

// -------------------- 4. Option & Reference Card (`.bk-opt option-card`) --------------------
function buildOptionCells(entity, pageKind, vocabs, lang) {
  const st = entity.stats || {};
  const cells = [];
  const add = (label, val) => {
    if (val != null && String(val).trim() !== "") cells.push([label, String(val)]);
  };

  if (pageKind === "races") {
    const sizes = (st.sizes || []).map(s => vocabs.sizes?.[s]?.[lang] || s).join(" / ");
    add(lang === "en" ? "Size" : "体型", sizes || (lang === "en" ? "Medium" : "中型"));
    const spd = typeof st.speed === "number" ? `${st.speed} ${lang === "en" ? "ft." : "尺"}` : formatMonsterSpeed(st.speed, lang).join("，");
    add(lang === "en" ? "Speed" : "速度", spd);
    if (st.darkvision) add(lang === "en" ? "Darkvision" : "黑暗视觉", `${st.darkvision} ${lang === "en" ? "ft." : "尺"}`);
  } else if (pageKind === "feats") {
    const catMap = {O: ["起源专长", "Origin Feat"], G: ["通用专长", "General Feat"], FS: ["战斗风格", "Fighting Style"], EB: ["传奇恩惠", "Epic Boon"]};
    const cPair = catMap[st.category];
    if (cPair) add(lang === "en" ? "Category" : "类别", lang === "en" ? cPair[1] : cPair[0]);
    if (st.repeatable) add(lang === "en" ? "Repeatable" : "可重复选择", lang === "en" ? "Yes" : "是");
  } else if (pageKind === "deities") {
    add(lang === "en" ? "Pantheon" : "神系", st.pantheon);
    add(lang === "en" ? "Alignment" : "阵营", (st.alignment || []).join(""));
    if (st.domains?.length) add(lang === "en" ? "Domains" : "领域", st.domains.join("、"));
    if (st.symbol) add(lang === "en" ? "Symbol" : "圣徽", st.symbol);
  } else if (pageKind === "bastions") {
    if (st.level != null) add(lang === "en" ? "Level" : "等级要求", `${st.level}`);
    if (st.facilityType) add(lang === "en" ? "Type" : "设施类型", st.facilityType);
  } else if (pageKind === "vehicles") {
    if (st.vehicleType) add(lang === "en" ? "Type" : "载具类型", st.vehicleType);
    if (st.capPassenger != null) add(lang === "en" ? "Passengers" : "乘客", st.capPassenger);
    if (st.capCargo != null) add(lang === "en" ? "Cargo" : "载货", `${st.capCargo} t`);
  } else if (pageKind === "languages") {
    if (st.type) add(lang === "en" ? "Type" : "类型", st.type);
    if (st.script) add(lang === "en" ? "Script" : "使用文字", st.script);
    if (st.typicalSpeakers?.length) {
      add(
        lang === "en" ? "Typical Speakers" : "典型使用者",
        st.typicalSpeakers.map(s => String(s).replace(/\{@[^}|]+\s+([^}|]+)(?:\|[^}]*)?\}/g, "$1")).join("、")
      );
    }
  } else if (pageKind === "psionics") {
    if (st.order) add(lang === "en" ? "Order" : "派系", st.order);
    if (st.type) add(lang === "en" ? "Kind" : "类别", st.type === "T" ? (lang === "en" ? "Talent" : "灵能天赋") : lang === "en" ? "Discipline" : "灵能纪律");
  }
  return cells;
}

function formatPrerequisite(prereqList, lang) {
  if (!Array.isArray(prereqList) || !prereqList.length) return "";
  const parts = [];
  for (const p of prereqList) {
    if (!p || typeof p !== "object") continue;
    if (p.level) {
      parts.push(
        typeof p.level === "number"
          ? lang === "en"
            ? `Level ${p.level}+`
            : `${p.level} 级或更高`
          : `${p.level.class?.name || ""} ${p.level.level || ""}`.trim()
      );
    }
    if (p.spellcasting || p.spellcasting2020 || p.spellcastingFeature) {
      parts.push(lang === "en" ? "Spellcasting or Pact Magic" : "施法或契约魔法特性");
    }
    if (Array.isArray(p.ability)) {
      for (const abObj of p.ability) {
        for (const [k, v] of Object.entries(abObj)) {
          parts.push(`${k.toUpperCase()} ${v}+`);
        }
      }
    }
    if (Array.isArray(p.race)) {
      parts.push(p.race.map(r => r.displayEntry || r.name).filter(Boolean).join(" / "));
    }
    if (Array.isArray(p.feat)) {
      parts.push(p.feat.map(f => String(f).split("|")[0]).join(" / "));
    }
    if (p.other) parts.push(String(p.other).replace(/\{@[^}|]+\s+([^}|]+)(?:\|[^}]*)?\}/g, "$1"));
  }
  return parts.join("；");
}

export function renderOptionCard(entity, pageKind, opts = {}) {
  const {manifest, preferredLang = "zh", overrideLang = null, zhVariant = null, preview = false, openImages} = opts;
  const side = resolveTextSide(entity, preferredLang, overrideLang, zhVariant);
  const lang = side.lang;
  const st = entity.stats || {};
  const vocabs = manifest?.vocabularies || {};
  const astOpts = {lang, preview};

  const tbl = el("table", "option-card bk-opt");
  const tbody = tbl.createTBody();

  // Header
  const th = el("th", "ve-stats__th-name");
  th.colSpan = 6;
  const images = extractEntityImages(entity);
  const head = el("div", "bk-opt-head");

  const artSlot = el("button", "bk-opt-art" + (images.length && !preview ? " bk-opt-portrait" : ""));
  artSlot.type = "button";
  artSlot.disabled = true;
  artSlot.innerHTML = svgIcon(ITEM_ICONS.generic);
  if (images.length && !preview) {
    artSlot.disabled = false;
    mountArt(artSlot, images[0], "image", side.primary.name, img => {
      const dlg = document.getElementById("image-view");
      if (!dlg) return openImages?.();
      const large = dlg.querySelector("img");
      large.src = img.currentSrc || img.src;
      large.alt = side.primary.name;
      showImageDialog(dlg, img);
    });
  }

  const nameCol = el("div", "bk-opt-name ve-flex-col");
  nameCol.append(el("span", "ve-stats__h-name", side.primary.name));
  if (side.secondary?.name && side.secondary.name !== side.primary.name) {
    nameCol.append(el("span", "ve-stats__eh-name", side.secondary.name));
  }

  const cells = buildOptionCells(entity, pageKind, vocabs, lang);
  const prereq = formatPrerequisite(st.prerequisite, lang);
  if (cells.length) {
    const grid = el("div", "bk-opt-cells");
    grid.style.setProperty("--bk-opt-columns", String(Math.min(4, cells.length)));
    for (const [lbl, val] of cells) {
      const c = el("div", "bk-opt-cell");
      c.append(el("span", "bk-opt-label", lbl), val);
      grid.append(c);
    }
    if (prereq) {
      const wide = el("div", "bk-opt-cell bk-opt-wide");
      wide.append(el("span", "bk-opt-label", lang === "en" ? "Prerequisite" : "先决条件"), prereq);
      grid.append(wide);
    }
    head.append(artSlot, nameCol, sourceBadge(entity, manifest), grid);
  } else {
    const metaLine = el("div", "bk-opt-meta");
    if (prereq) metaLine.append(el("span", "bk-opt-tag", (lang === "en" ? "Prerequisite: " : "先决条件：") + prereq));
    head.append(artSlot, nameCol, sourceBadge(entity, manifest), metaLine);
  }
  th.append(head);
  tbody.insertRow().append(th);

  // Body AST
  const bTd = tbody.insertRow().insertCell();
  bTd.colSpan = 6;
  if (side.primary.headerEntries?.length) bTd.append(renderAstBlocks(side.primary.headerEntries, astOpts));
  if (side.primary.sizeEntry?.length) bTd.append(renderAstBlocks(side.primary.sizeEntry, astOpts));
  if (side.primary.speedEntry?.length) bTd.append(renderAstBlocks(side.primary.speedEntry, astOpts));
  if (side.primary.entries?.length) bTd.append(renderAstBlocks(side.primary.entries, astOpts));
  if (side.primary.table?.length) bTd.append(renderAstBlocks(side.primary.table, astOpts));

  // Psionic focus + modes
  if (side.primary.focus) {
    const p = el("p");
    p.append(el("b", "", lang === "en" ? "Psychic Focus. " : "灵能专注："), renderInline(side.primary.focus, astOpts));
    bTd.append(p);
  }
  for (const md of side.primary.modes || []) {
    const sec = el("div", "ve-rd__b");
    const costTxt = md.cost ? ` (${md.cost.min}${md.cost.max && md.cost.max !== md.cost.min ? `–${md.cost.max}` : ""} psi)` : "";
    sec.append(el("h3", "ve-rd__h ve-rd__h--2", md.name + costTxt), renderAstBlocks(md.entries, astOpts, 1));
    bTd.append(sec);
  }

  // Name tables (`names.html`)
  if (entity.kind === "name-table" && Array.isArray(st.tables)) {
    for (const nt of st.tables) {
      const sec = el("div", "ve-rd__b");
      if (nt.option) sec.append(el("h3", "ve-rd__h ve-rd__h--2", nt.option));
      const fakeTbl = {
        t: "table",
        headers: [[`d${nt.diceType || 100}`], [lang === "en" ? "Name" : "名字"]],
        rows: (nt.table || []).map(r => [
          [{t: "cell", roll: {min: r.min, max: r.max}, c: []}],
          [String(r.result || "")],
        ]),
      };
      // Flatten cell array correctly
      fakeTbl.rows = (nt.table || []).map(r => [
        {t: "cell", roll: {min: r.min, max: r.max}, c: []},
        [String(r.result || "")],
      ]);
      sec.append(renderAstBlocks([fakeTbl], astOpts));
      bTd.append(sec);
    }
  }

  // Deck cards (`decks.html`)
  if (Array.isArray(entity.deckCards) && entity.deckCards.length) {
    const deckWrap = el("div", "decks__wrp-card-rows");
    for (const card of entity.deckCards) {
      const cSide = resolveTextSide(card, preferredLang, overrideLang).primary;
      const row = el("div", "decks__wrp-row");
      row.id = card.id;
      const cImgs = extractEntityImages(card);
      if (cImgs.length) {
        const face = el("div", "decks__wrp-card-face");
        const img = new Image();
        img.className = "ve-rd__image ve-rd__img-small";
        img.loading = "lazy";
        img.src = mediaUrl(cImgs[0]);
        img.alt = cSide.name;
        img.addEventListener("error", () => tryImageMirror(img), {once: true});
        face.append(img);
        row.append(face);
      }
      const txt = el("div", "decks__wrp-card-text");
      txt.append(el("h4", "ve-rd__h entry-title-inner", cSide.name), renderAstBlocks(cSide.entries, astOpts, 1));
      row.append(txt);
      deckWrap.append(row);
    }
    bTd.append(deckWrap);
  }

  if (side.primary.footerEntries?.length) bTd.append(renderAstBlocks(side.primary.footerEntries, astOpts));

  // Diamond-ornamented Footer
  const fTd = tbody.insertRow().insertCell();
  fTd.colSpan = 6;
  const foot = el("div", "bk-opt-foot");
  foot.append(el("div", "orn"), formatSourceFooter(entity, manifest, lang, side.lang === "zh" ? side.primary : null));
  fTd.append(foot);

  if (!preview && opts.container) {
    bindCardActions(opts.container, tbl, entity, pageKind);
  }
  return {table: tbl, side};
}

// -------------------- 5. Supplement Tabs (`简介 / 图片`) & Dispatcher --------------------
export function renderSupplementCard(entity, pageKind, tab, opts = {}) {
  const {manifest, preferredLang = "zh", overrideLang = null, zhVariant = null} = opts;
  const side = resolveTextSide(entity, preferredLang, overrideLang, zhVariant);
  const lang = side.lang;

  const tbl = el("table", "card-supplement");
  const tbody = tbl.createTBody();

  const th = el("th", "ve-stats__th-name");
  th.colSpan = 6;
  const head = el("div", "ve-split-v-end");
  const nameCol = el("div", "ve-flex-col");
  nameCol.append(el("span", "ve-stats__h-name", side.primary.name));
  if (side.secondary?.name && side.secondary.name !== side.primary.name) {
    nameCol.append(el("span", "ve-stats__eh-name", side.secondary.name));
  }
  head.append(nameCol, sourceBadge(entity, manifest));
  th.append(head);
  tbody.insertRow().append(th);

  const cell = tbody.insertRow().insertCell();
  cell.colSpan = 6;
  if (tab === "info") {
    const fluffEntries = side.primary.fluff?.entries || side.secondary?.fluff?.entries || [];
    if (fluffEntries.length) {
      cell.append(renderAstBlocks(fluffEntries, {lang}));
    } else {
      cell.append(el("p", "ve-muted", lang === "en" ? "No lore description available." : "暂无简介资料。"));
    }
  } else if (tab === "images") {
    const paths = extractEntityImages(entity);
    const token = extractMonsterToken(entity);
    if (token && !paths.includes(token)) paths.push(token);
    for (const p of paths) {
      const slot = el("span", "gallery-plate");
      cell.append(slot);
      mountArt(slot, p, "gallery", side.primary.name, img => {
        const dlg = document.getElementById("image-view");
        if (!dlg) return;
        const large = dlg.querySelector("img");
        large.src = img.currentSrc || img.src;
        large.alt = side.primary.name;
        showImageDialog(dlg, img);
      });
    }
  }

  if (opts.container) {
    bindCardActions(opts.container, tbl, entity, pageKind);
  }
  return {table: tbl, side};
}

export function renderEntityCard(entity, pageKind, opts = {}) {
  if (pageKind === "spells" || entity?.kind === "spell") return renderSpellCard(entity, opts);
  if (pageKind === "items" || ["item", "base-item", "magic-variant", "item-group"].includes(entity?.kind)) {
    return renderItemCard(entity, opts);
  }
  if (pageKind === "bestiary" || entity?.kind === "monster") return renderMonsterCard(entity, opts);
  return renderOptionCard(entity, pageKind, opts);
}
