// Hardcover Classes Page (`classes.html`) — Native AST & Normalized Stats Renderer
// Supports 2024/2014 switching, Subclass Browser & Side-by-Side Comparison, Bilingual Toggle (`E`),
// `Ours*` Adaptations (`diverging-subclass`, `diverging-subclass-feature`, cross-class `黑锋誓言`), and Owner Reviews.

import {
  sectionSnapshot,
  animateSections,
  entryBlocks,
  retireDialog,
  showImageDialog,
  enter,
  exitLayer,
  motionOn,
} from "./motion.js?v=9704384460ab";
import {describeTrail, scrollMemo, flushScrollMemos} from "./trail.js?v=9704384460ab";
import {mediaUrl, tryImageMirror} from "./card-media.js?v=9704384460ab";
import {
  loadShard,
  loadEntityById,
  resolveTextSide,
  displayNames,
  sourceInScope,
  oursInScope,
} from "./data-client.js?v=9704384460ab";
import {renderAstBlocks, renderInline} from "./ast-renderer.js?v=9704384460ab";
import {el} from "./uni-dom.js?v=9704384460ab";
import {iconSvg} from "./uni-icons.js?v=9704384460ab";
import {uniStore} from "./uni-store.js?v=9704384460ab";
import {classifySourceKind, renderSourceTag, renderLangBadge, renderTierTag, openModalDialog} from "./uni-ui.js?v=9704384460ab";

const GROUP_LABELS = {
  zh: {off24: "官方 · 2024", off14: "官方 · 2014", ours: "我们的扩充", "3p": "第三方"},
  en: {off24: "Official · 2024", off14: "Official · 2014", ours: "Ours", "3p": "Third-Party"},
};
const EN_GLYPH_SVG = iconSvg("bilingual", {size: 13});

const btn = (cls, text, fn) => {
  const b = el("button", cls, text);
  b.type = "button";
  b.onclick = fn;
  return b;
};
const makeSec = (cls, title) => {
  const s = el("section", `ntc-sec ${cls}`);
  const h = el("div", "ntc-sec__head");
  h.append(el("h2", "ntc-h", title));
  s.append(h);
  return s;
};
const dec = v => {
  try {
    return decodeURIComponent(v);
  } catch {
    return v;
  }
};

function classifySourceGroup(srcCode, oursSrc, sourcesMap, edCode) {
  const kind = classifySourceKind(srcCode, oursSrc, sourcesMap, edCode);
  return kind === "ua" ? (edCode === "24" ? "off24" : "off14") : kind;
}

function makeSourceTag(srcCode, oursSrc, sourcesMap, edCode) {
  return renderSourceTag({srcCode, oursSrc, sourcesMap, editionHint: edCode, variant: "nt"});
}

function stripRawTags(rawStr) {
  return String(rawStr || "").replace(/\{@[a-zA-Z0-9_]+\s+([^|}]+)(?:\|[^}]*)?\}/g, "$1");
}

function parseClassRouteHash() {
  const raw = location.hash.slice(1);
  if (!raw) return {target: "", subs: [], feat: "", view: ""};
  const parts = raw.split(",");
  const target = dec(parts[0]).trim();
  const subs = [];
  let feat = "";
  let view = "";
  for (const p of parts.slice(1)) {
    if (p.startsWith("sub:")) subs.push(dec(p.slice(4)));
    else if (p.startsWith("feat:")) feat = dec(p.slice(5));
    else if (p.startsWith("view:")) view = p.slice(5);
    else if (p.startsWith("state:")) {
      for (const kv of p.slice(6).split("~")) {
        const [k, v] = kv.split("=");
        if (v === "b1" && (k === "isviewactivesccomp" || k === "isviewactivebook")) view = k;
        else if (v === "b1" && k.startsWith("sub_")) subs.push(dec(k));
        else if (k === "feature" && v) feat = dec(v.slice(1));
      }
    }
  }
  return {target, subs, feat, view};
}

function buildClassUrl(classId, selectedSubIds = [], featId = "", view = "") {
  const u = new URL(location.href);
  const parts = [encodeURIComponent(classId)];
  for (const sid of selectedSubIds) parts.push(`sub:${encodeURIComponent(sid)}`);
  if (featId) parts.push(`feat:${encodeURIComponent(featId)}`);
  if (view) parts.push(`view:${view}`);
  u.hash = parts.join(",");
  return u;
}

function subclassInScope(scInfo, ctx, sourcesMap) {
  return sourceInScope(scInfo.s, [scInfo.s], "classes", ctx, sourcesMap, scInfo.oursSrc);
}

export function isSameBookSubclass(sc, clsMeta) {
  const clsSrc = String(clsMeta?.s || "").toLowerCase();
  return Boolean(clsSrc && String(sc?.s || "").toLowerCase() === clsSrc && !sc?.from2014);
}

export function sortSubclassEntries(entries, clsMeta) {
  const clsEd = clsMeta?.ed === "24" ? "24" : "14";
  const grpOrder = [...(clsEd === "24" ? ["off24", "off14"] : ["off14", "off24"]), "ours", "3p"];
  const grpRank = g => {
    const idx = grpOrder.indexOf(g);
    return idx === -1 ? grpOrder.length : idx;
  };
  return [...(entries || [])].sort((a, b) => {
    const sameA = isSameBookSubclass(a, clsMeta) ? 0 : 1;
    const sameB = isSameBookSubclass(b, clsMeta) ? 0 : 1;
    if (sameA !== sameB) return sameA - sameB;
    const gDiff = grpRank(a.group) - grpRank(b.group);
    if (gDiff !== 0) return gDiff;
    const edA = a.ed === clsEd ? 0 : 1;
    const edB = b.ed === clsEd ? 0 : 1;
    return edA - edB;
  });
}

export function selectPinnedSubclasses(sortedEntries, clsMeta, selectedSet = new Set(), maxAutoPins = 14) {
  const pinned = [];
  let pinCount = 0;
  for (const sc of sortedEntries || []) {
    const isSelected = selectedSet.has(sc.id);
    const autoPin =
      !sc.outside &&
      (isSameBookSubclass(sc, clsMeta) ||
        (clsMeta?.core && clsMeta?.ed === "24" && sc.group === "off24") ||
        sc.group === "ours");
    if (autoPin && ++pinCount <= maxAutoPins) {
      pinned.push(sc);
    } else if (isSelected) {
      pinned.push(sc);
    }
  }
  return pinned;
}

// -------------------- Exports for Router & Hover Previews --------------------
export async function classVisible(ctx, idOrHash) {
  const idxDoc = await loadShard(ctx.manifest.classes, 4);
  const target = dec(String(idOrHash || "").split(",")[0]);
  const low = target.toLowerCase();
  const cls = (idxDoc?.classes || []).find(
    c => c.id === target || c.id.toLowerCase() === low || c.h === low || c.subs?.some(s => s.id === target)
  );
  if (!cls) return false;
  return sourceInScope(cls.s, [cls.s], "classes", ctx, ctx.manifest.sources, cls.oursSrc);
}

export async function classPreview(ctx, idOrHash) {
  const loaded = await loadEntityById(idOrHash, "classes");
  if (!loaded?.entity) return null;
  const entity = loaded.entity;
  const lang = ctx.lang || "zh";
  const side = resolveTextSide(entity, lang);
  const wrap = el("div", "ve-rd__b");
  const h3 = el("h3", "ve-rd__h entry-title-inner", side.primary.name);
  wrap.append(h3);
  if (entity.kind === "class") {
    const hd = entity.stats?.hd;
    if (hd) wrap.append(el("p", "", `${lang === "en" ? "Hit Die: " : "生命骰："}d${hd.faces || 8}`));
    if (side.primary.fluff?.entries?.[0]) {
      wrap.append(renderAstBlocks([side.primary.fluff.entries[0]], {lang, preview: true}));
    }
  } else if (side.primary.entries?.length) {
    wrap.append(renderAstBlocks(side.primary.entries, {lang, preview: true}));
  }
  return {cardNode: wrap, page: "classes", outside: false};
}

// -------------------- Class Facts, Props & Growth Table Builders --------------------
function buildClassFactsAndProps(clsEntity, manifest, lang) {
  const st = clsEntity.stats || {};
  const vocabs = manifest.vocabularies || {};
  const L = (zh, en) => (lang === "en" ? en : zh);

  const facts = el("div", "n4-facts bk-facts");
  const addFact = (k, v) => {
    if (!v) return;
    const f = el("span", "n4-fact");
    f.append(el("b", "", k + " "), v);
    facts.append(f);
  };

  if (st.hd?.faces) addFact(L("生命骰", "Hit Die"), `${st.hd.number || 1}d${st.hd.faces}`);
  if (Array.isArray(st.primaryAbility) && st.primaryAbility.length) {
    const pTxt = st.primaryAbility
      .map(obj =>
        Object.keys(obj)
          .map(ab => vocabs.abilities?.[ab]?.[lang] || ab.toUpperCase())
          .join(L(" 或 ", " or "))
      )
      .join(" / ");
    addFact(L("主属性", "Primary"), pTxt);
  }
  if (st.savingThrowProficiencies?.length) {
    const sv = st.savingThrowProficiencies.map(ab => vocabs.abilities?.[ab]?.[lang] || ab.toUpperCase()).join("、");
    addFact(L("豁免", "Saves"), sv);
  }
  const sp = st.startingProficiencies || {};
  if (sp.armor?.length) {
    const armMap = {light: L("轻甲", "Light"), medium: L("中甲", "Medium"), heavy: L("重甲", "Heavy"), shield: L("盾牌", "Shields")};
    const armTxt = sp.armor.map(a => (typeof a === "string" ? armMap[a] || stripRawTags(a) : armMap[a.proficiency] || "")).filter(Boolean).join("、");
    addFact(L("护甲", "Armor"), armTxt);
  }
  if (sp.weapons?.length) {
    const wpMap = {simple: L("简易武器", "Simple"), martial: L("军用武器", "Martial")};
    const wpTxt = sp.weapons.map(w => (typeof w === "string" ? wpMap[w] || stripRawTags(w) : wpMap[w.proficiency] || "")).filter(Boolean).join("、");
    addFact(L("武器", "Weapons"), wpTxt);
  }

  // Expandable `.ntc-props` (`详情`)
  const props = el("div", "ntc-props");
  const addProp = (k, valText, wide = false) => {
    if (!valText) return;
    const p = el("div", "ntc-prop" + (wide ? " ntc-prop--wide" : ""));
    p.append(el("span", "ntc-prop__k", k), el("div", "ntc-prop__v", valText));
    props.append(p);
  };

  if (sp.skills?.length) {
    const skParts = sp.skills.map(sObj => {
      if (sObj.any) return L(`任选 ${sObj.any} 项技能`, `Choose any ${sObj.any} skills`);
      if (sObj.choose) {
        const cnt = sObj.choose.count || 2;
        const list = (sObj.choose.from || []).map(sk => vocabs.skills?.[sk]?.[lang] || sk).join("、");
        return L(`从 ${list} 中任选 ${cnt} 项`, `Choose ${cnt} from ${list}`);
      }
      return Object.keys(sObj)
        .map(sk => vocabs.skills?.[sk]?.[lang] || sk)
        .join("、");
    });
    addProp(L("技能熟练", "Skills"), skParts.join("；"), true);
  }
  if (sp.tools?.length) {
    addProp(L("工具熟练", "Tools"), sp.tools.map(stripRawTags).join("、"));
  }
  const eq = st.startingEquipment || {};
  const eqLines = eq.entries || eq.default || [];
  if (eqLines.length) {
    addProp(L("起始装备", "Equipment"), eqLines.map(stripRawTags).join("；"), true);
  }
  if (st.multiclassing?.requirements) {
    const reqs = Object.entries(st.multiclassing.requirements)
      .filter(([, v]) => typeof v === "number")
      .map(([ab, v]) => `${vocabs.abilities?.[ab]?.[lang] || ab.toUpperCase()} ${v}+`)
      .join("，");
    if (reqs) addProp(L("兼职要求", "Multiclass"), reqs);
  }

  return {facts, props};
}

function buildGrowthTable(clsEntity, clsSide, classFeatures, activeSubclasses, lang, onJumpFeature, zhVariant = null) {
  const L = (zh, en) => (lang === "en" ? en : zh);
  const tbl = el("table", "ve-cls-tbl");
  if (clsEntity.stats?.casterProgression === "full") tbl.classList.add("bk-full-caster");

  const clsTableGroups = clsSide.tableGroups || [];
  const subTableGroups = [];
  for (const sc of activeSubclasses) {
    const scSide = resolveTextSide(sc.entity, lang, sc.activeLang, zhVariant).primary;
    for (const tg of scSide.tableGroups || []) {
      subTableGroups.push({ownerKey: sc.id, group: tg, short: sc.short});
    }
  }
  const allGroups = [
    ...clsTableGroups.map(g => ({ownerKey: null, group: g})),
    ...subTableGroups,
  ];
  const hasTitledGroup = allGroups.some(x => x.group.title);

  const thead = tbl.createTHead();
  if (hasTitledGroup) {
    const grpRow = thead.insertRow();
    const baseTh = el("th", "", "");
    baseTh.colSpan = 3;
    grpRow.append(baseTh);
    for (const {ownerKey, group, short} of allGroups) {
      const th = el("th", "ve-cls-tbl__col-group", group.title ? (short ? `${short} · ${group.title}` : group.title) : "");
      th.colSpan = (group.colLabels || []).length || 1;
      if (ownerKey) th.dataset.tableOwner = ownerKey;
      grpRow.append(th);
    }
  }

  const colRow = thead.insertRow();
  colRow.append(
    el("th", "ve-cls-tbl__col-level", L("等级", "Level")),
    el("th", "ve-cls-tbl__col-prof-bonus", L("熟练加值", "PB")),
    el("th", "", L("职业特性", "Features"))
  );
  for (const {ownerKey, group} of allGroups) {
    for (const colLbl of group.colLabels || []) {
      const th = el("th", "ve-cls-tbl__col-generic-center");
      th.append(renderInline(colLbl, {lang}));
      if (ownerKey) th.dataset.tableOwner = ownerKey;
      colRow.append(th);
    }
  }

  // Index class features by level
  const featsByLvl = new Map();
  for (const cf of classFeatures) {
    if (cf.stats?.isClassFeatureVariant) continue;
    const lv = cf.stats?.level || 1;
    if (!featsByLvl.has(lv)) featsByLvl.set(lv, []);
    featsByLvl.get(lv).push(cf);
  }

  const tbody = tbl.createTBody();
  const levelFeatureCells = new Map();

  for (let lv = 1; lv <= 20; lv++) {
    const tr = tbody.insertRow();
    const lvTd = el("td", "ve-cls-tbl__col-level", lang === "en" ? `${lv}` : `${lv}级`);
    const pbTd = el("td", "ve-cls-tbl__col-prof-bonus", `+${Math.floor((lv - 1) / 4) + 2}`);
    const ftTd = el("td", "");
    levelFeatureCells.set(lv, ftTd);

    const cfs = featsByLvl.get(lv) || [];
    cfs.forEach((cf, idx) => {
      if (idx) ftTd.append("，");
      const cfName = resolveTextSide(cf, lang, null, zhVariant).primary.name;
      const a = el("a", "", cfName);
      a.href = `#feat-${cf.id}`;
      a.onclick = ev => {
        ev.preventDefault();
        onJumpFeature(cf.id);
      };
      ftTd.append(a);
    });
    if (!cfs.length) ftTd.append("—");

    tr.append(lvTd, pbTd, ftTd);

    for (const {ownerKey, group} of allGroups) {
      const rVals = group.rows?.[lv - 1] || group.rowsSpellProgression?.[lv - 1] || [];
      const colCount = (group.colLabels || []).length;
      for (let ci = 0; ci < colCount; ci++) {
        const td = el("td", "ve-cls-tbl__col-generic-center");
        if (ownerKey) td.dataset.tableOwner = ownerKey;
        const cellVal = rVals[ci];
        if (cellVal == null || cellVal === 0) {
          td.textContent = "—";
        } else if (typeof cellVal === "number" || typeof cellVal === "string") {
          td.textContent = String(cellVal);
        } else if (Array.isArray(cellVal)) {
          td.append(renderInline(cellVal, {lang}));
        } else if (cellVal?.type === "bonus" || cellVal?.value != null) {
          td.textContent = `+${cellVal.value}`;
        } else {
          td.append(renderInline([cellVal], {lang}));
        }
        tr.append(td);
      }
    }
  }

  return {table: tbl, levelFeatureCells};
}

// -------------------- Subclass Browser Popover & Comparison Modal --------------------
function buildBrowseDialog(entries, modern, selectedSet, onChoose, onClose, lang) {
  const L = (zh, en) => (lang === "en" ? en : zh);
  const labels = GROUP_LABELS[lang] || GROUP_LABELS.zh;
  const panel = el("div", "n4-pop");
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", L("浏览子职业", "Browse Subclasses"));

  const bar = el("div", "n4-pop__bar");
  const q = el("input", "n4-pop__q");
  q.type = "search";
  q.placeholder = L("搜索子职业、来源…", "Search subclass or source…");
  const kinds = el("div", "n4-kinds");
  const list = el("div", "n4-pop__list");
  const intro = el("div", "n4-pop__intro");
  intro.append(el("p", "", L("点击卡片加入或移出已选；点「只看它」可换成单选。", "Click to toggle subclass; click 'Only' to isolate.")));

  const awayCount = entries.filter(e => e.outside).length;
  const hasEnOnly = entries.some(e => e.singleOnly === "en");
  let showAll = false;
  let zhOnlyFilter = false;
  let activeGrp = "";
  if (awayCount) {
    const scopeBox = el("div", "n4-pop__scope");
    const note = el("span", "", L(`另有 ${awayCount} 个因资料范围设置未列出`, `${awayCount} subclasses outside current scope`));
    const reveal = btn("n4-pop__btn n4-pop__reveal", L("临时显示全部", "Show All"), () => {
      showAll = !showAll;
      note.textContent = showAll
        ? L(`已临时列出 ${awayCount} 个范围外子职`, `Showing ${awayCount} out-of-scope subclasses`)
        : L(`另有 ${awayCount} 个因资料范围设置未列出`, `${awayCount} subclasses outside current scope`);
      reveal.textContent = showAll ? L("仅显示当前范围", "Current Scope Only") : L("临时显示全部", "Show All");
      reveal.setAttribute("aria-pressed", String(showAll));
      activeGrp = "";
      paint();
    });
    reveal.setAttribute("aria-pressed", "false");
    scopeBox.append(note, reveal);
    intro.append(scopeBox);
  }

  const zhBtn = hasEnOnly
    ? btn("n4-pop__btn", L("仅看中文", "Has Chinese"), () => {
        zhOnlyFilter = !zhOnlyFilter;
        zhBtn.classList.toggle("on", zhOnlyFilter);
        zhBtn.setAttribute("aria-pressed", String(zhOnlyFilter));
        paint();
      })
    : null;
  if (zhBtn) zhBtn.setAttribute("aria-pressed", "false");

  const clearBtn = btn("n4-pop__btn", L("清除选择", "Clear"), () => onChoose("", {only: true}));
  bar.append(q, kinds, ...(zhBtn ? [zhBtn] : []), clearBtn, btn("n4-pop__btn", L("收起", "Close"), () => onClose(true)));
  panel.append(intro, bar, list);

  const grpOrder = [...(modern ? ["off24", "off14"] : ["off14", "off24"]), "ours", "3p"];

  function syncSelection() {
    clearBtn.disabled = !selectedSet.size;
    for (const card of list.querySelectorAll(".n4-card")) {
      const on = selectedSet.has(card.dataset.key);
      card.classList.toggle("on", on);
      card.querySelector(".n4-card__toggle")?.setAttribute("aria-pressed", String(on));
    }
  }

  function paint() {
    let shown = showAll ? entries : entries.filter(e => !e.outside);
    if (zhOnlyFilter) shown = shown.filter(e => e.singleOnly !== "en");
    const byGrp = Map.groupBy(shown, e => e.group);
    const listed = grpOrder.filter(g => byGrp.has(g));
    kinds.replaceChildren();
    list.replaceChildren();

    for (const g of ["", ...listed]) {
      const tab = btn("n4-kind" + (g === activeGrp ? " on" : ""), g ? labels[g] : L("全部", "All"), () => {
        activeGrp = g;
        paint();
      });
      tab.setAttribute("aria-pressed", String(g === activeGrp));
      if (g) tab.dataset.g = g;
      tab.append(el("span", "", String(g ? byGrp.get(g).length : shown.length)));
      kinds.append(tab);
    }

    const needle = q.value.trim().toLowerCase();
    for (const g of listed) {
      if (activeGrp && activeGrp !== g) continue;
      const hits = byGrp
        .get(g)
        .filter(e =>
          [e.name, ...(e.altNames || []), e.secondary, e.short, e.abv, e.fullSource]
            .filter(Boolean)
            .join(" ")
            .toLowerCase()
            .includes(needle)
        );
      if (!hits.length) continue;

      const wrap = el("div", "n4-g");
      wrap.dataset.g = g;
      const gTitle = el("div", "n4-g__h", labels[g] || g);
      gTitle.append(el("span", "", String(hits.length)));
      const grid = el("div", "n4-cards");
      wrap.append(gTitle, grid);

      for (const item of hits) {
        const card = el("div", "n4-card");
        card.dataset.g = g;
        card.dataset.key = item.id;
        const toggle = btn("n4-card__toggle", "", () => onChoose(item.id));
        toggle.title = `${item.name} · ${item.fullSource}`;
        const nSpan = el("span", "n4-card__n", item.name);
        if (item.secondary) nSpan.append(el("small", "", item.secondary));
        const tags = el("span", "n4-card__tags");
        const langBadge = item.singleOnly === "en" ? renderLangBadge("en", {lang, compact: true}) : null;
        if (langBadge) tags.append(langBadge);
        if (item.from2014) tags.append(el("span", "nt-tag nt-tag--14 bk-sc-edition", "2014"));
        tags.append(item.tagEl.cloneNode(true));
        if (item.outside) tags.append(el("span", "n4-card__outside", L("范围外", "Out of scope")));
        toggle.append(nSpan, tags, el("span", "n4-card__t", item.tagline || ""));

        const only = btn("n4-card__only", L("只看它", "Only"), () => onChoose(item.id, {only: true}));
        card.append(toggle, only);
        grid.append(card);
      }
      list.append(wrap);
    }
    if (!list.childElementCount) {
      list.append(el("div", "n4-empty", needle ? L("没有匹配的子职业。", "No matching subclasses.") : L("当前范围没有子职业。", "No subclasses in scope.")));
    }
    syncSelection();
  }

  q.oninput = paint;
  panel.onkeydown = e => {
    if (e.key === "Escape") onClose(true);
  };
  paint();
  return {panel, syncSelection, q};
}

function buildComparisonTable(activeSubItems, lang) {
  const L = (zh, en) => (lang === "en" ? en : zh);
  const tbl = el("table", "class-comparison");
  const headRow = tbl.createTHead().insertRow();
  const lvlTh = el("th", "class-comparison-level", L("等级", "Level"));
  lvlTh.scope = "col";
  headRow.append(lvlTh);

  const bySubLevels = [];
  for (const sc of activeSubItems) {
    const th = el("th", "", sc.name);
    th.scope = "col";
    th.append(" ", sc.tagEl.cloneNode(true));
    headRow.append(th);

    const lvMap = new Map();
    const sfs = sc.features || [];
    for (const sf of sfs) {
      const lv = sf.stats?.level || 3;
      const side = resolveTextSide(sf, lang).primary;
      const card = el("section", "class-comparison-feature");
      card.append(el("h3", "", side.name));
      const fullDom = renderAstBlocks(side.entries, {lang});
      const firstP = fullDom.querySelector("p");
      if (firstP) {
        const prev = el("div", "class-comparison-preview");
        prev.append(firstP.cloneNode(true));
        card.append(prev);
        firstP.remove();
      }
      if (fullDom.childNodes.length) {
        const fold = el("details", "class-comparison-fold");
        const sum = el("summary", "", L("展开正文", "Expand"));
        fold.ontoggle = () => {
          sum.textContent = fold.open ? L("收起正文", "Collapse") : L("展开正文", "Expand");
        };
        fold.append(sum, fullDom);
        card.append(fold);
      }
      if (!lvMap.has(lv)) lvMap.set(lv, []);
      lvMap.get(lv).push(card);
    }
    bySubLevels.push(lvMap);
  }

  const allLvls = [...new Set(bySubLevels.flatMap(m => [...m.keys()]))].sort((a, b) => a - b);
  if (!allLvls.length) return el("p", "", L("所选子职暂无可对比的等级能力。", "No subclass level features to compare."));

  const tbody = tbl.createTBody();
  for (const lv of allLvls) {
    const tr = tbody.insertRow();
    const rTh = el("th", "class-comparison-level", L(`${lv} 级`, `Lv ${lv}`));
    rTh.scope = "row";
    tr.append(rTh);
    for (let i = 0; i < activeSubItems.length; i++) {
      const td = tr.insertCell();
      td.append(...(bySubLevels[i].get(lv) || [el("span", "class-comparison-note", "—")]));
    }
  }
  return tbl;
}

// -------------------- Main Class View --------------------
let lastRenderedClassId = "";

// Record & restore class-page scroll position by `.class-feature` section index + offset
// so off-screen `content-visibility: auto` placeholder heights never truncate Back restoration.
function scrollAnchor(root) {
  const top = root.getBoundingClientRect().top;
  const features = root.querySelectorAll(".class-feature");
  for (let i = 0; i < features.length; i++) {
    const b = features[i].getBoundingClientRect();
    if (b.bottom > top) {
      return b.top <= top ? {classAnchor: i, classAnchorOffset: top - b.top} : {classAnchor: null};
    }
  }
  return {classAnchor: null};
}

function restoreClassScroll(root, state) {
  for (const n of root.querySelectorAll(".ntc-sec--body, .ntc-props--more")) {
    n.style.contentVisibility = "visible";
  }
  const anchor = state.classAnchor != null && root.querySelectorAll(".class-feature")[state.classAnchor];
  if (!anchor) {
    root.scrollTop = state.classScroll;
    return;
  }
  let left = 8;
  const stop = () => {
    left = 0;
  };
  for (const type of ["wheel", "pointerdown", "keydown", "touchstart"]) {
    root.addEventListener(type, stop, {once: true, passive: true});
  }
  const place = () => {
    if (left-- <= 0 || !root.isConnected || !anchor.isConnected) return;
    const off = anchor.getBoundingClientRect().top - root.getBoundingClientRect().top + (state.classAnchorOffset || 0);
    if (Math.abs(off) >= 1) root.scrollTop += off;
    setTimeout(place, 80);
  };
  place();
}

export async function showClasses(ctx) {
  const {root, manifest, edition, lang: globalLang = "zh", signal} = ctx;
  const L = (zh, en) => (globalLang === "en" ? en : zh);
  const sourcesMap = manifest.sources || {};

  const indexDoc = await loadShard(manifest.classes, 4);
  if (signal.aborted) return;
  const allEntries = indexDoc?.classes || [];

  const inScopeEntries = allEntries.filter(c => sourceInScope(c.s, [c.s], "classes", ctx, sourcesMap, c.oursSrc));
  const parsedHash = parseClassRouteHash();

  let requested = null;
  if (parsedHash.target) {
    const tLow = parsedHash.target.toLowerCase();
    requested =
      allEntries.find(c => c.id === parsedHash.target || c.id.toLowerCase() === tLow || c.h === tLow) ||
      allEntries.find(c => c.subs?.some(s => s.id === parsedHash.target || s.id.toLowerCase() === tLow));
    if (requested && !parsedHash.subs.length && requested.id !== parsedHash.target && requested.subs?.some(s => s.id === parsedHash.target)) {
      parsedHash.subs.push(parsedHash.target);
    }
  }

  const choices = [...inScopeEntries];
  if (requested && !choices.includes(requested)) choices.push(requested);

  // Merge 2014 & 2024 twins in Core list, picking the preferred edition unless `requested` is explicitly the other twin
  const mergedCore = new Map();
  for (const c of choices.filter(x => x.core)) {
    const prev = mergedCore.get(c.slug);
    const wantModern = edition !== "14";
    if (!prev || c === requested || (prev !== requested && (c.ed === "24") === wantModern)) {
      mergedCore.set(c.slug, c);
    }
  }
  const sidebarList = choices.filter(c => !c.core || mergedCore.get(c.slug) === c);
  const activeClsMeta = requested || sidebarList[0] || allEntries[0];

  const layout = el("div", "class-page");
  const side = el("aside", "class-list");
  const doc = el("article", "ntc");
  layout.append(side, doc);

  if (!activeClsMeta) {
    doc.textContent = L("当前范围下没有可用职业。", "No classes in current scope.");
    root.replaceChildren(layout);
    return;
  }

  // Load full class bundle (`classes/<slug>.json`)
  const bundle = await loadShard(activeClsMeta.bundle, 12);
  if (signal.aborted) return;

  const baseClsEntity = (bundle?.classes || []).find(c => c.id === activeClsMeta.id) || bundle?.classes?.[0];
  if (!baseClsEntity) {
    doc.textContent = L("职业数据缺失。", "Class record missing.");
    root.replaceChildren(layout);
    return;
  }

  // Build left sidebar
  let showCoreTab = activeClsMeta.core;
  const listTools = el("div", "class-toolbar");
  const query = el("input", "class-query");
  query.type = "search";
  query.placeholder = L("搜索职业…", "Search classes…");
  const searchBox = el("div", "class-search-box");
  searchBox.append(query);
  const srcFilter = el("select", "class-query");
  srcFilter.hidden = true;
  for (const sVal of ["", ...new Set(sidebarList.map(c => c.s))]) {
    const opt = new Option(sVal ? `${sourcesMap[sVal]?.abv || sVal}` : L("全部来源", "All Sources"), sVal);
    srcFilter.append(opt);
  }
  let sidebarZhOnly = false;
  const sidebarHasEnOnly = sidebarList.some(c => Array.isArray(c.langs) && !c.langs.includes("zh"));
  const zhSideBtn = sidebarHasEnOnly
    ? btn("", L("仅看中文", "Has ZH"), () => {
        sidebarZhOnly = !sidebarZhOnly;
        zhSideBtn.classList.toggle("on", sidebarZhOnly);
        zhSideBtn.setAttribute("aria-pressed", String(sidebarZhOnly));
        paintSidebar();
      })
    : null;
  if (zhSideBtn) zhSideBtn.setAttribute("aria-pressed", "false");
  listTools.append(
    btn("", L("筛选", "Filter"), () => {
      srcFilter.hidden = !srcFilter.hidden;
    }),
    ...(zhSideBtn ? [zhSideBtn] : []),
    searchBox
  );
  const ltabs = el("div", "n4-ltabs");
  const linksBox = el("div", "class-links");
  side.append(listTools, srcFilter, ltabs, linksBox);

  function paintSidebar() {
    ltabs.replaceChildren();
    linksBox.replaceChildren();
    for (const isCore of [true, false]) {
      const cnt = sidebarList.filter(c => c.core === isCore).length;
      const b = btn(isCore === showCoreTab ? "on" : "", isCore ? L("核心职业", "Core") : L("其他职业", "Other"), () => {
        showCoreTab = isCore;
        query.value = "";
        paintSidebar();
      });
      b.setAttribute("aria-pressed", String(isCore === showCoreTab));
      b.append(el("span", "", String(cnt)));
      ltabs.append(b);
    }
    const q = query.value.trim().toLowerCase();
    let prevGrp = "";
    const filtered = sidebarList
      .filter(c => !sidebarZhOnly || !Array.isArray(c.langs) || c.langs.includes("zh"))
      .filter(c => (q ? [c.zh, c.en, c.s].some(v => v?.toLowerCase().includes(q)) : c.core === showCoreTab))
      .filter(c => !srcFilter.value || c.s === srcFilter.value);

    for (const c of filtered) {
      const grp = c.core ? "core" : c.featured ? "featured" : "other";
      if (grp !== "core" && grp !== prevGrp) {
        const gh = el(
          "div",
          "class-list-group",
          grp === "featured" ? L("不全书收录的第三方职业", "Featured 3P Classes") : L("其他第三方职业", "Other 3P Classes")
        );
        gh.dataset.group = grp;
        linksBox.append(gh);
      }
      prevGrp = grp;
      const a = el("a", "class-link" + (c.id === activeClsMeta.id ? " current" : ""));
      a.href = buildClassUrl(c.id).href;
      const hasBothTwins = c.core && choices.filter(x => x.core && x.slug === c.slug).length >= 2;
      a.classList.toggle("class-link-merged", hasBothTwins);
      const {primary, secondary, singleOnly} = displayNames(c, globalLang);
      const nameNode = el("span", "class-list-name", secondary ? `${primary} ${secondary}` : primary);
      const rowLang = singleOnly === "en" ? renderLangBadge("en", {lang: globalLang, compact: true}) : null;
      if (rowLang) nameNode.append(rowLang);
      a.append(nameNode);
      if (!hasBothTwins) {
        const srcCell = el("span", "class-list-source");
        srcCell.append(makeSourceTag(c.s, c.oursSrc || null, sourcesMap, c.ed));
        a.append(srcCell);
      }
      linksBox.append(a);
    }
  }
  query.oninput = paintSidebar;
  srcFilter.onchange = paintSidebar;
  paintSidebar();

  // State for active class view: per-page language flip (`E`), class adaptation, Chinese translation variant, selected subclasses, body toggles
  let pageLangOverride = null;
  let clsAltSelection = null;
  let zhVariant = null;
  const showZhAlts = () => uniStore.getState().zhAltsOn;
  const selectedSubIds = new Set(parsedHash.subs);
  const bodyToggles = {features: true, variant: true, fluff: false};
  let browseDialogInstance = null;
  let outlineObserver = null;

  // Prepare Class & Subclass features by canonical ID (`featureIds`) with `parentId` fallback
  const rawSubsById = new Map((bundle.subclasses || []).map(s => [s.id, s]));
  const cfById = new Map((bundle.classFeatures || []).map(cf => [cf.id, cf]));
  const sfById = new Map((bundle.subclassFeatures || []).map(sf => [sf.id, sf]));
  const sfByParentId = new Map();
  for (const sf of bundle.subclassFeatures || []) {
    const pid = sf.meta?.owner?.parentId;
    if (!pid) continue;
    if (!sfByParentId.has(pid)) sfByParentId.set(pid, []);
    sfByParentId.get(pid).push(sf);
  }
  for (const list of sfByParentId.values()) {
    list.sort((a, b) => (a.stats?.level || 0) - (b.stats?.level || 0));
  }

  function resolveClassFeatures(clsEntity) {
    const fids = clsEntity?.meta?.featureIds;
    if (Array.isArray(fids) && fids.length) {
      return fids
        .map(id => cfById.get(id))
        .filter(Boolean)
        .sort((a, b) => (a.stats?.level || 1) - (b.stats?.level || 1));
    }
    return (bundle.classFeatures || [])
      .filter(cf => cf.meta?.owner?.parentId === clsEntity.id)
      .sort((a, b) => (a.stats?.level || 1) - (b.stats?.level || 1));
  }

  function resolveSubclassFeatures(scEntity) {
    const fids = scEntity?.meta?.featureIds;
    if (Array.isArray(fids) && fids.length) {
      return fids
        .map(id => sfById.get(id))
        .filter(Boolean)
        .sort((a, b) => (a.stats?.level || 3) - (b.stats?.level || 3));
    }
    const fParent = scEntity?.meta?.featureParentId || scEntity?.id;
    return sfByParentId.get(fParent) || [];
  }

  const classFeatures = resolveClassFeatures(baseClsEntity);

  // Build Subclass descriptors (deduplicating 2014 vs `Ours*` 2024 adaptation twins cleanly when in 2024 mode)
  function buildSubclassDescriptors(activeLang) {
    const items = [];
    for (const scMeta of activeClsMeta.subs || []) {
      const entity = rawSubsById.get(scMeta.id);
      if (!entity) continue;
      const side = resolveTextSide(entity, activeLang, null, zhVariant);
      const grp = classifySourceGroup(scMeta.s, scMeta.oursSrc, sourcesMap, scMeta.ed);
      const outside = !subclassInScope(scMeta, ctx, sourcesMap);
      const fParent = entity.meta?.featureParentId || entity.id;
      const features = resolveSubclassFeatures(entity);
      const firstFeat = features[0];
      let tagline = "";
      if (firstFeat) {
        const fSide = resolveTextSide(firstFeat, activeLang, null, zhVariant).primary;
        const p0 = fSide.entries?.find(x => x.t === "p");
        if (p0) tagline = renderInline(p0.c, {lang: activeLang}).textContent.slice(0, 72);
      }
      const altNames = [
        ...(scMeta.al || []),
        ...((entity.text?.zhAlts || []).flatMap(a => [a?.name, a?.shortName]).filter(Boolean)),
        entity.text?.zh?.name,
        entity.text?.zh?.shortName,
      ].filter(Boolean);
      items.push({
        id: scMeta.id,
        entity,
        featureParentId: fParent,
        features,
        singleOnly: side.singleOnly,
        name: side.primary.name,
        altNames,
        secondary: side.secondary?.name || "",
        short: side.primary.shortName || side.primary.name || scMeta.short,
        s: scMeta.s,
        oursSrc: scMeta.oursSrc,
        abv: (scMeta.oursSrc && sourcesMap[scMeta.oursSrc]?.abv) || sourcesMap[scMeta.s]?.abv || scMeta.oursSrc || scMeta.s,
        fullSource: sourcesMap[scMeta.s]?.[activeLang] || scMeta.s,
        ed: scMeta.ed,
        from2014: scMeta.from2014,
        group: grp,
        outside,
        tagline,
        tagEl: makeSourceTag(scMeta.s, scMeta.oursSrc, sourcesMap, scMeta.ed),
      });
    }
    return sortSubclassEntries(items, activeClsMeta);
  }

  function collectAvailableZhVariants(clsEntity, activeSubItems) {
    const seen = new Map();
    const entities = [
      clsEntity,
      ...activeSubItems.map(s => s.entity),
      ...activeSubItems.flatMap(s => s.features || []),
    ].filter(ent => (ent?.text?.zhAlts || []).length > 0);
    if (!entities.length) return [];
    for (const ent of entities) {
      const zh = ent?.text?.zh;
      if (zh) {
        const k = zh.rawSource || "default";
        if (!seen.has(k)) seen.set(k, zh.translator || zh.rawSource || "首选译本");
      }
      for (const alt of ent?.text?.zhAlts || []) {
        const k = alt?.rawSource;
        if (k && !seen.has(k)) seen.set(k, alt.translator || k);
      }
    }
    return seen.size > 1 ? [...seen.entries()].map(([key, label]) => ({key, label})) : [];
  }

  root.replaceChildren(layout);

  // Render right-hand document (`doc`) reactively on language/adaptation/subclass changes
  function renderClassDocument(preserveScroll = false) {
    const savedScroll = root.scrollTop;
    outlineObserver?.disconnect();
    browseDialogInstance = null;

    // Resolve class adaptation if `baseClsEntity.alternatives` has same-kind class adaptations
    const clsAlts = (baseClsEntity.alternatives || []).filter(a => a.kind === "class");
    const defaultOursAlt = clsAlts.find(a => oursInScope(ctx, sourcesMap, a.meta?.oursSource || a.meta?.source));
    const activeClsEntity =
      clsAltSelection === "base"
        ? baseClsEntity
        : clsAltSelection
        ? clsAlts.find(a => a.id === clsAltSelection) || baseClsEntity
        : defaultOursAlt || baseClsEntity;
    const activeClassFeatures =
      activeClsEntity === baseClsEntity
        ? classFeatures
        : resolveClassFeatures(activeClsEntity).length
        ? resolveClassFeatures(activeClsEntity)
        : classFeatures;

    const side = resolveTextSide(activeClsEntity, globalLang, pageLangOverride, showZhAlts() ? zhVariant : null);
    const activeLang = side.lang;
    const Lc = (zh, en) => (activeLang === "en" ? en : zh);

    doc.replaceChildren();

    // 1. Hero Header
    const head = el("header", "ntc-head bk-hero");
    const headRow = el("div", "ntc-head__row");
    const titleH1 = el("h1", "ntc-title", side.primary.name);
    if (side.secondary?.name && side.secondary.name !== side.primary.name) {
      titleH1.append(el("span", "ntc-title__en", side.secondary.name));
    }

    const edBox = el("div", "n4-ed");
    const twins = choices.filter(c => c.core && c.slug === activeClsMeta.slug && c.id !== activeClsMeta.id);
    if (twins.length) {
      const sw = el("div", "n4-edsw");
      sw.setAttribute("role", "group");
      sw.setAttribute("aria-label", Lc("规则版本", "Edition"));
      for (const c of [activeClsMeta, ...twins].sort((a, b) => (b.ed === "24") - (a.ed === "24"))) {
        const tab = el("a", c.id === activeClsMeta.id ? "on" : "", c.ed === "24" ? "2024" : "2014");
        tab.href = buildClassUrl(c.id).href;
        tab.dataset.ed = c.ed;
        if (c.id === activeClsMeta.id) tab.setAttribute("aria-current", "page");
        sw.append(tab);
      }
      edBox.append(sw);
    }
    edBox.append(makeSourceTag(activeClsMeta.s, activeClsEntity.meta?.oursSource, sourcesMap, activeClsMeta.ed));
    const zhSwitchHost = el("div", "uni-zh-host");

    function paintZhVariantSwitcher(activeSubItems) {
      zhSwitchHost.replaceChildren();
      if (!showZhAlts() || activeLang !== "zh") {
        if (zhVariant) zhVariant = null;
        return;
      }
      const variants = collectAvailableZhVariants(activeClsEntity, activeSubItems);
      if (!variants.length) {
        if (zhVariant) zhVariant = null;
        return;
      }
      const primaryKey = variants[0].key;
      const activeKey = zhVariant && variants.some(v => v.key === zhVariant) ? zhVariant : primaryKey;
      const zhSeg = el("div", "n4-edsw uni-zh-sw");
      zhSeg.setAttribute("role", "group");
      zhSeg.setAttribute("aria-label", Lc("中文译本", "Chinese Translation"));
      for (const v of variants) {
        const isOn = v.key === activeKey;
        const b = btn(isOn ? "on" : "", v.label, () => {
          zhVariant = v.key === primaryKey ? null : v.key;
          renderClassDocument(true);
        });
        b.dataset.uniZh = v.key;
        b.setAttribute("aria-pressed", String(isOn));
        b.style.border = "0";
        b.style.padding = "0 8px";
        b.style.height = "22px";
        b.style.cursor = "pointer";
        zhSeg.append(b);
      }
      zhSwitchHost.append(el("span", "uni-zh-label", Lc("译本：", "Translation:")), zhSeg);
    }

    // Class-level adaptation switcher pill (e.g. `OursWoW` vs `WoW`)
    if (clsAlts.length) {
      const altSeg = el("div", "n4-edsw");
      for (const [key, lbl, isOn] of [
        ...clsAlts.map(a => [a.id, `${Lc("改编", "Adapted")} (${a.meta?.oursSource || a.meta?.source})`, activeClsEntity === a]),
        ["base", Lc("原版", "Original"), activeClsEntity === baseClsEntity],
      ]) {
        const b = btn(isOn ? "on" : "", lbl, () => {
          clsAltSelection = key;
          renderClassDocument(true);
        });
        b.style.border = "0";
        b.style.padding = "0 8px";
        b.style.height = "22px";
        b.style.cursor = "pointer";
        altSeg.append(b);
      }
      edBox.append(altSeg);
    }

    const {facts, props} = buildClassFactsAndProps(baseClsEntity, manifest, activeLang);
    const moreBtn = btn("n4-more", Lc("详情", "Details"), () => {
      const open = head.classList.toggle("n4-open");
      moreBtn.textContent = open ? Lc("收起详情", "Hide Details") : Lc("详情", "Details");
      moreBtn.setAttribute("aria-expanded", String(open));
    });
    moreBtn.setAttribute("aria-expanded", "false");
    facts.append(moreBtn);

    const actions = el("div", "ntc-actions");
    const actionGroup = el("div", "class-actions-group");
    if (side.bilingual) {
      const langBtn = el("button", "english-original-button");
      langBtn.type = "button";
      langBtn.title = "快捷键 E：切换英文原文 / 中文";
      langBtn.setAttribute("aria-pressed", String(activeLang !== globalLang));
      langBtn.innerHTML = EN_GLYPH_SVG;
      langBtn.append(
        el("span", "", globalLang === "zh" ? (activeLang === "en" ? "回中文" : "原文") : activeLang === "zh" ? "Original" : "中文")
      );
      langBtn.onclick = () => {
        pageLangOverride = activeLang === "en" ? "zh" : "en";
        renderClassDocument(true);
      };
      actionGroup.append(langBtn);
    } else if (side.singleOnly) {
      const badge = renderLangBadge(side.singleOnly, {lang: activeLang});
      if (badge) actionGroup.append(badge);
    }
    actionGroup.append(btn("class-original", Lc("查看原文", "Full Text"), () => openModalView("isviewactivebook")));
    actions.append(actionGroup);

    headRow.append(titleH1, edBox, facts, actions);
    head.append(headRow, props);

    // 2. Subclasses Section
    const subDescriptors = buildSubclassDescriptors(activeLang);
    const subById = new Map(subDescriptors.map(s => [s.id, s]));
    const subSec = makeSec("ntc-sec--sub bk-subs", Lc("子职业", "Subclasses"));
    const inScopeSubs = subDescriptors.filter(s => !s.outside);
    subSec.firstElementChild.append(el("span", "ntc-count", Lc(`${inScopeSubs.length} 个`, `${inScopeSubs.length}`)));

    const pins = el("div", "class-pins");
    const subTools = el("div", "class-sub-tools");
    const compareBtn = btn("class-compare", "", () => {
      if (selectedSubIds.size >= 2) openModalView("isviewactivesccomp");
    });
    const browseBtn = btn("n4-browse", Lc("浏览全部", "Browse All"), () => {
      if (browseDialogInstance) {
        closeBrowse(true);
        return;
      }
      browseDialogInstance = buildBrowseDialog(
        subDescriptors,
        activeClsMeta.ed === "24",
        selectedSubIds,
        chooseSubclass,
        closeBrowse,
        activeLang
      );
      subSec.append(browseDialogInstance.panel);
      enter(browseDialogInstance.panel, {y: 8});
      browseBtn.classList.add("on");
      browseBtn.setAttribute("aria-expanded", "true");
      browseDialogInstance.q.focus();
    });
    browseBtn.hidden = !subDescriptors.length;
    browseBtn.append(
      el("span", "n4-browse__n", Lc(`（当前范围 ${inScopeSubs.length} 个）`, ` (${inScopeSubs.length} in scope)`)),
      el("span", "n4-caret")
    );
    subTools.append(compareBtn, browseBtn);
    subSec.append(pins, subTools);

    function closeBrowse(restoreFocus = false) {
      if (!browseDialogInstance) return;
      exitLayer(browseDialogInstance.panel);
      browseDialogInstance = null;
      browseBtn.classList.remove("on");
      browseBtn.setAttribute("aria-expanded", "false");
      if (restoreFocus) browseBtn.focus({preventScroll: true});
    }

    // 3. Growth Table & Body Containers
    const tableSec = makeSec("ntc-sec--table", Lc("成长表", "Class Table"));
    const tableWrap = el("div", "class-growth");
    tableSec.append(tableWrap);

    const bodySec = makeSec("ntc-sec--body", Lc("职业特性", "Class Features"));
    const bodyFilters = el("div", "class-body-filters");
    for (const [k, zhLbl, enLbl] of [
      ["features", "特性", "Features"],
      ["variant", "变体", "Optional"],
      ["fluff", "简介", "Lore"],
    ]) {
      const b = btn(bodyToggles[k] ? "on" : "", Lc(zhLbl, enLbl), () => {
        bodyToggles[k] = !bodyToggles[k];
        b.classList.toggle("on", bodyToggles[k]);
        b.setAttribute("aria-pressed", String(bodyToggles[k]));
        paintTableAndBody(true);
      });
      b.setAttribute("aria-pressed", String(bodyToggles[k]));
      bodyFilters.append(b);
    }
    bodySec.firstElementChild.append(zhSwitchHost, bodyFilters);

    const bodyHost = el("div", "class-body");
    const tocNav = el("nav", "class-toc");
    const outlineHost = el("div", "class-outline");
    tocNav.append(el("div", "class-toc-title", Lc("概要", "Outline")), outlineHost);
    const bodyCols = el("div", "class-columns");
    bodyCols.append(bodyHost, tocNav);
    bodySec.append(bodyCols);

    doc.append(head, subSec, tableSec, bodySec);

    // Portrait illustration
    const clsImages = side.primary.fluff?.images || side.secondary?.fluff?.images || [];
    if (clsImages[0]?.path) {
      const fig = el("figure", "bk-class-art");
      fig.dataset.edition = activeClsMeta.ed;
      const img = new Image();
      img.alt = `${side.primary.name} 插图`;
      img.decoding = "async";
      img.src = mediaUrl(clsImages[0].path);
      img.onload = () => {
        fig.dataset.kind = "ready";
        fig.dataset.bkImg = "ready";
      };
      img.onerror = () => {
        if (!tryImageMirror(img)) fig.remove();
      };
      fig.onclick = () => {
        const d = el("dialog", "class-image");
        d.append(img.cloneNode());
        document.body.append(d);
        d.onclick = () => d.close();
        d.onclose = () => retireDialog(d);
        showImageDialog(d, img);
      };
      fig.append(img);
      headRow.classList.add("bk-class-avatar-row");
      Object.assign(fig.style, {top: "0", left: "0", width: "60px"});
      head.append(fig);
    }

    function jumpToFeature(id) {
      const target = bodyHost.querySelector(`[data-scroll-id="${CSS.escape(id)}"]`);
      if (!target) return;
      target.style.contentVisibility = "visible";
      const h = target.querySelector(".ve-rd__h") || target;
      h.scrollIntoView({block: "center"});
      if (motionOn()) {
        h.classList.add("class-focus");
        setTimeout(() => h.classList.remove("class-focus"), 900);
      }
    }

    let stripEl = null;
    function paintSubclassPins() {
      pins.replaceChildren();
      const grpOrder = [...(activeClsMeta.ed === "24" ? ["off24", "off14"] : ["off14", "off24"]), "ours", "3p"];
      const pinnedSubs = selectPinnedSubclasses(subDescriptors, activeClsMeta, selectedSubIds, 14);
      for (const sc of pinnedSubs) {
        const isSelected = selectedSubIds.has(sc.id);
        const b = btn("class-pin" + (isSelected ? " on" : ""), sc.short, () => chooseSubclass(sc.id));
        b.style.order = String(isSameBookSubclass(sc, activeClsMeta) ? 0 : grpOrder.indexOf(sc.group) + 1);
        b.dataset.g = sc.group;
        b.dataset.key = sc.id;
        b.setAttribute("aria-pressed", String(isSelected));
        const legacySubKey = `subclasses|${activeClsMeta.h}|sub_${encodeURIComponent(sc.short.toLowerCase())}_${sc.s.toLowerCase()}`;
        const rTag = ctx.reviewTag?.(sc.id, legacySubKey);
        if (rTag) b.prepend(rTag);
        b.title = [sc.name, sc.tagline].filter(Boolean).join("\n");
        b.append(el("span", "class-pin-source", `(${sc.abv})`));
        if (sc.from2014) b.append(el("span", "nt-tag nt-tag--14 bk-sc-edition", "2014"));
        pins.append(b);
      }

      // 站长榜 strip
      stripEl?.remove();
      stripEl = null;
      const tNames = ctx.tierNames?.() || [];
      const topByTier = [[], [], []];
      for (const sc of inScopeSubs) {
        const legacySubKey = `subclasses|${activeClsMeta.h}|sub_${encodeURIComponent(sc.short.toLowerCase())}_${sc.s.toLowerCase()}`;
        const t = ctx.reviewTierOf?.(sc.id, legacySubKey);
        if (t != null && t < 3) topByTier[t].push(sc.short);
      }
      if (topByTier.some(arr => arr.length)) {
        stripEl = el("div", "zp-strip");
        stripEl.append(el("span", "zp-strip__t", "站长榜"));
        topByTier.forEach((arr, t) => {
          if (!arr.length) return;
          const g = el("span", "zp-strip__g");
          const tg = renderTierTag(t, tNames);
          if (tg) g.append(tg);
          g.append(arr.slice(0, 4).join("、"));
          if (arr.length > 4) g.append(el("small", "", `等 ${arr.length} 个`));
          stripEl.append(g);
        });
        const more = el("a", "zp-strip__more", "看完整榜单 ›");
        more.href = `board.html#${encodeURIComponent("sub:" + (activeClsMeta.zh || activeClsMeta.en))}`;
        stripEl.append(more);
        subSec.append(stripEl);
      }

      compareBtn.hidden = !selectedSubIds.size;
      compareBtn.textContent = Lc(`对比（${selectedSubIds.size}）`, `Compare (${selectedSubIds.size})`);
      compareBtn.setAttribute("aria-disabled", String(selectedSubIds.size < 2));
    }

    function paintSingleSubclassReview() {
      const singleSc = selectedSubIds.size === 1 ? subById.get([...selectedSubIds][0]) : null;
      if (!singleSc) {
        ctx.paintReview?.(null);
        return;
      }
      const legacySubKey = `subclasses|${activeClsMeta.h}|sub_${encodeURIComponent(singleSc.short.toLowerCase())}_${singleSc.s.toLowerCase()}`;
      ctx.paintReview?.({
        anchor: subSec,
        after: true,
        key: singleSc.id,
        legacyKey: legacySubKey,
        metadata: {
          kind: "subclasses",
          entityId: singleSc.id,
          classId: activeClsMeta.id,
          classSlug: activeClsMeta.slug,
          classSource: activeClsMeta.s,
          name: singleSc.name,
          source: singleSc.oursSrc || singleSc.s,
          class_name: activeClsMeta.zh || activeClsMeta.en,
        },
        noteScope: bodyHost,
        textRoots: () => [...bodyHost.querySelectorAll(`:scope > [data-sub="${CSS.escape(singleSc.id)}"]`)],
      });
    }

    function chooseSubclass(subId, {only = false} = {}) {
      if (ctx.canLeaveReview?.() === false) return;
      if (only) selectedSubIds.clear();
      if (subId) {
        if (selectedSubIds.has(subId)) selectedSubIds.delete(subId);
        else selectedSubIds.add(subId);
      }
      flushScrollMemos();
      history.pushState(
        {...history.state, classScroll: root.scrollTop, classAnchor: null},
        "",
        buildClassUrl(activeClsMeta.id, [...selectedSubIds])
      );
      if (only && subId) closeBrowse(true);
      else browseDialogInstance?.syncSelection();
      paintSubclassPins();
      paintTableAndBody(true);
    }

    function paintTableAndBody(withMotion = false) {
      const activeSubItems = [...selectedSubIds].map(id => subById.get(id)).filter(Boolean);
      paintZhVariantSwitcher(activeSubItems);
      const {table, levelFeatureCells} = buildGrowthTable(
        activeClsEntity,
        side.primary,
        activeClassFeatures,
        activeSubItems.map(s => ({...s, activeLang})),
        activeLang,
        jumpToFeature,
        zhVariant
      );
      table.classList.toggle("n4-has-sc", activeSubItems.length > 0);
      tableWrap.replaceChildren(table);

      // Inject subclass feature chips into growth table
      for (const sc of activeSubItems) {
        const sfs = sc.features || [];
        for (const sf of sfs) {
          const lv = sf.stats?.level || 3;
          const cell = levelFeatureCells.get(lv);
          if (!cell) continue;
          let box = cell.querySelector(".n4-scfs");
          if (!box) {
            box = el("span", "n4-scfs");
            cell.append(box);
          }
          const sfName = resolveTextSide(sf, activeLang, null, zhVariant).primary.name;
          const chip = btn("n4-scf", "", () => jumpToFeature(sf.id));
          chip.dataset.g = sc.group;
          if (activeSubItems.length > 1) chip.append(el("i", "n4-scf__of", sc.short));
          chip.append(el("span", "bk-sc-chip-name", sfName));
          box.append(chip);
        }
      }

      // Render interleaved Body Sections
      const beforeSnap = withMotion ? sectionSnapshot(bodyHost) : null;
      bodyHost.replaceChildren();
      outlineHost.replaceChildren();
      const headingMap = new Map();

      if (bodyToggles.fluff && side.primary.fluff?.entries?.length) {
        const fluffSec = el("section", "class-feature");
        fluffSec.append(renderAstBlocks(side.primary.fluff.entries, {lang: activeLang}));
        bodyHost.append(fluffSec);
      }

      for (let lv = 1; lv <= 20; lv++) {
        if (bodyToggles.features) {
          for (const cf of activeClassFeatures.filter(x => (x.stats?.level || 1) === lv)) {
            if (cf.stats?.isClassFeatureVariant && !bodyToggles.variant) continue;
            if (!sourceInScope(cf.meta.source, [cf.meta.source], "classes", ctx, sourcesMap) && cf.meta.source !== activeClsMeta.s) {
              continue;
            }
            const cfSide = resolveTextSide(cf, activeLang, null, zhVariant).primary;
            const sec = el("section", "class-feature");
            sec.dataset.level = String(lv);
            sec.dataset.scrollId = cf.id;
            const wrap = el("div", "ve-rd__b");
            const h2 = el("h2", "ve-rd__h ve-rd__h--1");
            h2.append(
              el("span", "entry-title-inner", `${Lc(`等级 ${lv}：`, `Level ${lv}: `)}${cfSide.name}`),
              el("span", "ve-rd__title-link", ` ${sourcesMap[cf.meta.source]?.abv || cf.meta.source}`)
            );
            wrap.append(h2, renderAstBlocks(cfSide.entries, {lang: activeLang}, 1));
            sec.append(wrap);
            bodyHost.append(sec);

            const outBtn = btn("class-outline-link", cfSide.name, () => jumpToFeature(cf.id));
            outlineHost.append(outBtn);
            headingMap.set(h2, outBtn);
          }
        }

        // Subclass features at level `lv`
        for (const sc of activeSubItems) {
          const sfs = (sc.features || []).filter(x => (x.stats?.level || 3) === lv);
          // Check if `sc.entity.alternatives` has `diverging-subclass-feature` adaptations (e.g. `OotDLPG`, `tgs1`)
          const altFeats = (sc.entity.alternatives || []).filter(
            a => a.kind === "subclass-feature" && (a.stats?.level || 3) === lv
          );
          for (const sf of sfs) {
            const matchingAlt = altFeats.find(
              a => oursInScope(ctx, sourcesMap, a.meta?.oursSource || a.meta?.source) && a.stats?.level === sf.stats?.level
            );
            const activeSf = matchingAlt || sf;
            const sfSide = resolveTextSide(activeSf, activeLang, null, zhVariant).primary;
            const featCls =
              sc.group === "ours" || sc.group === "3p"
                ? "cls__feature-brew-subclass"
                : sourcesMap[sc.s]?.ua
                ? "cls__feature-ua-subclass"
                : "cls__feature-subclass";
            const sec = el("section", `class-feature ${featCls}`);
            sec.dataset.level = String(lv);
            sec.dataset.scrollId = sf.id;
            sec.dataset.sub = sc.id;
            const wrap = el("div", "ve-rd__b");
            const h2 = el("h2", "ve-rd__h ve-rd__h--1");
            const prefix = activeSubItems.length > 1 ? `${sc.short} · ` : "";
            h2.append(
              el("span", "entry-title-inner", `${prefix}${Lc(`等级 ${lv}：`, `Level ${lv}: `)}${sfSide.name}`),
              el("span", "ve-rd__title-link", ` ${sc.abv}`)
            );
            wrap.append(h2, renderAstBlocks(sfSide.entries, {lang: activeLang}, 1));
            sec.append(wrap);
            bodyHost.append(sec);

            const outBtn = btn("class-outline-link", `${prefix}${sfSide.name}`, () => jumpToFeature(sf.id));
            outlineHost.append(outBtn);
            headingMap.set(h2, outBtn);
          }
        }
      }

      for (const die of bodyHost.querySelectorAll("[data-roll]")) {
        die.tabIndex = 0;
        die.setAttribute("role", "button");
      }

      animateSections(bodyHost, beforeSnap);
      outlineObserver?.disconnect();
      outlineObserver = new IntersectionObserver(
        entries => {
          for (const e of entries) {
            if (e.isIntersecting) {
              outlineHost.querySelector(".current")?.classList.remove("current");
              headingMap.get(e.target)?.classList.add("current");
            }
          }
        },
        {root, rootMargin: "0px 0px -65%"}
      );
      for (const h of headingMap.keys()) outlineObserver.observe(h);

      paintSingleSubclassReview();
    }

    function openModalView(viewName) {
      const isComp = viewName === "isviewactivesccomp";
      const content = el("div", isComp ? "class-comparison-scroll" : "class-original-text");
      if (isComp) {
        closeBrowse();
        const activeSubItems = [...selectedSubIds].map(id => subById.get(id)).filter(Boolean);
        content.append(buildComparisonTable(activeSubItems, activeLang));
      } else {
        content.append(props.cloneNode(true));
        for (const sec of bodyHost.querySelectorAll(".class-feature")) {
          content.append(sec.cloneNode(true));
        }
      }
      const {dialog: modal, head: mHead} = openModalDialog({
        title: isComp ? Lc("子职对比", "Subclass Comparison") : side.primary.name,
        cls: "class-reading-dialog" + (isComp ? " class-compare-dialog" : ""),
        closeLabel: Lc("关闭", "Close"),
        body: content,
      });
      mHead?.classList.add("class-modal-head");
      signal.addEventListener("abort", () => modal.remove(), {once: true});
    }

    ctx.onReviewTiers?.(paintSubclassPins);
    paintSubclassPins();
    paintTableAndBody(false);

    if (preserveScroll) root.scrollTop = savedScroll;
    else if (parsedHash.feat) jumpToFeature(parsedHash.feat);
    else if (history.state?.classScroll) restoreClassScroll(root, history.state);

    if (!preserveScroll && parsedHash.view) {
      openModalView(parsedHash.view);
    }
  }

  // Bind `E` keyboard shortcut for bilingual class flip
  document.addEventListener(
    "keydown",
    ev => {
      if (ev.key.toLowerCase() !== "e" || ev.ctrlKey || ev.metaKey || ev.altKey) return;
      if (ev.target instanceof Element && ev.target.matches("input,textarea,select,[contenteditable]")) return;
      if (document.querySelector("dialog[open]")) return;
      const btnEl = doc.querySelector(".english-original-button");
      if (btnEl) {
        ev.preventDefault();
        btnEl.click();
      }
    },
    {signal}
  );

  document.addEventListener(
    "click",
    ev => {
      if (browseDialogInstance && !(ev.target instanceof Element && ev.target.closest(".n4-pop, .n4-browse"))) {
        exitLayer(browseDialogInstance.panel);
        browseDialogInstance = null;
        doc.querySelector(".n4-browse")?.classList.remove("on");
      }
    },
    {signal}
  );

  signal.addEventListener("abort", () => outlineObserver?.disconnect(), {once: true});
  const unsubZhAlts = uniStore.subscribe(["zhAltsOn"], () => {
    if (!showZhAlts()) zhVariant = null;
    renderClassDocument(true);
  });
  signal.addEventListener("abort", unsubZhAlts, {once: true});
  root.addEventListener(
    "scroll",
    scrollMemo(() => {
      if (!signal.aborted) {
        history.replaceState({...history.state, classScroll: root.scrollTop, ...scrollAnchor(root)}, "");
      }
    }),
    {signal, passive: true}
  );

  renderClassDocument(false);
  describeTrail("classes", activeClsMeta.zh || activeClsMeta.en, activeClsMeta.en || "");
  if (lastRenderedClassId && lastRenderedClassId !== activeClsMeta.id) {
    entryBlocks(doc.querySelector(".class-body"));
  }
  lastRenderedClassId = activeClsMeta.id;
}
