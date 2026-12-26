// @ts-check
// Catalog Detail Pane Controller (`5etools-uni`)
// Owns detail card loading, tabs & adaptation switching, `E` bilingual flip,
// monster CR/level scaling popover, out-of-scope notice banner, and review mount.

import {loadShard, resolveTextSide, oursInScope} from "./data-client.js?v=b2006b253e6b";
import {copyHeadingLink, scrollAndFlashTarget} from "./ast-renderer.js?v=b2006b253e6b";
import {
  renderEntityCard,
  renderSupplementCard,
  extractEntityImages,
  extractMonsterToken,
} from "./card-renderer.js?v=b2006b253e6b";
import {hasEntityMechanics, mechanicsPanels, mountCardMechanics, unmountCardMechanics} from "./uni-mechanics-view.js?v=b2006b253e6b";
import {getMonsterScaleSpec, normalizeCrString, scaleMonsterEntity} from "./monster-scaler.js?v=b2006b253e6b";
import {formatEncounterCustomHashId, parseEncounterItemScale} from "./encounter-store.js?v=b2006b253e6b";
import {captureSelections, enter} from "./kit/motion.js?v=b2006b253e6b";
import {foldPanels} from "./kit/uni-controls.js?v=b2006b253e6b";
import {describeTrail} from "./trail.js?v=b2006b253e6b";
import {byId, captureScroll, closestEl} from "./kit/uni-dom.js?v=b2006b253e6b";
import {iconSvg} from "./kit/uni-icons.js?v=b2006b253e6b";
import {bindAnchoredPopover} from "./kit/uni-select.js?v=b2006b253e6b";
import {createSegmented, isTextEntryTarget} from "./kit/uni-ui.js?v=b2006b253e6b";
import {resolveSourceDisplay, setSourceAnchor, renderLangBadge} from "./uni-source.js?v=b2006b253e6b";
import {DETAIL_ROUTE_PARAM_KEYS, REVIEW_KINDS, formatCatalogRouteHash, pageTitle, parseDetailRouteParams} from "./uni-routes.js?v=b2006b253e6b";
import {allowedRowIndices} from "./uni-catalog-list.js?v=b2006b253e6b";

/** @typedef {import("../types/uni.js").UniLang} UniLang */
/** @typedef {import("../types/uni.js").EntityRef} EntityRef */
/** @typedef {import("../types/uni.js").EntityRecord} EntityRecord */
/** @typedef {import("../types/uni.js").ScaleSettings} ScaleSettings */
/** @typedef {import("../types/uni.js").MonsterScaleRenderHooks} MonsterScaleRenderHooks */
/** @typedef {import("../types/uni.js").PaintedDetailInfo} PaintedDetailInfo */
/** @typedef {import("../types/uni.js").OpenCardOptions} OpenCardOptions */
/** @typedef {import("../types/uni.js").DetailPaneDeps} DetailPaneDeps */
/** @typedef {import("../types/uni.js").SegmentedControl} SegmentedControl */

const EN_GLYPH_SVG = iconSvg("bilingual", {size: 13});

export const MOBILE_CATALOG_BP = 820;

/** @returns {boolean} */
export function isMobileCatalogViewport() {
  return typeof window !== "undefined" && window.innerWidth <= MOBILE_CATALOG_BP;
}

/**
 * Both `"stats"` (clean original text) and `"struct"` (in-place structured rules) render on the same entity card.
 * @param {string} tab
 * @returns {boolean}
 */
function isCardTab(tab) {
  return tab === "stats" || tab === "struct";
}

/**
 * @param {ParentNode} root
 * @param {boolean} on
 */
function showProficiencyDice(root, on) {
  for (const ch of /** @type {NodeListOf<HTMLElement>} */ (
    root.querySelectorAll(".ve-rd__roller--roll-prof-bonus,.ve-rd__dc--rollable-text")
  )) {
    ch.hidden = on;
  }
  for (const ch of /** @type {NodeListOf<HTMLElement>} */ (
    root.querySelectorAll(".ve-rd__roller--roll-prof-dice,.ve-rd__dc--rollable-dice")
  )) {
    ch.hidden = !on;
  }
  for (const el of /** @type {NodeListOf<HTMLElement>} */ (root.querySelectorAll("[data-prof-roll]"))) {
    if (!el.hasAttribute("data-bonus-roll")) el.dataset.bonusRoll = el.dataset.roll || "";
    const nextRoll = on ? el.dataset.profRoll : el.dataset.bonusRoll;
    if (nextRoll) el.dataset.roll = nextRoll;
    else delete el.dataset.roll;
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
    /** @type {HTMLTableElement | null} */
    this.renderedCardTable = null;
    /** @type {EntityRecord | null} */
    this.renderedBaseEntity = null;
    /** @type {{lang: UniLang, isPrimaryTrack: boolean, isScaledMonster: boolean} | null} */
    this.renderedMechCtx = null;
    /** @type {SegmentedControl | null} */
    this.tabSegControl = null;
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
    /** @type {IntersectionObserver | null} */
    this.embedObserver = null;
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
    this.embedObserver?.disconnect();
    this.embedObserver = null;
    ++this.renderTicket;
    ++this.presentationJob;
    this.selectedId = null;
    this.currentEntity = null;
    this.currentRef = null;
    this.currentTab = "stats";
    this.renderedCardTable = null;
    this.renderedBaseEntity = null;
    this.renderedMechCtx = null;
    this.tabSegControl = null;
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

  /** @returns {boolean} */
  mechanicsEnabled() {
    return this.deps.showMechanics ? Boolean(this.deps.showMechanics()) : false;
  }

  /** @returns {boolean} */
  mechanicsDefaultOpen() {
    return this.mechanicsEnabled() && Boolean(this.deps.getMechanicsDefault?.());
  }

  /**
   * @param {URL} url
   * @param {{tab?: string, struct?: boolean, scale?: ScaleSettings} | null | undefined} historyState
   */
  hydrateFromUrl(url, historyState) {
    const {tabIntent, structOverride, rawScale} = parseDetailRouteParams(url.searchParams);
    const mechEnabled = this.mechanicsEnabled();
    const defStruct = this.mechanicsDefaultOpen();
    if (tabIntent === "struct") {
      this.currentTab = mechEnabled ? "struct" : "stats";
    } else if (tabIntent === "stats" || tabIntent === "info" || tabIntent === "images") {
      this.currentTab = tabIntent === "stats" && structOverride === true && mechEnabled ? "struct" : tabIntent;
    } else if (structOverride === true) {
      this.currentTab = mechEnabled ? "struct" : "stats";
    } else if (structOverride === false) {
      this.currentTab = "stats";
    } else if (historyState?.tab) {
      const wantStruct =
        historyState.tab === "struct" ||
        historyState.tab === "mechanics" ||
        (historyState.tab === "stats" && historyState.struct === true);
      this.currentTab = wantStruct ? (mechEnabled ? "struct" : "stats") : historyState.tab;
    } else if (typeof historyState?.struct === "boolean") {
      this.currentTab = historyState.struct && mechEnabled ? "struct" : "stats";
    } else {
      this.currentTab = defStruct ? "struct" : "stats";
    }
    if (historyState?.scale) {
      this.scaleSettings = {...historyState.scale};
      if (this.scaleSettings.cr != null) {
        const rawCr = this.scaleSettings.cr;
        const normCr = typeof rawCr === "string" ? normalizeCrString(rawCr) : null;
        if (normCr) this.scaleSettings.cr = normCr;
        else delete this.scaleSettings.cr;
      }
    } else {
      /** @type {ScaleSettings} */
      const parsed = {};
      if (rawScale.cr) {
        const normCr = normalizeCrString(rawScale.cr);
        if (normCr) parsed.cr = normCr;
      }
      if (rawScale.spell) parsed.spell = rawScale.spell;
      if (rawScale.classLevel) parsed.classLevel = rawScale.classLevel;
      if (rawScale.prof) parsed.prof = true;
      this.scaleSettings = parsed;
    }
  }

  /** @returns {boolean} */
  isInMobileListPane() {
    return isMobileCatalogViewport() && !document.body.classList.contains("enc-open") && !document.body.classList.contains("hide-list");
  }

  /**
   * Initialize mobile catalog pane state from history on route load.
   * @param {{mobilePane?: string} | null | undefined} savedState
   * @param {boolean} hasHash
   * @returns {"list" | "detail"}
   */
  applyInitialMobilePane(savedState, hasHash) {
    const pane = savedState?.mobilePane === "list" || savedState?.mobilePane === "detail"
      ? savedState.mobilePane
      : hasHash ? "detail" : "list";
    this.syncMobilePane(pane);
    return pane;
  }

  /**
   * Synchronize single-pane mobile catalog (`list` vs `detail`) without affecting desktop split panes.
   * @param {"list" | "detail"} pane
   */
  syncMobilePane(pane) {
    if (!isMobileCatalogViewport() || document.body.classList.contains("enc-open")) return;
    const isDetail = pane === "detail";
    document.body.classList.toggle("hide-list", isDetail);
    document.body.dataset.mobileAutoHidden = isDetail ? "1" : "0";
    const showBtn = byId("show-list");
    if (showBtn) showBtn.hidden = !isDetail;
  }

  prepareNavigate() {
    this.selectionPinned = true;
    this.currentTab = this.mechanicsDefaultOpen() ? "struct" : "stats";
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
    for (const k of DETAIL_ROUTE_PARAM_KEYS) u.searchParams.delete(k);
    const mechEnabled = this.mechanicsEnabled();
    const defStruct = this.mechanicsDefaultOpen();
    if (tab === "struct") {
      if (mechEnabled && !defStruct) u.searchParams.set("tab", "struct");
    } else if (tab === "stats") {
      if (defStruct) u.searchParams.set("struct", "0");
    } else if (tab) {
      u.searchParams.set("tab", tab);
    }
    for (const [k, v] of Object.entries(scale || {})) {
      if (v != null && v !== false) u.searchParams.set(k, String(v));
    }
    return u;
  }

  /** @param {string} tab */
  switchTab(tab) {
    if (tab === "struct" && !this.mechanicsEnabled()) return;
    if (tab === this.currentTab) return;
    if (
      isCardTab(this.currentTab) &&
      isCardTab(tab) &&
      this.renderedCardTable &&
      this.renderedBaseEntity &&
      this.renderedMechCtx
    ) {
      this.deps.saveScrollPosition();
      const curTop = this.detailEl?.parentElement?.scrollTop || 0;
      history.pushState(
        {...history.state, tab, detailTop: curTop},
        "",
        this.detailTabScaleUrl(tab, this.scaleSettings)
      );
      this.currentTab = tab;
      this.tabSegControl?.setValue(tab, {animate: true});
      const table = this.renderedCardTable;
      if (tab === "struct") {
        if (!table.dataset.structureOpen) {
          mountCardMechanics(table, this.renderedBaseEntity, {
            manifest: this.deps.getManifest(),
            lang: this.renderedMechCtx.lang,
            isPrimaryTrack: this.renderedMechCtx.isPrimaryTrack,
            isScaledMonster: this.renderedMechCtx.isScaledMonster,
          });
        }
        foldPanels(mechanicsPanels(table), true);
      } else {
        foldPanels(mechanicsPanels(table), false, {onSettled: () => unmountCardMechanics(table)});
      }
      if (this.paintedDetail) this.paintedDetail.tab = tab;
      return;
    }
    if (this.deps.canLeaveReview() === false) return;
    this.deps.saveScrollPosition();
    history.pushState(
      {...history.state, tab, detailTop: 0},
      "",
      this.detailTabScaleUrl(tab, this.scaleSettings)
    );
    this.currentTab = tab;
    if (this.detailEl?.parentElement) this.detailEl.parentElement.scrollTop = 0;
    this.paintPresentation().catch(err => this.deps.onError(err));
  }

  /** @param {boolean} [force] */
  toggleStructure(force) {
    if (!this.currentEntity) return;
    const mechEnabled = this.mechanicsEnabled();
    const {entity: activeEntity} = this.resolveActiveAdaptation(this.currentEntity);
    const hasMech = mechEnabled && (hasEntityMechanics(activeEntity) || hasEntityMechanics(this.currentEntity));
    const wantStruct = typeof force === "boolean" ? force && mechEnabled : this.currentTab !== "struct";
    if (wantStruct && !hasMech) return;
    if (typeof force === "boolean" && !isCardTab(this.currentTab)) return;
    this.switchTab(wantStruct ? "struct" : "stats");
  }

  resetDisabledStructure() {
    if (this.mechanicsEnabled()) return;
    if (this.currentTab === "struct") this.currentTab = "stats";
    if (typeof location === "undefined" || typeof history === "undefined") return;
    const {hasStructParam} = parseDetailRouteParams(new URL(location.href).searchParams);
    if (hasStructParam || history.state?.tab === "struct" || history.state?.tab === "mechanics") {
      const nextTab = isCardTab(this.currentTab) ? "stats" : this.currentTab;
      const u = this.detailTabScaleUrl(nextTab, this.scaleSettings);
      history.replaceState({...history.state, tab: nextTab}, "", u);
    }
  }

  syncMechanicsSetting() {
    if (!this.currentEntity || !this.currentRef) return Promise.resolve();
    if (!this.mechanicsEnabled()) {
      this.resetDisabledStructure();
    } else if (this.mechanicsDefaultOpen() && this.currentTab === "stats") {
      const {entity: activeEntity} = this.resolveActiveAdaptation(this.currentEntity);
      if (hasEntityMechanics(activeEntity) || hasEntityMechanics(this.currentEntity)) {
        this.currentTab = "struct";
      }
    }
    return this.paintPresentation();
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
    this.embedObserver?.disconnect();
    this.embedObserver = null;
    const bar = byId("monster-tools");
    if (!bar) return;
    bar.replaceChildren();
    const spec = getMonsterScaleSpec(entity);
    if (!spec.canScale) return;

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

    if (spec.crOptions.length) {
      mkSelect(lang === "en" ? "Scale CR" : "调整 CR", "cr", spec.crOptions);
    }
    if (spec.spellOptions.length) {
      mkSelect(lang === "en" ? "Spell Level" : "召唤环阶", "spell", spec.spellOptions);
    }
    if (spec.classLevelOptions.length) {
      mkSelect(lang === "en" ? "Class Level" : "职业等级", "classLevel", spec.classLevelOptions);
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
    let isScaledMonster = false;
    /** @type {MonsterScaleRenderHooks} */
    let scaleRenderHooks = {};
    if (
      kind === "bestiary" &&
      isCardTab(this.currentTab) &&
      ["cr", "spell", "classLevel"].some(k => this.scaleSettings[k] != null)
    ) {
      const scaledRes = scaleMonsterEntity(activeEntity, this.scaleSettings);
      displayEntity = /** @type {EntityRecord} */ (scaledRes.entity);
      scaleRenderHooks = scaledRes.renderHooks || {};
      isScaledMonster = true;
    }
    if (job !== this.presentationJob) return;

    const row = list.getRowById(currentRef.id);
    const mechEnabled = this.mechanicsEnabled();
    const mechEntity = mechEnabled
      ? hasEntityMechanics(activeEntity)
        ? activeEntity
        : hasEntityMechanics(currentEntity)
        ? currentEntity
        : null
      : null;
    const hasMech = Boolean(mechEntity);

    const tracked = this.paintedDetail?.page === kind && this.paintedDetail.id === currentRef.id;
    const tabChanged = Boolean(tracked && this.paintedDetail && this.paintedDetail.tab !== this.currentTab);
    const changedEntry = Boolean(!tracked && (this.paintedDetail || this.deps.getPaintedPage()));
    const settleSelections = tracked ? captureSelections(tabsHost) : null;

    const hasFluff = !!(
      displayEntity.text?.zh?.fluff?.entries?.length ||
      displayEntity.text?.en?.fluff?.entries?.length ||
      displayEntity.text?.zhAlts?.some(a => a?.fluff?.entries?.length) ||
      displayEntity.meta?.loreRefs?.length
    );
    const images = extractEntityImages(displayEntity);
    const token = kind === "bestiary" ? extractMonsterToken(displayEntity) : null;

    /** @type {Array<[string, string, string?]>} */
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
    if (hasMech) {
      availableTabs.push([
        "struct",
        L("结构", "Structure"),
        L("快捷键 B：切换原文与规则结构拆解", "Shortcut B: Switch between text and structured rule breakdown"),
      ]);
    }
    if (hasFluff) availableTabs.push(["info", kind === "items" ? L("信息", "Info") : L("简介", "Lore")]);
    if (images.length || token) availableTabs.push(["images", L("图片", "Images")]);
    if (!availableTabs.some(([k]) => k === this.currentTab)) this.currentTab = "stats";

    tabsHost.replaceChildren();
    this.tabSegControl = null;
    if (availableTabs.length > 1) {
      const segCtrl = createSegmented({
        cls: "view-seg",
        valueAttr: "detailTab",
        ariaLabel: L("详情视图", "Detail View"),
        value: this.currentTab,
        options: availableTabs.map(([k, lbl, title]) => ({value: k, label: lbl, title: title || ""})),
        onClickOption: k => {
          this.switchTab(k);
          return false;
        },
      });
      segCtrl.root.dataset.seg = "tab";
      this.tabSegControl = segCtrl;
      tabsHost.append(segCtrl.root);
    }

    if (directAlts.length) {
      const altInfos = directAlts.map(alt =>
        resolveSourceDisplay(alt.meta?.source, {
          oursSrc: alt.meta?.oursSource || (alt.meta?.origin === "custom" ? alt.meta?.source : null),
          sourcesMap: manifest?.sources,
        })
      );
      const altOptions = [
        ...directAlts.map((alt, idx) => {
          const srcLbl = altInfos[idx]?.abv || alt.meta?.oursSource || alt.meta?.source || "Ours";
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
        onClickOption: (key, prev) => {
          if (key === prev) return false;
          this.altSelection = key;
          this.zhVariant = null;
          this.paintPresentation().catch(err => this.deps.onError(err));
          return false;
        },
      });
      const altBtns = /** @type {NodeListOf<HTMLElement>} */ (altSeg.querySelectorAll("button"));
      altInfos.forEach((info, idx) => setSourceAnchor(altBtns[idx], info));
      altSeg.dataset.seg = "alt";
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
      const primaryLbl = zhPrimary?.translator || zhPrimary?.rawSource || L("首选译本", "Primary");
      const rawOptions = [
        {
          value: primaryKey,
          rawSource: zhPrimary?.rawSource || "",
          baseLabel: primaryLbl,
          label: primaryLbl,
          title: `${primaryLbl}（默认首选）`,
        },
        ...zhAlts.map((alt, idx) => {
          const baseLbl = alt.translator || alt.rawSource || L(`译本 ${idx + 2}`, `Translation ${idx + 2}`);
          const noteSuffix = alt.variantNote === "仅简介不同" ? "（仅简介）" : "";
          const nameDiff = alt.name && zhPrimary?.name && alt.name !== zhPrimary.name ? ` · 译名「${alt.name}」` : "";
          const noteDetail = alt.variantNote ? `（${alt.variantNote}）` : "";
          return {
            value: alt.rawSource || String(idx + 1),
            rawSource: alt.rawSource || "",
            baseLabel: baseLbl,
            label: `${baseLbl}${noteSuffix}`,
            title: `${baseLbl}${nameDiff}${noteDetail}`,
          };
        }),
      ];
      /** @type {Map<string, number>} */
      const labelCounts = new Map();
      for (const o of rawOptions) labelCounts.set(o.label, (labelCounts.get(o.label) || 0) + 1);
      const zhOptions = rawOptions.map(o => ({
        value: o.value,
        label: (labelCounts.get(o.label) || 0) > 1 && o.rawSource ? `${o.label} (${o.rawSource})` : o.label,
        title: o.title,
      }));
      const currentZhKey =
        this.zhVariant && zhOptions.some(o => o.value === this.zhVariant) ? this.zhVariant : primaryKey;
      const {root: zhSeg} = createSegmented({
        cls: "view-seg uni-zh-seg",
        valueAttr: "uniZh",
        ariaLabel: L("中文译本", "Chinese Translation"),
        value: currentZhKey,
        options: zhOptions,
        onClickOption: (key, prev) => {
          if (key === prev) return false;
          this.zhVariant = key === primaryKey ? null : key;
          this.paintPresentation().catch(err => this.deps.onError(err));
          return false;
        },
      });
      zhSeg.dataset.seg = "zh";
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
        const sc = parseEncounterItemScale({scale: this.scaleSettings});
        const customId = formatEncounterCustomHashId(currentRef.id, sc);
        this.deps.toggleEncounter(true, {h: currentRef.id, scale: sc, customHashId: customId});
      };
      tabsHost.append(launch, add);
    }

    const keepDetailScroll = tracked && !tabChanged ? captureScroll(detail.parentElement) : null;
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
      copySectionLinks: true,
    };

    const rendered =
      this.currentTab === "info" || this.currentTab === "images"
        ? renderSupplementCard(displayEntity, kind, this.currentTab, renderOpts)
        : renderEntityCard(displayEntity, kind, renderOpts);
    const {side} = rendered;
    const activeCardLang = /** @type {UniLang} */ (side.lang === "en" ? "en" : "zh");
    rendered.table.onclick = ev => {
      const copyBtn = /** @type {HTMLButtonElement | null} */ (closestEl(ev.target, "button[data-copy-anchor]"));
      if (!copyBtn) return;
      ev.preventDefault();
      ev.stopPropagation();
      const sec = copyBtn.dataset.copyAnchor || "";
      if (!sec) return;
      const shareUrl = this.detailTabScaleUrl(this.currentTab, this.scaleSettings);
      shareUrl.hash = formatCatalogRouteHash({entityId: currentRef.id, sec});
      copyHeadingLink(copyBtn, shareUrl.href, activeCardLang);
    };
    detail.append(rendered.table);
    this.embedObserver?.disconnect();
    this.embedObserver = null;
    const embedNodes = [...detail.querySelectorAll("[data-book-embed]")];
    const embedScroller = detail.parentElement;
    if (embedNodes.length && embedScroller && manifest) {
      import("./reading.js?v=b2006b253e6b")
        .then(mod => {
          if (!detail.isConnected || this.presentationJob !== job) return;
          if (typeof mod.attachBookEmbedObserver === "function") {
            const io = mod.attachBookEmbedObserver(embedScroller, manifest, () => activeCardLang);
            this.embedObserver = io;
            for (const n of embedNodes) io.observe(n);
          }
        })
        .catch(() => {});
    }
    if (isCardTab(this.currentTab) && mechEntity) {
      const primaryTrack = mechEntity.mechanics?.blueprint?.basis?.primaryTrack || "zh";
      const isPrimaryTrack = activeCardLang === primaryTrack && !effectiveZhVariant;
      this.renderedCardTable = /** @type {HTMLTableElement} */ (rendered.table);
      this.renderedBaseEntity = mechEntity;
      this.renderedMechCtx = {lang: activeCardLang, isPrimaryTrack, isScaledMonster};
      if (this.currentTab === "struct") {
        mountCardMechanics(this.renderedCardTable, mechEntity, {
          manifest,
          lang: activeCardLang,
          isPrimaryTrack,
          isScaledMonster,
        });
      }
    } else {
      this.renderedCardTable = null;
      this.renderedBaseEntity = null;
      this.renderedMechCtx = null;
    }

    if (subspeciesAlts.length && isCardTab(this.currentTab)) {
      const bar = document.createElement("div");
      bar.className = "uni-alt-bar";
      const lbl = document.createElement("strong");
      lbl.textContent = L("收录亚种改编：", "Adapted Subspecies: ");
      bar.append(lbl);
      for (const sub of subspeciesAlts) {
        const nm = resolveTextSide(sub, lang, this.cardLangOverride).primary.name;
        const srcInfo = resolveSourceDisplay(sub.meta?.source, {
          oursSrc: sub.meta?.oursSource || (sub.meta?.origin === "custom" ? sub.meta?.source : null),
          sourcesMap: manifest?.sources,
        });
        const a = document.createElement("a");
        a.className = "chip";
        a.href = this.deps.buildStateUrl(sub.id).href;
        a.dataset.id = sub.id;
        const srcSpan = document.createElement("span");
        srcSpan.textContent = `(${srcInfo?.abv || sub.meta?.oursSource || sub.meta?.source || ""})`;
        setSourceAnchor(srcSpan, srcInfo);
        a.append(`${nm} `, srcSpan);
        bar.append(a);
      }
      detail.prepend(bar);
    }
    keepDetailScroll?.restore();

    /** @type {HTMLButtonElement | null} */
    let enBtn = null;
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
      enBtn = btn;
      const sep = document.createElement("span");
      sep.className = "english-tool-sep";
      sep.setAttribute("aria-hidden", "true");
      const actions = toolbar.querySelector(".card-actions");
      if (actions) actions.before(btn, sep);
      else toolbar.append(btn);
    } else if (side.singleOnly) {
      const badge = renderLangBadge(side.singleOnly, {lang, fullText: true});
      if (badge) {
        const sep = document.createElement("span");
        sep.className = "english-tool-sep";
        sep.setAttribute("aria-hidden", "true");
        const actions = toolbar.querySelector(".card-actions");
        if (actions) actions.before(badge, sep);
        else toolbar.append(badge);
      }
    }

    if (enBtn || hasMech) {
      this.cardKeyController = new AbortController();
      document.addEventListener(
        "keydown",
        ev => {
          if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
          if (isTextEntryTarget(ev.target)) return;
          if (document.querySelector("dialog[open]")) return;
          const k = ev.key.toLowerCase();
          if (k === "e" && enBtn) {
            ev.preventDefault();
            enBtn.click();
          } else if (k === "b" && hasMech) {
            ev.preventDefault();
            this.toggleStructure();
          }
        },
        {signal: this.cardKeyController.signal}
      );
    }

    if (kind === "bestiary" && isCardTab(this.currentTab)) {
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

    if (REVIEW_KINDS.has(kind) && isCardTab(this.currentTab)) {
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

    detail.dataset.id = currentRef.id;
    detail.dataset.hash = row?.h || currentRef.id;
    describeTrail(kind, side.primary.name || pageTitle(kind, lang), side.secondary?.name || "");

    const prevTab = this.paintedDetail?.tab || "";
    if (changedEntry && this.deps.getPaintedPage() === kind && this.paintedDetail) {
      for (const child of detail.children) enter(child, {y: 4, ms: 180, from: 0.35});
    } else if (tabChanged) {
      if (isCardTab(prevTab) && isCardTab(this.currentTab)) {
        if (this.currentTab === "struct") {
          for (const node of /** @type {NodeListOf<HTMLElement>} */ (detail.querySelectorAll("[data-uni-mech]"))) {
            enter(node, {y: 3, ms: 160, from: 0.4});
          }
        }
      } else {
        for (const child of detail.children) enter(child, {y: 5, ms: 200, from: 0.3});
      }
    } else if (tracked) {
      // Same entry in another language, version or scale: the reader's place holds and only the text changes.
      for (const child of detail.children) enter(child, {ms: 200, from: 0.35});
    }
    settleSelections?.();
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

  /** @param {string} sec */
  jumpToSection(sec) {
    if (!sec) return;
    const target = this.detailEl?.querySelector(`[data-heading="${CSS.escape(sec)}"]`);
    if (target instanceof HTMLElement) scrollAndFlashTarget(target);
  }

  /**
   * @param {string} targetKey
   * @param {OpenCardOptions} [options]
   */
  async openCard(targetKey, {reveal = false, scroll = 0, sec = "", keepPresentation = false} = {}) {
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

    /** @param {EntityRecord | null} ent */
    const syncTabForSection = ent => {
      if (!sec || !ent) return false;
      if (sec.startsWith("f")) {
        if (this.currentTab === "info") return false;
        if (!ent.text?.zh?.fluff?.entries?.length && !ent.text?.en?.fluff?.entries?.length) return false;
        this.currentTab = "info";
        return true;
      }
      if (!isCardTab(this.currentTab)) {
        this.currentTab = this.mechanicsDefaultOpen() ? "struct" : "stats";
        return true;
      }
      return false;
    };

    if (this.currentRef?.id === ref.id && detail?.dataset.id === ref.id) {
      const switchedTab = syncTabForSection(this.currentEntity);
      if (!keepPresentation || switchedTab) await this.paintPresentation();
      this.markOutsideRange(ref, this.currentEntity);
      if (sec && !scroll) this.jumpToSection(sec);
      else if (scroll && detail?.parentElement) detail.parentElement.scrollTop = scroll;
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
      syncTabForSection(entity);
      await this.paintPresentation();
      this.markOutsideRange(ref, entity);
      if (sec && !scroll) this.jumpToSection(sec);
      else if (scroll && detail?.parentElement) detail.parentElement.scrollTop = scroll;
    } catch (err) {
      if (job !== this.renderTicket) return;
      if (detail) detail.textContent = err instanceof Error ? err.message : String(err);
    }
  }
}
