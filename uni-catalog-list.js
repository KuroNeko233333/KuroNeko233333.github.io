// @ts-check
// Virtualized Catalog List Controller (`5etools-uni`)
// Owns catalog row filtering, layout offsets, sticky group headers, family/item folding,
// virtualized row rendering, and keyboard navigation. Headless Node safe.

import {appendHighlightedSnippet} from "./brute-search.js?v=2e41ee97c5a0";
import {displayNames, locateEntity, sourceInScope} from "./data-client.js?v=2e41ee97c5a0";
import {paintQuickFilters, rarityName, familyRows, toggleFamily, SPELL_SCHOOLS} from "./item-filters.js?v=2e41ee97c5a0";
import {captureListMotion, turnDisclosure} from "./kit/motion.js?v=2e41ee97c5a0";
import {byId} from "./kit/uni-dom.js?v=2e41ee97c5a0";
import {icon} from "./kit/uni-icons.js?v=2e41ee97c5a0";
import {MODE_OPTIONS, EDITION_OPTIONS} from "./uni-store.js?v=2e41ee97c5a0";
import {READINESS_LABELS} from "./uni-mechanics-view.js?v=2e41ee97c5a0";
import {renderSourceTag, renderLangBadge, renderTierTag} from "./uni-source.js?v=2e41ee97c5a0";

/** @typedef {import("../types/uni.js").UniLang} UniLang */
/** @typedef {import("../types/uni.js").UniScopeContext} UniScopeContext */
/** @typedef {import("../types/uni.js").SourcesMap} SourcesMap */
/** @typedef {import("../types/uni.js").CatalogRow} CatalogRow */
/** @typedef {import("../types/uni.js").CatalogData} CatalogData */
/** @typedef {import("../types/uni.js").CatalogGroupEntry} CatalogGroupEntry */
/** @typedef {import("../types/uni.js").CatalogListEntry} CatalogListEntry */
/** @typedef {import("../types/uni.js").CatalogListLayout} CatalogListLayout */
/** @typedef {import("../types/uni.js").CatalogFamilyRole} CatalogFamilyRole */
/** @typedef {import("../types/uni.js").CatalogListDeps} CatalogListDeps */
/** @typedef {import("../types/uni.js").EntityRef} EntityRef */

export const ROW_HEIGHT = 42;
export const RACE_ROW_HEIGHT = 38;
export const BRUTE_ROW_HEIGHT = 60;
export const GROUP_HEIGHT = 36;

/** @type {Map<string, string>} */
const SCHOOL_ICON_MAP = new Map(SPELL_SCHOOLS.map(([k, , , svg]) => [k, svg]));

/**
 * @param {number[]} offsets
 * @param {number} y
 * @returns {number}
 */
export function indexAt(offsets, y) {
  let lo = 0;
  let hi = offsets.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >>> 1;
    if (offsets[mid] <= y) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

/**
 * @param {CatalogListEntry[]} entries
 * @param {string} kind
 * @param {number} [itemHeight]
 * @returns {{offsets: number[], groupOffsets: number[], groups: CatalogGroupEntry[]}}
 */
export function computeListOffsets(entries, kind, itemHeight = undefined) {
  /** @type {number[]} */
  const offsets = [0];
  /** @type {number[]} */
  const groupOffsets = [];
  /** @type {CatalogGroupEntry[]} */
  const groups = [];
  const itemH = itemHeight ?? (kind === "races" ? RACE_ROW_HEIGHT : ROW_HEIGHT);
  for (const e of entries) {
    const tail = offsets[offsets.length - 1];
    if (typeof e !== "number") {
      groupOffsets.push(tail);
      groups.push(e);
    }
    offsets.push(tail + (typeof e === "number" ? itemH : GROUP_HEIGHT));
  }
  return {offsets, groupOffsets, groups};
}

/**
 * @param {CatalogData | null | undefined} cat
 * @param {string} page
 * @param {UniScopeContext | null | undefined} scopeCtx
 * @param {SourcesMap | null | undefined} sourcesMap
 * @param {(row: CatalogRow, idx: number) => boolean} [acceptPred]
 * @returns {number[]}
 */
export function allowedRowIndices(cat, page, scopeCtx, sourcesMap, acceptPred = () => true) {
  const rows = cat?.rows || [];
  const candidates = rows.map(
    (r, i) => sourceInScope(r.s, r.req, page, scopeCtx, sourcesMap || {}, r.oursSrc) && acceptPred(r, i)
  );
  const edVal = scopeCtx?.edition;
  /** @type {"newer" | "older" | null} */
  const relKey = edVal === "24" ? "newer" : edVal === "14" ? "older" : null;
  /** @type {number[]} */
  const out = [];
  for (let i = 0; i < rows.length; i++) {
    if (!candidates[i]) continue;
    if (relKey && rows[i][relKey]?.some(targetIdx => candidates[targetIdx])) continue;
    out.push(i);
  }
  return out;
}

/**
 * @param {CatalogRow} r
 * @param {UniLang} lang
 * @returns {string}
 */
function bestiaryCrGroup(r, lang) {
  if (r.crNum == null || r.crNum >= 900 || !r.cr || r.cr === "None" || r.cr === "Unknown") {
    return lang === "en" ? "CR Varies / Unlisted" : "不定 / 无挑战等级";
  }
  return `CR ${r.cr}`;
}

export class CatalogListController {
  /** @param {CatalogListDeps} deps */
  constructor(deps) {
    /** @type {CatalogListDeps} */
    this.deps = deps;
    /** @type {CatalogData | null} */
    this.catalog = null;
    /** @type {number[]} */
    this.visible = [];
    /** @type {Map<number, number>} */
    this.positions = new Map();
    /** @type {Map<string, number>} */
    this.ids = new Map();
    /** @type {Map<string, number>} */
    this.byHash = new Map();
    /** @type {CatalogListLayout | null} */
    this.listLayout = null;
    /** @type {Map<number, CatalogFamilyRole>} */
    this.familyRoles = new Map();
    /** @type {string | null} */
    this.pendingFamilyReveal = null;
    /** @type {Set<string>} */
    this.foldedItems = new Set();
    /** @type {Map<string, import("../types/uni.js").PageFulltextHit> | null} */
    this.bruteHits = null;
  }

  /** @returns {HTMLElement | null} */
  get listEl() {
    return byId("list");
  }

  /** @returns {HTMLElement | null} */
  get rowsEl() {
    return byId("rows");
  }

  /** @returns {HTMLInputElement | null} */
  get searchEl() {
    return /** @type {HTMLInputElement | null} */ (byId("search"));
  }

  reset() {
    this.catalog = null;
    this.visible = [];
    this.positions.clear();
    this.ids = new Map();
    this.byHash = new Map();
    this.listLayout = null;
    this.familyRoles = new Map();
    this.pendingFamilyReveal = null;
    this.bruteHits = null;
    this.rowsEl?.replaceChildren();
  }

  /** @param {Map<string, import("../types/uni.js").PageFulltextHit> | null} hits */
  setBruteHits(hits) {
    this.bruteHits = hits;
  }

  /** @param {CatalogData | null} loadedCat */
  setCatalog(loadedCat) {
    this.catalog = loadedCat;
    this.ids = new Map();
    this.byHash = new Map();
    (loadedCat?.rows || []).forEach((r, idx) => {
      this.ids.set(r.id, idx);
      if (r.h && !this.byHash.has(r.h)) this.byHash.set(r.h, idx);
    });
  }

  /** @param {string | null} val */
  setPendingFamilyReveal(val) {
    this.pendingFamilyReveal = val;
  }

  /** @returns {CatalogRow | null} */
  firstVisibleRow() {
    const firstIdx = this.listLayout?.entries.find(e => typeof e === "number" && Number.isInteger(e));
    return typeof firstIdx === "number" && this.catalog ? this.catalog.rows[firstIdx] : null;
  }

  /**
   * @param {string} id
   * @returns {CatalogRow | null}
   */
  getRowById(id) {
    const idx = this.ids.get(id);
    return idx != null && this.catalog ? this.catalog.rows[idx] : null;
  }

  /**
   * @param {string} targetKey
   * @returns {Promise<EntityRef | null>}
   */
  async resolveCatalogRef(targetKey) {
    const catalog = this.catalog;
    if (!targetKey || !catalog) return null;
    const lowKey = targetKey.toLowerCase();
    const directIdx =
      this.ids.get(targetKey) ??
      this.byHash.get(lowKey) ??
      this.byHash.get(encodeURIComponent(lowKey).toLowerCase());
    if (directIdx != null) {
      const r = catalog.rows[directIdx];
      return {id: r.id, pack: catalog.packs[r.p]};
    }
    const kind = this.deps.getKind();
    const loc = await locateEntity(targetKey, kind);
    if (loc && loc.page === kind) return {id: loc.id, pack: loc.pack};
    return null;
  }

  filterAndLayout() {
    const catalog = this.catalog;
    if (!catalog) return;
    const kind = this.deps.getKind();
    const lang = this.deps.getLang();
    const manifest = this.deps.getManifest();
    const scopeCtx = this.deps.getScopeContext();
    const filters = this.deps.filters;
    const bruteHits = this.bruteHits;
    const query = (this.searchEl?.value || "").trim().toLowerCase();
    const terms = bruteHits ? [] : query.split(/\s+/).filter(Boolean);

    let indices = allowedRowIndices(catalog, kind, scopeCtx, manifest?.sources, filters.predicate());
    if (bruteHits) {
      indices = indices.filter(i => bruteHits.has(catalog.rows[i].id));
    } else if (terms.length) {
      indices = indices.filter(i => {
        const r = catalog.rows[i];
        const hay = [r.zh, ...(r.zhAlts || []), r.en, r.family, r.s, manifest?.sources?.[r.s]?.abv]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return terms.every(t => hay.includes(t));
      });
    }
    this.visible = filters.sort(indices);
    this.positions.clear();
    this.visible.forEach((idx, pos) => this.positions.set(idx, pos));

    this.layoutRows(Boolean(bruteHits) || !!terms.length);
    const countEl = byId("count");
    const total = catalog.rows.length;
    const fs = filters.state;
    const hasLocalFilter =
      Boolean(bruteHits) ||
      terms.length > 0 ||
      fs.rules.length > 0 ||
      !!fs.type ||
      !!fs.rarity?.length ||
      !!fs.attuned ||
      !!fs.cr ||
      !!fs.size?.length ||
      !!fs.tiers?.length;
    const scopedCount = hasLocalFilter
      ? allowedRowIndices(
          catalog,
          kind,
          scopeCtx,
          manifest?.sources,
          r => !(kind === "items" && r.hidden) && !(kind === "races" && r.npc)
        ).length
      : this.visible.length;
    const st = this.deps.getStoreState();
    const modeLbl = MODE_OPTIONS.find(o => o.value === st.mode)?.label || "";
    const edLbl = EDITION_OPTIONS.find(o => o.value === st.edition)?.label || "";
    const scopeTag = [modeLbl, edLbl].filter(Boolean).join(" · ");

    if (countEl) {
      if (!hasLocalFilter && this.visible.length === total) {
        countEl.textContent = lang === "en" ? `${total} entries` : `全库共 ${total} 条`;
        countEl.title = lang === "en" ? `Showing all ${total} entries in corpus` : `当前显示全库全部 ${total} 条收录条目`;
      } else if (!hasLocalFilter) {
        countEl.textContent =
          lang === "en"
            ? `${this.visible.length} in scope · ${total} total`
            : `${scopeTag} ${this.visible.length} 条 · 全库 ${total} 条`;
        countEl.title =
          lang === "en"
            ? `Filtered by top-bar scope (${scopeTag}) from ${total} total entries`
            : `当前按顶栏「${scopeTag}」收录显示 ${this.visible.length} 条（全库共 ${total} 条）`;
      } else {
        countEl.textContent =
          lang === "en"
            ? `Matching ${this.visible.length} / ${scopedCount} · ${total} total`
            : scopedCount < total
            ? `筛出 ${this.visible.length} / ${scopedCount} 条 · 全库 ${total} 条`
            : `筛出 ${this.visible.length} / 全库 ${total} 条`;
        countEl.title =
          lang === "en"
            ? `Matched ${this.visible.length} of ${scopedCount} entries in ${scopeTag} (${total} total in corpus)`
            : `在「${scopeTag}」${scopedCount} 条中筛出 ${this.visible.length} 条（全库共 ${total} 条）`;
      }
    }

    paintQuickFilters(kind, catalog, filters, lang, () => this.deps.onFilterChanged());
    filters.sync();
    document.dispatchEvent(new Event("catalog-controls"));
  }

  /** @param {boolean} [searching] */
  layoutRows(searching = Boolean(this.bruteHits) || !!(this.searchEl?.value || "").trim()) {
    const catalog = this.catalog;
    if (!catalog) return;
    const kind = this.deps.getKind();
    const lang = this.deps.getLang();
    const sortMode = this.deps.filters.state.sort;

    if (kind === "items" && !searching && sortMode === "catalog") {
      /** @type {number[]} */
      const mundane = [];
      /** @type {number[]} */
      const magic = [];
      for (const i of this.visible) (catalog.rows[i].m ? mundane : magic).push(i);
      /** @type {CatalogListEntry[]} */
      const entries = [];
      const itemGroups = /** @type {const} */ ([
        ["mundane", "普通物品", "Mundane Items", mundane],
        ["magic", "魔法物品", "Magic Items", magic],
      ]);
      for (const [key, zhT, enT, grp] of itemGroups) {
        entries.push({key, title: lang === "en" ? enT : zhT, count: grp.length});
        if (!this.foldedItems.has(key)) entries.push(...grp);
      }
      this.listLayout = this.makeLayout(entries);
      return;
    }

    if (kind === "races") {
      const fam = familyRows(catalog, this.visible, (this.searchEl?.value || "").trim(), this.pendingFamilyReveal);
      this.familyRoles = fam.roles;
      this.listLayout = this.makeLayout(fam.entries);
      return;
    }

    /** @type {CatalogListEntry[]} */
    const entries = [];
    /** @type {string | null} */
    let prevTitle = null;
    /** @type {CatalogGroupEntry | null} */
    let groupObj = null;
    const byTier = sortMode === "tier" && this.deps.showTiers();
    const tierNames = this.deps.getTierNames();
    /**
     * @param {CatalogRow} r
     * @returns {string | null}
     */
    const groupTitleOf = r => {
      if (searching) return null;
      if (byTier) {
        const tierVal = this.deps.reviewTierOfRow(r);
        return (typeof tierVal === "number" ? tierNames[tierVal] : null) || (lang === "en" ? "Unrated" : "未评");
      }
      if (kind === "spells" && sortMode === "school") return (lang === "en" ? r.schoolEn || r.school : r.schoolZh || r.school) || null;
      if (kind === "bestiary" && sortMode === "type") return (lang === "en" ? r.typeEn || r.type : r.typeZh || r.type) || null;
      if (sortMode === "catalog") {
        if (kind === "bestiary") return bestiaryCrGroup(r, lang);
        return (lang === "en" ? r.gEn || r.g : r.g) || null;
      }
      return null;
    };
    for (const i of this.visible) {
      const r = catalog.rows[i];
      const title = groupTitleOf(r);
      if (title && title !== prevTitle) {
        groupObj = {title, count: 0};
        entries.push(groupObj);
        prevTitle = title;
      }
      if (groupObj) groupObj.count++;
      entries.push(i);
    }
    this.listLayout = this.makeLayout(entries);
  }

  /**
   * @param {CatalogListEntry[]} entries
   * @returns {CatalogListLayout}
   */
  makeLayout(entries) {
    const kind = this.deps.getKind();
    const {offsets, groupOffsets, groups} = computeListOffsets(entries, kind, this.bruteHits ? BRUTE_ROW_HEIGHT : undefined);
    const space = byId("space");
    if (space) space.style.height = `${offsets[offsets.length - 1]}px`;
    const viewport = this.listEl;
    let sticky = /** @type {HTMLElement | null} */ (viewport?.querySelector(".sticky") || null);
    if (groupOffsets.length && !sticky && viewport) {
      sticky = document.createElement("div");
      sticky.className = "sticky";
      viewport.prepend(sticky);
    }
    if (sticky) {
      sticky.replaceChildren();
      sticky.hidden = !groupOffsets.length;
    }
    return {entries, offsets, groupOffsets, groups, sticky, start: -1, end: -1, group: -1};
  }

  /**
   * @param {CatalogGroupEntry} group
   * @param {boolean} [inSticky]
   * @returns {HTMLButtonElement | HTMLDivElement}
   */
  groupHeading(group, inSticky = false) {
    const key = group.key;
    const h = key ? document.createElement("button") : document.createElement("div");
    h.className = "group-head";
    h.textContent = group.title;
    const cnt = document.createElement("span");
    cnt.textContent = this.deps.getLang() === "en" ? `${group.count}` : `${group.count} 个`;
    h.append(cnt);
    if (key && "type" in h) {
      h.type = "button";
      h.dataset.itemGroup = key;
      h.setAttribute("aria-expanded", String(!this.foldedItems.has(key)));
      if (inSticky) h.tabIndex = -1;
      h.onclick = () => {
        const vp = this.listEl;
        const oldIdx = this.listLayout ? this.listLayout.groups.findIndex(g => g.key === key) : -1;
        const oldOffset = oldIdx >= 0 && this.listLayout ? this.listLayout.groupOffsets[oldIdx] : 0;
        const wasSticky = inSticky || (vp ? vp.scrollTop > oldOffset : false);
        const anchorDelta = vp && !wasSticky ? oldOffset - vp.scrollTop : 0;
        const settle = captureListMotion(vp, "#rows > a, #rows > button");
        const open = this.foldedItems.delete(key);
        if (!open) this.foldedItems.add(key);
        this.layoutRows();
        if (vp && this.listLayout) {
          const newIdx = this.listLayout.groups.findIndex(g => g.key === key);
          const newOffset = newIdx >= 0 ? this.listLayout.groupOffsets[newIdx] : 0;
          const totalHeight = this.listLayout.offsets[this.listLayout.offsets.length - 1] || 0;
          const maxScroll = Math.max(0, totalHeight - vp.clientHeight);
          vp.scrollTop = wasSticky
            ? Math.min(maxScroll, newOffset)
            : Math.max(0, Math.min(maxScroll, newOffset - anchorDelta));
        }
        this.renderRows(true);
        settle();
        for (const btn of /** @type {NodeListOf<HTMLElement>} */ (vp?.querySelectorAll("button.group-head") || [])) {
          if (btn.dataset.itemGroup === key) turnDisclosure(btn, open);
        }
      };
    }
    return h;
  }

  /**
   * @param {string} familyName
   * @param {boolean} expanded
   */
  changeFamily(familyName, expanded) {
    if (!this.catalog) return;
    const settle = captureListMotion(this.listEl, "#rows > a");
    this.pendingFamilyReveal = null;
    toggleFamily(familyName, expanded, (this.searchEl?.value || "").trim());
    this.layoutRows();
    this.renderRows(true);
    settle();
    for (const row of /** @type {NodeListOf<HTMLElement>} */ (this.rowsEl?.querySelectorAll("a") || [])) {
      if (row.dataset.family === familyName) {
        const tog = row.querySelector(".family-toggle");
        if (tog) turnDisclosure(tog, expanded);
        break;
      }
    }
  }

  /**
   * @param {number | null | undefined} i
   * @returns {boolean}
   */
  rowSelected(i) {
    const selectedId = this.deps.getSelectedId();
    if (i == null || !selectedId || !this.catalog) return false;
    if (this.catalog.rows[i]?.id === selectedId) return true;
    const role = this.familyRoles.get(i);
    if (this.deps.getKind() === "races" && role?.head && !role.expanded) {
      const selIdx = this.ids.get(selectedId);
      return selIdx != null && this.catalog.rows[selIdx]?.family === this.catalog.rows[i]?.family;
    }
    return false;
  }

  syncSelectedRows() {
    for (const a of /** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll(".rows a"))) {
      const rowId = a.dataset.id;
      const idx = rowId ? this.ids.get(rowId) : undefined;
      if (this.rowSelected(idx)) a.setAttribute("aria-current", "true");
      else a.removeAttribute("aria-current");
    }
  }

  /**
   * @param {string | null | undefined} selectedId
   * @returns {number | null | undefined}
   */
  revealIfHidden(selectedId) {
    const idx = selectedId ? this.ids.get(selectedId) : null;
    if (idx == null || !this.positions.has(idx)) return idx;
    const kind = this.deps.getKind();
    if (kind === "races" && !this.familyRoles.has(idx)) {
      this.pendingFamilyReveal = selectedId || null;
      this.layoutRows();
      this.pendingFamilyReveal = null;
      this.renderRows(true);
    }
    if (kind === "items" && this.catalog && this.foldedItems.delete(this.catalog.rows[idx].m ? "mundane" : "magic")) {
      this.layoutRows();
      this.renderRows(true);
    }
    return idx;
  }

  /** @param {number | null | undefined} i */
  ensureRowVisible(i) {
    const vp = this.listEl;
    if (!this.listLayout || i == null || !vp) return;
    const {entries, offsets, groupOffsets} = this.listLayout;
    const n = entries.indexOf(i);
    if (n < 0) return;
    const top = offsets[n];
    const bottom = offsets[n + 1];
    const stickyH = groupOffsets.length ? GROUP_HEIGHT : 0;
    const viewTop = vp.scrollTop + (vp.scrollTop > 0 ? stickyH : 0);
    const viewBottom = vp.scrollTop + vp.clientHeight;
    if (top < viewTop) vp.scrollTop = Math.max(0, top - stickyH);
    else if (bottom > viewBottom) {
      vp.scrollTop = Math.max(0, bottom - top >= vp.clientHeight - stickyH ? top - stickyH : bottom - vp.clientHeight);
    }
    this.renderRows();
  }

  /** @param {boolean} [force] */
  renderRows(force = false) {
    const catalog = this.catalog;
    const sec = this.listLayout;
    const viewport = this.listEl;
    const host = this.rowsEl;
    if (!catalog || !sec || !viewport || !host) return;
    const {entries, offsets} = sec;
    const kind = this.deps.getKind();
    const lang = this.deps.getLang();
    const manifest = this.deps.getManifest();
    const addToEnc = this.deps.isEncounterOpen();

    if (sec.groups.length && sec.sticky) {
      const n = indexAt(sec.groupOffsets, viewport.scrollTop);
      const top = sec.groupOffsets[n];
      if (sec.group !== n) {
        sec.sticky.replaceChildren(this.groupHeading(sec.groups[n], true));
        sec.group = n;
      }
      sec.sticky.hidden = viewport.scrollTop <= top;
      const stickyChild = /** @type {HTMLElement | null} */ (sec.sticky.firstElementChild);
      if (stickyChild) {
        stickyChild.style.transform = `translateY(${Math.min(
          0,
          (sec.groupOffsets[n + 1] ?? Infinity) - viewport.scrollTop - GROUP_HEIGHT
        )}px)`;
      }
    }

    const start = Math.max(0, indexAt(offsets, viewport.scrollTop) - 3);
    const end = Math.min(entries.length, indexAt(offsets, viewport.scrollTop + viewport.clientHeight) + 4);
    if (!force && start === sec.start && end === sec.end) return;

    const baseStateUrl = this.deps.buildStateUrl("");
    const tiersOn = this.deps.showTiers();
    const catSec = this.listEl?.closest(".catalog");
    if (catSec instanceof HTMLElement) catSec.dataset.tiers = tiersOn ? "1" : "0";
    const famSort = document.getElementById("family-sort");
    if (famSort instanceof HTMLElement) famSort.dataset.tiers = tiersOn ? "1" : "0";
    const mechanicsOn = Boolean(this.deps.getStoreState().mechanicsOn);
    const tierNames = this.deps.getTierNames();
    const searching = Boolean(this.bruteHits) || !!(this.searchEl?.value || "").trim();
    const sortMode = this.deps.filters.state.sort;
    const groupedDefault = !searching && sortMode === "catalog";
    const activeEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const focusedId = activeEl && host.contains(activeEl) ? activeEl.dataset.id || null : null;
    const frag = document.createDocumentFragment();

    for (let pos = start; pos < end; pos++) {
      const entry = entries[pos];
      if (typeof entry !== "number") {
        frag.append(this.groupHeading(entry));
        continue;
      }
      const r = catalog.rows[entry];
      const a = document.createElement("a");
      baseStateUrl.hash = encodeURIComponent(r.id);
      a.href = baseStateUrl.href;
      a.dataset.id = r.id;
      a.dataset.page = `${kind}.html`;
      const posIdx = this.positions.get(entry);
      if (posIdx != null) a.dataset.position = String(posIdx);
      if (this.rowSelected(entry)) a.setAttribute("aria-current", "true");

      const {primary, secondary, singleOnly} = displayNames(r, lang);
      const nameSpan = document.createElement("span");
      nameSpan.className = "row-name";
      nameSpan.textContent = primary;
      if (secondary) {
        const sub = document.createElement("small");
        sub.className = "english";
        sub.textContent = secondary;
        nameSpan.append(sub);
      }
      const langBadge = renderLangBadge(singleOnly, {lang, compact: true});
      if (langBadge) nameSpan.append(langBadge);
      if (mechanicsOn && r.mech) {
        const mb = document.createElement("span");
        mb.className = "uni-mech-badge";
        mb.dataset.readiness = r.mech;
        mb.textContent = lang === "en" ? "BP" : "构";
        const rInfo = READINESS_LABELS[r.mech];
        mb.title =
          lang === "en"
            ? `Structured Rules (${rInfo?.en || r.mech})`
            : `含规则结构拆解（${rInfo?.zh || r.mech}）`;
        nameSpan.append(mb);
      }
      if (addToEnc) {
        const addBtn = document.createElement("button");
        addBtn.type = "button";
        addBtn.className = "enc-add";
        addBtn.append(icon("plus", {size: 12}));
        addBtn.title = "加入遭遇";
        addBtn.setAttribute("aria-label", "加入遭遇");
        addBtn.onclick = e => {
          e.preventDefault();
          e.stopPropagation();
          this.deps.onEncounterAdjust(r.id, e.shiftKey ? 5 : 1);
        };
        nameSpan.prepend(addBtn);
      }

      const metaSpan = document.createElement("span");
      metaSpan.className = "rarity";
      if (kind === "bestiary") {
        const typeLbl = lang === "en" ? r.typeEn : r.typeZh;
        const crLbl =
          r.crNum == null || r.crNum >= 900 || !r.cr || r.cr === "None" || r.cr === "Unknown"
            ? lang === "en"
              ? "—"
              : "不定"
            : r.cr;
        if (groupedDefault) {
          metaSpan.textContent = typeLbl || "";
        } else if (!searching && sortMode === "type") {
          metaSpan.textContent = crLbl === "—" || crLbl === "不定" ? crLbl : `CR ${crLbl}`;
        } else {
          metaSpan.textContent = `${typeLbl} · ${crLbl}`;
        }
      } else if (kind === "items") {
        metaSpan.textContent = rarityName(r.rarity, lang);
        metaSpan.dataset.rarity = r.rarity || "";
        if (r.attune) {
          const att = document.createElement("small");
          att.textContent = lang === "en" ? "A" : "调";
          metaSpan.append(att);
        }
      } else if (kind === "spells") {
        metaSpan.textContent = (lang === "en" ? r.schoolEn : r.schoolZh) || "";
        if (r.school && SCHOOL_ICON_MAP.has(r.school)) {
          const ic = document.createElement("span");
          ic.className = "option-icon";
          ic.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SCHOOL_ICON_MAP.get(
            r.school
          )}</svg>`;
          metaSpan.prepend(ic);
        }
        if (r.conc) {
          const cTag = document.createElement("small");
          cTag.textContent = lang === "en" ? "C" : "专";
          cTag.title = lang === "en" ? "Concentration" : "专注";
          metaSpan.append(cTag);
        }
        if (r.ritual) {
          const rTag = document.createElement("small");
          rTag.textContent = lang === "en" ? "R" : "仪";
          rTag.title = lang === "en" ? "Ritual" : "仪式";
          metaSpan.append(rTag);
        }
      } else if (kind === "optionalfeatures" && groupedDefault) {
        metaSpan.textContent = "";
      } else if (kind === "feats" && groupedDefault) {
        const fullMeta = (lang === "en" ? r.metaEn || r.metaZh : r.metaZh || r.metaEn) || "";
        const grp = (lang === "en" ? r.gEn || r.g : r.g) || "";
        metaSpan.textContent =
          fullMeta === grp ? "" : grp && fullMeta.startsWith(`${grp} · `) ? fullMeta.slice(grp.length + 3) : fullMeta;
      } else {
        metaSpan.textContent = (lang === "en" ? r.metaEn || r.metaZh : r.metaZh || r.metaEn) || "";
      }

      const sourceSpan = document.createElement("span");
      sourceSpan.className = "source";
      sourceSpan.append(
        renderSourceTag({
          srcCode: r.s,
          oursSrc: r.oursSrc || null,
          sourcesMap: manifest?.sources,
          variant: "list",
        })
      );

      a.append(nameSpan);
      if (kind === "spells" && !groupedDefault) {
        const lvSpan = document.createElement("span");
        lvSpan.className = "spell-level";
        lvSpan.textContent = lang === "en" ? (r.level ? `Lv ${r.level}` : "0") : r.level ? `${r.level} 环` : "戏法";
        a.append(lvSpan);
      } else if (kind === "races") {
        const role = this.familyRoles.get(entry);
        const abilTxt = (lang === "en" ? r.abilityEn : r.abilityZh) || "—";
        const abCell = document.createElement("span");
        abCell.className = "race-ability";
        abCell.textContent = abilTxt;
        abCell.title = abilTxt;
        a.append(abCell);
        if (role) {
          a.dataset.family = role.family;
          if (!role.head) {
            a.classList.add("family-child");
          } else {
            if (lang === "zh" && role.label && nameSpan.firstChild) nameSpan.firstChild.textContent = role.label;
            a.dataset.familySize = String(role.count);
            if (role.count >= 2) {
              const tog = document.createElement("button");
              tog.type = "button";
              tog.className = "family-toggle";
              tog.setAttribute("aria-expanded", String(role.expanded));
              tog.setAttribute("aria-label", `${role.expanded ? "收起" : "展开"}${role.family}`);
              tog.title = `${role.count} 个条目`;
              tog.onclick = ev => {
                ev.preventDefault();
                ev.stopPropagation();
                this.changeFamily(role.family, !role.expanded);
              };
              a.prepend(tog);
            }
          }
        }
      }

      if (tiersOn) {
        const slot = document.createElement("span");
        slot.className = "zp-slot";
        const tBadge = renderTierTag(this.deps.reviewTierOfRow(r), tierNames);
        if (tBadge) slot.append(tBadge);
        a.append(metaSpan, slot, sourceSpan);
      } else {
        a.append(metaSpan, sourceSpan);
      }
      const bHit = this.bruteHits?.get(r.id);
      if (bHit) {
        a.classList.add("has-brute-hit");
        const snip = document.createElement("span");
        snip.className = "row-snippet";
        if (bHit.count > 1) {
          const cntBadge = document.createElement("b");
          cntBadge.className = "result-count";
          cntBadge.textContent = bHit.count >= 50 ? "×50+" : `×${bHit.count}`;
          snip.append(cntBadge);
        }
        appendHighlightedSnippet(snip, bHit.snippet, bHit.ranges);
        a.append(snip);
      }
      frag.append(a);
    }

    host.style.transform = `translateY(${offsets[start]}px)`;
    host.replaceChildren(frag);
    if (focusedId) {
      const toFocus = /** @type {HTMLElement | null} */ (host.querySelector(`[data-id="${CSS.escape(focusedId)}"]`));
      toFocus?.focus({preventScroll: true});
    }
    sec.start = start;
    sec.end = end;
  }

  bindDomEvents() {
    const vp = this.listEl;
    if (!vp) return;
    vp.addEventListener(
      "scroll",
      () => {
        this.renderRows();
        this.deps.onScrollMemo();
      },
      {passive: true}
    );

    vp.addEventListener("keydown", e => {
      const catalog = this.catalog;
      const layout = this.listLayout;
      if (!layout || !this.visible.length || !catalog) return;
      const targetEl = e.target instanceof Element ? e.target : null;
      const kind = this.deps.getKind();
      if (kind === "races") {
        const targetId = this.deps.getSelectedId() || targetEl?.closest("[data-id]")?.getAttribute("data-id") || "";
        const idx = targetId ? this.ids.get(targetId) : undefined;
        if (["ArrowRight", "ArrowLeft"].includes(e.key) && idx != null) {
          e.preventDefault();
          const famName = catalog.rows[idx].family;
          if (famName) this.changeFamily(famName, e.key === "ArrowRight");
          return;
        }
        if (["ArrowDown", "ArrowUp", "j", "k"].includes(e.key) && idx != null) {
          e.preventDefault();
          const order = layout.entries;
          const step = ["ArrowDown", "j"].includes(e.key) ? 1 : -1;
          const nextIdx = order[order.indexOf(idx) + step];
          if (typeof nextIdx === "number" && Number.isInteger(nextIdx)) {
            this.ensureRowVisible(nextIdx);
            this.deps.onNavigateItem(catalog.rows[nextIdx].id);
          }
          return;
        }
      }
      if (!["Home", "End", "ArrowDown", "ArrowUp"].includes(e.key)) return;
      e.preventDefault();
      const anchorId = targetEl?.closest("a")?.dataset.id;
      const cur = anchorId ? this.ids.get(anchorId) : undefined;
      const order = layout.entries;
      const pos = cur != null ? order.indexOf(cur) : -1;
      const step = ["End", "ArrowUp"].includes(e.key) ? -1 : 1;
      let next = e.key === "End" ? order.length - 1 : e.key === "Home" || pos < 0 ? 0 : pos + step;
      while (next >= 0 && next < order.length && !Number.isInteger(order[next])) next += step;
      const nextEntry = order[next];
      if (typeof nextEntry !== "number" || !Number.isInteger(nextEntry)) return;
      this.ensureRowVisible(nextEntry);
      const rowEl = /** @type {HTMLElement | null} */ (
        this.rowsEl?.querySelector(`[data-position="${this.positions.get(nextEntry)}"]`)
      );
      rowEl?.focus({preventScroll: true});
    });

    if (typeof ResizeObserver !== "undefined") {
      new ResizeObserver(() => {
        if (this.deps.getKind() === "races") {
          const fs = byId("family-sort");
          if (fs) fs.style.setProperty("--race-scrollbar", `${vp.offsetWidth - vp.clientWidth}px`);
        }
        this.renderRows();
      }).observe(vp);
    }
  }
}
