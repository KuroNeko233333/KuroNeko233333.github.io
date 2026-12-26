// @ts-check
import {
    abilities, modes, standard, entities, modifier, baseKey, userKey, getEntity,
    entityAbility, featAbility, featPrefix, grantedFeats, featSetKey, stateNum,
} from "./statgen-state.js?v=b2006b253e6b";
import {CHEVRON_SVG} from "./kit/uni-select.js?v=b2006b253e6b";
import {iconSvg} from "./kit/uni-icons.js?v=b2006b253e6b";

/** @typedef {import("../types/uni.js").StatgenData} StatgenData */
/** @typedef {import("../types/uni.js").StatgenState} StatgenState */
/** @typedef {import("../types/uni.js").StatgenEntityRow} StatgenEntityRow */
/** @typedef {import("../types/uni.js").StatgenRollEntry} StatgenRollEntry */
/** @typedef {import("../types/uni.js").UniIconName} UniIconName */
/** @typedef {import("./statgen-state.js?v=b2006b253e6b").StatgenMode} StatgenMode */
/** @typedef {import("./statgen-state.js?v=b2006b253e6b").StatgenEntityNs} StatgenEntityNs */
/** @typedef {import("./statgen-state.js?v=b2006b253e6b").StatgenEntityKind} StatgenEntityKind */

export const labels = ["掷骰", "标准数组", "购点", "手动"];
const iconNames = ["dice", "signal", "chart", "tools"];
const FA_TAB_ICONS = new Set(iconNames);
/** @type {Record<string, UniIconName>} */
const SG_ICON_MAP = {
    download: "download",
    upload: "upload",
    link: "link",
    refresh: "reset",
    filter: "filter",
    eye: "eye",
    caret: "chevron",
    search: "search",
    trash: "trash",
    menu: "menu",
    resize: "resize",
    shuffle: "shuffle",
    plus: "plus",
    minus: "minus",
};
/** @type {Record<string, string>} */
const ESC_MAP = {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"};
/** @param {unknown} value */
export const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ESC_MAP[c] || c);
/** @param {string} name */
export const icon = name => FA_TAB_ICONS.has(name)
    ? `<span class="sg-icon sg-icon-${name}" aria-hidden="true"></span>`
    : `<span class="sg-icon sg-icon-svg sg-icon-${name}" aria-hidden="true">${iconSvg(SG_ICON_MAP[name] || /** @type {UniIconName} */ (name), {size: 13})}</span>`;
/**
 * @param {string} action
 * @param {string} label
 * @param {string} [cls]
 * @param {string} [title]
 */
export const button = (action, label, cls = "", title = "") =>
    `<button type="button" data-sg-action="${action}" class="sg-btn ${cls}"${title ? ` title="${esc(title)}" aria-label="${esc(title)}"` : ""}>${label}</button>`;
/**
 * @param {Array<string | number>} list
 * @param {number | null | undefined} active
 * @param {string | null} [empty]
 */
const options = (list, active, empty = null) => [
    empty == null ? "" : `<option value="-1">${esc(empty)}</option>`,
    ...list.map((text,i) => `<option value="${i}"${i===active ? " selected" : ""}>${esc(text)}</option>`),
].join("");
/**
 * @param {unknown} active
 * @param {string} attrs
 */
const check = (active, attrs) => `<input type="checkbox" ${attrs}${active ? " checked" : ""}>`;

/**
 * @param {unknown} value
 * @param {{key?: string; type?: string; role?: string; title?: string; cls?: string; read?: boolean}} [opts]
 */
function field(value, {key="", type="text", role="", title="", cls="", read=false}={}) {
    return `<input class="sg-input ${cls}" type="${type}" value="${esc(value)}"${key ? ` data-key="${key}"` : ""}${role ? ` data-sg="${role}"` : ""}${title ? ` aria-label="${esc(title)}"` : ""}${read ? " readonly" : ""}>`;
}

/** @returns {HTMLElement} */
export function fileActions() {
    const bar = document.createElement("div");
    bar.className = "sg-file-actions";
    bar.innerHTML = [
        ["download","download","保存到文件"], ["upload","upload","从文件加载"],
        ["share","link","复制链接"], ["reset-all","refresh","重置所有"],
    ].map(([action,name,title])=>button(action,icon(name),action==="reset-all"?"sg-danger":"sg-primary",title)).join("");
    return bar;
}

/** @returns {import("../types/uni.js").SegmentedOptionInput[]} */
export const modeOptions = () => modes.map((value, i) => {
    const glyph = document.createElement("span");
    glyph.className = `sg-icon sg-icon-${iconNames[i]}`;
    glyph.setAttribute("aria-hidden", "true");
    return {value, label: labels[i], title: labels[i], icon: glyph};
});

/** @param {StatgenRollEntry[]} rolls */
function rollLabels(rolls) {
    /** @type {Map<number, number>} */
    const counts = new Map();
    return rolls.map(({total}) => {
        const n = counts.get(total) || 0;
        counts.set(total, n+1);
        return n ? total+String(n).replace(/\d/g,digit=>"₀₁₂₃₄₅₆₇₈₉"[Number(digit)]) : String(total);
    });
}

/**
 * @param {StatgenState} state
 * @param {StatgenMode} mode
 */
function tops(state, mode) {
    if(mode==="manual")return '<div class="sg-intro" data-sg="input">在下方的&quot;基础&quot;列中输入你想要的属性值。</div>';
    if(mode==="array")return `<div class="sg-intro sg-array" data-sg="input"><div>将这些数值任意分配到你的属性上:</div><b>${standard.join(", ")}</b><div class="sg-assign">${button("assign","随机分配","sg-xs")}</div></div>`;
    if(mode==="pointbuy")return `<div class="sg-budget" data-sg="input">
        <label>总点数${field(state.pb_budget,{key:"pb_budget",role:"budget",cls:"sg-budget-field",read:!state.pb_isCustom})}</label>
        <label>剩余点${field(state.pb_points,{role:"remaining",cls:"sg-budget-field",read:true})}</label>
        ${button("reset",icon("refresh"),"sg-xs","重置购点")}${button("random-buy",icon("shuffle"),"sg-xs","随机购点")}</div>`;
    const rolled=rollLabels(state.rolled_rolls);
    return `<div class="sg-intro sg-rolled" data-sg="input">
        <div class="sg-roll-row"><div>
            <label><span>公式:</span>${field(state.rolled_formula,{key:"rolled_formula",role:"formula",cls:"sg-formula"})}</label>
            <label><span>掷骰次数:</span>${field(state.rolled_rollCount,{key:"rolled_rollCount",role:"roll-count",cls:"sg-formula sg-minimal"})}</label>
        </div>${button("roll","掷骰","sg-primary")}</div>
        ${rolled.length ? `<div class="sg-roll-values">=<div data-sg="roll-values">${rolled.map((n,i)=>{const r=state.rolled_rolls[i];return `<span title="${esc(r?.txt || r?.text || String(r?.total ?? ""))}"><i>[</i><b>${esc(n)}</b><i>]</i></span>`;}).join('<i>,</i>')}</div></div>
            <div data-sg="roll-total" title="The sum total of the above rolls.">总计: ${state.rolled_rolls.reduce((n,r)=>n+r.total,0)}</div>
            <div class="sg-assign">${button("assign","随机分配","sg-xs")}</div>` : ""}
    </div>`;
}

/**
 * @param {string} label
 * @param {string} cls
 * @param {(ab: import("./statgen-state.js?v=b2006b253e6b").StatgenAbilityKey, i: number) => string} cell
 * @param {string} [group]
 */
function column(label, cls, cell, group="") {
    return `<div class="sg-col ${cls}" data-id="${cls}">
        <div class="sg-col-head">${group || "&nbsp;"}</div><div class="sg-col-head">${label || "&nbsp;"}</div>
        ${abilities.map((ab,i)=>`<div class="sg-cell">${cell(ab,i)}</div>`).join("")}
    </div>`;
}

/**
 * @param {StatgenData} data
 * @param {StatgenState} state
 * @param {StatgenEntityNs} ns
 */
function entityCols(data,state,ns) {
    const set=entityAbility(data,state,ns);
    if(!set)return "";
    const title=data.labels[ns];
    const cols=[];
    if(abilities.some(ab=>set[ab]))cols.push(column("静态","sg-fixed",ab=>
        field(set[ab] || 0,{type:"number",read:true,role:"fixed",cls:"sg-minimal sg-right"})));
    /**
     * @param {string} type
     * @param {number} ix
     * @param {number} amount
     * @param {string[]} allow
     * @param {number} count
     */
    function choiceCol(type,ix,amount,allow,count) {
        const countLabel=count>1?` <small class="sg-muted">(x${count})</small>`:"";
        return column((amount>=0?"+":"")+amount+countLabel,"sg-bonus",ab=>allow.includes(ab) ? `<label class="sg-bonus-tap">${check(false,
            `data-entity-check="${ns}" data-ab="${ab}" data-choice="${type}" data-ix="${ix}" data-amount="${amount}" data-count="${count}" aria-label="${esc(title)} ${ab.toUpperCase()} +${amount}"`)}</label>` : "");
    }
    const choice=set.choose;
    if(choice?.from)cols.push(choiceCol("From",0,choice.amount||1,choice.from,choice.count||1));
    if(choice?.weighted)choice.weighted.weights.forEach((w,i)=>cols.push(choiceCol("Weighted",i,w,choice.weighted?.from || [],1)));
    return cols.length?`<div class="sg-bonus-group" data-id="bonus:${ns}"><div class="sg-bonus-head" title="Ability Score Changes from ${esc(title)}">${ns==="race"?"Species":"Backg."}</div><div>${cols.join("")}</div></div>`:"";
}

/**
 * @param {StatgenData} data
 * @param {StatgenState} state
 * @param {StatgenMode} mode
 */
function grid(data,state,mode) {
    const ability=data.labels.abilities;
    const asSelect=mode==="rolled" || mode==="array";
    const values=mode==="rolled"?rollLabels(state.rolled_rolls):standard;
    return `<div class="sg-grid" data-sg="result">
        ${column(mode!=="pointbuy"?button("reset",icon("refresh"),"sg-xxs sg-reset","重置"):"","sg-abil",(_,i)=>`<b title="${esc(ability[i])}">${esc(ability[i])}</b>`)}
        ${column("<b>基础</b>","sg-base",(ab,i)=>{
            const key=baseKey(mode,ab), title=ability[i]+" — 基础";
            return asSelect
                ? `<select class="sg-input sg-minimal sg-base-select" data-key="${key}" data-sg="base" aria-label="${esc(title)}">${options(values,stateNum(state,key),"—")}</select>`
                : field(state[key]??0,{type:"number",key,role:"base",title,cls:"sg-minimal sg-right"});
        })}
        ${entityCols(data,state,"background")}${entityCols(data,state,"race")}
        ${column('<span title="此处输入额外/自定义的加值" class="sg-muted">用户</span>',"sg-user",(ab,i)=>field(state[userKey(ab)],{type:"number",key:userKey(ab),role:"user",title:ability[i]+" — 用户",cls:"sg-minimal sg-right"}))}
        ${column("总计","sg-total",(_,i)=>field("",{role:"total",title:ability[i]+" — 总计",read:true,cls:"sg-minimal"}))}
        ${column('<span title="Modifier">调整值</span>',"sg-mod",(_,i)=>field("",{role:"modifier",title:ability[i]+" — 调整值",read:true,cls:"sg-minimal"}))}
    </div>`;
}

/**
 * @param {StatgenData} data
 * @param {StatgenState} state
 * @param {StatgenEntityNs} ns
 * @param {StatgenEntityKind} kind
 * @param {"Race" | "Background"} suffix
 */
function pickerLine(data,state,ns,kind,suffix) {
    const title=data.labels[ns], entry=getEntity(data,state,ns);
    const active=state["common_isPreview"+suffix];
    return `<div class="sg-entity-line" data-id="entity:${ns}">
        <span>选择一个${esc(title)}</span><div class="sg-entity-btns">
            ${button("filter:"+kind,icon("filter"),"sg-xs","筛选"+title)}
            ${button("pick:"+kind,esc(entry?.label||"—")+CHEVRON_SVG,"sg-entity-pick"+(entry?"":" sg-empty"),"选择"+title)}
            ${entry?button("preview:"+suffix,icon("eye"),"sg-xs sg-preview"+(active?" sg-active":""),"预览 "+title):""}
        </div>
        ${(entry?.abilityLabels?.length || 0)>1 ? `<label class="sg-ability-choice">属性值提升 <select class="sg-input sg-ability-set" data-key="common_ixAbilityScoreSet${suffix}" aria-label="${esc(title)}属性加值">${options(entry?.abilityLabels || [],stateNum(state,"common_ixAbilityScoreSet"+suffix))}</select></label>` : ""}
    </div>`;
}

/** @param {StatgenState} state */
function costs(state) {
    return `<section class="sg-cost-panel"><h4>属性值点数花费</h4><div class="sg-cost-body">
        <div class="sg-cost-table" data-sg="cost-table">
            <div class="sg-cost-head"><b>属性值</b><b>调整值</b><b>花费点数</b><span></span></div>
            ${state.pb_rules.map(({entity:r},i)=>`<div class="sg-cost-row">
                <span>${r.score}</span><span>${modifier(r.score)}</span>
                <span>${state.pb_isCustom?field(r.cost,{role:"cost",key:"cost:"+i,title:`${r.score} 花费点数`,type:"number",cls:"sg-cost-input sg-minimal sg-right"}):r.cost}</span>
                <span>${state.pb_isCustom && state.pb_rules.length>1 && (i===0||i===state.pb_rules.length-1)?button("remove-rule:"+i,icon("trash"),"sg-xxs sg-danger","Delete"):""}</span>
            </div>`).join("")}
        </div>
        ${state.pb_isCustom ? `<div class="sg-cost-actions">${button("lower","添加更低的属性值","sg-xs")}${button("upper","添加更高的属性值","sg-xs")}
            <div>${button("reset-rules",icon("refresh"),"sg-xs sg-danger","重置规则")}${button("code-menu",icon("menu"),"sg-xs","规则代码菜单")}</div></div>` : ""}
        </div><hr><label class="sg-custom">自定规则 ${check(state.pb_isCustom,'data-key="pb_isCustom" data-sg="custom"')}</label></section>`;
}
/**
 * @param {StatgenData} data
 * @param {StatgenState} state
 * @param {{prefix: string; feat?: StatgenEntityRow; fixed?: boolean; category?: string; asi?: boolean}} opts
 */
function featRow(data,state,{prefix,feat,fixed,category,asi=false}) {
    const inAsi=asi && state[prefix+"mode"]!=="feat";
    const featIx=stateNum(state,prefix+"ixFeat");
    const picked=feat ?? (featIx!=null?data.feats[featIx]:undefined);
    const set=featAbility(state,picked,prefix), fromKey=prefix+"featAbilityChooseFrom";
    const head=asi ? button("asi:"+prefix,"属性","sg-xs"+(inAsi?" sg-active":""))+button("feat:"+prefix,"专长","sg-xs"+(!inAsi?" sg-active":"")) : "<span>专长</span>";
    const chooseFrom = set?.choose?.from;
    const body=inAsi
        ? `<div class="sg-asi-scores">${abilities.map((ab,i)=>`<label title="${esc(data.labels.abilities[i])}">${ab.toUpperCase()}<span>
            ${field(0,{key:`asi-score:${prefix}:${i}`,cls:"sg-minimal sg-right",type:"number",role:"asi-score",title:data.labels.abilities[i]+" — 属性值提升"})}</span></label>`).join("")}</div>`
        : `<div class="sg-feat-row"><div>${fixed?"":button("pickfeat:"+prefix,icon("search"),"sg-xxs","Choose a Feat")}
            ${picked?`<a href="feats.html#${esc(picked.hash)}" data-hover-page="feats" data-hover-hash="${esc(picked.hash)}">${esc(picked.name)}</a>`:'<i class="sg-muted">(选择一项专长)</i>'}</div>
            ${(picked?.abilityLabels?.length || 0)>1?`<select class="sg-input sg-ability-set" data-key="${prefix}ixFeatAbility" aria-label="属性加值">${options(picked?.abilityLabels || [],stateNum(state,prefix+"ixFeatAbility")??0)}</select>`:""}
            ${set?`<div class="sg-feat-abilities">${abilities.some(ab=>set[ab]) ? `<span>— ${abilities.flatMap((ab,i)=>{const v=Number(set[ab]||0);return v?[esc(data.labels.abilities[i])+" "+(v>=0?"+":"")+v]:[];}).join(", ")}</span>` : ""}
            ${chooseFrom ? `<span>— choose ${(set.choose?.count || 1)>1?set.choose?.count+" ":""}+${set.choose?.amount||1}</span>` : ""}
            ${chooseFrom?.map((ab,i)=>`<label>${ab.toUpperCase()}${check(state[fromKey+"__isActive_"+i],`data-feat-check="${fromKey}" data-choice-ix="${i}" data-choice-length="${chooseFrom.length}" data-choice-count="${set.choose?.count||1}"`)}</label>`).join("")||""}</div>`:""}
            ${set?.choose?.weighted?'<i class="sg-muted">The selected ability score format is currently unsupported. Please check back later!</i>':""}</div>`;
    return `<div class="sg-asi-row" data-key="${esc(prefix)}" data-category="${esc(asi?"!EB":category||"")}"><div class="sg-asi-kind motion-segments" data-seg="${esc(prefix)}">${head}</div>${body}</div>`;
}

/**
 * @param {StatgenData} data
 * @param {StatgenState} state
 */
function asiPanel(data,state) {
    const additional=entities.map(([ns])=>{
        const entry=getEntity(data,state,ns);
        if(!entry?.feats?.length)return "";
        const sets=entry.feats.map(set=>[
            ...Object.keys(set).filter(k=>!["any","anyFromCategory"].includes(k)),
            set.any?`任选 ${set.any}`:"",set.anyFromCategory?`${set.anyFromCategory.category} × ${set.anyFromCategory.count}`:"",
        ].filter(Boolean).join(", "));
        return `<div class="sg-granted" data-id="granted:${ns}"><hr><h4>${esc(data.labels[ns])}专长</h4>
            ${sets.length>1?`<select class="sg-input sg-ability-set" data-key="${featSetKey(ns)}">${options(sets,stateNum(state,featSetKey(ns))??0)}</select>`:""}
            ${grantedFeats(data,state,ns).map(entry=>featRow(data,state,entry)).join("")}</div>`;
    }).join("");
    /**
     * @param {string} text
     * @param {string} key
     * @param {string} role
     */
    const count=(text,key,role)=>`<div class="sg-count" data-id="${key}"><label>${esc(text)}:<span class="sg-ticker uni-stepper">${button("count-down:"+key,"−","uni-stepper-btn","减少 1（按住 Shift 减少 5）")}${field(state[key],{key,role,cls:"sg-minimal uni-stepper-input",title:text})}${button("count-up:"+key,"+","uni-stepper-btn","增加 1（按住 Shift 增加 5）")}</span></label></div>`;
    return `<section class="sg-asi" data-sg="list">
        <h4 data-id="asi">属性值提升</h4>
        ${count("属性值提升次数","common_cntAsi","asi-count")}
        ${Array.from({length:state.common_cntAsi},(_,i)=>featRow(data,state,{prefix:featPrefix("ability",i),asi:true})).join("")}
        ${additional}
        <hr data-id="feats-rule"><h4 data-id="feats">${esc(data.labels.feats)}</h4>
        ${count(data.labels.featCount,"common_cntFeatsCustom","feat-count")}
        ${Array.from({length:state.common_cntFeatsCustom},(_,i)=>featRow(data,state,{prefix:featPrefix("custom",i)})).join("")}
    </section>`;
}

/**
 * @param {StatgenData} data
 * @param {StatgenState} state
 * @param {StatgenMode} mode
 */
export function panel(data,state,mode) {
    return `${mode!=="pointbuy"?tops(state,mode):""}<div class="sg-main"><div class="sg-score-panel">${mode==="pointbuy"?tops(state,mode):""}${grid(data,state,mode)}
        <div class="sg-entity-list">${[...entities].reverse().map(args=>pickerLine(data,state,...args)).join("")}</div>
        ${data.classicAllowed?`<div class="sg-tasha"><label>允许自定义出身 ${check(state.common_isTashas,'data-key="common_isTashas"')}</label>
          <small><i>An <a href="variantrules.html#customizing%20your%20origin_tce">optional rule</a> from Tasha's Cauldron of Everything, page 8.</i></small></div>`:""}
        </div>${mode==="pointbuy"?costs(state):""}</div><hr>
        <div class="sg-previews"><div data-preview="background"></div><div data-preview="race"></div></div>${asiPanel(data,state)}`;
}
