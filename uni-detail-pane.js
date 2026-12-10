// @ts-check
// Catalog Detail Pane Controller (`5etools-uni`)
// Owns detail card loading, tabs & adaptation switching, `E` bilingual flip,
// monster CR/level scaling popover, out-of-scope notice banner, and review mount.

import {loadShard, resolveTextSide, oursInScope} from "./data-client.js?v=9704384460ab";
import {
  renderEntityCard,
  renderSupplementCard,
  extractEntityImages,
  extractMonsterToken,
} from "./card-renderer.js?v=9704384460ab";
import {scaleMonsterEntity} from "./monster-scaler.js?v=9704384460ab";
import {activeBounds, slideSelection, enter, entryBlocks} from "./motion.js?v=9704384460ab";
import {describeTrail} from "./trail.js?v=9704384460ab";
import {byId} from "./uni-dom.js?v=9704384460ab";
import {iconSvg} from "./uni-icons.js?v=9704384460ab";
import {bindAnchoredPopover} from "./uni-select.js?v=9704384460ab";
import {createSegmented, renderLangBadge} from "./uni-ui.js?v=9704384460ab";
import {REVIEW_KINDS, pageTitle} from "./uni-routes.js?v=9704384460ab";
import {allowedRowIndices} from "./uni-catalog-list.js?v=9704384460ab";

/** @typedef {import("../types/uni.js").UniLang} UniLang */
/** @typedef {import("../types/uni.js").EntityRef} EntityRef */
/** @typedef {import("../types/uni.js").EntityRecord} EntityRecord */
/** @typedef {import("../types/uni.js").ScaleSettings} ScaleSettings */
/** @typedef {import("../types/uni.js").PaintedDetailInfo} PaintedDetailInfo */
/** @typedef {import("../types/uni.js").OpenCardOptions} OpenCardOptions */
/** @typedef {import("../types/uni.js").DetailPaneDeps} DetailPaneDeps */

const EN_GLYPH_SVG = iconSvg("bilingual", {size: 13});

/**
 * @param {ParentNode} root
 * @param {boolean} on
 */
function showProficiencyDice(root, on) {
  for (const el of /** @type {NodeListOf<HTMLElement>} */ (root.querySelectorAll("[data-prof-roll]"))) {
    if (!el.hasAttribute("data-bonus-roll")) el.dataset.bonusRoll = el.dataset.roll || "";
    for (const ch of /** @type {NodeListOf<HTMLElement>} */ (
      el.querySelectorAll(".ve-rd__roller--roll-prof-bonus,.ve-rd__dc--rollable-text")
    )) {
      ch.hidden = on;
    }
    for (const ch of /** @type {NodeListOf<HTMLElement>} */ (
      el.querySelectorAll(".ve-rd__roller--roll-prof-dice,.ve-rd__dc--rollable-dice")
    )) {
      ch.hidden = !on;
    }
    el.dataset.roll = on ? el.dataset.profRoll : el.dataset.bonusRoll;
  }
}

export class DetailPaneController {
  /** @param {DetailPaneDeps} deps */
  constructor(deps) {
    /** @type {DetailPaneDeps} */
    this.deps = deps;
    /** @type {string | null} */
    this.selectedId = null;
    /** @type {EntityRecord | null} */
    this.currentEntity = null;
    /** @type {EntityRef | null} */
    this.currentRef = null;
    /** @type {string} */
    this.currentTab = "stats";
    /** @type {UniLang | null} */
    this.cardLangOverride = null;
    /** @type {string | null} */
    this.altSelection = null;
    /** @type {string | null} */
    this.zhVariant = null;
    /** @type {ScaleSettings} */
    this.scaleSettings = {};
    /** @type {boolean} */
    this.selectionPinned = false;
    /** @type {PaintedDetailInfo | null} */
    this.paintedDetail = null;
    /** @type {number} */
    this.renderTicket = 0;
    /** @type {number} */
    this.presentationJob = 0;
    /** @type {AbortController | null} */
    this.cardKeyController = null;
    /** @type {(() => void) | null} */
    this.monsterPopoverCleanup = null;
  }

  /** @returns {HTMLElement | null} */
  get detailEl() {
    return byId("detail");
  }

  reset() {
    this.cardKeyController?.abort();
    this.cardKeyController = null;
    this.monsterPopoverCleanup?.();
    this.monsterPopoverCleanup = null;
    ++this.renderTicket;
    ++this.presentationJob;
    this.selectedId = null;
    this.currentEntity = null;
    this.currentRef = null;
    this.currentTab = "stats";
    this.cardLangOverride = null;
    this.altSelection = null;
    this.zhVariant = null;
    this.scaleSettings = {};
    this.selectionPinned = false;
    this.paintedDetail = null;
    byId("monster-tools")?.replaceChildren();
    byId("detail-tabs")?.replaceChildren();
    const d = this.detailEl;
    if (d) {
      d.replaceChildren();
      delete d.dataset.id;
      delete d.dataset.hash;
    }
    const outside = byId("list-outside");
    if (outside) outside.hidden = true;
  }

  /**
   * @param {URL} url
   * @param {{tab?: string, scale?: ScaleSettings} | null | undefined} historyState
   */
  hydrateFromUrl(url, historyState) {
    this.currentTab = historyState?.tab || url.searchParams.get("tab") || "stats";
    this.scaleSettings =
      historyState?.scale ||
      Object.fromEntries(
        ["cr", "spell", "classLevel", "prof"]
          .filter(k => url.searchParams.has(k))
          .map(k => [k, url.searchParams.get(k) || ""])
      );
  }

  prepareNavigate() {
    this.selectionPinned = true;
    this.currentTab = "stats";
    this.scaleSettings = {};
    this.cardLangOverride = null;
  }

  resetCardLang() {
    this.cardLangOverride = null;
  }

  /**
   * @param {string} tab
   * @param {ScaleSettings | null | undefined} scale
   * @returns {URL}
   */
  detailTabScaleUrl(tab, scale) {
    const u = new URL(location.href);
    for (const k of ["tab", "cr", "spell", "classLevel", "prof"]) u.searchParams.delete(k);
    if (tab !== "stats") u.searchParams.set("tab", tab);
    for (const [k, v] of Object.entries(scale || {})) {
      if (v != null && v !== false) u.searchParams.set(k, String(v));
    }
    return u;
  }

  /** @param {string} tab */
  switchTab(tab) {
    if (tab === this.currentTab) return;
    if (this.deps.canLeaveReview() === false) return;
    this.deps.saveScrollPosition();
    history.pushState({...history.state, tab, detailTop: 0}, "", this.detailTabScaleUrl(tab, this.scaleSettings));
    this.currentTab = tab;
    if (this.detailEl?.parentElement) this.detailEl.parentElement.scrollTop = 0;
    this.paintPresentation().catch(err => this.deps.onError(err));
  }

  /**
   * @param {EntityRecord} baseEntity
   * @returns {{entity: EntityRecord, directAlts: EntityRecord[], subspeciesAlts: EntityRecord[]}}
   */
  resolveActiveAdaptation(baseEntity) {
    const alts = baseEntity?.alternatives || [];
    const directAlts = alts.filter(a => a.kind !== "subspecies");
    if (!directAlts.length) {
      return {entity: baseEntity, directAlts: [], subspeciesAlts: alts.filter(a => a.kind === "subspecies")};
    }

    const ctx = this.deps.getScopeContext();
    const manifest = this.deps.getManifest();
    const defaultOurs = directAlts.find(a => oursInScope(ctx, manifest?.sources, a.meta?.oursSource || a.meta?.source));
    let chosen = baseEntity;
    if (this.altSelection === "base") {
      chosen = baseEntity;
    } else if (this.altSelection) {
      chosen = directAlts.find(a => a.id === this.altSelection) || baseEntity;
    } else if (defaultOurs) {
      chosen = defaultOurs;
    }
    return {
      entity: chosen,
      directAlts,
      subspeciesAlts: alts.filter(a => a.kind === "subspecies"),
    };
  }

  /**
   * @param {HTMLElement} detailNode
   * @param {EntityRecord} entity
   * @param {ScaleSettings} settings
   * @param {(key: string, val: string | boolean) => void} applyScale
   */
  mountMonsterControls(detailNode, entity, settings, applyScale) {
    this.monsterPopoverCleanup?.();
    this.monsterPopoverCleanup = null;
    const bar = byId("monster-tools");
    if (!bar) return;
    bar.replaceChildren();
    const st = entity?.stats || {};
    const hasNumericCr = st.cr?.cr && st.cr.cr !== "Unknown";
    const summonSpellLvl = st.summonedBySpellLevel;
    const summonClass = st.summonedByClass;
    if (!hasNumericCr && summonSpellLvl == null && !summonClass) return;

    const kv = detailNode.querySelector(".bk-mon-kv");
    if (!kv) return;
    const crRow =
      [...kv.querySelectorAll("strong,b")].find(e => /^(CR|挑战等级)$/i.test((e.textContent || "").trim()))?.parentElement || kv;

    const lang = this.deps.getLang();
    const opener = document.createElement("button");
    opener.className = "scale-button";
    opener.type = "button";
    opener.title = "调整挑战等级、召唤等级与熟练骰";
    opener.setAttribute("aria-label", opener.title);
    opener.setAttribute("aria-controls", bar.id);
    opener.setAttribute("aria-haspopup", "true");
    opener.setAttribute("aria-pressed", String(Object.values(settings).some(Boolean)));
    opener.innerHTML = iconSvg("scale", {size: 13});
    crRow.append(opener);

    this.monsterPopoverCleanup = bindAnchoredPopover(opener, bar, {align: "start", minWidth: 160, gap: 4});

    /**
     * @param {string} lbl
     * @param {string} key
     * @param {string[]} vals
     */
    const mkSelect = (lbl, key, vals) => {
      const l = document.createElement("label");
      const s = document.createElement("select");
      s.dataset.scale = key;
      s.setAttribute("aria-label", lbl);
      s.add(new Option(lang === "en" ? "Default" : "原始", ""));
      for (const v of vals) s.add(new Option(v, v));
      s.value = String(settings[key] ?? "");
      s.onchange = () => {
        bar.hidePopover();
        applyScale(key, s.value);
      };
      l.append(lbl + " ", s);
      bar.append(l);
    };

    if (hasNumericCr) {
      mkSelect(lang === "en" ? "Scale CR" : "调整 CR", "cr", [
        "0",
        "1/8",
        "1/4",
        "1/2",
        ...Array.from({length: 30}, (_, i) => String(i + 1)),
      ]);
    }
    if (summonSpellLvl != null) {
      const minLv = Number(summonSpellLvl) || 1;
      mkSelect(
        lang === "en" ? "Spell Level" : "召唤环阶",
        "spell",
        Array.from({length: 10 - minLv}, (_, i) => String(minLv + i))
      );
    }
    if (summonClass) {
      mkSelect(
        lang === "en" ? "Class Level" : "职业等级",
        "classLevel",
        Array.from({length: 20}, (_, i) => String(i + 1))
      );
    }
    const profBtn = document.createElement("button");
    profBtn.type = "button";
    profBtn.className = "chip";
    profBtn.dataset.profToggle = "";
    profBtn.setAttribute("aria-pressed", String(!!settings.prof));
    profBtn.textContent = settings.prof
      ? lang === "en"
        ? "Proficiency Dice"
        : "熟练骰"
      : lang === "en"
      ? "Proficiency Bonus"
      : "熟练加值";
    profBtn.onclick = () => {
      bar.hidePopover();
      applyScale("prof", !settings.prof);
    };
    bar.append(profBtn);
  }

  async paintPresentation() {
    this.cardKeyController?.abort();
    this.cardKeyController = null;
    const job = ++this.presentationJob;
    const currentEntity = this.currentEntity;
    const currentRef = this.currentRef;
    if (!currentEntity || !currentRef) return;

    const kind = this.deps.getKind();
    const manifest = this.deps.getManifest();
    const list = this.deps.getList();
    const toolbar = byId("detail-tools");
    const tabsHost = byId("detail-tabs");
    const detail = this.detailEl;
    if (!toolbar || !tabsHost || !detail) return;
    const lang = this.deps.getLang();
    /**
     * @param {string} zh
     * @param {string} en
     */
    const L = (zh, en) => (lang === "en" ? en : zh);

    for (const ch of [...toolbar.children]) {
      if (ch !== tabsHost) ch.remove();
    }

    const {entity: activeEntity, directAlts, subspeciesAlts} = this.resolveActiveAdaptation(currentEntity);
    let displayEntity = activeEntity;
    /** @type {Record<string, unknown>} */
    let scaleRenderHooks = {};
    if (
      kind === "bestiary" &&
      this.currentTab === "stats" &&
      ["cr", "spell", "classLevel"].some(k => this.scaleSettings[k] != null)
    ) {
      const scaledRes = scaleMonsterEntity(activeEntity, this.scaleSettings);
      displayEntity = /** @type {EntityRecord} */ (scaledRes.entity);
      scaleRenderHooks = scaledRes.renderHooks || {};
    }
    if (job !== this.presentationJob) return;

    const tracked = this.paintedDetail?.page === kind && this.paintedDetail.id === currentRef.id;
    const tabChanged = Boolean(tracked && this.paintedDetail && this.paintedDetail.tab !== this.currentTab);
    const changedEntry = Boolean(!tracked && (this.paintedDetail || this.deps.getPaintedPage()));
    const prevTabBounds = tabChanged ? activeBounds(tabsHost, ".view-seg button[aria-pressed=true]") : null;

    const hasFluff = !!(displayEntity.text?.zh?.fluff?.entries?.length || displayEntity.text?.en?.fluff?.entries?.length);
    const images = extractEntityImages(displayEntity);
    const token = kind === "bestiary" ? extractMonsterToken(displayEntity) : null;

    /** @type {Array<[string, string]>} */
    const availableTabs = [
      [
        "stats",
        kind === "bestiary"
          ? L("数据卡", "Statblock")
          : ["backgrounds", "races", "feats"].includes(kind)
          ? L("特质", "Traits")
          : pageTitle(kind, lang),
      ],
    ];
    if (hasFluff) availableTabs.push(["info", kind === "items" ? L("信息", "Info") : L("简介", "Lore")]);
    if (images.length || token) availableTabs.push(["images", L("图片", "Images")]);
    if (!availableTabs.some(([k]) => k === this.currentTab)) this.currentTab = "stats";

    tabsHost.replaceChildren();
    if (kind === "optionalfeatures") {
      const row = list.getRowById(currentRef.id);
      if (row?.g) {
        const badge = document.createElement("span");
        badge.className = "feature-badge";
        badge.textContent = lang === "en" ? row.gEn || row.g : row.g;
        tabsHost.append(badge);
      }
    }
    if (availableTabs.length > 1) {
      const {root: seg} = createSegmented({
        cls: "view-seg",
        valueAttr: "detailTab",
        ariaLabel: L("详情视图", "Detail View"),
        value: this.currentTab,
        options: availableTabs.map(([k, lbl]) => ({value: k, label: lbl})),
        onClickOption: k => {
          this.switchTab(k);
          return false;
        },
      });
      tabsHost.append(seg);
    }

    if (directAlts.length) {
      const altOptions = [
        ...directAlts.map(alt => {
          const srcLbl = alt.meta?.oursSource || alt.meta?.source || "Ours";
          return {value: alt.id, label: `${L("改编", "Adapted")} (${srcLbl})`};
        }),
        {value: "base", label: L("原版/社区", "Community")},
      ];
      const currentAltKey = activeEntity === currentEntity ? "base" : activeEntity.id;
      const {root: altSeg} = createSegmented({
        cls: "view-seg",
        valueAttr: "alt",
        ariaLabel: L("条目版本", "Entry Adaptation"),
        value: currentAltKey,
        options: altOptions,
        onChange: key => {
          this.altSelection = key;
          this.zhVariant = null;
          this.paintPresentation().catch(err => this.deps.onError(err));
        },
      });
      tabsHost.append(altSeg);
    }

    const allowZhAlts = this.deps.showZhAlts ? this.deps.showZhAlts() : true;
    if (!allowZhAlts && this.zhVariant) this.zhVariant = null;
    const effectiveZhVariant = allowZhAlts ? this.zhVariant : null;
    const activeSidePreview = resolveTextSide(displayEntity, lang, this.cardLangOverride, effectiveZhVariant);
    const zhAlts = displayEntity?.text?.zhAlts || [];
    if (allowZhAlts && zhAlts.length && activeSidePreview.lang === "zh") {
      const zhPrimary = displayEntity.text?.zh;
      const primaryKey = zhPrimary?.rawSource || "default";
      const zhOptions = [
        {
          value: primaryKey,
          label: zhPrimary?.translator || zhPrimary?.rawSource || L("首选译本", "Primary"),
        },
        ...zhAlts.map((alt, idx) => ({
          value: alt.rawSource || String(idx + 1),
          label: alt.translator || alt.rawSource || L(`译本 ${idx + 2}`, `Translation ${idx + 2}`),
        })),
      ];
      const currentZhKey =
        this.zhVariant && zhOptions.some(o => o.value === this.zhVariant) ? this.zhVariant : primaryKey;
      const {root: zhSeg} = createSegmented({
        cls: "view-seg uni-zh-seg",
        valueAttr: "uniZh",
        ariaLabel: L("中文译本", "Chinese Translation"),
        value: currentZhKey,
        options: zhOptions,
        onChange: key => {
          this.zhVariant = key === primaryKey ? null : key;
          this.paintPresentation().catch(err => this.deps.onError(err));
        },
      });
      tabsHost.append(zhSeg);
    }

    if (kind === "bestiary") {
      const launch = document.createElement("button");
      launch.type = "button";
      launch.className = "enc-launch";
      launch.textContent = L("遭遇构筑器", "Encounter Builder");
      launch.onclick = () => this.deps.toggleEncounter(true);
      const add = document.createElement("button");
      add.type = "button";
      add.textContent = L("＋ 加入遭遇", "+ Add");
      add.onclick = () => {
        const scaledParts = [this.scaleSettings.cr, this.scaleSettings.spell, this.scaleSettings.classLevel];
        const customId = scaledParts.some(v => v != null)
          ? `${displayEntity.id}__${scaledParts.map(v => v ?? "").join("__")}`
          : null;
        this.deps.toggleEncounter(true, {h: currentRef.id, customHashId: customId});
      };
      tabsHost.append(launch, add);
    }

    detail.replaceChildren();
    const renderOpts = {
      manifest,
      preferredLang: lang,
      overrideLang: this.cardLangOverride,
      zhVariant: effectiveZhVariant,
      scopeState: this.deps.getScopeContext(),
      container: toolbar,
      openImages: () => this.switchTab("images"),
      renderHooks: scaleRenderHooks,
    };

    const rendered =
      this.currentTab === "info" || this.currentTab === "images"
        ? renderSupplementCard(displayEntity, kind, this.currentTab, renderOpts)
        : renderEntityCard(displayEntity, kind, renderOpts);
    detail.append(rendered.table);

    if (subspeciesAlts.length && this.currentTab === "stats") {
      const bar = document.createElement("div");
      bar.className = "uni-alt-bar";
      const lbl = document.createElement("strong");
      lbl.textContent = L("收录亚种改编：", "Adapted Subspecies: ");
      bar.append(lbl);
      for (const sub of subspeciesAlts) {
        const nm = resolveTextSide(sub, lang, /** @type {any} */ (this.cardLangOverride)).primary.name;
        const a = document.createElement("a");
        a.className = "chip";
        a.href = this.deps.buildStateUrl(sub.id).href;
        a.dataset.id = sub.id;
        a.textContent = `${nm} (${sub.meta?.oursSource || sub.meta?.source})`;
        bar.append(a);
      }
      detail.prepend(bar);
    }

    const {side} = rendered;
    if (side.bilingual) {
      const flipped = side.lang !== lang;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "english-original-button";
      btn.setAttribute("aria-pressed", String(flipped));
      btn.title = "快捷键 E：原地切换英文原文 / 中文";
      btn.innerHTML = EN_GLYPH_SVG;
      const sp = document.createElement("span");
      sp.textContent =
        lang === "zh" ? (side.lang === "en" ? "回中文" : "原文") : side.lang === "zh" ? "Original" : "中文";
      btn.append(sp);
      btn.onclick = () => {
        this.cardLangOverride = side.lang === "en" ? "zh" : "en";
        this.paintPresentation().catch(err => this.deps.onError(err));
      };
      const sep = document.createElement("span");
      sep.className = "english-tool-sep";
      sep.setAttribute("aria-hidden", "true");
      const actions = toolbar.querySelector(".card-actions");
      if (actions) actions.before(btn, sep);
      else toolbar.append(btn);

      this.cardKeyController = new AbortController();
      document.addEventListener(
        "keydown",
        ev => {
          if (ev.key.toLowerCase() !== "e" || ev.ctrlKey || ev.metaKey || ev.altKey) return;
          if (ev.target instanceof Element && ev.target.matches("input,textarea,select,[contenteditable]")) return;
          if (document.querySelector("dialog[open]")) return;
          ev.preventDefault();
          btn.click();
        },
        {signal: this.cardKeyController.signal}
      );
    } else if (side.singleOnly) {
      const badge = renderLangBadge(side.singleOnly, {lang, fullText: true});
      if (badge) {
        const actions = toolbar.querySelector(".card-actions");
        if (actions) actions.before(badge);
        else toolbar.append(badge);
      }
    }

    if (kind === "bestiary" && this.currentTab === "stats") {
      showProficiencyDice(detail, !!this.scaleSettings.prof);
      this.mountMonsterControls(detail, activeEntity, this.scaleSettings, (key, val) => {
        const next = {...this.scaleSettings};
        if (["cr", "spell", "classLevel"].includes(key)) {
          delete next.cr;
          delete next.spell;
          delete next.classLevel;
        }
        if (val === "" || val === false) delete next[key];
        else next[key] = val;
        this.scaleSettings = next;
        this.deps.saveScrollPosition();
        history.pushState({...history.state, scale: next}, "", this.detailTabScaleUrl(this.currentTab, next));
        this.paintPresentation().catch(err => this.deps.onError(err));
      });
    }

    const row = list.getRowById(currentRef.id);
    if (REVIEW_KINDS.has(kind) && this.currentTab === "stats") {
      this.deps.paintReview({
        anchor: detail,
        key: currentRef.id,
        legacyKey: row?.h ? `${kind}|${row.h}` : null,
        metadata: {
          kind,
          entityId: currentRef.id,
          name: row?.zh || row?.en || side.primary.name || "",
          source: row?.s || displayEntity.meta?.source || "",
        },
      });
    } else if (REVIEW_KINDS.has(kind)) {
      this.deps.paintReview(null);
    }

    for (const die of /** @type {NodeListOf<HTMLElement>} */ (detail.querySelectorAll("[data-roll]"))) {
      die.tabIndex = 0;
      die.setAttribute("role", "button");
    }

    detail.dataset.id = currentRef.id;
    detail.dataset.hash = row?.h || currentRef.id;
    describeTrail(kind, side.primary.name || pageTitle(kind, lang), side.secondary?.name || "");

    if (changedEntry && this.deps.getPaintedPage() === kind && this.paintedDetail) {
      enter(detail, {y: 6, ms: 220, from: 0.3});
      entryBlocks(detail);
    }
    if (tabChanged) enter(detail, {y: 8, ms: 280});
    slideSelection(
      tabsHost.querySelector(".view-seg"),
      prevTabBounds,
      tabsHost.querySelector(".view-seg button[aria-pressed=true]")
    );
    this.paintedDetail = {page: kind, id: currentRef.id, tab: this.currentTab};
  }

  /**
   * @param {EntityRef} ref
   * @param {EntityRecord | null} entity
   */
  markOutsideRange(ref, entity) {
    const note = byId("list-outside");
    if (!note) return;
    const list = this.deps.getList();
    const kind = this.deps.getKind();
    const manifest = this.deps.getManifest();
    const idx = list.ids.get(ref.id);
    note.hidden = idx != null && list.positions.has(idx);
    if (note.hidden) return;
    const lang = this.deps.getLang();
    const row = idx != null ? list.catalog?.rows[idx] : null;
    const inScope =
      idx != null && allowedRowIndices(list.catalog, kind, this.deps.getScopeContext(), manifest?.sources).includes(idx);
    const name =
      (lang === "en" ? row?.en || row?.zh : row?.zh || row?.en) ||
      (entity ? resolveTextSide(entity, lang).primary.name : "") ||
      ref.id;
    note.dataset.outsideRange = inScope ? "filter" : "scope";
    if (lang === "en") {
      note.textContent = `"${name}" is outside the current ${inScope ? "filter results" : "source/edition scope"}.`;
    } else {
      note.textContent = `正在看的『${name}』不在${inScope ? "当前筛选结果里" : "当前资料范围内"}`;
    }
    if (inScope && !row?.hidden) {
      const clear = document.createElement("button");
      clear.type = "button";
      clear.textContent = lang === "en" ? "Clear filters" : "清除筛选";
      clear.onclick = () => this.deps.onClearFilters();
      note.append(" ", clear);
    } else if (lang === "zh") {
      note.append(inScope ? "。可在「筛选」中调整显示条件。" : "。请在顶栏切换资料范围或版本。");
    }
  }

  /**
   * @param {string} targetKey
   * @param {OpenCardOptions} [options]
   */
  async openCard(targetKey, {reveal = false, scroll = 0, keepPresentation = false} = {}) {
    const job = ++this.renderTicket;
    const list = this.deps.getList();
    const kind = this.deps.getKind();
    const lang = this.deps.getLang();
    const firstRow = list.firstVisibleRow();
    const ref = targetKey
      ? await list.resolveCatalogRef(targetKey)
      : firstRow && list.catalog
      ? {id: firstRow.id, pack: list.catalog.packs[firstRow.p]}
      : null;
    if (job !== this.renderTicket) return;

    this.selectedId = ref?.id || null;
    const idx = reveal ? list.revealIfHidden(this.selectedId) : this.selectedId ? list.ids.get(this.selectedId) : null;
    list.syncSelectedRows();
    if (reveal && idx != null && list.positions.has(idx)) list.ensureRowVisible(idx);
    const outside = byId("list-outside");
    if (outside) outside.hidden = true;
    const detail = this.detailEl;

    if (!ref) {
      ++this.presentationJob;
      this.cardKeyController?.abort();
      this.cardKeyController = null;
      this.currentEntity = this.currentRef = null;
      byId("detail-tabs")?.replaceChildren();
      this.deps.paintReview(null);
      if (detail) {
        detail.textContent = targetKey
          ? `目录中没有找到该${pageTitle(kind, lang)}。`
          : `当前条件下没有符合的${pageTitle(kind, lang)}。`;
      }
      return;
    }

    if (this.currentRef?.id === ref.id && detail?.dataset.id === ref.id) {
      if (!keepPresentation) await this.paintPresentation();
      this.markOutsideRange(ref, this.currentEntity);
      return;
    }

    if (!scroll && detail?.parentElement) detail.parentElement.scrollTop = 0;
    this.cardLangOverride = null;
    this.altSelection = null;
    this.zhVariant = null;
    if (detail) detail.textContent = `正在读取${pageTitle(kind, lang)}…`;

    try {
      const pack = await loadShard(ref.pack);
      if (job !== this.renderTicket) return;
      const entity = pack?.[ref.id];
      if (!entity) throw new Error("此条目的详情缺失");
      this.currentRef = ref;
      this.currentEntity = entity;
      await this.paintPresentation();
      this.markOutsideRange(ref, entity);
      if (scroll && detail?.parentElement) detail.parentElement.scrollTop = scroll;
    } catch (err) {
      if (job !== this.renderTicket) return;
      if (detail) detail.textContent = err instanceof Error ? err.message : String(err);
    }
  }
}
