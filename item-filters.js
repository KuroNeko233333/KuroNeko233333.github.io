// Unified Catalog Filtering, Quick Filter Chips, Sorting, and Species Family Grouping
// Operates synchronously on `5etools-uni` normalized catalog rows (`catalogs/<page>.json`).

import {createChevron, openMultiSelectMenu} from "./uni-select.js?v=9704384460ab";
import {byId, el as node} from "./uni-dom.js?v=9704384460ab";
import {uniStore} from "./uni-store.js?v=9704384460ab";
import {renderTierTag} from "./uni-ui.js?v=9704384460ab";
const collator = new Intl.Collator("zh-Hans-CN-u-co-pinyin", {numeric: true, sensitivity: "base"});
const enCollator = new Intl.Collator("en", {numeric: true, sensitivity: "base"});
const FEAT_GROUP_RANK = new Map([
  ["起源", 0],
  ["Origin", 0],
  ["通用", 1],
  ["General", 1],
  ["战斗风格", 2],
  ["Fighting Style", 2],
  ["传奇恩惠", 3],
  ["Epic Boon", 3],
  ["龙纹", 4],
  ["Dragonmark", 4],
  ["其他", 5],
  ["Other", 5],
]);
const BG_GROUP_RANK = new Map([
  ["2024 背景", 0],
  ["2024 Backgrounds", 0],
  ["2014 背景", 1],
  ["2014 Backgrounds", 1],
]);

function compareStrings(a, b, lang = "zh") {
  return (lang === "en" ? enCollator : collator).compare(String(a), String(b));
}

function compareNames(ra, rb, lang = "zh") {
  const na = lang === "en" ? ra.en || ra.zh || "" : ra.zh || ra.en || "";
  const nb = lang === "en" ? rb.en || rb.zh || "" : rb.zh || rb.en || "";
  return compareStrings(na, nb, lang);
}

function isUnlistedCr(r) {
  return r.crNum == null || r.crNum >= 900 || !r.cr || r.cr === "None" || r.cr === "Unknown";
}

const RARITIES = [
  ["common", "常见", "Common"],
  ["uncommon", "不常见", "Uncommon"],
  ["rare", "珍稀", "Rare"],
  ["very rare", "非常珍稀", "Very Rare"],
  ["legendary", "传说", "Legendary"],
  ["artifact", "神器", "Artifact"],
  ["varies", "不定", "Varies"],
  ["none", "无", "None"],
];
const RARITY_RANK = new Map(RARITIES.map(([k], i) => [k, i]));

const SIZE_LABELS = {
  T: ["微型", "Tiny"],
  S: ["小型", "Small"],
  M: ["中型", "Medium"],
  L: ["大型", "Large"],
  H: ["巨型", "Huge"],
  G: ["超巨型", "Gargantuan"],
  V: ["不定", "Varies"],
};

const CREATURE_TYPES = [
  ["aberration", "异怪", "Aberration"],
  ["beast", "野兽", "Beast"],
  ["celestial", "天族", "Celestial"],
  ["construct", "构装", "Construct"],
  ["dragon", "龙", "Dragon"],
  ["elemental", "元素", "Elemental"],
  ["fey", "妖精", "Fey"],
  ["fiend", "邪魔", "Fiend"],
  ["giant", "巨人", "Giant"],
  ["humanoid", "类人", "Humanoid"],
  ["monstrosity", "怪兽", "Monstrosity"],
  ["ooze", "泥怪", "Ooze"],
  ["plant", "植物", "Plant"],
  ["undead", "亡灵", "Undead"],
];

const ITEM_PARTITIONS = [
  ["weapon", "武器", "Weapons"],
  ["armor-shield", "护甲与盾牌", "Armor & Shields"],
  ["potion-scroll-wand", "药水 / 卷轴 / 魔杖", "Potions, Scrolls & Wands"],
  ["ring-wondrous", "戒指 / 权杖 / 奇物", "Rings, Staffs & Wondrous"],
  ["gear-tool", "冒险装备与工具", "Gear & Tools"],
  ["mount-vehicle", "坐骑与载具", "Mounts & Vehicles"],
  ["treasure", "财宝与艺术品", "Treasure"],
];

const SPELL_SCHOOLS = [
  ["abjuration", "防护", "Abjuration", '<path d="M12 3l8 3.5v5.5c0 4.8-3.4 8.2-8 10-4.6-1.8-8-5.2-8-10V6.5z"/><circle cx="12" cy="12" r="3"/>'],
  ["conjuration", "咒法", "Conjuration", '<polygon points="12,2 15,9 22,12 15,15 12,22 9,15 2,12 9,9"/><circle cx="12" cy="12" r="2"/>'],
  ["divination", "预言", "Divination", '<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6-10-6-10-6z"/><circle cx="12" cy="12" r="3"/>'],
  ["enchantment", "惑控", "Enchantment", '<path d="M12 21s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.5-7 10-7 10z"/>'],
  ["evocation", "塑能", "Evocation", '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>'],
  ["illusion", "幻术", "Illusion", '<circle cx="10" cy="12" r="6"/><circle cx="14" cy="12" r="6"/>'],
  ["necromancy", "死灵", "Necromancy", '<circle cx="12" cy="10" r="6"/><path d="M9 15v5h6v-5M10 10h.01M14 10h.01"/>'],
  ["transmutation", "变化", "Transmutation", '<polygon points="12,3 21,19 3,19"/><circle cx="12" cy="14" r="3"/>'],
];

const SPELL_CASTERS = [
  ["artificer", "奇械师", "Artificer"],
  ["bard", "吟游诗人", "Bard"],
  ["cleric", "牧师", "Cleric"],
  ["druid", "德鲁伊", "Druid"],
  ["paladin", "圣武士", "Paladin"],
  ["ranger", "游侠", "Ranger"],
  ["sorcerer", "术士", "Sorcerer"],
  ["warlock", "魔契师", "Warlock"],
  ["wizard", "法师", "Wizard"],
];

export function rarityName(code, lang = "zh") {
  const hit = RARITIES.find(([k]) => k === code);
  if (!hit) return code || "—";
  return lang === "en" ? hit[2] : hit[1];
}

export const defaultFilters = () => ({
  type: "",
  rarity: "",
  attuned: false,
  cr: null,
  size: [],
  rules: [],
  sort: "catalog",
  desc: false,
});

function compareValues(a, b, lang = "zh") {
  if (a == null) return b == null ? 0 : 1;
  if (b == null) return -1;
  if (typeof a === "number" && typeof b === "number") return a - b;
  return compareStrings(a, b, lang);
}

function sortDefsForPage(pageKind, lang = "zh", catalog = null) {
  const L = (zh, en) => (lang === "en" ? en : zh);
  if (pageKind === "bestiary") {
    return {
      catalog: L("按挑战等级", "By CR"),
      name: L("按名称", "By Name"),
      type: L("按生物类型", "By Type"),
      ac: L("按 AC", "By AC"),
      hp: L("按 HP", "By HP"),
      source: L("按来源", "By Source"),
    };
  }
  if (pageKind === "items") {
    return {
      catalog: L("默认分组", "Default"),
      name: L("按名称", "By Name"),
      rarity: L("按稀有度", "By Rarity"),
      type: L("按类别", "By Category"),
      attunement: L("按同调", "By Attunement"),
      cost: L("按价值", "By Value"),
      weight: L("按重量", "By Weight"),
      source: L("按来源", "By Source"),
    };
  }
  if (pageKind === "spells") {
    return {
      catalog: L("按环阶", "By Level"),
      name: L("按名称", "By Name"),
      school: L("按学派", "By School"),
      source: L("按来源", "By Source"),
    };
  }
  if (pageKind === "races") {
    return {
      catalog: L("书目", "Default"),
      name: L("名称", "Name"),
      ability: L("属性", "Ability"),
      size: L("体型", "Size"),
      source: L("来源", "Source"),
    };
  }
  if (["feats", "backgrounds", "optionalfeatures"].includes(pageKind)) {
    return {
      catalog: L("按分类", "By Category"),
      name: L("按名称", "By Name"),
      source: L("按来源", "By Source"),
    };
  }
  const kinds = new Set(
    (catalog?.rows || []).map(r => (lang === "en" ? r.metaEn || r.metaZh : r.metaZh || r.metaEn)).filter(Boolean)
  );
  if (kinds.size >= 2) {
    return {catalog: L("按名称", "By Name"), group: L("按类型", "By Kind"), source: L("按来源", "By Source")};
  }
  return {catalog: L("按名称", "By Name"), source: L("按来源", "By Source")};
}

function buildModalFieldDefs(pageKind, catalog, sourcesMap, lang = "zh") {
  const L = (zh, en) => (lang === "en" ? en : zh);
  const rows = catalog?.rows || [];
  const fields = [];

  const distinctOptions = (extractor, labelFn = v => v) => {
    const counts = new Map();
    for (const r of rows) {
      const vals = extractor(r);
      for (const v of Array.isArray(vals) ? vals : vals != null && vals !== "" ? [vals] : []) {
        counts.set(String(v), (counts.get(String(v)) || 0) + 1);
      }
    }
    return [...counts.keys()]
      .sort((a, b) => collator.compare(String(labelFn(a)), String(labelFn(b))))
      .map(v => ({value: v, label: `${labelFn(v)} (${counts.get(v)})`}));
  };

  if (pageKind === "spells") {
    fields.push({
      key: "level",
      label: L("环阶", "Spell Level"),
      options: Array.from({length: 10}, (_, lv) => ({
        value: String(lv),
        label: lv === 0 ? L("戏法 (0环)", "Cantrip (0)") : L(`${lv} 环`, `Level ${lv}`),
      })),
      extract: r => String(r.level ?? 0),
    });
    fields.push({
      key: "school",
      label: L("法术学派", "School"),
      options: SPELL_SCHOOLS.map(([k, zh, en]) => ({value: k, label: L(zh, en)})),
      extract: r => r.school,
    });
    fields.push({
      key: "caster",
      label: L("可用职业", "Class"),
      options: SPELL_CASTERS.map(([k, zh, en]) => ({value: k, label: L(zh, en)})),
      extract: r => r.casters || [],
    });
    fields.push({
      key: "prop",
      label: L("施法特性", "Tags"),
      options: [
        {value: "conc", label: L("专注", "Concentration")},
        {value: "ritual", label: L("仪式", "Ritual")},
      ],
      extract: r => [...(r.conc ? ["conc"] : []), ...(r.ritual ? ["ritual"] : [])],
    });
    const dmgOpts = distinctOptions(r => r.dmg);
    if (dmgOpts.length) fields.push({key: "dmg", label: L("伤害类型", "Damage Type"), options: dmgOpts, extract: r => r.dmg || []});
    const saveOpts = distinctOptions(r => r.save, v => v.toUpperCase());
    if (saveOpts.length) fields.push({key: "save", label: L("豁免属性", "Saving Throw"), options: saveOpts, extract: r => r.save || []});
  } else if (pageKind === "bestiary") {
    fields.push({
      key: "crNum",
      label: L("挑战等级 (数值)", "CR (Numeric)"),
      numeric: true,
      min: 0,
      max: 30,
      extract: r => (r.crNum < 100 ? r.crNum : null),
    });
    fields.push({
      key: "type",
      label: L("生物类型", "Creature Type"),
      options: CREATURE_TYPES.map(([k, zh, en]) => ({value: k, label: L(zh, en)})),
      extract: r => r.type,
    });
    fields.push({
      key: "size",
      label: L("体型", "Size"),
      options: Object.entries(SIZE_LABELS).map(([k, [zh, en]]) => ({value: k, label: L(zh, en)})),
      extract: r => r.sizes || [],
    });
    const envOpts = distinctOptions(r => r.env);
    if (envOpts.length) fields.push({key: "env", label: L("栖息环境", "Environment"), options: envOpts, extract: r => r.env || []});
    fields.push({key: "ac", label: L("护甲等级 AC", "Armor Class"), numeric: true, min: 0, max: 30, extract: r => r.ac});
    fields.push({key: "hp", label: L("生命值 HP", "Hit Points"), numeric: true, min: 1, max: 1000, extract: r => r.hp});
    fields.push({
      key: "misc",
      label: L("特殊属性", "Traits"),
      options: [
        {value: "leg", label: L("传奇生物 / 巢穴", "Legendary")},
        {value: "npc", label: L("具名 / 冒险 NPC", "Named NPC")},
      ],
      extract: r => [...(r.leg ? ["leg"] : []), ...(r.npc ? ["npc"] : [])],
    });
  } else if (pageKind === "items") {
    fields.push({
      key: "rarity",
      label: L("稀有度", "Rarity"),
      options: RARITIES.map(([k, zh, en]) => ({value: k, label: L(zh, en)})),
      extract: r => r.rarity || "none",
    });
    fields.push({
      key: "partition",
      label: L("大类分区", "Partition"),
      options: ITEM_PARTITIONS.map(([k, zh, en]) => ({value: k, label: L(zh, en)})),
      extract: r => r.partition,
    });
    fields.push({
      key: "attune",
      label: L("同调需求", "Attunement"),
      options: [
        {value: "yes", label: L("需要同调", "Requires Attunement")},
        {value: "no", label: L("无需同调", "No Attunement")},
      ],
      extract: r => (r.attune ? "yes" : "no"),
    });
    fields.push({
      key: "magic",
      label: L("魔法 / 普通", "Magic / Mundane"),
      options: [
        {value: "magic", label: L("魔法物品", "Magic Item")},
        {value: "mundane", label: L("普通物品", "Mundane Item")},
      ],
      extract: r => (r.m ? "mundane" : "magic"),
    });
    fields.push({key: "costGp", label: L("价值 (gp)", "Cost (gp)"), numeric: true, min: 0, extract: r => (r.cost != null ? r.cost / 100 : null)});
    fields.push({key: "weight", label: L("重量 (磅)", "Weight (lb.)"), numeric: true, min: 0, extract: r => r.weight});
  } else if (pageKind === "feats") {
    const catOpts = distinctOptions(r => r.g);
    if (catOpts.length) fields.push({key: "cat", label: L("专长类别", "Category"), options: catOpts, extract: r => r.g});
  } else if (pageKind === "optionalfeatures") {
    const ftOpts = distinctOptions(r => r.g);
    if (ftOpts.length) fields.push({key: "ft", label: L("选项类别", "Feature Type"), options: ftOpts, extract: r => r.g});
  } else if (pageKind === "races") {
    fields.push({
      key: "size",
      label: L("体型", "Size"),
      options: Object.entries(SIZE_LABELS).map(([k, [zh, en]]) => ({value: k, label: L(zh, en)})),
      extract: r => r.sizes || [],
    });
    fields.push({
      key: "sub",
      label: L("种族层级", "Rank"),
      options: [
        {value: "species", label: L("基础种族", "Base Species")},
        {value: "subspecies", label: L("亚种 / 支系", "Subspecies")},
      ],
      extract: r => (r.sub ? "subspecies" : "species"),
    });
  } else {
    const metaOpts = distinctOptions(r => (lang === "en" ? r.metaEn || r.metaZh : r.metaZh || r.metaEn));
    if (metaOpts.length > 1) {
      fields.push({
        key: "subkind",
        label: L("子类别", "Category"),
        options: metaOpts,
        extract: r => (lang === "en" ? r.metaEn || r.metaZh : r.metaZh || r.metaEn),
      });
    }
  }

  // Universal fields across all 25 catalog pages
  fields.push({
    key: "edition",
    label: L("规则版本", "Edition"),
    options: [
      {value: "24", label: "2024 (5.5e)"},
      {value: "14", label: "2014 (5e)"},
    ],
    extract: r => r.ed,
  });
  fields.push({
    key: "langCov",
    label: L("语种收录", "Language Availability"),
    options: [
      {value: "has-zh", label: L("含中文（双语 + 仅中文）", "Has Chinese")},
      {value: "bi", label: L("中英双语", "Bilingual (ZH + EN)")},
      {value: "zh-only", label: L("仅中文", "Chinese Only")},
      {value: "en-only", label: L("仅英文", "English Only")},
    ],
    extract: r => {
      const st = r.langs?.length >= 2 ? "bi" : r.langs?.[0] === "zh" ? "zh-only" : "en-only";
      return r.langs?.includes("zh") ? [st, "has-zh"] : [st];
    },
  });
  const srcOpts = distinctOptions(
    r => r.s,
    s => {
      const sm = sourcesMap?.[s];
      return sm ? `${sm.abv} · ${lang === "en" ? sm.en : sm.zh}` : s;
    }
  );
  if (srcOpts.length > 1) {
    fields.push({
      key: "source",
      label: L("来源书目", "Source"),
      options: srcOpts,
      extract: r => r.s,
    });
  }
  return fields;
}

export class CatalogFilters {
  constructor(onChange) {
    this.state = defaultFilters();
    this.onChange = onChange;
    this.pageKind = "items";
    this.catalog = null;
    this.sourcesMap = {};
    this.lang = "zh";
    this.tierSort = false;
    this.tierOf = null;
    this.fields = [];
    this.sortNames = {};
    this.groupRank = new Map();
    this.typeOptions = [];
    this.bind();
  }

  bind() {
    const orderEl = byId("order-field");
    if (orderEl) orderEl.onchange = () => this.sortBy(orderEl.value, false);
    const revEl = byId("reverse");
    if (revEl) revEl.onclick = () => this.sortBy(this.state.sort, !this.state.desc);
    const quickSortEl = byId("quick-sort");
    if (quickSortEl) quickSortEl.onchange = () => this.sortBy(quickSortEl.value, false);
    const quickDirEl = byId("quick-dir");
    if (quickDirEl) quickDirEl.onclick = () => this.sortBy(this.state.sort, !this.state.desc);
    const fieldEl = byId("field");
    if (fieldEl) fieldEl.onchange = () => this.fieldChanged();
    const addFilterEl = byId("add-filter");
    if (addFilterEl) {
      addFilterEl.onclick = () => {
        const f = this.fields.find(x => x.key === byId("field")?.value);
        if (!f) return;
        const rule = {key: f.key};
        if (f.numeric) {
          const minRaw = byId("minimum").value;
          const maxRaw = byId("maximum").value;
          if (minRaw === "" && maxRaw === "") return;
          if (minRaw !== "" && maxRaw !== "" && +minRaw > +maxRaw) return;
          if (minRaw !== "") rule.min = +minRaw;
          if (maxRaw !== "") rule.max = +maxRaw;
        } else {
          rule.value = byId("filter-value").value;
          if (!rule.value) return;
          rule.exclude = byId("operator").value === "exclude";
        }
        const encoded = JSON.stringify(rule);
        if (!this.state.rules.some(v => JSON.stringify(v) === encoded)) {
          this.state.rules.push(rule);
        }
        this.onChange();
      };
    }
    const resetEl = byId("reset");
    if (resetEl) {
      resetEl.onclick = () => {
        this.state = defaultFilters();
        this.onChange();
      };
    }
    const filterBtnEl = byId("filter-button");
    if (filterBtnEl) {
      filterBtnEl.onclick = () => {
        this.paintFields();
        byId("filters")?.showModal();
      };
    }
  }

  configure(pageKind, catalog, sourcesMap, lang = "zh") {
    this.pageKind = pageKind;
    this.catalog = catalog;
    this.sourcesMap = sourcesMap || {};
    this.lang = lang;
    this.sortNames = sortDefsForPage(pageKind, lang, catalog);
    if (this.tierSort) {
      this.sortNames = {...this.sortNames, tier: lang === "en" ? "By Tier" : "按站长评"};
    }
    if (
      (pageKind === "spells" && this.state.sort === "level") ||
      (pageKind === "bestiary" && this.state.sort === "cr") ||
      (["feats", "backgrounds", "optionalfeatures"].includes(pageKind) && this.state.sort === "group")
    ) {
      this.state.sort = "catalog";
    }
    if (!Object.hasOwn(this.sortNames, this.state.sort)) {
      this.state.sort = "catalog";
      this.state.desc = false;
    }

    this.groupRank = new Map();
    const rows = catalog?.rows || [];
    for (let i = 0; i < rows.length; i++) {
      const title = (lang === "en" ? rows[i].gEn || rows[i].g : rows[i].g) || "";
      if (title && !this.groupRank.has(title)) this.groupRank.set(title, i);
    }

    if (typeof document !== "undefined") {
      const columns = document.querySelector(".columns");
      if (columns) {
        columns.replaceChildren(
          ...Object.entries(this.sortNames).map(([k, lbl]) => {
            const b = node("button", "", lbl);
            b.type = "button";
            b.dataset.sort = k;
            b.onclick = () => this.sortBy(k, this.state.sort === k && !this.state.desc);
            return b;
          })
        );
      }
      const orderField = byId("order-field");
      if (orderField) {
        orderField.replaceChildren(...Object.entries(this.sortNames).map(([k, v]) => new Option(v, k)));
      }
      const quickSort = byId("quick-sort");
      if (quickSort) {
        quickSort.replaceChildren(...Object.entries(this.sortNames).map(([k, v]) => new Option(v, k)));
        quickSort.setAttribute("aria-label", lang === "en" ? "Sort list" : "列表排序");
      }

      // Build type/category options in memory for dynamic `<select class="chip type">`
      if (catalog && pageKind === "bestiary") {
        const present = new Set(catalog.rows.map(r => r.type).filter(Boolean));
        this.typeOptions = [
          {value: "", label: lang === "en" ? "All Types" : "全部类型"},
          ...CREATURE_TYPES.filter(([k]) => present.has(k)).map(([k, zh, en]) => ({value: k, label: lang === "en" ? en : zh})),
        ];
      } else if (catalog && pageKind === "items") {
        const present = new Set(catalog.rows.map(r => r.partition).filter(Boolean));
        this.typeOptions = [
          {value: "", label: lang === "en" ? "All Categories" : "全部类别"},
          ...ITEM_PARTITIONS.filter(([k]) => present.has(k)).map(([k, zh, en]) => ({value: k, label: lang === "en" ? en : zh})),
        ];
      } else {
        this.typeOptions = [];
      }
    }

    this.fields = catalog ? buildModalFieldDefs(pageKind, catalog, this.sourcesMap, lang) : [];
    if (byId("filters")?.open) this.paintFields();
    this.sync();
  }

  setTierSort(on) {
    if (!!this.tierSort === on) return;
    this.tierSort = on;
    this.configure(this.pageKind, this.catalog, this.sourcesMap, this.lang);
  }

  sortBy(key, desc) {
    this.state.sort = key;
    this.state.desc = desc;
    this.onChange();
  }

  paintFields() {
    const select = byId("field");
    const old = select.value;
    select.replaceChildren(...this.fields.map(f => new Option(f.label, f.key)));
    if (this.fields.some(f => f.key === old)) select.value = old;
    this.fieldChanged();
  }

  fieldChanged() {
    const f = this.fields.find(x => x.key === byId("field").value);
    const numeric = !!f?.numeric;
    for (const id of ["filter-kind", "filter-value-label"]) byId(id).hidden = numeric;
    for (const id of ["minimum-label", "maximum-label"]) byId(id).hidden = !numeric;
    byId("minimum").value = "";
    byId("maximum").value = "";
    byId("minimum-rank").hidden = true;
    byId("maximum-rank").hidden = true;
    byId("minimum").hidden = !numeric;
    byId("maximum").hidden = !numeric;
    if (numeric) {
      byId("minimum").placeholder = f.min ?? "";
      byId("maximum").placeholder = f.max ?? "";
    } else {
      byId("filter-value").replaceChildren(...(f?.options || []).map(o => new Option(o.label, o.value)));
    }
  }

  sync() {
    if (typeof document === "undefined") return;
    const s = this.state;
    const L = (zh, en) => (this.lang === "en" ? en : zh);
    if (byId("order-field")) byId("order-field").value = s.sort;
    if (byId("reverse")) byId("reverse").textContent = s.desc ? L("降序", "Desc") : L("升序", "Asc");
    const quickSort = byId("quick-sort");
    if (quickSort && Object.hasOwn(this.sortNames, s.sort)) quickSort.value = s.sort;
    const quickDir = byId("quick-dir");
    if (quickDir) {
      quickDir.textContent = s.desc ? "↓" : "↑";
      const dirTip = s.desc ? L("当前降序，点击改为升序", "Descending (click for ascending)") : L("当前升序，点击改为降序", "Ascending (click for descending)");
      quickDir.title = dirTip;
      quickDir.setAttribute("aria-label", dirTip);
    }
    const listSort = byId("list-sort");
    if (listSort) {
      if (s.sort !== "catalog" || s.desc) listSort.dataset.active = "1";
      else delete listSort.dataset.active;
    }

    for (const b of document.querySelectorAll("[data-sort]")) {
      const on = b.dataset.sort === s.sort;
      b.setAttribute("aria-pressed", String(on));
      const baseLbl = this.sortNames[b.dataset.sort] || b.textContent.replace(/\s*[↑↓]$/, "");
      const arrow = on && !(b.closest("#family-sort") && b.dataset.sort === "catalog") ? (s.desc ? " ↓" : " ↑") : "";
      b.textContent = baseLbl + arrow;
    }

    const nonQuickRules = s.rules.filter(r => !r.quick);
    const chips = byId("chips");
    if (chips) chips.hidden = !nonQuickRules.length;
    for (const host of [chips, byId("conditions")].filter(Boolean)) {
      const ruleSource = host === chips ? nonQuickRules : s.rules;
      host.replaceChildren(
        ...ruleSource.map(rule => {
          const f = this.fields.find(fd => fd.key === rule.key);
          const optLbl =
            f?.options?.find(o => String(o.value) === String(rule.value))?.label?.replace(/\s*\(\d+\)$/, "") || rule.value;
          const text =
            rule.value != null
              ? `${rule.exclude ? L("排除 ", "Not ") : ""}${optLbl}`
              : `${rule.min ?? L("不限", "Any")} – ${rule.max ?? L("不限", "Any")}`;
          const b = node("button", "", `${f?.label || rule.key} · ${text} ×`);
          b.type = "button";
          b.title = L("移除条件", "Remove filter");
          b.onclick = () => {
            const idx = s.rules.indexOf(rule);
            if (idx >= 0) s.rules.splice(idx, 1);
            this.onChange();
          };
          return b;
        })
      );
    }
  }

  predicate() {
    const s = this.state;
    const fieldMap = new Map(this.fields.map(f => [f.key, f]));
    const ruleGroups = new Map();
    for (const r of s.rules) {
      if (!ruleGroups.has(r.key)) ruleGroups.set(r.key, []);
      ruleGroups.get(r.key).push(r);
    }
    const tierFn = s.tiers?.length ? this.tierOf?.() : null;
    const selectedRarities = [s.rarity || []].flat().filter(Boolean);
    const hasExplicitPartition = !!(s.type || ruleGroups.has("partition"));
    const hasExplicitMisc = ruleGroups.has("misc");

    return row => {
      if (tierFn && !s.tiers.includes(tierFn(row) ?? "none")) return false;

      if (this.pageKind === "bestiary") {
        if (s.type && row.type !== s.type) return false;
        if (s.size?.length && !(row.sizes || []).some(sz => s.size.includes(sz))) return false;
        if (s.cr) {
          const [minCr, maxCr] = s.cr;
          if (row.crNum == null || row.crNum > 100 || row.crNum < minCr || (maxCr != null && row.crNum > maxCr)) {
            return false;
          }
        }
      } else if (this.pageKind === "items") {
        if (row.hidden && !hasExplicitPartition && s.type !== "treasure") return false;
        if (s.type && row.partition !== s.type) return false;
        if (selectedRarities.length && !selectedRarities.includes(row.rarity)) return false;
        if (s.attuned && !row.attune) return false;
      } else if (this.pageKind === "races") {
        if (row.npc && !hasExplicitMisc) return false;
      }

      for (const [key, rules] of ruleGroups) {
        const f = fieldMap.get(key);
        if (!f) continue;
        const extracted = f.extract(row);
        const vals = Array.isArray(extracted) ? extracted.map(String) : extracted != null ? [String(extracted)] : [];

        if (f.numeric) {
          const num = typeof extracted === "number" ? extracted : Number(extracted);
          if (!Number.isFinite(num)) return false;
          for (const rule of rules) {
            if (rule.min != null && num < rule.min) return false;
            if (rule.max != null && num > rule.max) return false;
          }
        } else {
          const inc = rules.filter(r => !r.exclude);
          const exc = rules.filter(r => r.exclude);
          if (exc.some(r => vals.includes(String(r.value)))) return false;
          if (inc.length && !inc.some(r => vals.includes(String(r.value)))) return false;
        }
      }
      return true;
    };
  }

  sort(indices) {
    const {sort, desc} = this.state;
    const rows = this.catalog?.rows || [];
    const tierFn = sort === "tier" ? this.tierOf?.() : null;
    const lang = this.lang;
    const dir = desc ? -1 : 1;

    if (sort === "catalog") {
      if (this.pageKind === "races") {
        return desc ? indices.slice().reverse() : indices;
      }
      if (this.pageKind === "spells") {
        return indices.slice().sort((a, b) => {
          const ra = rows[a];
          const rb = rows[b];
          const lvDiff = (ra.level ?? 0) - (rb.level ?? 0);
          if (lvDiff !== 0) return lvDiff * dir;
          return compareNames(ra, rb, lang) || a - b;
        });
      }
      if (this.pageKind === "bestiary") {
        return indices.slice().sort((a, b) => {
          const ra = rows[a];
          const rb = rows[b];
          const ua = isUnlistedCr(ra);
          const ub = isUnlistedCr(rb);
          if (ua !== ub) return ua ? 1 : -1;
          if (!ua && ra.crNum !== rb.crNum) return (ra.crNum - rb.crNum) * dir;
          return compareNames(ra, rb, lang) || a - b;
        });
      }
      if (this.pageKind === "feats") {
        return indices.slice().sort((a, b) => {
          const ra = rows[a];
          const rb = rows[b];
          const ga = (lang === "en" ? ra.gEn || ra.g : ra.g) || "";
          const gb = (lang === "en" ? rb.gEn || rb.g : rb.g) || "";
          const gc = (FEAT_GROUP_RANK.get(ga) ?? 5) - (FEAT_GROUP_RANK.get(gb) ?? 5) || compareStrings(ga, gb, lang);
          if (gc !== 0) return gc * dir;
          return compareNames(ra, rb, lang) || a - b;
        });
      }
      if (this.pageKind === "backgrounds") {
        return indices.slice().sort((a, b) => {
          const ra = rows[a];
          const rb = rows[b];
          const ga = (lang === "en" ? ra.gEn || ra.g : ra.g) || "";
          const gb = (lang === "en" ? rb.gEn || rb.g : rb.g) || "";
          const gc = (BG_GROUP_RANK.get(ga) ?? 2) - (BG_GROUP_RANK.get(gb) ?? 2) || compareStrings(ga, gb, lang);
          if (gc !== 0) return gc * dir;
          return compareNames(ra, rb, lang) || a - b;
        });
      }
      if (this.pageKind === "optionalfeatures") {
        return indices.slice().sort((a, b) => {
          const ra = rows[a];
          const rb = rows[b];
          const ga = (lang === "en" ? ra.gEn || ra.g : ra.g) || "";
          const gb = (lang === "en" ? rb.gEn || rb.g : rb.g) || "";
          const gc = (this.groupRank.get(ga) ?? 999999) - (this.groupRank.get(gb) ?? 999999) || compareStrings(ga, gb, lang);
          if (gc !== 0) return gc * dir;
          return compareNames(ra, rb, lang) || a - b;
        });
      }
      return indices.slice().sort((a, b) => compareNames(rows[a], rows[b], lang) * dir || a - b);
    }

    if (sort === "name") {
      return indices.slice().sort((a, b) => compareNames(rows[a], rows[b], lang) * dir || a - b);
    }

    const keyOf = i => {
      const r = rows[i];
      switch (sort) {
        case "source":
          return `${this.sourcesMap?.[r.s]?.abv || r.s} ${String(r.page ?? 9999).padStart(4, "0")}`;
        case "cr":
          return isUnlistedCr(r) ? 999 : r.crNum;
        case "type":
          return this.pageKind === "items" ? r.partition : lang === "en" ? r.typeEn : r.typeZh;
        case "ac":
          return r.ac ?? -1;
        case "hp":
          return r.hp ?? -1;
        case "rarity":
          return RARITY_RANK.get(r.rarity) ?? 99;
        case "attunement":
          return r.attune ? 0 : 1;
        case "cost":
          return r.cost ?? -1;
        case "weight":
          return r.weight ?? -1;
        case "level":
          return r.level ?? 0;
        case "school":
          return lang === "en" ? r.schoolEn || r.school : r.schoolZh || r.school;
        case "ability":
          return (lang === "en" ? r.abilityEn : r.abilityZh) || "zzz";
        case "size":
          return (r.sizes || [])[0] || "M";
        case "group":
          return (lang === "en" ? r.gEn || r.metaEn : r.g || r.metaZh) || "";
        case "tier": {
          const t = tierFn ? tierFn(r) : null;
          return t == null ? 999 : t;
        }
        default:
          return i;
      }
    };

    return indices.slice().sort((a, b) => {
      const cmp = compareValues(keyOf(a), keyOf(b), lang);
      if (cmp !== 0) return cmp * dir;
      return compareNames(rows[a], rows[b], lang) || a - b;
    });
  }
}

// -------------------- Quick Filter Bars (`#quick-first`, `#quick-second`, `#quick-third`, `#quick-summary`) --------------------
const QUICK_COLLAPSE_KEY = "5etools-uni.quickCollapsed";
let measureCtx = null;

export function measureSelectChipWidth(selectEl) {
  const text =
    typeof selectEl === "string"
      ? selectEl
      : selectEl?.selectedOptions?.[0]?.text || selectEl?.options?.[selectEl.selectedIndex]?.text || "";
  let textW = 0;
  if (typeof document !== "undefined" && typeof document.createElement === "function") {
    try {
      if (!measureCtx) measureCtx = document.createElement("canvas")?.getContext?.("2d") || null;
      if (measureCtx) {
        const font =
          selectEl && typeof getComputedStyle === "function"
            ? getComputedStyle(selectEl).font
            : "";
        measureCtx.font = font || '13px "Book UI", sans-serif';
        textW = measureCtx.measureText(text).width;
      }
    } catch {}
  }
  if (!textW && text) {
    for (const ch of text) textW += ch.charCodeAt(0) < 256 ? 7.2 : 13;
  }
  return `${Math.max(52, Math.ceil(textW) + 30)}px`;
}

let quickToggleBound = false;

export function syncQuickToggle(lang = "zh") {
  const btn = byId("toggle-quick");
  const quick = byId("quick");
  if (!btn || !quick) return;
  if (!quickToggleBound) {
    quickToggleBound = true;
    try {
      if (sessionStorage.getItem(QUICK_COLLAPSE_KEY) === "1") quick.dataset.collapsed = "1";
    } catch {}
    btn.onclick = () => {
      const next = quick.dataset.collapsed !== "1";
      if (next) quick.dataset.collapsed = "1";
      else delete quick.dataset.collapsed;
      try {
        if (next) sessionStorage.setItem(QUICK_COLLAPSE_KEY, "1");
        else sessionStorage.removeItem(QUICK_COLLAPSE_KEY);
      } catch {}
      syncQuickToggle(uniStore.getState().lang);
    };
  }
  const hasRows = ["quick-first", "quick-second", "quick-third", "quick-tier"].some(id => {
    const row = byId(id);
    return row && !row.hidden && row.childElementCount > 0;
  });
  btn.hidden = !hasRows;
  const collapsed = quick.dataset.collapsed === "1";
  btn.setAttribute("aria-expanded", String(!collapsed));
  const label = node(
    "span",
    "",
    collapsed
      ? lang === "en" ? "Quick Filters" : "展开快筛"
      : lang === "en" ? "Hide Filters" : "收起快筛"
  );
  btn.replaceChildren(label, createChevron());
}

export function paintQuickFilters(pageKind, catalog, filters, lang, onChange) {
  const first = byId("quick-first");
  const second = byId("quick-second");
  const third = byId("quick-third");
  const summary = byId("quick-summary");

  first.replaceChildren();
  second.replaceChildren();
  third?.replaceChildren();
  const s = filters.state;
  const L = (zh, en) => (lang === "en" ? en : zh);
  const chosenLabels = [];

  const buildTypeSelect = labelText => {
    const sel = document.createElement("select");
    sel.className = "chip type";
    sel.setAttribute("aria-label", labelText);
    const opts = filters.typeOptions || [];
    sel.replaceChildren(...opts.map(o => new Option(o.label, o.value)));
    sel.value = s.type || "";
    sel.toggleAttribute("data-picked", !!s.type);
    sel.style.width = measureSelectChipWidth(sel);
    sel.onchange = () => {
      s.type = sel.value;
      onChange();
    };
    return sel;
  };

  const fillRow = (host, labelText, extraCls = "") => {
    host.append(node("span", "quick-label", labelText));
    const box = node("div", extraCls ? `quick-items ${extraCls}` : "quick-items");
    host.append(box);
    return box;
  };

  const mkChip = (text, pressed, handler, iconPaths = null) => {
    const b = node("button", "chip", text);
    b.type = "button";
    b.setAttribute("aria-pressed", String(!!pressed));
    if (iconPaths) {
      const icon = node("span", "option-icon");
      icon.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconPaths}</svg>`;
      b.prepend(icon);
    }
    b.onclick = handler;
    return b;
  };

  const hasQuickRule = (key, val) =>
    s.rules.some(r => r.key === key && !r.exclude && String(r.value) === String(val));

  const toggleQuickRule = (key, val, single = false) => {
    const was = hasQuickRule(key, val);
    s.rules = s.rules.filter(r => !(r.key === key && !r.exclude && (single || String(r.value) === String(val))));
    if (!was) s.rules.push({key, value: String(val), quick: true});
    onChange();
  };

  let firstBox = null;
  let secondBox = null;
  let thirdBox = null;

  if (pageKind === "bestiary") {
    firstBox = fillRow(first, L("挑战等级", "CR"));
    for (const [lbl, min, max] of [
      ["0–4", 0, 4],
      ["5–10", 5, 10],
      ["11–16", 11, 16],
      ["17+", 17, null],
    ]) {
      const on = s.cr?.[0] === min;
      if (on) chosenLabels.push(`CR ${lbl}`);
      firstBox.append(
        mkChip(lbl, on, () => {
          s.cr = on ? null : [min, max];
          onChange();
        })
      );
    }
    const legOn = hasQuickRule("misc", "leg");
    if (legOn) chosenLabels.push(L("传奇", "Legendary"));
    firstBox.append(mkChip(L("传奇", "Legendary"), legOn, () => toggleQuickRule("misc", "leg")));

    const tLblText = L("生物类型", "Type");
    secondBox = fillRow(second, tLblText);
    const typeSelect = buildTypeSelect(tLblText);
    if (s.type) chosenLabels.push(typeSelect.selectedOptions[0]?.text || s.type);
    secondBox.append(typeSelect, node("span", "quick-label", L("体型", "Size")));

    const presentSizes = new Set();
    for (const r of catalog.rows) for (const sz of r.sizes || []) presentSizes.add(sz);
    for (const [sz, [zh, en]] of Object.entries(SIZE_LABELS)) {
      if (!presentSizes.has(sz)) continue;
      const on = s.size?.includes(sz);
      const txt = L(zh, en);
      if (on) chosenLabels.push(txt);
      secondBox.append(
        mkChip(txt, on, () => {
          s.size = on ? s.size.filter(v => v !== sz) : [...(s.size || []), sz];
          onChange();
        })
      );
    }
  } else if (pageKind === "items") {
    firstBox = fillRow(first, L("稀有度", "Rarity"));
    const selected = [s.rarity || []].flat().filter(Boolean);
    for (const [key, zh, en] of RARITIES.slice(0, 6)) {
      const on = selected.includes(key);
      const txt = L(zh, en);
      if (on) chosenLabels.push(txt);
      const b = mkChip(txt, on, () => {
        const next = on ? selected.filter(k => k !== key) : [...selected, key];
        s.rarity = next.length > 1 ? next : next[0] || "";
        onChange();
      });
      b.dataset.rarity = key;
      firstBox.append(b);
    }
    const tLblText = L("类别", "Category");
    secondBox = fillRow(second, tLblText);
    const typeSelect = buildTypeSelect(tLblText);
    if (s.type) chosenLabels.push(typeSelect.selectedOptions[0]?.text || s.type);
    if (s.attuned) chosenLabels.push(L("需同调", "Attuned"));
    secondBox.append(
      typeSelect,
      mkChip(L("需同调", "Attuned"), s.attuned, () => {
        s.attuned = !s.attuned;
        onChange();
      })
    );
  } else if (pageKind === "spells") {
    firstBox = fillRow(first, L("环阶", "Level"), "quick-levels");
    for (let lv = 0; lv <= 9; lv++) {
      const lbl = lv === 0 ? L("戏法", "0") : L(`${lv}环`, `${lv}`);
      const on = hasQuickRule("level", lv);
      if (on) chosenLabels.push(lbl);
      firstBox.append(mkChip(lbl, on, () => toggleQuickRule("level", lv)));
    }
    secondBox = fillRow(second, L("学派", "School"));
    for (const [k, zh, en, svg] of SPELL_SCHOOLS) {
      const on = hasQuickRule("school", k);
      const lbl = L(zh, en);
      if (on) chosenLabels.push(lbl);
      secondBox.append(mkChip(lbl, on, () => toggleQuickRule("school", k), svg));
    }
    thirdBox = third ? fillRow(third, L("条件", "Filter")) : secondBox;
    for (const [k, zh, en] of [
      ["conc", "专注", "Conc."],
      ["ritual", "仪式", "Ritual"],
    ]) {
      const on = hasQuickRule("prop", k);
      if (on) chosenLabels.push(L(zh, en));
      thirdBox.append(mkChip(L(zh, en), on, () => toggleQuickRule("prop", k)));
    }
    // Caster multi-select popover menu
    const activeCasters = SPELL_CASTERS.filter(([k]) => hasQuickRule("caster", k));
    const activeNames = activeCasters.map(([, zh, en]) => L(zh, en));
    activeNames.forEach(nm => chosenLabels.push(nm));
    thirdBox.append(node("span", "quick-label", L("职业", "Class")));
    const dropLabelText =
      activeNames.length === 0
        ? L("全部", "All")
        : activeNames.length <= 2
        ? activeNames.join(L("、", ", "))
        : L(`${activeNames[0]} 等 ${activeNames.length} 项`, `${activeNames[0]} +${activeNames.length - 1}`);
    const dropBtn = node("button", "chip option-drop");
    dropBtn.type = "button";
    dropBtn.setAttribute("aria-haspopup", "menu");
    dropBtn.setAttribute("aria-pressed", String(activeCasters.length > 0));
    dropBtn.setAttribute("aria-expanded", "false");
    if (activeNames.length) dropBtn.title = activeNames.join(L("、", ", "));
    dropBtn.append(node("span", "", dropLabelText), createChevron());

    dropBtn.onclick = () => {
      openMultiSelectMenu(dropBtn, {
        label: L("按施法职业筛选", "Filter by spellcasting class"),
        allLabel: L("全部职业", "All Classes"),
        minWidth: 168,
        resolveAnchor: () => byId("quick-third")?.querySelector(".option-drop"),
        items: SPELL_CASTERS.map(([ck, czh, cen]) => ({
          value: ck,
          label: L(czh, cen),
          checked: hasQuickRule("caster", ck),
        })),
        onClear: () => {
          s.rules = s.rules.filter(r => !(r.key === "caster" && !r.exclude));
          onChange();
        },
        onToggle: ck => {
          toggleQuickRule("caster", ck);
        },
      });
    };
    thirdBox.append(dropBtn);
  } else if (pageKind === "feats") {
    firstBox = fillRow(first, L("类别", "Category"));
    const cats = [...new Set(catalog.rows.map(r => r.g).filter(Boolean))];
    for (const c of cats) {
      const on = hasQuickRule("cat", c);
      if (on) chosenLabels.push(c);
      firstBox.append(mkChip(c, on, () => toggleQuickRule("cat", c)));
    }
  } else if (pageKind === "optionalfeatures") {
    firstBox = fillRow(first, L("类型", "Type"));
    const fts = [...new Set(catalog.rows.map(r => r.g).filter(Boolean))];
    for (const ft of fts.slice(0, 8)) {
      const on = hasQuickRule("ft", ft);
      if (on) chosenLabels.push(ft);
      firstBox.append(mkChip(ft, on, () => toggleQuickRule("ft", ft)));
    }
  } else if (pageKind === "races") {
    firstBox = fillRow(first, L("体型", "Size"));
    for (const sz of ["S", "M", "L"]) {
      const [zh, en] = SIZE_LABELS[sz];
      const on = hasQuickRule("size", sz);
      if (on) chosenLabels.push(L(zh, en));
      firstBox.append(mkChip(L(zh, en), on, () => toggleQuickRule("size", sz)));
    }
  } else {
    // Reference pages with 2..8 distinct subkinds get instant chips
    const vals = [...new Set(catalog.rows.map(r => (lang === "en" ? r.metaEn || r.metaZh : r.metaZh || r.metaEn)).filter(Boolean))];
    if (vals.length >= 2 && vals.length <= 8) {
      firstBox = fillRow(first, L("分类", "Kind"));
      for (const v of vals) {
        const on = hasQuickRule("subkind", v);
        if (on) chosenLabels.push(v);
        firstBox.append(mkChip(v, on, () => toggleQuickRule("subkind", v)));
      }
    }
  }

  if (catalog?.rows?.some(r => Array.isArray(r.langs) && !r.langs.includes("zh"))) {
    const host =
      (pageKind === "spells" && thirdBox) ||
      secondBox ||
      firstBox ||
      fillRow(first, L("语种", "Lang"));
    const zhOn = hasQuickRule("langCov", "has-zh");
    const zhLbl = L("仅看中文", "Has Chinese");
    if (zhOn) chosenLabels.push(zhLbl);
    const b = mkChip(zhLbl, zhOn, () => toggleQuickRule("langCov", "has-zh", true));
    b.dataset.langFilter = "has-zh";
    b.title = L("只看已含中文的条目（可随时再点取消）", "Show entries with Chinese text (click again to show all)");
    host.append(b);
  }

  first.hidden = !first.childElementCount;
  second.hidden = !second.childElementCount;
  if (third) third.hidden = !third.childElementCount;
  summary.replaceChildren();
  summary.hidden = !chosenLabels.length;
  if (chosenLabels.length) {
    const clear = node("button", "", L("清除", "Clear"));
    clear.type = "button";
    clear.onclick = () => {
      Object.assign(s, {type: "", size: [], cr: null, rarity: "", attuned: false});
      s.rules = s.rules.filter(r => !r.quick);
      onChange();
    };
    summary.append(L("正在看：", "Active: "), node("b", "", chosenLabels.join(" · ")), clear);
  }
  syncQuickToggle(lang);
}

export function paintTierFilter({show = false, filters, tierNames = [], lang = "zh", onChange}) {
  let bar = byId("quick-tier");
  filters.setTierSort(show);
  if (!show) {
    bar?.remove();
    syncQuickToggle(lang);
    return;
  }
  if (!bar) {
    bar = document.createElement("div");
    bar.id = "quick-tier";
    bar.className = "zp-filter";
    (byId("quick-third") || byId("quick-second"))?.after(bar);
  }
  const picked = filters.state.tiers || [];
  bar.classList.toggle("zp-filter--on", picked.length > 0);
  const lbl = node("span", "quick-label", lang === "en" ? "Tiers" : "站长评");
  const chips = [
    ...tierNames.map((nm, t) => [t, nm]),
    ["none", lang === "en" ? "Unrated" : "未评"],
  ].map(([tier, name]) => {
    const b = document.createElement("button");
    b.type = "button";
    b.setAttribute("aria-pressed", String(picked.includes(tier)));
    const tag = renderTierTag(tier, tierNames, {noneLabel: name});
    if (tag) b.append(tag);
    b.onclick = () => {
      const next = picked.includes(tier) ? picked.filter(t => t !== tier) : [...picked, tier];
      if (next.length) filters.state.tiers = next;
      else delete filters.state.tiers;
      onChange?.();
    };
    return b;
  });
  const wrap = node("div", "quick-items");
  wrap.append(...chips);
  bar.replaceChildren(lbl, wrap);
  syncQuickToggle(lang);
}

// -------------------- Species Family Grouping (`races.html`) --------------------
let openFamilies;
try {
  openFamilies = new Set(JSON.parse(sessionStorage.getItem("5etools-uni.speciesFamiliesOpen") || "[]"));
} catch {
  openFamilies = new Set();
}
const searchFolded = new Set();
let lastSearchQuery = "";

export function familyRows(catalog, visibleIndices, query, revealId) {
  if (query !== lastSearchQuery) {
    searchFolded.clear();
    lastSearchQuery = query;
  }
  const groups = new Map();
  const roles = new Map();
  const entries = [];

  for (const i of visibleIndices) {
    const r = catalog.rows[i];
    const fam = r.family || r.zh || r.en;
    if (!groups.has(fam)) groups.set(fam, {rep: i, items: []});
    const g = groups.get(fam);
    g.items.push(i);
    if (r.rep && !catalog.rows[g.rep].rep) g.rep = i;
  }

  for (const i of visibleIndices) {
    const r = catalog.rows[i];
    const fam = r.family || r.zh || r.en;
    const g = groups.get(fam);
    if (i !== g.rep) continue;
    if (revealId && g.items.some(n => n !== i && catalog.rows[n].id === revealId)) {
      openFamilies.add(fam);
      searchFolded.delete(fam);
    }
    const expanded = query ? !searchFolded.has(fam) : openFamilies.has(fam);
    roles.set(i, {
      head: true,
      family: fam,
      label: g.items.length > 1 || r.rep ? fam : r.zh || r.en,
      count: g.items.length,
      expanded,
    });
    entries.push(i);
    if (expanded) {
      for (const j of g.items) {
        if (j !== i) {
          entries.push(j);
          roles.set(j, {head: false, family: fam});
        }
      }
    }
  }
  return {entries, roles};
}

export function toggleFamily(family, expanded, query) {
  if (query) {
    if (expanded) searchFolded.delete(family);
    else searchFolded.add(family);
  } else {
    if (expanded) openFamilies.add(family);
    else openFamilies.delete(family);
    try {
      sessionStorage.setItem("5etools-uni.speciesFamiliesOpen", JSON.stringify([...openFamilies]));
    } catch {}
  }
}

export {SPELL_SCHOOLS};
