// Owner Reviews (`站长评价`) & Inline Highlighter Notes (`小批注`)
// Keyed on canonical `entityId` (`feat:xphb:crafter`, `subclass:...`) with transparent legacy key lookup.

import {el as element} from "./uni-dom.js?v=9704384460ab";
import {createSegmented, renderTierTag} from "./uni-ui.js?v=9704384460ab";

const ownerUrl = "/__owner/reviews";
const tiers = ["夯", "顶级", "大众化", "路边", "拉完了"];
const cat =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#e2c27a" d="M4.6 9.2 4.4 3.6l4.6 3.3a9.6 9.6 0 0 1 6 0l4.6-3.3-.2 5.6c.9 1.3 1.4 2.8 1.4 4.4 0 4.3-3.9 7.2-8.8 7.2s-8.8-2.9-8.8-7.2c0-1.6.5-3.1 1.4-4.4Z"/><ellipse cx="9" cy="13" rx="1.2" ry="1.6" fill="#270d0c"/><ellipse cx="15" cy="13" rx="1.2" ry="1.6" fill="#270d0c"/><path d="M11.2 16.2h1.6l-.8.8z" fill="#270d0c"/></svg>';

let owner = false;
let preview = false;
let active = false;
let styled = false;
let announced = null;
let tierKinds = null;
let legacyMap = new Map();
let data = null;
let target = null;
let section = null;
let ownerbar = null;
let draft = null;
let saving = false;
let publishing = false;
let notice = "";
let orphans = [];
let moving = null;
let lostPanel = null;

const kindNames = {
  feats: "专长",
  spells: "法术",
  backgrounds: "背景",
  races: "种族",
  optionalfeatures: "职业选项",
  items: "物品",
  subclasses: "子职",
};

const DOMAIN_PREFIX_TO_KIND = {
  feat: "feats",
  spell: "spells",
  background: "backgrounds",
  species: "races",
  subspecies: "races",
  "optional-feature": "optionalfeatures",
  item: "items",
  "base-item": "items",
  "magic-variant": "items",
  subclass: "subclasses",
  "alt-subclass": "subclasses",
};

function inferKind(key, entry) {
  if (entry?.kind) return entry.kind;
  if (key.includes("|")) return key.split("|", 1)[0];
  const prefix = key.split(":", 1)[0];
  return DOMAIN_PREFIX_TO_KIND[prefix] || prefix;
}

function rebuildIndex() {
  legacyMap = new Map();
  tierKinds = null;
  for (const [k, entry] of Object.entries(data?.entries || {})) {
    if (entry?.legacyKey) legacyMap.set(entry.legacyKey.toLowerCase(), k);
    if (entry?.entityId && entry.entityId !== k) legacyMap.set(entry.entityId, k);
  }
}

function resolveStoredKey(key, fallbackLegacy = null) {
  if (!data?.entries) return key;
  if (data.entries[key]) return key;
  const hit = legacyMap.get(key) || legacyMap.get(String(key).toLowerCase());
  if (hit && data.entries[hit]) return hit;
  if (fallbackLegacy) {
    if (data.entries[fallbackLegacy]) return fallbackLegacy;
    const hit2 = legacyMap.get(fallbackLegacy.toLowerCase());
    if (hit2 && data.entries[hit2]) return hit2;
  }
  return key;
}

function button(text, action, cls) {
  const el = element("button", cls, text);
  el.type = "button";
  el.onclick = action;
  return el;
}

function avatar() {
  const el = element("span", "zp-avatar");
  el.innerHTML = cat;
  return el;
}

function post(path, body) {
  return fetch(ownerUrl + path, {
    method: "POST",
    headers: {"Content-Type": "application/json", "X-Local-Reader": "1"},
    body: JSON.stringify(body),
  });
}

async function read(url) {
  try {
    const response = await fetch(url);
    if (response.ok) return await response.json();
  } catch {}
  return null;
}

async function load() {
  if (["127.0.0.1", "localhost", "::1"].includes(location.hostname) && !document.querySelector('meta[name="catalog-web"]')) {
    data = await read(ownerUrl);
    owner = !!data?.entries;
    if (owner) {
      rebuildIndex();
      refreshOrphans();
      document.addEventListener("mouseup", onSelection);
      document.addEventListener("keyup", event => {
        if (event.shiftKey) onSelection(event);
      });
    }
  }
  if (!owner) {
    const pubUrl = new URL("./curation/reviews.json", import.meta.url);
    const webMeta = document.querySelector('meta[name="catalog-web"]')?.content || "";
    pubUrl.searchParams.set("v", webMeta && webMeta !== "1" ? webMeta : String(Math.floor(Date.now() / 60000)));
    data = await read(pubUrl);
    rebuildIndex();
  }
  if (!owner && !Object.keys(data?.entries || {}).length) return;
  if (document.querySelector('link[href*="reviews.css"]')) {
    styled = true;
    render();
    return;
  }
  const css = element("link");
  css.rel = "stylesheet";
  css.href = new URL("./reviews.css?v=9704384460ab", import.meta.url);
  css.onload = () => {
    styled = true;
    render();
  };
  document.head.append(css);
}

let noteDraft = null;
let relinking = null;
let notesScope = null;
let lostNotes = [];
let placedNotes = 0;
let notePop = null;
let selTool = null;
const SKIP = ".zp-comments, .zp-pop, .zp-dot, .zp-noteedit, .zp-seltool, [hidden], .ve-hidden";

function dirty() {
  return (
    (draft && ["body", "tier", "rules"].some(key => draft.value[key] !== draft.initial[key])) ||
    (noteDraft && noteDraft.value !== noteDraft.initial)
  );
}

function protectUnload(event) {
  event.preventDefault();
  event.returnValue = true;
}

function syncUnload() {
  if (dirty() || saving) window.addEventListener("beforeunload", protectUnload);
  else window.removeEventListener("beforeunload", protectUnload);
}

export function canLeave() {
  if (saving) return false;
  if (dirty() && !window.confirm("有尚未保存的改动，要放弃吗？")) return false;
  if (draft || noteDraft) {
    draft = null;
    noteDraft?.box?.remove();
    noteDraft = null;
    syncUnload();
    render();
  }
  return true;
}

let reverting = false;
export function allowPopstate() {
  if (reverting) {
    reverting = false;
    return false;
  }
  if (canLeave()) return true;
  const open = draft || noteDraft;
  if (!open) return true;
  const offset = open.historyIndex - window.navigation?.currentEntry?.index;
  if (offset) {
    reverting = true;
    history.go(offset);
  } else {
    history.replaceState(open.historyState, "", open.url);
  }
  return false;
}

export function show(next, onPage) {
  target = next;
  active = onPage;
  render();
}

async function refreshOrphans() {
  const result = await read(ownerUrl + "/orphans");
  orphans = (result?.keys || []).filter(key => data?.entries?.[key]);
  if (moving && !orphans.includes(moving)) moving = null;
  if (lostPanel) paintLost();
  paintOwnerbar();
}

function entryLabel(key) {
  const entry = data.entries[key] || {};
  const kind = kindNames[inferKind(key, entry)] || "";
  const parent = entry.class_name ? entry.class_name + " · " : "";
  return `${kind} · ${parent}${entry.name || key}（${entry.source || "?"}）`;
}

function closeLost() {
  lostPanel?.remove();
  lostPanel = null;
  document.removeEventListener("pointerdown", lostOutside, true);
  ownerbar?.querySelector(".zp-ownerbar__lost")?.setAttribute("aria-expanded", "false");
}

function lostOutside(event) {
  if (!lostPanel?.contains(event.target) && !ownerbar?.contains(event.target)) closeLost();
}

function paintLost() {
  if (!orphans.length) return closeLost();
  const fresh = !lostPanel;
  lostPanel?.remove();
  lostPanel = element("aside", "zp-lost");
  lostPanel.setAttribute("aria-label", "失联的点评");
  const head = element("div", "zp-lost__head");
  head.append(element("b", "", `失联的点评（${orphans.length}）`), button("关闭", closeLost, "zp-lost__close"));
  const hint = element(
    "p",
    "zp-lost__hint",
    "这些点评对应的条目找不到了。打开它现在对应的条目，点「挂到这里」；不要的直接删掉。"
  );
  const list = element("ul");
  for (const key of orphans) {
    const entry = data.entries[key];
    const item = element("li");
    const title = element("div", "zp-lost__title");
    title.append(element("span", "", entryLabel(key)));
    const orphanTier = renderTierTag(entry.tier, tiers);
    if (orphanTier) title.append(orphanTier);
    const snippet = (entry.body || "").replace(/\s+/g, " ").trim();
    const actions = element("div", "zp-lost__actions");
    actions.append(
      button(moving === key ? "取消改挂" : "改挂…", () => {
        moving = moving === key ? null : key;
        notice = "";
        closeLost();
        render();
      }),
      button("删除", () => removeEntry(key))
    );
    item.append(title, element("p", "zp-lost__body", snippet.length > 60 ? snippet.slice(0, 60) + "…" : snippet), actions);
    list.append(item);
  }
  lostPanel.append(head, hint, list);
  document.body.append(lostPanel);
  ownerbar?.querySelector(".zp-ownerbar__lost")?.setAttribute("aria-expanded", "true");
  if (fresh) document.addEventListener("pointerdown", lostOutside, true);
}

async function removeEntry(key) {
  if (saving || !window.confirm(`删除「${entryLabel(key)}」的站长点评？`)) return;
  saving = true;
  try {
    const response = await post("/entry", {key, base_revision: data.revision, entry: null});
    if (!response.ok && response.status !== 409) throw new Error();
    data = await response.json();
    rebuildIndex();
    notice = response.status === 409 ? "点评在别的窗口改过，已载入最新内容" : "已删除 · 未发布";
  } catch {
    notice = "删除失败，请重试";
  } finally {
    saving = false;
  }
  await refreshOrphans();
  render();
}

async function attachHere() {
  if (saving || !moving) return;
  saving = true;
  const from = moving;
  try {
    const response = await post("/move", {from, to: target.key, base_revision: data.revision, metadata: target.metadata});
    if (!response.ok && response.status !== 409) throw new Error((await response.json().catch(() => ({}))).message);
    data = await response.json();
    rebuildIndex();
    if (response.status === 409) notice = "点评在别的窗口改过，已载入最新内容，请再试一次";
    else {
      notice = "已改挂 · 未发布";
      moving = null;
    }
  } catch (error) {
    notice = error.message || "改挂失败，请重试";
  } finally {
    saving = false;
  }
  await refreshOrphans();
  render();
}

// ---------- Inline Highlighter Notes (`小批注`) ----------
function textRoots() {
  if (!target?.anchor?.isConnected) return [];
  return target.textRoots ? target.textRoots() : [target.anchor];
}

function flatten(roots) {
  const chars = [];
  const at = [];
  for (const root of roots) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: nd => (nd.parentElement?.closest(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    });
    for (let nd; (nd = walker.nextNode()); ) {
      const text = nd.data;
      for (let i = 0; i < text.length; i++) {
        const c = text[i];
        if (!/\s/.test(c)) {
          chars.push(c);
          at.push(nd, i);
        }
      }
    }
  }
  return {flat: chars.join(""), at};
}

function locate(flat, note) {
  const needle = note.prefix + note.quote + note.suffix;
  const found = flat.indexOf(needle);
  if (found < 0 || flat.indexOf(needle, found + 1) >= 0) return null;
  const start = found + note.prefix.length;
  return [start, start + note.quote.length];
}

function blockOf(nd, roots) {
  const block = (nd.nodeType === 1 ? nd : nd.parentElement).closest("p, li, table, div, h1, h2, h3, h4, h5");
  return block && roots.some(root => root !== block && root.contains(block)) ? block : null;
}

function clearNotes() {
  closeNotePop();
  if (!notesScope) return;
  for (const dot of notesScope.querySelectorAll(".zp-dot")) dot.remove();
  const parents = new Set();
  for (const mark of notesScope.querySelectorAll(".zp-mark")) {
    parents.add(mark.parentNode);
    mark.replaceWith(...mark.childNodes);
  }
  for (const parent of parents) parent?.normalize();
  notesScope = null;
}

function paintNotes(entry) {
  lostNotes = [];
  placedNotes = 0;
  const notes = entry?.notes || [];
  const roots = textRoots();
  if (!notes.length) return true;
  if (!roots.length) return false;
  notesScope = target.noteScope || target.anchor;
  const {flat, at} = flatten(roots);
  const placed = [];
  for (const note of notes) {
    const span = locate(flat, note);
    if (span) placed.push({note, span});
    else lostNotes.push(note);
  }
  placed.sort((a, b) => a.span[0] - b.span[0]);
  const kept = [];
  for (const item of placed) {
    if (kept.length && item.span[0] < kept.at(-1).span[1]) lostNotes.push(item.note);
    else kept.push(item);
  }
  const segments = [];
  kept.forEach((item, index) => {
    item.number = index + 1;
    let last = null;
    for (let i = item.span[0]; i < item.span[1]; i++) {
      const nd = at[2 * i];
      const offset = at[2 * i + 1];
      if (last?.node === nd) last.end = offset + 1;
      else segments.push((last = {node: nd, start: offset, end: offset + 1, first: i, item}));
    }
    if (last) last.final = true;
  });
  segments.sort((a, b) => b.first - a.first);
  for (const segment of segments) {
    const {node: nd, start, end, item} = segment;
    if (end < nd.length) nd.splitText(end);
    const piece = start > 0 ? nd.splitText(start) : nd;
    const mark = element("span", "zp-mark");
    mark.dataset.note = item.note.id;
    piece.replaceWith(mark);
    mark.append(piece);
    if (!mark.closest("a")) {
      mark.onclick = event => {
        if (!getSelection().isCollapsed) return;
        event.preventDefault();
        openNote(item.note, item.number, mark);
      };
    }
    if (segment.final) {
      const dot = element("span", "zp-dot", String(item.number));
      dot.dataset.note = item.note.id;
      dot.setAttribute("role", "button");
      dot.tabIndex = 0;
      dot.title = "站长批注";
      dot.onclick = event => {
        event.preventDefault();
        event.stopPropagation();
        openNote(item.note, item.number, mark);
      };
      dot.onkeydown = event => {
        if (event.key === "Enter" || event.key === " ") dot.onclick(event);
      };
      (mark.closest("a") || mark).after(dot);
    }
  }
  placedNotes = kept.length;
  return true;
}

function closeNotePop() {
  notePop?.remove();
  notePop = null;
  document.removeEventListener("pointerdown", notePopOutside, true);
  document.removeEventListener("scroll", closeFixedPop, true);
  document.removeEventListener("keydown", notePopKey, true);
}

function notePopOutside(event) {
  if (!notePop?.contains(event.target) && !event.target.closest?.(".zp-dot, .zp-mark")) closeNotePop();
}
function closeFixedPop() {
  if (notePop && !notePop.classList.contains("zp-pop--inline")) closeNotePop();
}
function notePopKey(event) {
  if (event.key !== "Escape") return;
  event.stopPropagation();
  closeNotePop();
}

function openNote(note, number, mark) {
  const again = notePop?.dataset.note === note.id;
  closeNotePop();
  if (again) return;
  notePop = element("div", "zp-pop");
  notePop.dataset.note = note.id;
  notePop.setAttribute("role", "dialog");
  notePop.setAttribute("aria-label", `站长批注 ${number}`);
  const who = element("div", "zp-pop__who");
  const face = avatar();
  face.classList.add("sm");
  who.append(face, element("b", "", "站长"), element("span", "zp-pop__n", `批注 ${number}`));
  const text = element("div", "zp-pop__text");
  for (const line of note.text.replace(/\r\n?/g, "\n").split(/\n+/)) text.append(element("p", "", line));
  notePop.append(who, text);
  if (owner && !preview) {
    const actions = element("div", "zp-pop__actions");
    actions.append(
      button("编辑", () => {
        closeNotePop();
        openEditor({id: note.id, anchor: note, text: note.text});
      }),
      button("删除", () => {
        if (window.confirm(`删除批注「${note.shown}」？`)) saveNote({delete: note.id});
      })
    );
    notePop.append(actions);
  }
  const roots = textRoots();
  if (window.innerWidth < 720) {
    notePop.classList.add("zp-pop--inline");
    const block = blockOf(mark, roots);
    (block || mark.closest("a") || mark).after(notePop);
  } else {
    document.body.append(notePop);
    const marks = [...notesScope.querySelectorAll(`.zp-mark[data-note="${CSS.escape(note.id)}"]`)];
    const rect = (marks.at(-1) || mark).getBoundingClientRect();
    const width = notePop.offsetWidth;
    const height = notePop.offsetHeight;
    const left = Math.max(8, Math.min(rect.left - 14, window.innerWidth - width - 12));
    let top = rect.bottom + 9;
    if (top + height > window.innerHeight - 8 && rect.top - height - 9 > 8) {
      top = rect.top - height - 9;
      notePop.classList.add("zp-pop--above");
    }
    notePop.style.left = left + "px";
    notePop.style.top = top + "px";
    notePop.style.setProperty("--arrow", Math.max(10, Math.min(rect.left - left + 8, width - 20)) + "px");
    document.addEventListener("scroll", closeFixedPop, true);
  }
  document.addEventListener("pointerdown", notePopOutside, true);
  document.addEventListener("keydown", notePopKey, true);
}

function anchorOf(range) {
  const roots = textRoots();
  const inside = nd => roots.some(root => root.contains(nd)) && !(nd.nodeType === 1 ? nd : nd.parentElement)?.closest(SKIP);
  if (!roots.length || !inside(range.startContainer) || !inside(range.endContainer)) return null;
  const {flat, at} = flatten(roots);
  let start = -1;
  let end = -1;
  const hits = new Map();
  for (let i = 0; i < at.length / 2; i++) {
    const nd = at[2 * i];
    const offset = at[2 * i + 1];
    let hit = hits.get(nd);
    if (hit === undefined) hits.set(nd, (hit = range.intersectsNode(nd)));
    if (!hit || range.comparePoint(nd, offset) !== 0 || range.comparePoint(nd, offset + 1) !== 0) continue;
    if (start < 0) start = i;
    end = i + 1;
  }
  if (start < 0) return null;
  const quote = flat.slice(start, end);
  if (quote.length > 300) return {error: "选得太长了，批注最多挂在 300 个字上"};
  for (const mark of notesScope?.querySelectorAll(".zp-mark") || []) {
    if (range.intersectsNode(mark) && mark.dataset.note !== relinking) return {error: "这里已经有批注了"};
  }
  for (const size of [20, 30, 40]) {
    const anc = {quote, prefix: flat.slice(Math.max(0, start - size), start), suffix: flat.slice(end, end + size)};
    if (locate(flat, anc)) {
      anc.shown = range.toString().replace(/\s+/g, " ").trim().slice(0, 400) || quote;
      return anc;
    }
  }
  return {error: "这段文字在正文里重复出现，请多选几个字"};
}

function hideSelTool() {
  selTool?.remove();
  selTool = null;
  document.removeEventListener("scroll", hideSelTool, true);
}

function onSelection(event) {
  if (event?.target?.closest?.(".zp-seltool, .zp-noteedit, .zp-pop, textarea, input")) return;
  setTimeout(() => {
    hideSelTool();
    if (!owner || preview || !active || !target || saving) return;
    const selection = getSelection();
    if (!selection.rangeCount || selection.isCollapsed) return;
    const range = selection.getRangeAt(0);
    const anc = anchorOf(range);
    if (!anc) return;
    const rect = [...range.getClientRects()].find(r => r.width) || range.getBoundingClientRect();
    selTool = element("div", "zp-seltool");
    const effKey = resolveStoredKey(target.key, target.legacyKey);
    if (anc.error) {
      selTool.classList.add("zp-seltool--note");
      selTool.textContent = anc.error;
    } else {
      const face = avatar();
      face.classList.add("sm");
      const lost = relinking && (data.entries[effKey]?.notes || []).find(n => n.id === relinking);
      const go = button(lost ? "把批注挂到这里" : "加批注", () => {
        hideSelTool();
        getSelection().removeAllRanges();
        if (lost) saveNote({note: {...anc, id: lost.id, text: lost.text}});
        else openEditor({anchor: anc, text: ""});
      });
      go.prepend(face);
      go.onpointerdown = ev => ev.preventDefault();
      selTool.append(go);
    }
    document.body.append(selTool);
    selTool.style.left = Math.max(8, Math.min(rect.left - 6, window.innerWidth - selTool.offsetWidth - 8)) + "px";
    selTool.style.top = Math.min(window.innerHeight - selTool.offsetHeight - 8, Math.max(8, rect.top - selTool.offsetHeight - 8)) + "px";
    document.addEventListener("scroll", hideSelTool, true);
  });
}

function openEditor({id, anchor: anc, text}) {
  const effKey = resolveStoredKey(target.key, target.legacyKey);
  noteDraft = {
    key: effKey,
    id,
    anchor: {quote: anc.quote, prefix: anc.prefix, suffix: anc.suffix, shown: anc.shown},
    value: text,
    initial: text,
    historyIndex: window.navigation?.currentEntry?.index,
    historyState: history.state,
    url: location.href,
  };
  closeNotePop();
  placeEditor(true);
  syncUnload();
}

function placeEditor(focus) {
  noteDraft.box?.remove();
  const roots = textRoots();
  const {flat, at} = flatten(roots);
  const span = locate(flat, noteDraft.anchor);
  const box = element("form", "zp-noteedit");
  noteDraft.box = box;
  const head = element("div", "zp-noteedit__head");
  const face = avatar();
  face.classList.add("sm");
  head.append(face, element("b", "", noteDraft.id ? "改批注" : "加批注"), element("q", "", noteDraft.anchor.shown));
  const textarea = element("textarea");
  textarea.setAttribute("aria-label", "批注内容");
  textarea.placeholder = "站长想说的一句话";
  textarea.value = noteDraft.value;
  textarea.oninput = () => {
    noteDraft.value = textarea.value;
    syncUnload();
  };
  textarea.onkeydown = event => {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) box.requestSubmit();
    if (event.key === "Escape") cancelEditor();
  };
  const bar = element("div", "zp-noteedit__bar");
  const submit = element("button", "primary", "保存");
  submit.type = "submit";
  bar.append(element("span", "", "Ctrl + Enter 保存"), button("取消", cancelEditor), submit);
  box.append(head, textarea, bar);
  box.onsubmit = event => {
    event.preventDefault();
    if (!noteDraft.value.trim()) return textarea.focus();
    saveNote({note: {...noteDraft.anchor, ...(noteDraft.id ? {id: noteDraft.id} : {}), text: noteDraft.value}});
  };
  const nd = span ? at[2 * (span[1] - 1)] : null;
  const block = nd && blockOf(nd, roots);
  if (block) block.after(box);
  else if (nd) (nd.parentElement.closest("a") || nd.parentElement).after(box);
  else (section || target.anchor).prepend(box);
  if (focus) {
    textarea.focus();
    box.scrollIntoView({block: "nearest"});
  }
}

function cancelEditor() {
  if (noteDraft && noteDraft.value !== noteDraft.initial && !window.confirm("批注还没保存，要放弃吗？")) return;
  noteDraft?.box?.remove();
  noteDraft = null;
  syncUnload();
}

async function saveNote(change) {
  if (saving) return;
  saving = true;
  syncUnload();
  const effKey = resolveStoredKey(target.key, target.legacyKey);
  try {
    const response = await post("/note", {key: effKey, base_revision: data.revision, metadata: target.metadata, ...change});
    if (!response.ok && response.status !== 409) throw new Error((await response.json().catch(() => ({}))).message);
    data = await response.json();
    rebuildIndex();
    if (response.status === 409) notice = "点评在别的窗口改过，已载入最新内容，请再保存一次";
    else {
      notice = change.delete ? "批注已删除 · 未发布" : "批注已保存 · 未发布";
      noteDraft?.box?.remove();
      noteDraft = null;
      relinking = null;
    }
  } catch (error) {
    notice = error.message || "批注保存失败，请重试";
  } finally {
    saving = false;
    syncUnload();
  }
  render();
}

function lostNotesBox() {
  const box = element("div", "zp-lostnotes");
  box.append(
    element(
      "p",
      "zp-lostnotes__h",
      `有 ${lostNotes.length} 条批注在正文里找不到了。选「重挂」后在正文里选中新的位置；不要的直接删掉。`
    )
  );
  const list = element("ul");
  for (const note of lostNotes) {
    const item = element("li");
    item.append(element("q", "", note.shown), element("span", "zp-lostnotes__text", note.text.replace(/\s+/g, " ").slice(0, 80)));
    const actions = element("span", "zp-lostnotes__actions");
    actions.append(
      button(relinking === note.id ? "取消重挂" : "重挂…", () => {
        relinking = relinking === note.id ? null : note.id;
        notice = relinking ? "在正文里选中新的位置，点「把批注挂到这里」" : "";
        render();
      }),
      button("删除", () => {
        if (window.confirm(`删除批注「${note.shown}」？`)) saveNote({delete: note.id});
      })
    );
    item.append(actions);
    list.append(item);
  }
  box.append(list);
  return box;
}

function edit(entry, effKey) {
  const initial = {tier: entry?.tier ?? null, body: entry?.body ?? "", rules: entry?.rules ?? "5.5e"};
  draft = {
    key: effKey,
    baseRevision: data.revision,
    value: {...initial},
    initial,
    url: location.href,
    historyIndex: window.navigation?.currentEntry?.index,
    historyState: history.state,
  };
  notice = "";
  render();
  const textarea = section?.querySelector("textarea");
  textarea?.setSelectionRange(0, 0);
  textarea?.focus();
}

async function save(entryPayload, effKey) {
  if (saving) return;
  saving = true;
  syncUnload();
  for (const control of section?.querySelectorAll("button, textarea") || []) control.disabled = true;
  let failed = false;
  try {
    const response = await post("/entry", {key: effKey, base_revision: draft?.baseRevision ?? data.revision, entry: entryPayload});
    if (!response.ok && response.status !== 409) throw new Error();
    data = await response.json();
    rebuildIndex();
    notice = response.status === 409 ? "这条在别的窗口改过，已载入最新内容" : "已保存 · 未发布";
    draft = null;
  } catch {
    notice = "保存失败，请重试";
    failed = true;
  } finally {
    saving = false;
    syncUnload();
    if (failed && section) {
      for (const control of section.querySelectorAll("button, textarea")) control.disabled = false;
      paintOwnerbar();
    } else render();
  }
}

function comment(entry, editable, effKey) {
  const wrapper = element("div", "zp-comment");
  const content = element("div");
  const meta = element("div", "zp-comment__meta");
  meta.append(element("b", "", "站长"));
  const entryTier = renderTierTag(entry.tier, tiers);
  if (entryTier) meta.append(entryTier);
  const stamp = entry.updated || entry.created;
  if (stamp) {
    const date = element("time", "", stamp.slice(0, 10));
    date.dateTime = stamp;
    meta.append(date);
  }
  if (editable) {
    const actions = element("span", "zp-comment__actions");
    actions.append(
      button("编辑", () => edit(entry, effKey)),
      button("删除", () => {
        const notes = entry.notes?.length;
        if (!window.confirm(notes ? `删除这条站长点评？正文里的 ${notes} 条批注会保留。` : "删除这条站长点评？")) return;
        save(notes ? {...target.metadata, tier: null, body: "", rules: entry.rules} : null, effKey);
      })
    );
    meta.append(actions);
  }
  const body = element("div", "zp-comment__body");
  for (const paragraph of (entry.body || "").replace(/\r\n?/g, "\n").split(/\n(?:[ \t]*\n)+/)) {
    body.append(element("p", "", paragraph));
  }
  const foot = element("div", "zp-comment__foot");
  if (placedNotes) foot.append(element("span", "", `正文里还有 ${placedNotes} 条批注`));
  foot.append(element("span", "", `按 ${entry.rules || "5.5e"} 规则`));
  content.append(meta, body, foot);
  wrapper.append(avatar(), content);
  return wrapper;
}

function composer(effKey) {
  const {value} = draft;
  const wrapper = element("div", "zp-compose");
  const form = element("form", "zp-compose__box");
  const tierRow = element("div", "zp-compose__tiers", "档位");
  const tierButtons = tiers.map((name, tier) => {
    const control = button(
      name,
      () => {
        value.tier = value.tier === tier ? null : tier;
        syncChoices();
      },
      "zp-tier-tag"
    );
    control.dataset.t = tier;
    return control;
  });
  tierRow.append(...tierButtons);
  const body = element("textarea");
  body.setAttribute("aria-label", "点评正文");
  body.placeholder = "写下站长点评";
  body.value = value.body;
  body.oninput = () => {
    value.body = body.value;
    syncUnload();
  };
  const bar = element("div", "zp-compose__bar");
  const rulesSeg = createSegmented({
    cls: "seg-track",
    buttonCls: "zp-compose__rules",
    valueAttr: "rule",
    ariaLabel: "规则版本",
    value: value.rules,
    options: ["5.5e", "5e"].map(rule => ({value: rule, label: rule})),
    onChange(rule) {
      value.rules = rule;
      syncChoices();
    },
  });
  function syncChoices() {
    tierButtons.forEach((el, idx) => el.setAttribute("aria-pressed", String(value.tier === idx)));
    rulesSeg.setValue(value.rules, {animate: false});
    syncUnload();
  }
  syncChoices();
  const submit = element("button", "primary", "保存");
  submit.type = "submit";
  const hint = element("span", "zp-compose__hint", (placedNotes ? `批注 ${placedNotes} 条 · ` : "") + "在正文里选中文字就能加批注");
  bar.append(rulesSeg.root, hint, button("取消", canLeave, "zp-compose__cancel"), submit);
  form.append(tierRow, body, bar);
  form.onsubmit = event => {
    event.preventDefault();
    save({...target.metadata, ...value}, effKey);
  };
  wrapper.append(avatar(), form);
  return wrapper;
}

async function publish() {
  if (publishing || saving || !window.confirm("发布已经保存的站长点评？")) return;
  publishing = true;
  notice = "正在发布…";
  paintOwnerbar();
  try {
    const status = await (await post("/publish", {})).json();
    notice = status.message || "已发布";
    if (status.reviews?.revision >= data.revision) {
      data = status.reviews;
      rebuildIndex();
      if (!draft && !saving) render();
      else paintOwnerbar();
    } else paintOwnerbar();
    if (status.state === "uploading") {
      for (let i = 0; i < 60; i++) {
        await new Promise(resolve => setTimeout(resolve, 1000));
        const cur = await read(ownerUrl + "/publish-status");
        if (!cur) break;
        notice = cur.message || notice;
        paintOwnerbar();
        if (cur.state !== "uploading") break;
      }
    }
  } catch {
    notice = "发布失败，请重试";
  } finally {
    publishing = false;
    paintOwnerbar();
  }
}

function leavePreview(event) {
  if (event.key !== "Escape") return;
  preview = false;
  window.removeEventListener("keydown", leavePreview);
  render();
  ownerbar?.querySelector("button")?.focus();
}

function announce() {
  if (!styled || data === announced) return;
  announced = data;
  tierKinds = null;
  queueMicrotask(() => document.dispatchEvent(new Event("uni-reviews")));
}

export const tierNames = tiers;

export function tierOf(key) {
  if (!key || !data?.entries) return null;
  const eff = resolveStoredKey(key);
  const tier = data.entries[eff]?.tier;
  return Number.isInteger(tier) && tiers[tier] ? tier : null;
}

export function kindHasTiers(kind) {
  if (!styled) return false;
  if (!tierKinds) {
    tierKinds = new Set();
    for (const [k, entry] of Object.entries(data?.entries || {})) {
      if (Number.isInteger(entry.tier)) tierKinds.add(inferKind(k, entry));
    }
  }
  return tierKinds.has(kind);
}

function paintOwnerbar() {
  announce();
  ownerbar?.remove();
  ownerbar = null;
  if (!owner || preview || !active) return;
  ownerbar = element("aside", "zp-ownerbar");
  const status = element("span", "zp-ownerbar__status", notice);
  status.setAttribute("role", "status");
  const view = button("预览访客视图", () => {
    if (!canLeave()) return;
    preview = true;
    window.addEventListener("keydown", leavePreview);
    render();
  });
  const unpublished = data.unpublished_count ?? 0;
  const idle = unpublished === 0 && !moving && !orphans.length && !notice;
  if (idle) ownerbar.dataset.idle = "1";
  const publishBtn = button("发布", publish);
  publishBtn.disabled = publishing || unpublished === 0;
  ownerbar.append(element("i"), element("b", "", "站长模式"), element("span", "zp-ownerbar__count", `${unpublished} 条未发布`));
  if (moving && data.entries[moving]) {
    ownerbar.append(
      element("span", "zp-ownerbar__moving", `正在改挂「${data.entries[moving].name}」`),
      button("取消改挂", () => {
        moving = null;
        render();
      })
    );
  } else if (orphans.length) {
    const lost = button(`失联 ${orphans.length} 条`, () => (lostPanel ? closeLost() : paintLost()), "zp-ownerbar__lost");
    lost.setAttribute("aria-expanded", String(!!lostPanel));
    ownerbar.append(lost);
  }
  ownerbar.append(status, view, publishBtn);
  document.body.append(ownerbar);
}

function render() {
  section?.remove();
  section = null;
  hideSelTool();
  clearNotes();
  const effKey = target ? resolveStoredKey(target.key, target.legacyKey) : null;
  if (noteDraft && noteDraft.key !== effKey) {
    noteDraft.box?.remove();
    noteDraft = null;
    syncUnload();
  }
  if (relinking && !data?.entries?.[effKey]?.notes?.some(n => n.id === relinking)) relinking = null;
  paintOwnerbar();
  if (!target?.anchor?.isConnected || !data) return;

  const entry = data.entries?.[effKey];
  const editable = owner && !preview;
  const readyNotes = paintNotes(entry);
  const said = entry && ((entry.body || "").trim() || Number.isInteger(entry.tier));
  if (!said && !editable) return;

  section = element("section", "zp-comments");
  const heading =
    target.metadata?.kind === "subclasses" && target.metadata.name ? `站长点评 · ${target.metadata.name}` : "站长点评";
  if (editable && draft?.key === effKey) {
    section.append(element("h2", "zp-comments__h", heading), composer(effKey));
  } else if (said) {
    section.append(element("h2", "zp-comments__h", heading), comment(entry, editable, effKey));
  } else {
    section.append(
      button("＋ 写站长点评", () => edit(entry, effKey), "zp-comment__write"),
      element("span", "zp-comment__tip", (placedNotes ? `正文里有 ${placedNotes} 条批注 · ` : "") + "在正文里选中文字可以加批注")
    );
    const moved = moving && data.entries[moving];
    if (moved && inferKind(moving, moved) === target.metadata?.kind) {
      section.append(button(`把「${moved.name}」的点评挂到这里`, attachHere, "zp-comment__write zp-comment__attach"));
    }
  }
  if (editable && readyNotes && lostNotes.length) section.append(lostNotesBox());
  if (target.after) target.anchor.after(section);
  else target.anchor.append(section);
  if (editable && noteDraft) placeEditor(false);
}

const loading = load();
export const ready = () => loading;
export const entries = () => data?.entries || {};
export const editable = () => owner && !preview;
export const stylesheet = () => styled;

export async function setTier(key, tier) {
  const effKey = resolveStoredKey(key);
  const entry = data?.entries?.[effKey];
  if (!owner || preview || saving || !entry || entry.tier === tier) return false;
  if ((draft || noteDraft) && !canLeave()) return false;
  saving = true;
  try {
    const {created, updated, notes, ...rest} = entry;
    const response = await post("/entry", {key: effKey, base_revision: data.revision, entry: {...rest, tier}});
    if (!response.ok && response.status !== 409) throw new Error();
    data = await response.json();
    rebuildIndex();
    notice = response.status === 409 ? "点评在别的窗口改过，已载入最新内容" : "已改档 · 未发布";
  } catch {
    notice = "改档失败，请重试";
  } finally {
    saving = false;
  }
  render();
  return true;
}
