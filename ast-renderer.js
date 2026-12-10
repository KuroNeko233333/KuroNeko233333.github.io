// Stateless Rich-Text AST -> DOM renderer for `5etools-uni`.
// Preserves exact hardcover tome CSS classes (`.ve-rd__b`, `.ve-rd__h`, `.ve-rd__table`, `.ve-rd__b-inset`, `.render-roller`).

import {mediaUrl, tryImageMirror} from "./card-media.js?v=9704384460ab";
import {showImageDialog} from "./motion.js?v=9704384460ab";
import {el} from "./uni-dom.js?v=9704384460ab";

const DOMAIN_TO_PAGE = {
  spells: "spells",
  items: "items",
  monsters: "bestiary",
  classes: "classes",
  feats: "feats",
  species: "races",
  backgrounds: "backgrounds",
  "optional-features": "optionalfeatures",
  conditions: "conditionsdiseases",
  actions: "actions",
  "variant-rules": "variantrules",
  deities: "deities",
  tables: "tables",
  decks: "decks",
  rewards: "rewards",
  psionics: "psionics",
  vehicles: "vehicles",
  objects: "objects",
  "traps-hazards": "trapshazards",
  bastions: "bastions",
  languages: "languages",
  recipes: "recipes",
  "char-options": "charcreationoptions",
  books: "book",
  adventures: "adventure",
};

const ABILITY_LABELS = {
  str: {zh: "力量", en: "Strength"},
  dex: {zh: "敏捷", en: "Dexterity"},
  con: {zh: "体质", en: "Constitution"},
  int: {zh: "智力", en: "Intelligence"},
  wis: {zh: "感知", en: "Wisdom"},
  cha: {zh: "魅力", en: "Charisma"},
};

const ATK_LABELS_ZH = {
  mw: "近战武器攻击：",
  rw: "远程武器攻击：",
  "mw,rw": "近战或远程武器攻击：",
  ms: "近战法术攻击：",
  rs: "远程法术攻击：",
  "ms,rs": "近战或远程法术攻击：",
  m: "近战攻击检定：",
  r: "远程攻击检定：",
  "m,r": "近战或远程攻击检定：",
  g: "魔法攻击检定：",
};

const ATK_LABELS_EN = {
  mw: "Melee Weapon Attack: ",
  rw: "Ranged Weapon Attack: ",
  "mw,rw": "Melee or Ranged Weapon Attack: ",
  ms: "Melee Spell Attack: ",
  rs: "Ranged Spell Attack: ",
  "ms,rs": "Melee or Ranged Spell Attack: ",
  m: "Melee Attack Roll: ",
  r: "Ranged Attack Roll: ",
  "m,r": "Melee or Ranged Attack Roll: ",
  g: "Magical Attack Roll: ",
};

export function refHref(domain, kind, targetId, opts = {}) {
  const page =
    kind === "cult" || kind === "boon"
      ? "cultsboons"
      : kind === "homecraft"
      ? "homecrafts"
      : DOMAIN_TO_PAGE[domain] || "variantrules";
  const u = new URL(page + ".html", document.baseURI);
  if (!targetId) return u.href;

  if (page === "book" || page === "adventure") {
    const slug = targetId.split(":")[1] || targetId;
    u.hash = slug;
    return u.href;
  }
  if (page === "classes") {
    if (targetId.startsWith("subclass:")) {
      const parts = targetId.split(":");
      const clsSlug = parts[2] || "";
      const clsSrc = parts[3] || "xphb";
      u.hash = `${encodeURIComponent(`class:${clsSrc}:${clsSlug}`)},sub:${encodeURIComponent(targetId)}`;
      return u.href;
    }
    if (targetId.startsWith("class-feature:")) {
      const parts = targetId.split(":");
      const clsSrc = parts[1] || "xphb";
      const clsSlug = parts[2] || "";
      u.hash = `${encodeURIComponent(`class:${clsSrc}:${clsSlug}`)},feat:${encodeURIComponent(targetId)}`;
      return u.href;
    }
    if (targetId.startsWith("subclass-feature:")) {
      u.hash = encodeURIComponent(targetId);
      return u.href;
    }
  }
  u.hash = encodeURIComponent(targetId);
  return u.href;
}

export function makeRoller(displayText, formula, opts = {}) {
  const span = el("span", "render-roller", displayText);
  span.dataset.roll = formula;
  span.dataset.rollEntry = JSON.stringify(opts.entry || {});
  span.tabIndex = 0;
  span.setAttribute("role", "button");
  if (opts.profBonus && opts.profDice && opts.rawBonus != null) {
    const base = opts.rawBonus - opts.profBonus;
    const sign = base >= 0 ? `+${base}` : `${base}`;
    const bonusSpan = el("span", "ve-rd__roller--roll-prof-bonus", displayText);
    const diceText = `${opts.profDice}${base === 0 ? "" : sign}`;
    const diceSpan = el("span", "ve-rd__roller--roll-prof-dice", diceText);
    diceSpan.hidden = true;
    span.textContent = "";
    span.append(bonusSpan, diceSpan);
    span.dataset.bonusRoll = formula;
    span.dataset.profRoll = `1d20+${opts.profDice}${base === 0 ? "" : sign}`;
  }
  return span;
}

export function renderInline(spans, opts = {}) {
  const frag = document.createDocumentFragment();
  if (!Array.isArray(spans)) {
    if (spans != null) frag.append(String(spans));
    return frag;
  }
  const lang = opts.lang || "zh";

  for (const s of spans) {
    if (typeof s === "string") {
      frag.append(s);
      continue;
    }
    if (!s || typeof s !== "object") continue;

    switch (s.t) {
      case "b":
      case "i":
      case "u":
      case "s":
      case "code":
      case "sup":
      case "sub": {
        const tag = el(s.t);
        if (s.title) tag.title = s.title;
        tag.append(renderInline(s.c, opts));
        frag.append(tag);
        break;
      }
      case "note": {
        const small = el("small", "ve-muted");
        small.append(renderInline(s.c, opts));
        frag.append(small);
        break;
      }
      case "tip": {
        const tip = el("span", "ve-underline");
        if (s.title) tip.title = s.title;
        tip.append(renderInline(s.c, opts));
        frag.append(tip);
        break;
      }
      case "color": {
        const col = el("span");
        if (s.color && /^[#a-z0-9(),.\s%-]+$/i.test(s.color)) col.style.color = s.color;
        col.append(renderInline(s.c, opts));
        frag.append(col);
        break;
      }
      case "hit-prefix":
        frag.append(el("i", "", lang === "en" ? "Hit: " : "命中："));
        break;
      case "miss-prefix":
        frag.append(el("i", "", lang === "en" ? "Miss: " : "失手："));
        break;
      case "hit-or-miss-prefix":
        frag.append(el("i", "", lang === "en" ? "Hit or Miss: " : "命中或失手："));
        break;
      case "atk": {
        const key = (s.codes || []).join(",");
        const txt = (lang === "en" ? ATK_LABELS_EN[key] : ATK_LABELS_ZH[key]) || `${key}: `;
        frag.append(el("i", "", txt));
        break;
      }
      case "act-save": {
        const ab = ABILITY_LABELS[s.ability]?.[lang] || s.ability || "";
        frag.append(el("i", "", lang === "en" ? `${ab} Saving Throw: ` : `${ab}豁免检定：`));
        break;
      }
      case "act-save-fail":
        frag.append(el("i", "", lang === "en" ? "Failure: " : "失败："));
        break;
      case "act-save-fail-by":
        frag.append(el("i", "", lang === "en" ? `Failure by ${s.amount} or More: ` : `失败差值达 ${s.amount} 或更多：`));
        break;
      case "act-save-success":
        frag.append(el("i", "", lang === "en" ? "Success: " : "成功："));
        break;
      case "act-save-either":
        frag.append(el("i", "", lang === "en" ? "Failure or Success: " : "失败或成功："));
        break;
      case "act-trigger":
        frag.append(el("i", "", lang === "en" ? "Trigger: " : "触发："));
        break;
      case "act-response":
        frag.append(el("i", "", lang === "en" ? "Response: " : "响应："));
        break;
      case "roll": {
        let formula = String(s.formula || "").trim();
        if (opts.scaleDamage && s.kind === "damage") {
          formula = opts.scaleDamage(formula);
        }
        const label = opts.scaleDamage && s.kind === "damage" ? formula : s.label || formula;
        const rollExpr = s.kind === "d20" ? `1d20${formula.startsWith("-") || formula.startsWith("+") ? formula : "+" + formula}` : formula;
        frag.append(makeRoller(label, rollExpr));
        break;
      }
      case "hit": {
        const raw = typeof s.bonus === "number" ? s.bonus + (opts.attackDelta || 0) : s.bonus;
        const sign = typeof raw === "number" && raw >= 0 ? `+${raw}` : String(raw);
        const label = opts.attackDelta ? sign : s.label || sign;
        frag.append(
          makeRoller(label, `1d20${sign}`, {
            profBonus: opts.profBonus,
            profDice: opts.profDice,
            rawBonus: typeof raw === "number" ? raw : null,
          })
        );
        break;
      }
      case "dc": {
        const val = typeof s.value === "number" ? s.value + (opts.dcDelta || 0) : s.value;
        if (opts.profBonus && opts.profDice && typeof val === "number") {
          const base = val - opts.profBonus;
          const wrap = el("span", "");
          wrap.dataset.profRoll = `1d0+${opts.profDice}+${base}`;
          const bTxt = el("span", "ve-rd__dc--rollable-text", `DC ${val}`);
          const dTxt = el("span", "ve-rd__dc--rollable-dice");
          dTxt.hidden = true;
          dTxt.append("DC ", makeRoller(`${opts.profDice}+${base}`, `${opts.profDice}+${base}`));
          wrap.append(bTxt, dTxt);
          frag.append(wrap);
        } else {
          frag.append(el("b", "", `DC ${val}`));
        }
        break;
      }
      case "recharge": {
        const min = s.min || 6;
        const txt = min >= 6 ? (lang === "en" ? "(Recharge 6)" : "（充能 6）") : lang === "en" ? `(Recharge ${min}–6)` : `（充能 ${min}–6）`;
        frag.append(" ", makeRoller(txt, "1d6"));
        break;
      }
      case "chance": {
        frag.append(makeRoller(s.label || `${s.pct}%`, "1d100"));
        break;
      }
      case "vocab": {
        const prefix = s.vocab === "skills" ? "skill" : "sense";
        const targetId = s.id ? `${prefix}:xphb:${s.id}` : null;
        if (targetId) {
          const a = el("a", "", s.label || s.id);
          a.href = refHref("variant-rules", prefix, targetId, opts);
          a.dataset.entityId = targetId;
          a.dataset.hoverPage = "variantrules";
          frag.append(a);
        } else {
          frag.append(s.label || "");
        }
        break;
      }
      case "ref": {
        const label = s.label || s.rawRef || "";
        if (s.targetId) {
          const a = el("a", "", label);
          a.href = refHref(s.domain, s.kind, s.targetId, opts);
          a.dataset.entityId = s.targetId;
          a.dataset.hoverPage = DOMAIN_TO_PAGE[s.domain] || "variantrules";
          frag.append(a);
        } else {
          frag.append(el("span", "ve-muted", label));
        }
        break;
      }
      case "link": {
        const a = el("a", "", s.label || s.href);
        if (/^https?:\/\//i.test(s.href || "")) {
          a.href = s.href;
          a.target = "_blank";
          a.rel = "noopener noreferrer";
        } else {
          a.textContent = s.label || s.href || "";
        }
        frag.append(a);
        break;
      }
      case "filter": {
        const page = String(s.page || "items").replace(/\.html$/, "");
        const a = el("a", "", s.label || page);
        a.href = new URL(page + ".html", document.baseURI).href;
        frag.append(a);
        break;
      }
      case "tag": {
        if (s.tag === "area" && Array.isArray(s.args) && s.args[1] && (typeof opts.resolveAreaHref === "function" || opts.bookId != null)) {
          const a = el("a", "", s.label || s.args[0] || "");
          a.href =
            typeof opts.resolveAreaHref === "function"
              ? opts.resolveAreaHref(s.args[1])
              : `#${opts.bookSlug || opts.bookId},${opts.chapterIndex ?? 0},${encodeURIComponent(s.args[1]).toLowerCase()}`;
          frag.append(a);
        } else {
          frag.append(s.label || "");
        }
        break;
      }
      default:
        if (s.label) frag.append(String(s.label));
        else if (s.c) frag.append(renderInline(s.c, opts));
        break;
    }
  }
  return frag;
}

function splitBilingualHeading(spanEl, lang) {
  if (lang !== "zh") return;
  for (const n of [...spanEl.childNodes]) {
    if (n.nodeType === Node.TEXT_NODE) {
      const m = n.data.match(/\s+[A-Za-z][A-Za-z0-9\s'’(),/-]*$/);
      if (!m) continue;
      const en = el("i", "bk-opt-en bk-doc-en en");
      en.append(n.splitText(m.index));
      spanEl.append(en);
    }
  }
}

export function renderAstBlock(block, opts = {}, depth = 0) {
  if (!block || typeof block !== "object") return null;
  const lang = opts.lang || "zh";

  switch (block.t) {
    case "p": {
      const p = el("p");
      p.append(renderInline(block.c, opts));
      return p;
    }
    case "hr":
      return el("hr", "ve-divider");
    case "group": {
      const div = el("div", "ve-rd__b");
      div.append(renderAstBlocks(block.c, opts, depth));
      return div;
    }
    case "section": {
      const sec = el("div", "ve-rd__b");
      const nameText = block.name ? renderInline(block.name, opts) : null;
      const plainHeading = nameText ? nameText.textContent.trim() : "";

      if (opts.isSpell && /^(?:升环施法|At Higher Levels|Using a Higher-Level Spell Slot|Cantrip Upgrade)/i.test(plainHeading)) {
        sec.classList.add("l5-upcast");
      }

      const childBlocks = block.c || [];
      // Inline run-in heading for compact cards (`!bookMode`) or deep `depth >= 3` book entries whose first child is a paragraph
      const inlineRunIn =
        (!opts.bookMode ? depth >= 0 : depth >= 3) &&
        plainHeading &&
        childBlocks.length > 0 &&
        childBlocks[0]?.t === "p" &&
        block.kind !== "section";

      if (inlineRunIn) {
        const firstP = el("p");
        if (block.anchor) firstP.dataset.heading = block.anchor;
        const titleWrap = el("span", "ve-rd__h");
        const inner = el("span", "entry-title-inner");
        inner.append(renderInline(block.name, opts));
        if (!/[.。:：!！?？]$/.test(plainHeading)) {
          inner.append(lang === "en" ? ". " : "。");
        } else if (lang === "en") {
          inner.append(" ");
        }
        splitBilingualHeading(inner, lang);
        titleWrap.append(inner);
        firstP.append(titleWrap, renderInline(childBlocks[0].c, opts));
        sec.append(firstP);
        if (childBlocks.length > 1) {
          sec.append(renderAstBlocks(childBlocks.slice(1), opts, depth + 1));
        }
        return sec;
      }

      if (plainHeading) {
        const hTag = opts.bookMode ? (depth === 0 ? "h2" : depth === 1 ? "h3" : "h4") : "h3";
        const hCls = `ve-rd__h ve-rd__h--${Math.min(2, depth)}`;
        const h = el(hTag, hCls);
        const inner = el("span", "entry-title-inner");
        inner.append(nameText);
        splitBilingualHeading(inner, lang);
        h.append(inner);

        if (block.anchor) h.dataset.heading = block.anchor;
        else if (opts.bookMode) h.dataset.heading = plainHeading;

        if (block.page != null && opts.bookMode && depth <= 1) {
          h.append(el("span", "ve-rd__title-link", `p${block.page}`));
        } else if (!opts.preview && !opts.bookMode) {
          const toggle = el("span", "ve-rd__h-toggle", "[−]");
          toggle.tabIndex = 0;
          toggle.setAttribute("role", "button");
          toggle.setAttribute("aria-expanded", "true");
          toggle.onclick = ev => {
            const closed = toggle.getAttribute("aria-expanded") === "true";
            for (const ch of sec.children) {
              if (!ch.contains(toggle)) ch.hidden = closed;
            }
            toggle.textContent = closed ? "[+]" : "[−]";
            toggle.setAttribute("aria-expanded", String(!closed));
            ev.stopPropagation();
          };
          h.append(toggle);
        }
        sec.append(h);
      }

      sec.append(renderAstBlocks(childBlocks, opts, depth + 1));
      return sec;
    }

    case "list": {
      const isOrdered = Boolean(block.ordered || block.style?.includes("decimal"));
      const listCls = "ve-rd__list" + (block.style?.includes("hang-notitle") ? " ve-rd__list-hang-notitle" : "");
      const ul = el(isOrdered ? "ol" : "ul", listCls);
      for (const item of block.items || []) {
        const li = el("li", "ve-rd__li");
        if (item.name) {
          const nm = el("span", "ve-rd__list-item-name entry-title-inner");
          nm.append(renderInline(item.name, opts));
          const txt = nm.textContent.trim();
          if (txt && !/[.。:：]$/.test(txt)) nm.append(lang === "en" ? ". " : "：");
          else if (lang === "en") nm.append(" ");
          splitBilingualHeading(nm, lang);
          const kids = item.c || [];
          if (kids.length === 1 && kids[0]?.t === "p") {
            li.append(nm, renderInline(kids[0].c, opts));
          } else {
            li.append(nm, renderAstBlocks(kids, opts, depth + 1));
          }
        } else {
          const kids = item.c || [];
          if (kids.length === 1 && kids[0]?.t === "p") {
            li.append(renderInline(kids[0].c, opts));
          } else {
            li.append(renderAstBlocks(kids, opts, depth + 1));
          }
        }
        ul.append(li);
      }
      return ul;
    }

    case "table": {
      const tbl = el("table", "ve-rd__table");
      if (block.caption) {
        const cap = document.createElement("caption");
        cap.append(renderInline(block.caption, opts));
        tbl.append(cap);
      }
      const styles = block.colStyles || [];
      if (block.headers?.length) {
        const thead = tbl.createTHead();
        const tr = thead.insertRow();
        block.headers.forEach((hdr, ci) => {
          const th = el("th");
          if (styles[ci]?.includes("text-center")) th.style.textAlign = "center";
          if (styles[ci]?.includes("text-right")) th.style.textAlign = "right";
          if (Array.isArray(hdr)) {
            const plain = hdr.map(x => (typeof x === "string" ? x : "")).join("").trim();
            if (/^d\d+(?:\s*\+\s*d?\d+)*$/i.test(plain)) {
              th.append(makeRoller(plain, "1" + plain.toLowerCase()));
            } else {
              th.append(renderInline(hdr, opts));
            }
          } else if (hdr) {
            const sub = renderAstBlock(hdr, opts, depth + 1);
            if (sub) th.append(sub);
          }
          tr.append(th);
        });
      }
      const tbody = tbl.createTBody();
      for (const r of block.rows || []) {
        const tr = tbody.insertRow();
        const cells = Array.isArray(r) ? r : r.cells || [];
        cells.forEach((cell, ci) => {
          const td = tr.insertCell();
          if (styles[ci]?.includes("text-center")) td.style.textAlign = "center";
          if (styles[ci]?.includes("text-right")) td.style.textAlign = "right";
          let hasBlockChildren = false;
          if (Array.isArray(cell)) {
            td.append(renderInline(cell, opts));
          } else if (cell && typeof cell === "object" && cell.t === "cell") {
            if (cell.width) td.colSpan = cell.width;
            if (cell.roll) {
              const lo = cell.roll.exact ?? cell.roll.min;
              const hi = cell.roll.exact ?? cell.roll.max;
              if (lo != null) td.dataset.rollMin = String(lo);
              if (hi != null) td.dataset.rollMax = String(hi);
              if (!cell.c?.length && lo != null) {
                td.textContent = lo === hi ? String(lo) : `${lo}–${hi}`;
              }
            }
            if (Array.isArray(cell.c)) {
              if (cell.c.length && typeof cell.c[0] === "object" && cell.c[0]?.t && !["b", "i", "ref", "roll", "dc", "hit"].includes(cell.c[0].t)) {
                hasBlockChildren = true;
                td.append(renderAstBlocks(cell.c, opts, depth + 1));
              } else {
                td.append(renderInline(cell.c, opts));
              }
            }
          }
          const plainCell = (td.textContent || "").trim();
          if (
            td.dataset.rollMin != null ||
            (!hasBlockChildren &&
              plainCell.length >= 1 &&
              plainCell.length <= 12 &&
              /^(?:[+-]?\d[\d\s,./–—%-]*|\d*d\d+(?:\s*[+-]\s*\d+)?)$/i.test(plainCell))
          ) {
            td.classList.add("ve-rd__cell-num");
          }
        });
      }
      if (block.footnotes?.length) {
        const wrap = el("div", "ve-rd__b");
        wrap.append(tbl, renderAstBlocks(block.footnotes, opts, depth + 1));
        return wrap;
      }
      return tbl;
    }

    case "inset": {
      if (block.kind === "quote") {
        const box = el("blockquote", "ve-rd__b ve-rd__quote");
        box.append(renderAstBlocks(block.c, opts, depth + 1));
        if (block.by || block.from) {
          const cite = el("cite", "ve-rd__quote-by");
          cite.append("— ");
          if (block.by) cite.append(renderInline(block.by, opts));
          if (block.by && block.from) cite.append(", ");
          if (block.from) {
            const i = el("i");
            i.append(renderInline(block.from, opts));
            cite.append(i);
          }
          box.append(cite);
        }
        return box;
      }
      const isReadaloud = block.kind === "insetReadaloud";
      const box = el("div", "ve-rd__b ve-rd__b-inset" + (isReadaloud ? " ve-rd__b-inset--readaloud" : ""));
      if (isReadaloud && lang === "en") box.dataset.lang = "en";
      if (block.name) {
        const h = el("h4", "ve-rd__h ve-rd__h--2-inset");
        h.append(renderInline(block.name, opts));
        box.append(h);
      }
      box.append(renderAstBlocks(block.c, opts, depth + 1));
      if (block.by || block.from) {
        const cite = el("p", "ve-muted");
        cite.append("— ");
        if (block.by) cite.append(renderInline(block.by, opts));
        if (block.by && block.from) cite.append(", ");
        if (block.from) {
          const i = el("i");
          i.append(renderInline(block.from, opts));
          cite.append(i);
        }
        box.append(cite);
      }
      return box;
    }

    case "ability-formula": {
      const p = el("p", "ve-bold");
      const abText = (block.abilities || [])
        .map(a => ABILITY_LABELS[a]?.[lang] || a.toUpperCase())
        .join(lang === "en" ? " or " : "或");
      if (block.kind === "dc") {
        p.textContent =
          lang === "en"
            ? `${block.name || "Spell"} save DC = 8 + your proficiency bonus + your ${abText} modifier`
            : `${block.name || "法术"}豁免 DC = 8 + 你的熟练加值 + 你的${abText}调整值`;
      } else {
        p.textContent =
          lang === "en"
            ? `${block.name || "Spell"} attack modifier = your proficiency bonus + your ${abText} modifier`
            : `${block.name || "法术"}攻击加值 = 你的熟练加值 + 你的${abText}调整值`;
      }
      return p;
    }

    case "ability-generic": {
      const p = el("p", "ve-bold");
      if (block.name) p.append(`${block.name} = `);
      if (block.text) p.append(renderInline(block.text, opts));
      if (block.abilities?.length) {
        const abText = block.abilities
          .map(a => ABILITY_LABELS[a]?.[lang] || a.toUpperCase())
          .join(lang === "en" ? " or " : "或");
        const curTxt = p.textContent || "";
        if (lang === "en") {
          const sep = curTxt && !/\s$/.test(curTxt) ? " " : "";
          p.append(`${sep}${abText} modifier`);
        } else {
          p.append(`${abText}调整值`);
        }
      }
      return p;
    }

    case "ref-option": {
      const p = el("p");
      const label = block.label || block.rawRef || "";
      if (block.targetId) {
        const a = el("a", "", label);
        a.href = refHref(block.domain || "optional-features", block.kind || "optfeature", block.targetId, opts);
        a.dataset.entityId = block.targetId;
        a.dataset.hoverPage = DOMAIN_TO_PAGE[block.domain] || "optionalfeatures";
        p.append(a);
      } else if (label) {
        p.append(el("span", "ve-muted", label));
      }
      return p.childNodes.length ? p : null;
    }

    case "options": {
      const wrap = el("div", "ve-rd__b");
      const children = Array.isArray(block.c) ? block.c : [];
      let optList = null;
      const flushList = () => {
        if (optList && optList.childElementCount) wrap.append(optList);
        optList = null;
      };
      for (const ch of children) {
        if (ch && typeof ch === "object" && ch.t === "ref-option") {
          if (!optList) optList = el("ul", "ve-rd__list bk-opt-refs");
          const li = el("li", "ve-rd__li");
          const label = ch.label || ch.rawRef || "";
          if (ch.targetId) {
            const a = el("a", "", label);
            a.href = refHref(ch.domain || "optional-features", ch.kind || "optfeature", ch.targetId, opts);
            a.dataset.entityId = ch.targetId;
            a.dataset.hoverPage = DOMAIN_TO_PAGE[ch.domain] || "optionalfeatures";
            li.append(a);
          } else if (label) {
            li.append(el("span", "ve-muted", label));
          }
          if (li.childNodes.length) optList.append(li);
        } else {
          flushList();
          const node = renderAstBlock(ch, opts, depth + 1);
          if (node) wrap.append(node);
        }
      }
      flushList();
      return wrap.childNodes.length ? wrap : null;
    }

    case "image": {
      if (!block.path) return null;
      const url = mediaUrl(block.path);
      if (!url) return null;
      const fig = el("figure", "bk-img-native-body");
      const img = new Image();
      img.className = "ve-rd__image";
      img.loading = "lazy";
      img.decoding = "async";
      img.src = url;
      const titleStr = block.title ? renderInline(block.title, opts).textContent.trim() : "";
      img.alt = titleStr || "插图";
      img.addEventListener("error", () => tryImageMirror(img), {once: true});
      img.style.cursor = "zoom-in";
      img.onclick = () => {
        const dlg = document.getElementById("image-view");
        if (!dlg) return;
        const large = dlg.querySelector("img");
        large.src = img.currentSrc || img.src;
        large.alt = img.alt;
        showImageDialog(dlg, img);
      };
      fig.append(img);
      if (block.title || block.credit) {
        const cap = el("figcaption", "ve-rd__image-title ve-muted");
        if (block.title) cap.append(renderInline(block.title, opts));
        if (block.title && block.credit) cap.append(" · ");
        if (block.credit) cap.append(block.credit);
        fig.append(cap);
      }
      return fig;
    }

    case "gallery": {
      const wrap = el("div", "ve-rd__gallery");
      for (const im of block.images || []) {
        const node = renderAstBlock(im, opts, depth + 1);
        if (node) wrap.append(node);
      }
      return wrap;
    }

    case "embed": {
      const box = el("div", "ve-rd__b ve-rd__b-inset");
      if (block.targetId) {
        box.dataset.bookEmbed = block.targetId;
        if (opts.bookMode) box.dataset.statblockHash = block.targetId;
        const a = el("a", "ve-bold", block.name || block.targetId);
        const dom =
          block.prop === "monster"
            ? "monsters"
            : block.prop === "spell"
            ? "spells"
            : block.prop === "item"
            ? "items"
            : block.prop === "feat"
            ? "feats"
            : "variant-rules";
        a.href = refHref(dom, block.prop, block.targetId, opts);
        a.dataset.entityId = block.targetId;
        box.append(a);
      } else if (block.name) {
        box.append(el("b", "", `${block.name}${block.source ? ` (${block.source})` : ""}`));
      }
      return box;
    }

    default: {
      const wrap = el("div", "ve-rd__b");
      if (block.name) {
        const h = el("h4", "ve-rd__h");
        h.append(renderInline(block.name, opts));
        wrap.append(h);
      }
      if (Array.isArray(block.c)) {
        wrap.append(renderAstBlocks(block.c, opts, depth + 1));
      }
      return wrap.childNodes.length ? wrap : null;
    }
  }
}

export function renderAstBlocks(blocks, opts = {}, depth = 0) {
  const frag = document.createDocumentFragment();
  if (!Array.isArray(blocks)) return frag;
  for (const b of blocks) {
    const node = renderAstBlock(b, opts, depth);
    if (node) frag.append(node);
  }
  return frag;
}
