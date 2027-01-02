// @ts-check
/** @typedef {import("../types/uni.js").StatgenData} StatgenData */
/** @typedef {import("../types/uni.js").StatgenState} StatgenState */
/** @typedef {import("../types/uni.js").StatgenEntityRow} StatgenEntityRow */
/** @typedef {import("../types/uni.js").StatgenAbilitySet} StatgenAbilitySet */
/** @typedef {import("../types/uni.js").StatgenPointBuyRule} StatgenPointBuyRule */
/** @typedef {import("../types/uni.js").StatgenChoiceMeta} StatgenChoiceMeta */
/** @typedef {"str" | "dex" | "con" | "int" | "wis" | "cha"} StatgenAbilityKey */
/** @typedef {"rolled" | "array" | "pointbuy" | "manual"} StatgenMode */
/** @typedef {"race" | "background"} StatgenEntityNs */
/** @typedef {"races" | "backgrounds"} StatgenEntityKind */

/** @type {StatgenAbilityKey[]} */
export const abilities = ["str", "dex", "con", "int", "wis", "cha"];
/** @type {StatgenMode[]} */
export const modes = ["rolled", "array", "pointbuy", "manual"];
export const standard = [15, 14, 13, 12, 10, 8];
/** @type {Array<[StatgenEntityNs, StatgenEntityKind, "Race" | "Background"]>} */
export const entities = [["race", "races", "Race"], ["background", "backgrounds", "Background"]];
/**
 * @param {number} score
 * @param {number} cost
 * @returns {StatgenPointBuyRule}
 */
export const rule = (score, cost) => ({id: crypto.randomUUID(), entity: {score, cost}});
/** @returns {StatgenPointBuyRule[]} */
export const defaultRules = () => [0, 1, 2, 3, 4, 5, 7, 9].map((cost, i) => rule(i + 8, cost));
/**
 * @param {StatgenMode} mode
 * @param {string} ab
 */
export const baseKey = (mode, ab) => ({
    rolled: `rolled_${ab}_abilSelectedRollIx`,
    array: `array_${ab}_abilSelectedScoreIx`,
    pointbuy: `pb_${ab}`,
    manual: `manual_${ab}_abilValue`,
})[mode];
/** @param {string} ab */
export const userKey = ab => `common_${ab}_user`;
/**
 * @param {string} ns
 * @param {string} type
 */
export const choiceKey = (ns, type) => `common_${ns}ChoiceMetas${type}`;
/**
 * @param {string} ns
 * @param {number} i
 */
export const featPrefix = (ns, i) => `common_asi_${ns}_${i}_`;
/** @param {string} ns */
export const featSetKey = ns => `common_additionalFeats_${ns}_ixSel`;
/**
 * @param {unknown} value
 * @param {number} [fallback]
 */
export const int = (value, fallback = 0) => Number.isFinite(Number(value)) ? Math.round(Number(value)) : fallback;
/** @param {number} score */
export const modifier = score => `${score >= 10 ? "+" : ""}${Math.floor((score - 10) / 2)}`;
/**
 * @param {number} n
 * @param {number} min
 * @param {number} max
 */
export const cap = (n, min, max) => Math.min(max, Math.max(min, n));
/** @param {unknown} n */
export const featCount = n => cap(int(n), 0, 20);
/**
 * Read a numeric dynamic field from `StatgenState`, returning `null` if unset/non-numeric.
 * @param {StatgenState} state
 * @param {string} key
 * @returns {number | null}
 */
export const stateNum = (state, key) => (typeof state[key] === "number" ? /** @type {number} */ (state[key]) : null);
/**
 * Read a choice-meta array dynamic field from `StatgenState`.
 * @param {StatgenState} state
 * @param {string} key
 * @returns {StatgenChoiceMeta[]}
 */
export const stateChoices = (state, key) => /** @type {StatgenChoiceMeta[]} */ (Array.isArray(state[key]) ? state[key] : []);

/**
 * @param {StatgenState} state
 * @param {StatgenMode} mode
 */
export function resetMode(state, mode) {
    for (const ab of abilities) {
        state[userKey(ab)] = 0;
        state[baseKey(mode, ab)] = mode === "pointbuy" ? 8 : null;
    }
    for (const [ns] of entities) {
        state[choiceKey(ns, "From")] = [];
        state[choiceKey(ns, "Weighted")] = [];
    }
}

/**
 * @param {StatgenData} data
 * @returns {StatgenState}
 */
export function defaultState(data) {
    /** @type {StatgenState} */
    const state = {
        common_isAllowTashasRules: data.classicAllowed, common_isTashas: false,
        common_pulseAsi: false,
        common_cntAsi: 0, common_cntFeatsCustom: 0,
        rolled_formula: "4d6dl1", rolled_rollCount: 6, rolled_rolls: [],
        pb_rules: defaultRules(), pb_budget: 27, pb_points: 27, pb_isCustom: false,
    };
    modes.forEach(mode => resetMode(state, mode));
    entities.forEach(([, , suffix]) => {
        state["common_ix" + suffix] = null;
        state["common_ixAbilityScoreSet" + suffix] = 0;
        state["common_isPreview" + suffix] = false;
    });
    return state;
}

/** @param {StatgenState} state */
export function clampPointBuy(state) {
    const values = state.pb_rules.map(r => r.entity.score);
    const min = Math.min(...values), max = Math.max(...values);
    for (const ab of abilities) state["pb_" + ab] = cap(int(state["pb_" + ab]), min, max);
}

/**
 * @param {StatgenState} state
 * @param {StatgenData} data
 * @param {boolean} saving
 */
function transferHashes(state, data, saving) {
    /**
     * @param {StatgenEntityRow[]} list
     * @param {string} hashKey
     * @param {string} indexKey
     * @param {boolean} removeIndex
     */
    function exchange(list, hashKey, indexKey, removeIndex) {
        if (saving) {
            const idx = stateNum(state, indexKey);
            if (idx == null || !list[idx]) return;
            state[hashKey] = list[idx].hash;
            if (removeIndex) delete state[indexKey];
        } else if (state[hashKey]) {
            const index = list.findIndex(e => e.hash === state[hashKey]);
            state[indexKey] = index >= 0 ? index : null;
            delete state[hashKey];
        }
    }
    for (const [ns, kind, suffix] of entities) exchange(data[kind], `_pb_${ns}Hash`, "common_ix" + suffix, true);
    for (const [ns, amount] of /** @type {const} */ ([["ability", state.common_cntAsi], ["custom", state.common_cntFeatsCustom]])) {
        for (let i = 0; i < featCount(amount); i++) {
            const prefix = featPrefix(ns, i);
            exchange(data.feats, "_" + prefix + "hash", prefix + "ixFeat", ns === "custom");
        }
    }
    for (const key of Object.keys(state)) {
        const match = /^(common_additionalFeats_(?:race|background)_(?:choose|chooseCategory)_\d+_)ixFeat$/.exec(key)
            || /^_(common_additionalFeats_(?:race|background)_(?:choose|chooseCategory)_\d+_)hash$/.exec(key);
        if (match) exchange(data.feats, "_" + match[1] + "hash", match[1] + "ixFeat", false);
    }
}

/**
 * @param {StatgenData} data
 * @param {{state?: Record<string, any>} | null} [saved]
 * @returns {StatgenState}
 */
export function loadState(data, saved) {
    const input = saved?.state;
    const state = defaultState(data);
    if (!input || Array.isArray(input) || typeof input !== "object") return state;
    for (const [key, value] of Object.entries(input)) {
        if (Object.hasOwn(state, key) || /^(?:_?common_|_pb_(?:race|background)Hash$|rolled_|array_|manual_)/.test(key)) {
            state[key] = structuredClone(value);
        }
    }
    state.common_isAllowTashasRules = data.classicAllowed;
    state.common_cntAsi = featCount(state.common_cntAsi);
    state.common_cntFeatsCustom = featCount(state.common_cntFeatsCustom);
    if (!Array.isArray(state.pb_rules) || !state.pb_rules.length || state.pb_rules.some(r => !Number.isFinite(r?.entity?.score) || !Number.isFinite(r.entity.cost))) {
        state.pb_rules = defaultRules();
    }
    state.rolled_rolls = Array.isArray(state.rolled_rolls)
        ? state.rolled_rolls
            .filter(roll => Number.isFinite(roll?.total))
            .map(roll => ({...roll, total: Number(roll.total), txt: String(roll.txt ?? roll.text ?? roll.total)}))
        : [];
    state.rolled_rollCount = cap(int(state.rolled_rollCount, 6), 1, 1000);
    entities.forEach(([ns]) => ["From", "Weighted"].forEach(type => {
        const key = choiceKey(ns, type);
        if (!Array.isArray(state[key])) state[key] = [];
    }));
    transferHashes(state, data, false);
    clampPointBuy(state);
    return state;
}

/**
 * @param {StatgenState} state
 * @param {StatgenData} data
 */
export function saveState(state, data) {
    const copy = structuredClone(state);
    transferHashes(copy, data, true);
    return {state: copy};
}

/**
 * @param {StatgenData} data
 * @param {StatgenState} state
 * @param {StatgenEntityNs} ns
 * @returns {StatgenEntityRow | undefined}
 */
export function getEntity(data, state, ns) {
    const entry = entities.find(e => e[0] === ns);
    if (!entry) return undefined;
    const [, kind, suffix] = entry;
    const idx = stateNum(state, "common_ix" + suffix);
    return idx != null ? data[kind][idx] : undefined;
}

/**
 * @param {StatgenData} data
 * @param {StatgenState} state
 * @param {StatgenEntityNs} ns
 * @returns {StatgenAbilitySet | undefined}
 */
export function entityAbility(data, state, ns) {
    const suffix = ns === "race" ? "Race" : "Background";
    const setIx = stateNum(state, "common_ixAbilityScoreSet" + suffix) ?? 0;
    const set = getEntity(data, state, ns)?.ability?.[setIx];
    if (!set || ns !== "race" || !state.common_isAllowTashasRules || !state.common_isTashas) return set;
    /** @type {number[]} */
    const weights = abilities.flatMap(ab => set[ab] ? [Number(set[ab])] : []);
    const choice = set.choose;
    if (choice?.from) weights.push(...Array(choice.count || 1).fill(choice.amount || 1));
    if (choice?.weighted) weights.push(...choice.weighted.weights);
    return {choose: {weighted: {from: abilities, weights: weights.sort((a, b) => b - a)}}};
}

/**
 * @param {StatgenState} state
 * @param {string} ns
 * @param {string} ab
 * @param {{type: string; amount: number; ix: number; count: number}} opts
 */
export function selectEntityAbility(state, ns, ab, {type, amount, ix, count}) {
    const key = choiceKey(ns, type);
    const before = stateChoices(state, key);
    if (type === "From") {
        state[key] = before.some(it => it.ability === ab)
            ? before.filter(it => it.ability !== ab)
            : [...before.slice(Math.max(0, before.length - count + 1)), {ability: ab, amount}];
        return;
    }
    const checked = before.some(it => it.ability === ab && it.ix === ix);
    const next = before.filter(it => it.ability !== ab && it.ix !== ix);
    if (!checked) next.push({ability: ab, amount, ix});
    state[key] = next;
}

/**
 * @param {StatgenEntityRow[]} list
 * @param {string} uid
 */
function featByUid(list, uid) {
    const [name, source = "phb"] = uid.toLowerCase().split("|");
    return list.find(e => (e.name.toLowerCase() === name || e.english.toLowerCase() === name) && e.source.toLowerCase() === source);
}

/**
 * @param {StatgenData} data
 * @param {StatgenState} state
 * @param {StatgenEntityNs} ns
 * @returns {Array<{prefix: string; feat?: StatgenEntityRow; fixed?: boolean; category?: string}>}
 */
export function grantedFeats(data, state, ns) {
    const set = getEntity(data, state, ns)?.feats?.[stateNum(state, featSetKey(ns)) ?? 0];
    if (!set) return [];
    const prefix = `common_additionalFeats_${ns}_`;
    return [
        ...Object.keys(set).filter(key => !["any", "anyFromCategory"].includes(key) && set[key])
            .map((uid, ix) => ({prefix: `${prefix}static_${ix}_`, feat: featByUid(data.feats, uid), fixed: true})),
        ...Array.from({length: featCount(set.any)}, (_, ix) => ({prefix: `${prefix}choose_${ix}_`})),
        ...Array.from({length: featCount(set.anyFromCategory?.count)}, (_, ix) => ({
            prefix: `${prefix}chooseCategory_${ix}_`, category: set.anyFromCategory?.category,
        })),
    ];
}

/**
 * @param {StatgenState} state
 * @param {StatgenMode} mode
 * @param {StatgenAbilityKey} ab
 * @returns {number}
 */
export function baseScore(state, mode, ab) {
    const value = stateNum(state, baseKey(mode, ab));
    if (mode === "rolled") return value != null ? state.rolled_rolls[value]?.total ?? 0 : 0;
    if (mode === "array") return value != null ? standard[value] ?? 0 : 0;
    return value ?? 0;
}

/**
 * @param {StatgenState} state
 * @param {Record<string, unknown>} [base]
 * @returns {number}
 */
export function remaining(state, base = state) {
    return state.pb_budget - abilities.reduce((sum, ab) => {
        const cost = state.pb_rules.find(rule => rule.entity.score === base["pb_" + ab])?.entity.cost ?? 0;
        return sum + cost;
    }, 0);
}

/**
 * @param {StatgenState} state
 * @param {StatgenEntityRow | undefined} feat
 * @param {string} prefix
 * @returns {StatgenAbilitySet | undefined}
 */
export function featAbility(state, feat, prefix) {
    return feat?.ability?.[stateNum(state, prefix + "ixFeatAbility") ?? 0];
}

/**
 * @param {StatgenData} data
 * @param {StatgenState} state
 * @param {StatgenMode} mode
 * @returns {Record<StatgenAbilityKey, number>}
 */
export function scores(data, state, mode) {
    const result = /** @type {Record<StatgenAbilityKey, number>} */ (
        Object.fromEntries(abilities.map(ab => [ab, baseScore(state, mode, ab) + (stateNum(state, userKey(ab)) ?? 0)]))
    );
    /** @param {StatgenAbilitySet | undefined} set */
    function addFixed(set) {
        for (const ab of abilities) result[ab] += Number(set?.[ab] || 0);
    }
    /**
     * @param {string} prefix
     * @param {StatgenEntityRow | undefined} [feat]
     */
    function addFeat(prefix, feat) {
        const featIx = stateNum(state, prefix + "ixFeat");
        const resolved = feat ?? (featIx != null ? data.feats[featIx] : undefined);
        const set = featAbility(state, resolved, prefix);
        if (!set) return;
        addFixed(set);
        const prop = prefix + "featAbilityChooseFrom";
        set.choose?.from?.forEach((ab, i) => {
            if (state[prop + "__isActive_" + i] && Object.hasOwn(result, ab)) {
                result[/** @type {StatgenAbilityKey} */ (ab)] += set.choose?.amount || 1;
            }
        });
    }
    for (const [ns] of entities) {
        const set = entityAbility(data, state, ns);
        addFixed(set);
        for (const [type, isUsed] of /** @type {const} */ ([["From", set?.choose?.from], ["Weighted", set?.choose?.weighted?.weights]])) {
            if (!isUsed) continue;
            for (const {ability, amount} of stateChoices(state, choiceKey(ns, type))) {
                if (Object.hasOwn(result, ability)) result[/** @type {StatgenAbilityKey} */ (ability)] += amount;
            }
        }
        for (const item of grantedFeats(data, state, ns)) {
            if (!item.fixed || item.feat) addFeat(item.prefix, item.feat);
        }
    }
    for (let i = 0; i < state.common_cntAsi; i++) {
        const p = featPrefix("ability", i);
        if (state[p + "mode"] === "feat") {
            addFeat(p);
            continue;
        }
        for (const term of ["asiPointOne", "asiPointTwo"]) {
            const idx = stateNum(state, p + term);
            const ab = idx != null ? abilities[idx] : undefined;
            if (ab) result[ab]++;
        }
    }
    for (let i = 0; i < state.common_cntFeatsCustom; i++) addFeat(featPrefix("custom", i));
    return result;
}
