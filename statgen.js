// @ts-check
// Ability Score Generator (`statgen.html`) — Wired to `5etools-uni` `tools/statgen.json`
import {captureListMotion, captureSelections, enter, foldElement, resizeElement, retireDialog} from "./kit/motion.js?v=2e41ee97c5a0";
import {createSegmented} from "./kit/uni-ui.js?v=2e41ee97c5a0";
import {
  abilities, modes, entities, baseKey, choiceKey, int, cap, modifier, rule, defaultRules,
  featCount, featSetKey, loadState, saveState, scores, remaining, resetMode,
  clampPointBuy, getEntity, selectEntityAbility, stateNum, stateChoices,
} from "./statgen-state.js?v=2e41ee97c5a0";
import {readState, writeState, downloadState} from "./statgen-storage.js?v=2e41ee97c5a0";
import {fileActions, modeOptions, panel, getLabels} from "./statgen-view.js?v=2e41ee97c5a0";
import {openPicker} from "./statgen-picker.js?v=2e41ee97c5a0";
import {openActionMenu} from "./kit/uni-select.js?v=2e41ee97c5a0";
import {closestEl, preserveScroll} from "./kit/uni-dom.js?v=2e41ee97c5a0";
import {evaluateRoll} from "./item-interactions.js?v=2e41ee97c5a0";
import {renderEntityCard} from "./card-renderer.js?v=2e41ee97c5a0";
import {loadEntityById} from "./data-client.js?v=2e41ee97c5a0";

/** @typedef {import("../types/uni.js").ManifestData} ManifestData */
/** @typedef {import("../types/uni.js").UniLang} UniLang */
/** @typedef {import("../types/uni.js").StatgenData} StatgenData */
/** @typedef {import("../types/uni.js").StatgenState} StatgenState */
/** @typedef {import("../types/uni.js").StatgenEntityRow} StatgenEntityRow */
/** @typedef {import("./statgen-state.js?v=2e41ee97c5a0").StatgenMode} StatgenMode */
/** @typedef {import("./statgen-picker.js?v=2e41ee97c5a0").StatgenPickerKind} StatgenPickerKind */

const overLimit = "In general, you can't increase an ability score above 20.";
/** @param {any} value */
const isSave = value => Boolean(value?.state && typeof value.state === "object" && !Array.isArray(value.state));

/** @returns {{mode: StatgenMode; saved: any}} */
function bookmark() {
  const [tab, code] = location.hash.slice(1).split(",", 2);
  let saved;
  if (code) {
    try { saved = JSON.parse(decodeURIComponent(code)); } catch {}
  }
  const mode = modes.includes(/** @type {StatgenMode} */ (tab)) ? /** @type {StatgenMode} */ (tab) : modes[0];
  return {mode, saved};
}

/**
 * @param {StatgenState} state
 * @param {number} direction
 */
function adjacentRule(state, direction) {
  const ordered = state.pb_rules.map(r => r.entity).sort((a, b) => direction * (b.score - a.score));
  const [end, prev] = ordered;
  const delta = prev ? end.cost - prev.cost : direction;
  return rule(end.score + direction, direction < 0 ? Math.max(0, end.cost + Math.min(delta, 0)) : end.cost + (delta >= 0 ? delta : 1));
}

/**
 * @param {string} raw
 * @param {number} before
 * @param {number} fallback
 */
function numberEdit(raw, before, fallback) {
  const text = raw.trim();
  if (!text) return fallback;
  const forced = text.startsWith("=");
  const relative = !forced && (before < 0 ? /^[+/*^]/ : /^[-+/*^]/).test(text);
  const body = forced || relative ? text.slice(1).trim() : text;
  if (!relative && Number.isFinite(Number(body))) return int(body);
  try {
    const value = relative ? evaluateRoll(body).total : null;
    const expression = relative ? String(before || 0) + text[0] + String(value) : body;
    return int(evaluateRoll(expression).total, fallback);
  } catch {
    return fallback;
  }
}

/** @param {StatgenState} state */
function randomPointBuy(state) {
  resetMode(state, "pointbuy");
  clampPointBuy(state);
  const keys = abilities.map(ab => "pb_" + ab);
  /** @type {Record<string, number>} */
  const draft = Object.fromEntries(keys.map(key => [key, stateNum(state, key) ?? 8]));
  let available = [...keys];
  for (let i = 0; i < 10000 && available.length && remaining(state, draft) > 0; i++) {
    const key = available[Math.floor(Math.random() * available.length)];
    draft[key]++;
    if (!state.pb_rules.some(r => r.entity.score === draft[key]) || remaining(state, draft) < 0) {
      draft[key]--;
      available = available.filter(k => k !== key);
    }
  }
  if (remaining(state, draft) === 0) Object.assign(state, draft);
}

/**
 * @param {StatgenData} raw
 * @param {string} scopeMode
 * @param {string} style
 * @returns {StatgenData}
 */
function projectStatgenData(raw, scopeMode, style) {
  const classic = style === "classic";
  const allowAll = ["all", "manual"].includes(scopeMode);
  /** @param {StatgenEntityRow} r */
  const filterRow = r => {
    const visScope = allowAll ? true : !!(r.official || r.good);
    const visEd = classic ? r.edition !== "2024" : true;
    return {...r, visible: visScope && visEd};
  };
  return {
    ...raw,
    classicAllowed: classic,
    races: (raw.races || []).map(filterRow),
    backgrounds: (raw.backgrounds || []).map(filterRow),
    feats: (raw.feats || []).map(filterRow),
  };
}

/**
 * @param {{root: HTMLElement; signal: AbortSignal; manifest: ManifestData; data: StatgenData; mode: string; edition?: string; lang?: UniLang}} ctx
 */
export async function showStatgen(ctx) {
  const {root, signal, manifest} = ctx;
  const lang = ctx.lang === "en" ? "en" : "zh";
  /**
   * @param {string} zh
   * @param {string} en
   * @returns {string}
   */
  const L = (zh, en) => (lang === "en" ? en : zh);
  const modeLabels = getLabels(lang);
  let stylePref = ctx.edition === "14" ? "classic" : "one";
  try {
    const cfg = JSON.parse(localStorage.getItem("5etools-uni.statgenConfig") || "{}");
    if (cfg?.styleSwitcher?.style) stylePref = cfg.styleSwitcher.style;
  } catch {}

  let data = projectStatgenData(ctx.data, ctx.mode, stylePref);
  const start = bookmark();
  let mode = start.mode;
  /** @type {string | undefined} */
  let storageError;
  let initial = start.saved;
  if (!isSave(initial)) {
    try { initial = await readState(); } catch (error) { storageError = error instanceof Error ? error.message : String(error); }
  }
  if (signal.aborted) return;

  let state = loadState(data, initial), pendingSave = 0, statusTimer = 0, rolling = false;
  /** @type {Record<StatgenPickerKind, Map<number, Map<string, number>>>} */
  const filters = {races: new Map(), backgrounds: new Map(), feats: new Map()};
  /** @type {WeakMap<HTMLElement, number>} */
  const editStarts = new WeakMap();

  const page = document.createElement("section");
  page.className = "sg-page";
  const pane = document.createElement("div");
  pane.className = "sg-pane";
  pane.dataset.scrollPreserve = "sg-pane";
  const column = document.createElement("div");
  column.className = "sg-body";
  const heading = document.createElement("h2");
  heading.className = "sg-mode-heading";
  column.append(heading, pane);
  const tabs = document.createElement("div");
  tabs.className = "sg-tabs";
  const status = document.createElement("output");
  status.className = "sg-status";
  status.setAttribute("role", "status");
  const file = Object.assign(document.createElement("input"), {type: "file", accept: ".json,application/json", hidden: true});
  file.dataset.sg = "file";
  const modeTabs = createSegmented({
    cls: "sg-modes",
    buttonCls: "sg-btn sg-tab",
    valueAttr: "mode",
    ariaLabel: L("生成方式", "Generation mode"),
    value: mode,
    options: modeOptions(lang),
    onClickOption(next) {
      changeMode(next);
      return false;
    },
  });
  tabs.append(modeTabs.root, fileActions(lang));
  page.append(tabs, column, status, file);
  root.replaceChildren(page);
  root.scrollTop = 0;

  const rulesControl = document.createElement("label");
  rulesControl.innerHTML = `${L("属性值生成规则", "Ability score rules")} <select aria-label="${L("属性值生成规则", "Ability score rules")}"><option value="one">${L("新版 (5.5e/2024)", "Modern (5.5e/2024)")}</option><option value="classic">${L("旧版 (5e/2014)", "Classic (5e/2014)")}</option></select>`;
  const rulesSelect = /** @type {HTMLSelectElement} */ (rulesControl.querySelector("select"));
  rulesSelect.value = data.classicAllowed ? "classic" : "one";
  document.getElementById("settings-panel")?.append(rulesControl);

  /**
   * @param {string} message
   * @param {boolean} [error]
   */
  function notice(message, error = false) {
    if (signal.aborted) return;
    status.textContent = message;
    status.classList.toggle("sg-status-error", error);
    clearTimeout(statusTimer);
    statusTimer = setTimeout(() => { status.textContent = ""; }, 3500);
  }
  function save() {
    clearTimeout(pendingSave);
    pendingSave = 0;
    writeState(saveState(state, data)).catch(error => notice(error instanceof Error ? error.message : String(error), true));
  }
  function update(rebuild = true) {
    if (rebuild) render();
    else refresh();
    clearTimeout(pendingSave);
    pendingSave = setTimeout(save, 100);
  }
  function flush() { if (pendingSave) save(); }
  signal.addEventListener("abort", () => { flush(); clearTimeout(statusTimer); rulesControl.remove(); }, {once: true});
  window.addEventListener("pagehide", flush, {signal});

  rulesSelect.addEventListener("change", () => {
    const style = rulesSelect.value;
    const saved = saveState(state, data);
    try {
      const config = JSON.parse(localStorage.getItem("5etools-uni.statgenConfig") || "null") || {};
      config.styleSwitcher = {...config.styleSwitcher, style};
      localStorage.setItem("5etools-uni.statgenConfig", JSON.stringify(config));
    } catch {}
    data = projectStatgenData(ctx.data, ctx.mode, style);
    Object.values(filters).forEach(f => f.clear());
    state = loadState(data, saved);
    update();
  }, {signal});

  /** @param {string} next */
  function changeMode(next) {
    const mNext = /** @type {StatgenMode} */ (next);
    if (!modes.includes(mNext) || mode === mNext) return;
    history.pushState(history.state, "", "#" + mNext);
    mode = mNext;
    render(false);
  }

  /**
   * @param {HTMLElement | null} host
   * @param {StatgenPickerKind} kind
   * @param {string} hash
   */
  async function renderPreview(host, kind, hash) {
    if (!host) return;
    try {
      const loaded = await loadEntityById(hash, kind);
      if (!host.isConnected || signal.aborted) return;
      if (loaded?.entity) {
        const {table} = renderEntityCard(loaded.entity, loaded.page || kind, {
          manifest,
          preferredLang: ctx.lang || "zh",
          preview: true,
        });
        resizeElement(host, () => host.replaceChildren(table));
      } else {
        host.textContent = data[kind]?.find(e => e.hash === hash)?.name || "";
      }
    } catch (error) {
      if (host.isConnected) host.textContent = error instanceof Error ? error.message : String(error);
    }
  }

  /**
   * Cards already on screen move over to the rebuilt pane instead of loading again.
   * @param {Map<string | undefined, HTMLElement>} shown
   */
  function previews(shown) {
    for (const [ns, kind, suffix] of entities) {
      const entry = getEntity(data, state, ns);
      if (!entry || !state["common_isPreview" + suffix]) continue;
      const host = /** @type {HTMLElement | null} */ (pane.querySelector(`[data-preview="${ns}"]`));
      const old = shown.get(entry.hash);
      if (old && host) {
        host.replaceWith(old);
        foldElement(old, true);
        continue;
      }
      if (host) host.dataset.hash = entry.hash;
      renderPreview(host, kind, entry.hash);
    }
  }

  function render(keepScroll = true) {
    const openPickerDlg = page.querySelector(".sg-picker");
    if (openPickerDlg instanceof HTMLDialogElement) openPickerDlg.close();
    modeTabs.setValue(mode);
    heading.textContent = modeLabels[modes.indexOf(mode)];
    pane.dataset.mode = mode;
    const settle = keepScroll ? [captureListMotion(pane, ".sg-grid > *, .sg-asi > *, .sg-entity-list > *"), captureSelections(pane, ".sg-active")] : [() => enter(pane, {ms: 220})];
    const shown = new Map([.../** @type {NodeListOf<HTMLElement>} */ (pane.querySelectorAll("[data-preview][data-hash]"))].map(host => [host.dataset.hash, host]));
    preserveScroll(keepScroll ? [root, pane] : null, () => {
      pane.innerHTML = panel(data, state, mode, lang);
      refresh();
      previews(shown);
      if (!keepScroll) pane.scrollTop = 0;
    });
    for (const finish of settle) finish();
  }

  function refresh() {
    const result = scores(data, state, mode);
    const total = /** @type {NodeListOf<HTMLInputElement>} */ (pane.querySelectorAll('[data-sg="total"]'));
    const mod = /** @type {NodeListOf<HTMLInputElement>} */ (pane.querySelectorAll('[data-sg="modifier"]'));
    abilities.forEach((ab, i) => {
      const n = result[ab];
      total[i].value = String(n);
      total[i].classList.toggle("sg-error", n > 20);
      total[i].title = n > 20 ? L("通常情况下，属性值不能超过 20。", overLimit) : "";
      mod[i].value = modifier(n);
      state["common_export_" + ab] = n;
    });
    state.pb_points = remaining(state);
    const budget = /** @type {HTMLInputElement | null} */ (pane.querySelector('[data-sg="remaining"]'));
    if (budget) {
      budget.value = String(state.pb_points);
      budget.classList.toggle("sg-over-budget", state.pb_points < 0);
    }
    /** @type {NodeListOf<HTMLInputElement>} */ (pane.querySelectorAll("[data-entity-check]")).forEach(input => {
      const {entityCheck = "", choice = "", ab = "", ix = ""} = input.dataset;
      input.checked = stateChoices(state, choiceKey(entityCheck, choice)).some(it => it.ability === ab && (choice === "From" || it.ix === Number(ix)));
    });
    /** @type {NodeListOf<HTMLInputElement>} */ (pane.querySelectorAll("[data-feat-check]")).forEach(input => {
      input.checked = !!state[input.dataset.featCheck + "__isActive_" + input.dataset.choiceIx];
    });
    /** @type {NodeListOf<HTMLInputElement>} */ (pane.querySelectorAll('[data-sg="asi-score"]')).forEach(input => {
      if (input === document.activeElement) return;
      const [, prefix, i] = (input.dataset.key || "").split(":");
      input.value = String(Number(state[prefix + "asiPointOne"] === Number(i)) + Number(state[prefix + "asiPointTwo"] === Number(i)));
    });
    if (mode === "rolled" || mode === "array") {
      /** @type {NodeListOf<HTMLSelectElement | HTMLInputElement>} */ (pane.querySelectorAll('[data-sg="base"]')).forEach(input => {
        input.value = String(state[input.dataset.key || ""] ?? -1);
      });
    }
  }

  /** @param {string} ns */
  function resetChoices(ns) {
    state[choiceKey(ns, "From")] = [];
    state[choiceKey(ns, "Weighted")] = [];
  }
  /**
   * @param {string} ns
   * @param {string} suffix
   */
  function resetEntity(ns, suffix) {
    resetChoices(ns);
    for (const key of Object.keys(state)) {
      if (key.startsWith(`common_additionalFeats_${ns}_`)) delete state[key];
    }
    state[featSetKey(ns)] = 0;
    state["common_ixAbilityScoreSet" + suffix] = 0;
  }
  /** @param {string} prefix */
  function clearFeatChoices(prefix) {
    for (const key of Object.keys(state)) if (key.startsWith(prefix + "featAbilityChooseFrom")) delete state[key];
  }
  /**
   * @param {HTMLInputElement | HTMLSelectElement} input
   * @param {boolean} final
   */
  function changeInput(input, final) {
    const {key} = input.dataset;
    if (!key) return;
    const val = input.value;
    /**
     * @param {number} before
     * @param {number} fallback
     */
    function edit(before, fallback) {
      if (!editStarts.has(input)) editStarts.set(input, before);
      const result = numberEdit(val, editStarts.get(input) ?? before, fallback);
      if (final) editStarts.delete(input);
      return result;
    }
    if (key.startsWith("cost:")) {
      const item = state.pb_rules[Number(key.split(":")[1])].entity;
      item.cost = Math.max(0, edit(item.cost, 0));
      if (final) input.value = String(item.cost);
    } else if (key.startsWith("asi-score:")) {
      const [, prefix, i] = key.split(":"), point = Number(i);
      const p1 = prefix + "asiPointOne", p2 = prefix + "asiPointTwo";
      const active = [p1, p2].filter(k => state[k] === point);
      if (+val <= 0) active.forEach(k => { state[k] = null; });
      else if (+val >= 2) state[p1] = state[p2] = point;
      else if (active.length === 2) state[p2] = null;
      else if (!active.length) state[state[p1] == null ? p1 : p2] = point;
      if (final) input.value = String(Number(state[p1] === point) + Number(state[p2] === point));
    } else if (key === "rolled_formula") {
      state[key] = val;
      input.classList.remove("sg-error");
    } else if (input.tagName === "SELECT") {
      const ix = Number(val);
      if ((mode === "rolled" || mode === "array") && input.dataset.sg === "base") {
        abilities.forEach(ab => { const k = baseKey(mode, ab); if (state[k] === ix) state[k] = null; });
      }
      state[key] = ix < 0 ? null : ix;
      if (key.startsWith("common_ixAbilityScoreSet")) {
        resetChoices(key.endsWith("Race") ? "race" : "background");
        return update();
      }
      if (key.endsWith("ixFeatAbility")) {
        clearFeatChoices(key.slice(0, -"ixFeatAbility".length));
        return update();
      }
      if (key.endsWith("_ixSel")) return update();
    } else if (input instanceof HTMLInputElement && input.type === "checkbox") {
      state[key] = input.checked;
      if (key === "pb_isCustom" && !input.checked) {
        state.pb_rules = defaultRules();
        clampPointBuy(state);
      }
      if (key === "common_isTashas") resetChoices("race");
      return update();
    } else {
      const countKey = ["common_cntAsi", "common_cntFeatsCustom"].includes(key);
      const curNum = stateNum(state, key) ?? 0;
      const n = edit(curNum, countKey ? editStarts.get(input) ?? curNum : 0);
      state[key] = countKey ? featCount(n) : n;
      if (key === "rolled_rollCount") state[key] = cap(state[key], 1, 1000);
      if (key === "pb_budget") state[key] = Math.max(0, state[key]);
      if (key.startsWith("pb_") && key !== "pb_budget") clampPointBuy(state);
      if (key === "common_cntAsi" || key === "common_cntFeatsCustom") {
        if (final) update();
        return;
      }
      if (final && input.value !== String(state[key])) input.value = String(state[key]);
    }
    update(false);
  }

  /** @param {HTMLInputElement} input */
  function setFeatCheck(input) {
    const {featCheck: key = "", choiceIx, choiceLength, choiceCount} = input.dataset;
    const i = Number(choiceIx), count = Number(choiceCount), len = Number(choiceLength);
    const active = Array.from({length: len}, (_, j) => j).filter(j => state[key + "__isActive_" + j] && j !== i);
    if (input.checked && active.length >= count) state[key + "__isActive_" + active.shift()] = false;
    state[key + "__isActive_" + i] = input.checked;
    state[key + "__length"] = len;
    state[key + "__isAcceptable"] = active.length + Number(input.checked) === count;
    update(false);
  }

  /**
   * @param {any} saved
   * @param {boolean} [persist]
   */
  function importState(saved, persist = true) {
    if (!isSave(saved)) throw Error(L("属性存档格式无效", "Invalid statgen save format"));
    state = loadState(data, saved);
    if (persist) update();
    else render();
  }

  /**
   * @param {StatgenPickerKind} kind
   * @param {boolean} filtered
   * @param {HTMLElement} anchor
   * @param {string} [prefix]
   */
  function pick(kind, filtered, anchor, prefix) {
    const entity = entities.find(e => e[1] === kind), suffix = entity?.[2];
    const asiRow = prefix ? anchor.closest(".sg-asi-row") : null;
    openPicker({
      page, data, kind, filtered, anchor, signal, selected: filters[kind], renderPreview,
      category: asiRow instanceof HTMLElement ? asiRow.dataset.category || "" : "",
      active: prefix ? stateNum(state, prefix + "ixFeat") : suffix ? stateNum(state, "common_ix" + suffix) : null,
      select(index) {
        if (prefix) {
          state[prefix + "ixFeat"] = index;
          state[prefix + "ixFeatAbility"] = 0;
          clearFeatChoices(prefix);
        } else if (entity && suffix) {
          state["common_ix" + suffix] = index;
          resetEntity(entity[0], suffix);
        }
        update();
      },
    });
  }

  /** @param {HTMLElement} anchor */
  function codeMenu(anchor) {
    openActionMenu(
      anchor,
      [
        {
          label: L("导出为代码", "Export as Code"),
          onSelect: async () => {
            await navigator.clipboard.writeText(
              JSON.stringify([state.pb_budget, ...state.pb_rules.map(({entity}) => [entity.score, entity.cost])])
            );
            notice(L("已复制", "Copied"));
          },
        },
        {
          label: L("从代码导入", "Import from Code"),
          onSelect: () => pasteCode(),
        },
      ],
      {align: "end", minWidth: 132, label: L("规则代码菜单", "Rules code menu")}
    );
  }

  async function pasteCode() {
    const dlg = document.createElement("dialog");
    dlg.className = "sg-dialog sg-code-dialog";
    dlg.innerHTML = `<form method="dialog"><h4>${L("导入规则代码", "Import Rules Code")}</h4><textarea aria-label="${L("规则代码", "Rules code")}"></textarea><footer><button class="sg-btn" value="cancel">${L("取消", "Cancel")}</button><button class="sg-btn sg-primary" value="ok">${L("确定", "OK")}</button></footer></form>`;
    page.append(dlg);
    dlg.showModal();
    await new Promise(resolve => dlg.addEventListener("close", resolve, {once: true}));
    const raw = dlg.querySelector("textarea")?.value || "", ok = dlg.returnValue === "ok";
    retireDialog(dlg);
    if (!ok) return;
    let json;
    try { json = JSON.parse(raw); } catch (error) { return notice(L("无法解析 JSON：", "Failed to decode JSON! ") + (error instanceof Error ? error.message : String(error)), true); }
    if (!Array.isArray(json) || json.length < 2 || !Number.isFinite(Number(json[0])) || json.slice(1).some(row => !Array.isArray(row) || row.length < 2 || row.slice(0, 2).some(x => x == null || !Number.isFinite(Number(x))))) {
      return notice(L("规则代码无效！", "Code was not valid!"), true);
    }
    state.pb_budget = Number(json[0]);
    state.pb_rules = json.slice(1).map(([score, cost]) => rule(Number(score), Number(cost)));
    state.pb_isCustom = true;
    clampPointBuy(state);
    update();
    notice(L("已导入！", "Imported!"));
  }

  async function rollNow() {
    if (rolling) return;
    rolling = true;
    try {
      const {roll} = await import("./statgen-dice.js?v=2e41ee97c5a0");
      const rolls = await roll(state.rolled_formula, state.rolled_rollCount, signal);
      if (signal.aborted || !Array.isArray(rolls)) return;
      state.rolled_rolls = rolls;
      for (const ab of abilities) {
        const key = baseKey("rolled", ab);
        const curIx = stateNum(state, key);
        if (curIx != null && curIx >= rolls.length) state[key] = null;
      }
      update();
    } catch {
      if (!signal.aborted) pane.querySelector('[data-sg="formula"]')?.classList.add("sg-error");
    } finally {
      rolling = false;
    }
  }

  /**
   * @param {HTMLElement} el
   * @param {MouseEvent} event
   */
  async function action(el, event) {
    const [verb, key = ""] = (el.dataset.sgAction || "").split(":");
    if (verb === "roll") return rollNow();
    if (verb === "upload") return file.click();
    if (verb === "download") return downloadState(saveState(state, data));
    if (verb === "share") {
      const url = new URL(location.href);
      url.hash = "pointbuy," + encodeURIComponent(JSON.stringify(saveState(state, data)));
      await navigator.clipboard.writeText(url.href);
      return notice(L("已复制", "Copied"));
    }
    if (verb === "code-menu") return codeMenu(el);
    if (verb === "count-up" || verb === "count-down") {
      state[key] = featCount((stateNum(state, key) ?? 0) + (event.shiftKey ? 5 : 1) * (verb === "count-up" ? 1 : -1));
      update();
      return;
    }
    if (verb === "pick" || verb === "filter") return pick(/** @type {StatgenPickerKind} */ (key), verb === "filter", el);
    if (verb === "pickfeat") return pick("feats", true, el, key);
    if (verb === "reset-all") {
      if (!confirm(L("这将重置所有分页中的输入。你确定吗？", "This will reset all inputs in all tabs. Are you sure?"))) return;
      state = loadState(data);
    } else if (verb === "reset") {
      resetMode(state, mode);
      clampPointBuy(state);
    } else if (verb === "assign") {
      const abs = [...abilities];
      for (let i = abs.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [abs[i], abs[j]] = [abs[j], abs[i]];
      }
      abs.forEach((ab, i) => { state[baseKey(mode, ab)] = mode === "array" || i < state.rolled_rolls.length ? i : null; });
    } else if (verb === "random-buy") randomPointBuy(state);
    else if (verb === "preview") {
      const stateKey = "common_isPreview" + key;
      state[stateKey] = !state[stateKey];
      if (!state[stateKey]) {
        el.classList.remove("sg-active");
        const ns = entities.find(([, , suffix]) => suffix === key)?.[0];
        return foldElement(/** @type {HTMLElement | null} */ (pane.querySelector(`[data-preview="${ns}"]`)), false, {onDone: update});
      }
    }
    else if (verb === "lower" || verb === "upper") {
      const newRule = adjacentRule(state, verb === "lower" ? -1 : 1);
      state.pb_rules[verb === "lower" ? "unshift" : "push"](newRule);
    } else if (verb === "remove-rule") {
      state.pb_rules.splice(Number(key), 1);
      clampPointBuy(state);
    } else if (verb === "reset-rules") {
      state.pb_rules = defaultRules();
      clampPointBuy(state);
    } else if (verb === "feat" || verb === "asi") state[key + "mode"] = verb;
    update();
  }

  page.addEventListener("click", event => {
    const el = closestEl(event.target, "button[data-sg-action]");
    if (el instanceof HTMLElement) action(el, event).catch(error => notice(error instanceof Error ? error.message : String(error), true));
  });
  page.addEventListener("input", ({target}) => {
    if (target instanceof HTMLInputElement && target.matches('input[data-key]:not([type="checkbox"])')) changeInput(target, false);
  });
  page.addEventListener("change", ({target}) => {
    if (!(target instanceof HTMLInputElement || target instanceof HTMLSelectElement)) return;
    const {entityCheck, ab = "", choice = "", ix, amount, count, featCheck} = target.dataset;
    if (entityCheck) {
      selectEntityAbility(state, entityCheck, ab, {type: choice, ix: Number(ix), amount: Number(amount), count: Number(count)});
      update(false);
    } else if (featCheck && target instanceof HTMLInputElement) setFeatCheck(target);
    else changeInput(target, true);
  });
  page.addEventListener("keydown", event => {
    if (
      event.key === "Enter" &&
      event.target instanceof HTMLElement &&
      ["rolled_formula", "rolled_rollCount"].includes(event.target.dataset.key || "")
    ) {
      event.preventDefault();
      rollNow();
    }
  });
  file.addEventListener("change", async () => {
    try { if (file.files?.[0]) importState(JSON.parse(await file.files[0].text())); }
    catch (error) { notice(error instanceof Error ? error.message : String(error), true); }
    file.value = "";
  });

  render();
  if (isSave(start.saved)) {
    history.replaceState(history.state, "", "#" + mode);
    pendingSave = setTimeout(save, 100);
  }
  if (storageError) notice(storageError, true);
  page.dataset.ready = "true";
}
