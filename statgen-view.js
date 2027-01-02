// @ts-check
import {
    abilities, modes, standard, entities, modifier, baseKey, userKey, getEntity,
    entityAbility, featAbility, featPrefix, grantedFeats, featSetKey, stateNum,
} from "./statgen-state.js?v=2e41ee97c5a0";
import {CHEVRON_SVG} from "./kit/uni-select.js?v=2e41ee97c5a0";
import {iconSvg} from "./kit/uni-icons.js?v=2e41ee97c5a0";
import {uniStore} from "./uni-store.js?v=2e41ee97c5a0";

/** @typedef {import("../types/uni.js").StatgenData} StatgenData */
/** @typedef {import("../types/uni.js").StatgenState} StatgenState */
/** @typedef {import("../types/uni.js").StatgenEntityRow} StatgenEntityRow */
/** @typedef {import("../types/uni.js").StatgenRollEntry} StatgenRollEntry */
/** @typedef {import("../types/uni.js").UniIconName} UniIconName */
/** @typedef {import("../types/uni.js").UniLang} UniLang */
/** @typedef {import("./statgen-state.js?v=2e41ee97c5a0").StatgenMode} StatgenMode */
/** @typedef {import("./statgen-state.js?v=2e41ee97c5a0").StatgenEntityNs} StatgenEntityNs */
/** @typedef {import("./statgen-state.js?v=2e41ee97c5a0").StatgenEntityKind} StatgenEntityKind */

export const labels = ["掷骰", "标准数组", "购点", "手动"];
export const labelsEn = ["Rolled", "Standard Array", "Point Buy", "Manual"];
const EN_ABILITIES = ["Strength", "Dexterity", "Constitution", "Intelligence", "Wisdom", "Charisma"];
/**
 * @param {UniLang} [lang]
 * @returns {UniLang}
 */
const currentLang = lang => (lang || uniStore.getState().lang) === "en" ? "en" : "zh";
/**
 * @param {string} zh
 * @param {string} en
 * @param {UniLang} [lang]
 * @returns {string}
 */
const L = (zh, en, lang) => (currentLang(lang) === "en" ? en : zh);
/**
 * @param {UniLang} [lang]
 * @returns {string[]}
 */
export const getLabels = lang => (currentLang(lang) === "en" ? labelsEn : labels);
/**
 * @param {StatgenData} data
 * @param {StatgenEntityNs} ns
 * @param {UniLang} [lang]
 * @returns {string}
 */
const entityTitle = (data, ns, lang) =>
    currentLang(lang) === "en" ? (ns === "race" ? "Species" : "Background") : data.labels[ns];
/**
 * @param {StatgenData} data
 * @param {UniLang} [lang]
 * @returns {string[]}
 */
const abilityLabels = (data, lang) =>
    currentLang(lang) === "en" ? EN_ABILITIES : data.labels.abilities;
const iconNames = ["dice", "signal", "chart", "tools"];
/** @type {Record<string, UniIconName>} */
const SG_ICON_MAP = {
    dice: "dice",
    signal: "bars",
    chart: "chart",
    tools: "wrench",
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
export const icon = name =>
    `<span class="sg-icon sg-icon-svg sg-icon-${name}" aria-hidden="true">${iconSvg(SG_ICON_MAP[name] || /** @type {UniIconName} */ (name), {size: 13})}</span>`;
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

/**
 * @param {UniLang} [lang]
 * @returns {HTMLElement}
 */
export function fileActions(lang) {
    const bar = document.createElement("div");
    bar.className = "sg-file-actions";
    bar.innerHTML = [
        ["download","download",L("保存到文件","Save to File",lang)],
        ["upload","upload",L("从文件加载","Load from File",lang)],
        ["share","link",L("复制链接","Copy Link",lang)],
        ["reset-all","refresh",L("重置所有","Reset All",lang)],
    ].map(([action,name,title])=>button(action,icon(name),action==="reset-all"?"sg-danger":"sg-primary",title)).join("");
    return bar;
}

/**
 * @param {UniLang} [lang]
 * @returns {import("../types/uni.js").SegmentedOptionInput[]}
 */
export const modeOptions = lang => {
    const lbls = getLabels(lang);
    return modes.map((value, i) => {
        const glyph = document.createElement("span");
        const iconName = iconNames[i];
        glyph.className = `sg-icon sg-icon-svg sg-icon-${iconName}`;
        glyph.setAttribute("aria-hidden", "true");
        glyph.innerHTML = iconSvg(SG_ICON_MAP[iconName], {size: 14});
        return {value, label: lbls[i], title: lbls[i], icon: glyph};
    });
};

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
 * @param {UniLang} [lang]
 */
function tops(state, mode, lang) {
    if(mode==="manual")return `<div class="sg-intro" data-sg="input">${L('在下方的"基础"列中输入你想要的属性值。','Enter your desired ability scores in the "Base" column below.',lang)}</div>`;
    if(mode==="array")return `<div class="sg-intro sg-array" data-sg="input"><div>${L("将这些数值任意分配到你的属性上:","Assign these numbers to your abilities:",lang)}</div><b>${standard.join(", ")}</b><div class="sg-assign">${button("assign",L("随机分配","Randomize",lang),"sg-xs")}</div></div>`;
    if(mode==="pointbuy")return `<div class="sg-budget" data-sg="input">
        <label>${L("总点数","Budget",lang)}${field(state.pb_budget,{key:"pb_budget",role:"budget",cls:"sg-budget-field",read:!state.pb_isCustom})}</label>
        <label>${L("剩余点","Remaining",lang)}${field(state.pb_points,{role:"remaining",cls:"sg-budget-field",read:true})}</label>
        ${button("reset",icon("refresh"),"sg-xs",L("重置购点","Reset Point Buy",lang))}${button("random-buy",icon("shuffle"),"sg-xs",L("随机购点","Random Point Buy",lang))}</div>`;
    const rolled=rollLabels(state.rolled_rolls);
    return `<div class="sg-intro sg-rolled" data-sg="input">
        <div class="sg-roll-row"><div>
            <label><span>${L("公式:","Formula:",lang)}</span>${field(state.rolled_formula,{key:"rolled_formula",role:"formula",cls:"sg-formula"})}</label>
            <label><span>${L("掷骰次数:","Roll Count:",lang)}</span>${field(state.rolled_rollCount,{key:"rolled_rollCount",role:"roll-count",cls:"sg-formula sg-minimal"})}</label>
        </div>${button("roll",L("掷骰","Roll",lang),"sg-primary")}</div>
        ${rolled.length ? `<div class="sg-roll-values">=<div data-sg="roll-values">${rolled.map((n,i)=>{const r=state.rolled_rolls[i];return `<span title="${esc(r?.txt || r?.text || String(r?.total ?? ""))}"><i>[</i><b>${esc(n)}</b><i>]</i></span>`;}).join('<i>,</i>')}</div></div>
            <div data-sg="roll-total" title="${esc(L("上述掷骰结果的总和。","The sum total of the above rolls.",lang))}">${L("总计:","Total:",lang)} ${state.rolled_rolls.reduce((n,r)=>n+r.total,0)}</div>
            <div class="sg-assign">${button("assign",L("随机分配","Randomize",lang),"sg-xs")}</div>` : ""}
    </div>`;
}

/**
 * @param {string} label
 * @param {string} cls
 * @param {(ab: import("./statgen-state.js?v=2e41ee97c5a0").StatgenAbilityKey, i: number) => string} cell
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
 * @param {UniLang} [lang]
 */
function entityCols(data,state,ns,lang) {
    const set=entityAbility(data,state,ns);
    if(!set)return "";
    const title=entityTitle(data,ns,lang);
    const cols=[];
    if(abilities.some(ab=>set[ab]))cols.push(column(L("静态","Fixed",lang),"sg-fixed",ab=>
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
    const headLabel = ns === "race" ? L("种族", "Species", lang) : L("背景", "Backg.", lang);
    const headTip = L(`来自${title}的属性调整`, `Ability Score Changes from ${title}`, lang);
    return cols.length?`<div class="sg-bonus-group" data-id="bonus:${ns}"><div class="sg-bonus-head" title="${esc(headTip)}">${headLabel}</div><div>${cols.join("")}</div></div>`:"";
}

/**
 * @param {StatgenData} data
 * @param {StatgenState} state
 * @param {StatgenMode} mode
 * @param {UniLang} [lang]
 */
function grid(data,state,mode,lang) {
    const ability=abilityLabels(data,lang);
    const asSelect=mode==="rolled" || mode==="array";
    const values=mode==="rolled"?rollLabels(state.rolled_rolls):standard;
    const baseLbl = L("基础", "Base", lang);
    const userLbl = L("用户", "User", lang);
    const totalLbl = L("总计", "Total", lang);
    const modLbl = L("调整值", "Mod", lang);
    return `<div class="sg-grid" data-sg="result">
        ${column(mode!=="pointbuy"?button("reset",icon("refresh"),"sg-xxs sg-reset",L("重置","Reset",lang)):"","sg-abil",(_,i)=>`<b title="${esc(ability[i])}">${esc(ability[i])}</b>`)}
        ${column(`<b>${baseLbl}</b>`,"sg-base",(ab,i)=>{
            const key=baseKey(mode,ab), title=`${ability[i]} — ${baseLbl}`;
            return asSelect
                ? `<select class="sg-input sg-minimal sg-base-select" data-key="${key}" data-sg="base" aria-label="${esc(title)}">${options(values,stateNum(state,key),"—")}</select>`
                : field(state[key]??0,{type:"number",key,role:"base",title,cls:"sg-minimal sg-right"});
        })}
        ${entityCols(data,state,"background",lang)}${entityCols(data,state,"race",lang)}
        ${column(`<span title="${esc(L("此处输入额外/自定义的加值","Enter custom/extra bonus here",lang))}" class="sg-muted">${userLbl}</span>`,"sg-user",(ab,i)=>field(state[userKey(ab)],{type:"number",key:userKey(ab),role:"user",title:`${ability[i]} — ${userLbl}`,cls:"sg-minimal sg-right"}))}
        ${column(totalLbl,"sg-total",(_,i)=>field("",{role:"total",title:`${ability[i]} — ${totalLbl}`,read:true,cls:"sg-minimal"}))}
        ${column(`<span title="${esc(L("调整值","Modifier",lang))}">${modLbl}</span>`,"sg-mod",(_,i)=>field("",{role:"modifier",title:`${ability[i]} — ${modLbl}`,read:true,cls:"sg-minimal"}))}
    </div>`;
}

/**
 * @param {StatgenData} data
 * @param {StatgenState} state
 * @param {StatgenEntityNs} ns
 * @param {StatgenEntityKind} kind
 * @param {"Race" | "Background"} suffix
 * @param {UniLang} [lang]
 */
function pickerLine(data,state,ns,kind,suffix,lang) {
    const title=entityTitle(data,ns,lang), entry=getEntity(data,state,ns);
    const active=state["common_isPreview"+suffix];
    return `<div class="sg-entity-line" data-id="entity:${ns}">
        <span>${L(`选择一个${title}`,`Choose a ${title}`,lang)}</span><div class="sg-entity-btns">
            ${button("filter:"+kind,icon("filter"),"sg-xs",L("筛选"+title,"Filter "+title,lang))}
            ${button("pick:"+kind,esc(entry?.label||"—")+CHEVRON_SVG,"sg-entity-pick"+(entry?"":" sg-empty"),L("选择"+title,"Choose "+title,lang))}
            ${entry?button("preview:"+suffix,icon("eye"),"sg-xs sg-preview"+(active?" sg-active":""),L("预览 "+title,"Preview "+title,lang)):""}
        </div>
        ${(entry?.abilityLabels?.length || 0)>1 ? `<label class="sg-ability-choice">${L("属性值提升","Ability Score Increase",lang)} <select class="sg-input sg-ability-set" data-key="common_ixAbilityScoreSet${suffix}" aria-label="${esc(L(`${title}属性加值`,`${title} ability bonus`,lang))}">${options(entry?.abilityLabels || [],stateNum(state,"common_ixAbilityScoreSet"+suffix))}</select></label>` : ""}
    </div>`;
}

/**
 * @param {StatgenState} state
 * @param {UniLang} [lang]
 */
function costs(state,lang) {
    return `<section class="sg-cost-panel"><h4>${L("属性值点数花费","Point Buy Costs",lang)}</h4><div class="sg-cost-body">
        <div class="sg-cost-table" data-sg="cost-table">
            <div class="sg-cost-head"><b>${L("属性值","Score",lang)}</b><b>${L("调整值","Mod",lang)}</b><b>${L("花费点数","Cost",lang)}</b><span></span></div>
            ${state.pb_rules.map(({entity:r},i)=>`<div class="sg-cost-row">
                <span>${r.score}</span><span>${modifier(r.score)}</span>
                <span>${state.pb_isCustom?field(r.cost,{role:"cost",key:"cost:"+i,title:L(`${r.score} 花费点数`,`Cost for ${r.score}`,lang),type:"number",cls:"sg-cost-input sg-minimal sg-right"}):r.cost}</span>
                <span>${state.pb_isCustom && state.pb_rules.length>1 && (i===0||i===state.pb_rules.length-1)?button("remove-rule:"+i,icon("trash"),"sg-xxs sg-danger",L("删除","Delete",lang)):""}</span>
            </div>`).join("")}
        </div>
        ${state.pb_isCustom ? `<div class="sg-cost-actions">${button("lower",L("添加更低的属性值","Add Lower Score",lang),"sg-xs")}${button("upper",L("添加更高的属性值","Add Higher Score",lang),"sg-xs")}
            <div>${button("reset-rules",icon("refresh"),"sg-xs sg-danger",L("重置规则","Reset Rules",lang))}${button("code-menu",icon("menu"),"sg-xs",L("规则代码菜单","Rules Code Menu",lang))}</div></div>` : ""}
        </div><hr><label class="sg-custom">${L("自定规则","Custom Rules",lang)} ${check(state.pb_isCustom,'data-key="pb_isCustom" data-sg="custom"')}</label></section>`;
}
/**
 * @param {StatgenData} data
 * @param {StatgenState} state
 * @param {{prefix: string; feat?: StatgenEntityRow; fixed?: boolean; category?: string; asi?: boolean; lang?: UniLang}} opts
 */
function featRow(data,state,{prefix,feat,fixed,category,asi=false,lang}) {
    const abLabels = abilityLabels(data,lang);
    const inAsi=asi && state[prefix+"mode"]!=="feat";
    const featIx=stateNum(state,prefix+"ixFeat");
    const picked=feat ?? (featIx!=null?data.feats[featIx]:undefined);
    const set=featAbility(state,picked,prefix), fromKey=prefix+"featAbilityChooseFrom";
    const head=asi ? button("asi:"+prefix,L("属性","ASI",lang),"sg-xs"+(inAsi?" sg-active":""))+button("feat:"+prefix,L("专长","Feat",lang),"sg-xs"+(!inAsi?" sg-active":"")) : `<span>${L("专长","Feat",lang)}</span>`;
    const chooseFrom = set?.choose?.from;
    const body=inAsi
        ? `<div class="sg-asi-scores">${abilities.map((ab,i)=>`<label title="${esc(abLabels[i])}">${ab.toUpperCase()}<span>
            ${field(0,{key:`asi-score:${prefix}:${i}`,cls:"sg-minimal sg-right",type:"number",role:"asi-score",title:`${abLabels[i]} — ${L("属性值提升","ASI",lang)}`})}</span></label>`).join("")}</div>`
        : `<div class="sg-feat-row"><div>${fixed?"":button("pickfeat:"+prefix,icon("search"),"sg-xxs",L("选择专长","Choose a Feat",lang))}
            ${picked?`<a href="feats.html#${esc(picked.hash)}" data-hover-page="feats" data-hover-hash="${esc(picked.hash)}">${esc(picked.name)}</a>`:`<i class="sg-muted">${L("(选择一项专长)","(Choose a feat)",lang)}</i>`}</div>
            ${(picked?.abilityLabels?.length || 0)>1?`<select class="sg-input sg-ability-set" data-key="${prefix}ixFeatAbility" aria-label="${esc(L("属性加值","Ability bonus",lang))}">${options(picked?.abilityLabels || [],stateNum(state,prefix+"ixFeatAbility")??0)}</select>`:""}
            ${set?`<div class="sg-feat-abilities">${abilities.some(ab=>set[ab]) ? `<span>— ${abilities.flatMap((ab,i)=>{const v=Number(set[ab]||0);return v?[esc(abLabels[i])+" "+(v>=0?"+":"")+v]:[];}).join(", ")}</span>` : ""}
            ${chooseFrom ? `<span>— ${L("任选","choose",lang)} ${(set.choose?.count || 1)>1?set.choose?.count+" ":""}+${set.choose?.amount||1}</span>` : ""}
            ${chooseFrom?.map((ab,i)=>`<label>${ab.toUpperCase()}${check(state[fromKey+"__isActive_"+i],`data-feat-check="${fromKey}" data-choice-ix="${i}" data-choice-length="${chooseFrom.length}" data-choice-count="${set.choose?.count||1}"`)}</label>`).join("")||""}</div>`:""}
            ${set?.choose?.weighted?`<i class="sg-muted">${L("暂不支持此属性调整格式。","The selected ability score format is currently unsupported. Please check back later!",lang)}</i>`:""}</div>`;
    return `<div class="sg-asi-row" data-key="${esc(prefix)}" data-category="${esc(asi?"!EB":category||"")}"><div class="sg-asi-kind motion-segments" data-seg="${esc(prefix)}">${head}</div>${body}</div>`;
}

/**
 * @param {StatgenData} data
 * @param {StatgenState} state
 * @param {UniLang} [lang]
 */
function asiPanel(data,state,lang) {
    const additional=entities.map(([ns])=>{
        const entry=getEntity(data,state,ns);
        if(!entry?.feats?.length)return "";
        const title = entityTitle(data,ns,lang);
        const sets=entry.feats.map(set=>[
            ...Object.keys(set).filter(k=>!["any","anyFromCategory"].includes(k)),
            set.any?L(`任选 ${set.any}`,`Any ${set.any}`,lang):"",set.anyFromCategory?`${set.anyFromCategory.category} × ${set.anyFromCategory.count}`:"",
        ].filter(Boolean).join(", "));
        return `<div class="sg-granted" data-id="granted:${ns}"><hr><h4>${esc(L(`${title}专长`,`${title} Feats`,lang))}</h4>
            ${sets.length>1?`<select class="sg-input sg-ability-set" data-key="${featSetKey(ns)}">${options(sets,stateNum(state,featSetKey(ns))??0)}</select>`:""}
            ${grantedFeats(data,state,ns).map(entry=>featRow(data,state,{...entry,lang})).join("")}</div>`;
    }).join("");
    /**
     * @param {string} text
     * @param {string} key
     * @param {string} role
     */
    const count=(text,key,role)=>`<div class="sg-count" data-id="${key}"><label>${esc(text)}:<span class="sg-ticker uni-stepper">${button("count-down:"+key,"−","uni-stepper-btn",L("减少 1（按住 Shift 减少 5）","Decrease by 1 (Shift: -5)",lang))}${field(state[key],{key,role,cls:"sg-minimal uni-stepper-input",title:text})}${button("count-up:"+key,"+","uni-stepper-btn",L("增加 1（按住 Shift 增加 5）","Increase by 1 (Shift: +5)",lang))}</span></label></div>`;
    return `<section class="sg-asi" data-sg="list">
        <h4 data-id="asi">${L("属性值提升","Ability Score Improvements",lang)}</h4>
        ${count(L("属性值提升次数","ASI Count",lang),"common_cntAsi","asi-count")}
        ${Array.from({length:state.common_cntAsi},(_,i)=>featRow(data,state,{prefix:featPrefix("ability",i),asi:true,lang})).join("")}
        ${additional}
        <hr data-id="feats-rule"><h4 data-id="feats">${esc(L(data.labels.feats,"Feats",lang))}</h4>
        ${count(L(data.labels.featCount,"Extra Feats",lang),"common_cntFeatsCustom","feat-count")}
        ${Array.from({length:state.common_cntFeatsCustom},(_,i)=>featRow(data,state,{prefix:featPrefix("custom",i),lang})).join("")}
    </section>`;
}

/**
 * @param {StatgenData} data
 * @param {StatgenState} state
 * @param {StatgenMode} mode
 * @param {UniLang} [lang]
 */
export function panel(data,state,mode,lang) {
    const resolvedLang = currentLang(lang);
    return `${mode!=="pointbuy"?tops(state,mode,resolvedLang):""}<div class="sg-main"><div class="sg-score-panel">${mode==="pointbuy"?tops(state,mode,resolvedLang):""}${grid(data,state,mode,resolvedLang)}
        <div class="sg-entity-list">${[...entities].reverse().map(args=>pickerLine(data,state,...args,resolvedLang)).join("")}</div>
        ${data.classicAllowed?`<div class="sg-tasha"><label>${L("允许自定义出身","Allow Customizing Origin",resolvedLang)} ${check(state.common_isTashas,'data-key="common_isTashas"')}</label>
          <small><i>${L('源自《塔莎的万事坩埚》第 8 页的<a href="variantrules.html#customizing%20your%20origin_tce">可选规则</a>。','An <a href="variantrules.html#customizing%20your%20origin_tce">optional rule</a> from Tasha\'s Cauldron of Everything, page 8.',resolvedLang)}</i></small></div>`:""}
        </div>${mode==="pointbuy"?costs(state,resolvedLang):""}</div><hr>
        <div class="sg-previews"><div data-preview="background"></div><div data-preview="race"></div></div>${asiPanel(data,state,resolvedLang)}`;
}
