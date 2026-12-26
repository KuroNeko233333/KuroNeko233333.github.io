// @ts-check
import {createChevron,openActionMenu} from "./kit/uni-select.js?v=b2006b253e6b";
import {byId,el,downloadJson,captureScroll} from "./kit/uni-dom.js?v=b2006b253e6b";
import {icon} from "./kit/uni-icons.js?v=b2006b253e6b";
import {openModalDialog} from "./kit/uni-ui.js?v=b2006b253e6b";
import {openImageLightbox} from "./kit/motion.js?v=b2006b253e6b";
import {mediaUrl,tryImageMirror} from "./card-media.js?v=b2006b253e6b";
import {crNumber,encounterResult,fitCrBudget,formatCr,MCDM,ruleTierTable} from "./encounter-rules.js?v=b2006b253e6b";
import {
    readEncounter,readSlot,writeSlot,namedSaves,saveNamed,
    parseEncounterItemScale,formatEncounterCustomHashId,
} from "./encounter-store.js?v=b2006b253e6b";
import {loadShard,loadEntityById,resolveTextSide,entityUrl,getManifest} from "./data-client.js?v=b2006b253e6b";
import {normalizeCrString,scaleMonsterEntity} from "./monster-scaler.js?v=b2006b253e6b";
import {extractEntityImages,extractMonsterToken,renderEntityCard} from "./card-renderer.js?v=b2006b253e6b";
import {parseEncounterParam,parseRouteState} from "./uni-routes.js?v=b2006b253e6b";
import {uniStore} from "./uni-store.js?v=b2006b253e6b";

/** @typedef {import("../types/uni.js").UniLang} UniLang */
/** @typedef {import("../types/uni.js").DomChild} DomChild */
/** @typedef {import("../types/uni.js").ManifestData} ManifestData */
/** @typedef {import("../types/uni.js").EncounterItem} EncounterItem */
/** @typedef {import("../types/uni.js").EncounterItemScale} EncounterItemScale */
/** @typedef {import("../types/uni.js").EncounterRow} EncounterRow */
/** @typedef {import("../types/uni.js").EncounterScaledModel} EncounterScaledModel */
/** @typedef {import("../types/uni.js").EncounterCatalog} EncounterCatalog */
/** @typedef {import("../types/uni.js").EncounterRuleId} EncounterRuleId */
/** @typedef {import("../types/uni.js").EncounterRulesTable} EncounterRulesTable */
/** @typedef {import("../types/uni.js").EncounterViewHandle} EncounterViewHandle */
/** @typedef {import("../types/uni.js").ShowEncounterOptions} ShowEncounterOptions */
/** @typedef {import("../types/uni.js").MountCatalogEncounterOptions} MountCatalogEncounterOptions */

/** @param {number} n */
const fmt=n=>n.toLocaleString("en-US");
/**
 * @template {string} K
 * @param {K} tag
 * @param {DomChild} [text]
 * @returns {K extends keyof HTMLElementTagNameMap ? HTMLElementTagNameMap[K] : HTMLElement}
 */
const elem=(tag,text)=>el(tag,"",text);
/**
 * @param {string} text
 * @param {((e: PointerEvent) => any) | null} fn
 * @returns {HTMLButtonElement}
 */
const button=(text,fn)=>{const b=elem("button",text);b.type="button";b.onclick=fn;return b;};
/**
 * @param {string} iconName
 * @param {string} label
 * @param {((e: PointerEvent) => any) | null} act
 * @returns {HTMLButtonElement}
 */
const iconButton=(iconName,label,act)=>{
    const b=button("",act),glyph=el("span","enc-glyph");
    b.title=label;b.setAttribute("aria-label",label);
    glyph.append(icon(iconName,{size:13}));
    b.append(glyph);return b;
};
/** @param {string} label */
const tierDifficultyLabel=label=>/难度$/.test(label)?label:label+"难度";
/**
 * @param {Array<[string | number, string | number]>} pairs
 * @param {string | number} v
 * @param {(value: string) => void} fn
 * @returns {HTMLSelectElement}
 */
const selector=(pairs,v,fn)=>{const s=elem("select");for(const [key,name] of pairs)s.add(new Option(String(name),String(key)));s.value=String(v);s.onchange=()=>fn(s.value);return s;};
/**
 * @param {number} n
 * @returns {Array<[number, number]>}
 */
const integer=n=>Array.from({length:n},(_,i)=>[i+1,i+1]);
/**
 * @template T
 * @param {T[]} a
 * @returns {T}
 */
const pick=a=>a[Math.floor(Math.random()*a.length)];
/**
 * @param {EncounterRow[]} rows
 * @returns {Map<string, EncounterRow>}
 */
function indexLookup(rows){
    /** @type {Map<string, EncounterRow>} */
    const map=new Map();
    for(const r of rows){
        if(r.legacyHash)map.set(r.legacyHash,r);
        if(r.en && r.s){
            const enHash=`${encodeURIComponent(String(r.en).toLowerCase())}_${encodeURIComponent(String(r.s).toLowerCase())}`;
            if(!map.has(enHash))map.set(enHash,r);
        }
        map.set(r.h,r);
    }
    return map;
}
/**
 * @param {ShowEncounterOptions} opts
 * @returns {Promise<EncounterViewHandle | undefined>}
 */
export async function showEncounter({root,table,catalog,fullCatalog,picture,visible,close,scaled}){
    const [current,preferences,rosterHeight]=await Promise.all([
        readSlot("sublist"),readSlot("encounterBuilderUiStateState"),readSlot("SUBLIST_RESIZE")
    ]);
    if(!root.isConnected)return;
    /** @type {"random" | "custom"} */
    let shape="random";
    let randomTier="",adjustTier="";
    /** @type {"name" | "cr" | "count"} */
    let sortKey="name";
    let descending=false;
    /** @type {Array<[EncounterRuleId, string]>} */
    const ruleOptions=[["one","现代 (5.5e/2024)"],["classic","经典 (5e/2014)"]];
    // A tab pinned to the previous release only has that release's two tables.
    if(table[MCDM])ruleOptions.push([MCDM,"MCDM 'Flee, Mortals!'"]);
    const pref = /** @type {import("../types/uni.js").EncounterUiPreferences} */ (preferences || {});
    const prefState = (pref.state ??= {});
    const prefRules = (pref.stateRulesComps ??= {});
    /**
     * @param {string | undefined} id
     * @returns {id is EncounterRuleId}
     */
    const supportsRule=id=>Boolean(id && ruleOptions.some(([key])=>key===id));
    let doc=readEncounter(/** @type {Record<string, unknown> | null | undefined} */ (current));
    /** @type {EncounterRuleId} */
    let rules=supportsRule(prefState.activeRulesId)?prefState.activeRulesId:"one";
    const shapeHashes=table.shapeHashes||{
        random:encodeURIComponent("随机_无来源").toLowerCase(),
        custom:encodeURIComponent("自定义_无来源").toLowerCase()
    };
    const standardXp=new Map(table.cr.map(row=>[crNumber(row._cr),Number(String(row.xp).replaceAll(",",""))]));
    let lookup=indexLookup(catalog.rows);
    /** @type {Map<string, EncounterScaledModel>} */
    const modelCache=new Map();
    function visibleChoices(){
        const rows=visible();
        // A new source filter can expose monsters outside the catalogue used at mount.
        for(const row of rows){
            if(row.legacyHash&&!lookup.has(row.legacyHash))lookup.set(row.legacyHash,row);
            if(!lookup.has(row.h))lookup.set(row.h,row);
        }
        return rows;
    }
    /** @param {EncounterItem} item */
    function group(item){
        const r=(item.customHashId?modelCache.get(item.customHashId):undefined)||lookup.get(item.h),cr=crNumber(r?.cr);
        return {name:r?.n||decodeURIComponent(item.h),count:+(item.c??1),cr,xp:r?.xp??0,standardXp:standardXp.get(cr)||0,hp:r?.hp,ac:r?.ac};
    }
    const advanced=()=>doc.activePartyId==="customAdvanced";
    const players=()=>advanced()?doc.statePartyComps.customAdvanced.state.playersAdvanced.map(p=>({level:+p.level,count:1})):doc.statePartyComps.custom.state.playersSimple.map(p=>({level:+p.level,count:+p.count}));
    /** @param {EncounterItem[]} [items] */
    const calc=(items=doc.items)=>encounterResult(rules,table,players(),items.map(group));
    const status=elem("output");status.className="enc-status";status.setAttribute("aria-live","polite");
    /** @param {unknown} e */
    const warn=e=>{status.textContent=e instanceof Error?e.message:String(e??"");};
    let pending=Promise.resolve(),drawTicket=0;
    let preferenceWrite=Promise.resolve();
    function syncPreferences(){
        const entry=prefRules[rules]??={state:{}};
        entry.state??={};
        Object.assign(entry.state,{tierRandom:randomTier,tierAdjust:adjustTier,shapeHashRandom:shapeHashes[shape]});
        prefState.activeRulesId=rules;
        prefState.activePartyId=doc.activePartyId;
        const snapshot=structuredClone(pref);
        preferenceWrite=preferenceWrite.catch(()=>{}).then(async()=>{await writeSlot("encounterBuilderUiStateState",snapshot);});
        preferenceWrite.catch(warn);
    }
    function restoreRule(){
        /** @type {Record<string, string>} */
        const defaults={one:"moderate",classic:"medium",[MCDM]:"standard"};
        const defaultTier=defaults[rules]||"moderate";
        const saved=prefRules[rules]?.state;
        const tierTable=ruleTierTable(table,rules);
        randomTier=saved?.tierRandom && Object.hasOwn(tierTable,saved.tierRandom)?saved.tierRandom:defaultTier;
        adjustTier=saved?.tierAdjust && Object.hasOwn(tierTable,saved.tierAdjust)?saved.tierAdjust:defaultTier;
        shape=saved?.shapeHashRandom===shapeHashes.custom?"custom":"random";
    }
    restoreRule();
    const exportEncounter=()=>({...doc,activeRulesId:rules,stateRulesComps:structuredClone(prefRules)});
    function persist(){
        doc.sources=[...new Set(doc.items.map((/** @type {EncounterItem} */ i)=>lookup.get(i.h)?.s||doc.sources?.find(s=>i.h.endsWith("_"+s.toLowerCase()))).filter(/** @returns {x is string} */ x=>typeof x==="string"&&Boolean(x)))];
        const snapshot=structuredClone(doc);
        pending=pending.catch(()=>{}).then(async()=>{await writeSlot("sublist",snapshot);});pending.catch(warn);
    }
    root.innerHTML='<div class="enc-page"><section class="enc-settings"><div class="enc-rules"><div class="enc-head-row"><h4>设置</h4></div><label><strong>规则</strong></label><p></p></div><div class="enc-random"></div><div class="enc-shape"></div></section><section class="enc-roster" hidden><div class="enc-mon-head"></div><div class="enc-roster-scroll" data-scroll-preserve="enc-roster" tabindex="0" aria-label="遭遇怪物列表"></div><div class="enc-roster-grip" role="separator" tabindex="0" aria-label="调整遭遇列表高度" aria-orientation="horizontal">...</div></section><div class="enc-named" hidden></div><section class="enc-group"><h4>小队信息</h4><label><strong>模式:</strong></label><hr><div class="enc-cols"><div class="enc-party"></div><div class="enc-budget"></div></div></section><section class="enc-difficulty"></section><footer></footer></div>';
    /**
     * @param {string} s
     * @returns {HTMLElement}
     */
    const $=s=>/** @type {HTMLElement} */ (root.querySelector(s));
    const roster=$(".enc-roster"),grip=$(".enc-roster-grip");
    if(typeof rosterHeight==="number"&&Number.isFinite(rosterHeight)&&rosterHeight>0)roster.style.height=rosterHeight+"px";
    /** @type {{y: number; height: number} | null} */
    let drag=null;
    grip.onpointerdown=e=>{
        if(e.button!==0)return;
        e.preventDefault();
        drag={y:e.clientY,height:e.clientY-roster.getBoundingClientRect().top+grip.getBoundingClientRect().height};
        grip.setPointerCapture(e.pointerId);
    };
    grip.onpointermove=e=>{if(drag)roster.style.height=Math.max(75,drag.height+e.clientY-drag.y)+"px";};
    function saveRosterHeight(){
        writeSlot("SUBLIST_RESIZE",Math.round(roster.getBoundingClientRect().height)).catch(warn);
    }
    grip.onlostpointercapture=()=>{if(drag){drag=null;saveRosterHeight();}};
    grip.onkeydown=e=>{
        if(e.key!=="ArrowUp"&&e.key!=="ArrowDown")return;
        e.preventDefault();
        roster.style.height=Math.max(75,roster.getBoundingClientRect().height+(e.key==="ArrowUp"?-10:10))+"px";
        saveRosterHeight();
    };
    const rulesSelect=selector(ruleOptions,rules,v=>{if(supportsRule(v)){rules=v;restoreRule();syncPreferences();draw();}});
    $(".enc-settings label").append(rulesSelect);
    const mode=selector([["custom","基础"],["customAdvanced","进阶"]],doc.activePartyId,v=>{doc.activePartyId=v;draw();persist();syncPreferences();});
    $(".enc-group label").append(mode);
    function renderResult(){
        const r=calc(),classic=rules==="classic",mcdm=rules===MCDM,box=$(".enc-budget");box.replaceChildren();
        updateShapeBudget(r.budget[randomTier]);
        const score=mcdm?formatCr:fmt;
        for(const [t,xp] of Object.entries(r.budget)){
            const line=elem("div"),label=elem("span",table.tiers[t]+":");
            if(mcdm)label.title=table.mcdmTitles[t];
            line.append(label," "+(r.count?(score(xp)||"?"):"?")+(mcdm?" CR":" XP"));
            if(t===r.tier)line.style.fontWeight="bold";
            box.append(line);
        }
        const meter=elem("div");meter.className="enc-meter";const fill=elem("i");
        const max=classic?2*r.budget.absurd-r.budget.deadly:(r.budget.extreme??r.budget.absurd);
        /** @type {Record<string, string>} */
        const colors=classic?{easy:"#00bb20",medium:"#c5ca00",hard:"#f7a100",deadly:"#cc0000",absurd:"#9b1d20"}:
            mcdm?{easy:"#00bb20",standard:"#c5ca00",hard:"#f7a100",extreme:"#cc0000"}:{low:"#00bb20",moderate:"#c5ca00",high:"#f7a100",absurd:"#cc0000"};
        fill.style.backgroundColor=colors[r.tier]||"transparent";
        fill.style.width=Math.min(100,100*r.adjusted/(max||1))+"%";
        fill.classList.toggle("full",r.adjusted>=max);
        meter.append(fill);
        let left=0;
        const thresholds=Object.entries(r.budget);
        thresholds.forEach(([t,xp],i)=>{
            const end=i===thresholds.length-1?100:Math.max(0,Math.min(100,100*(classic?thresholds[i+1][1]-1:xp)/(max||1)));
            if(i<thresholds.length-1 && r.count){
                const notch=elem("b");notch.style.left=end+"%";meter.append(notch);
                const zone=button("",e=>generate(t,!(e.ctrlKey||e.metaKey)));
                zone.setAttribute("aria-label",tierDifficultyLabel(table.tiers[t]));zone.title=tierDifficultyLabel(table.tiers[t])+"遭遇。点击调整，Ctrl + 点击随机生成。"+(mcdm?" "+table.mcdmTitles[t]:"");
                zone.style.left=left+"%";zone.style.width=Math.max(0,end-left)+"%";meter.append(zone);
            }
            left=end;
        });
        const ttk=elem("div"),rounds=elem("span","rnd.");rounds.className="enc-rounds";
        ttk.append(elem("span","TTK:"),r.count?" "+r.turns.toFixed(2)+" ":" ?");
        if(r.count)ttk.append(rounds);
        box.append(meter,elem("hr"),ttk,elem("hr"));
        const nextLevel=elem("div","升级所需XP: "+(r.xpNext?fmt(r.xpNext):"?")+" XP");
        if(classic)box.append(elem("div","每日XP: "+(r.daily?fmt(r.daily):"?")+" XP"));
        if(mcdm){
            const daily=elem("div"),label=elem("span","每日XP:");
            label.title="Daily encounter points budget. To give the characters a good but survivable challenge, fill each adventuring day with encounters that total 6 to 8 points over the course of the day.";
            daily.className="enc-daily";daily.append(label," 6-8");
            const xp=elem("div");xp.className="enc-mcdm-xp";
            xp.append(elem("div","Encounter XP: "+(r.standardXp?fmt(r.standardXp):"?")+" XP"),nextLevel);
            box.append(elem("div","Encounter Points: "+(table.mcdmPoints[r.tier]||"?")),daily,xp);
        }else box.append(nextLevel);
        const d=$(".enc-difficulty");d.replaceChildren();d.hidden=!r.relevant;
        if(r.relevant){
            const right=elem("div");right.append(elem("h4",(mcdm?"合计CR: ":"合计XP: ")+score(r.base)));
            const per=r.count?(mcdm?formatCr(r.base/r.count):fmt(Math.floor(r.base/r.count))):"";
            if(per)right.append(elem("i",mcdm?"每位玩家("+per+")":classic?"每位玩家 ("+per+")":"(每位玩家"+per+")"));
            if(classic){right.append(elem("h4","Adjusted XP (×"+r.mult+") : "+fmt(r.adjusted)));if(per)right.append(elem("i","(每位玩家"+fmt(Math.floor(r.adjusted/r.count))+")"));}
            const title=elem("h4");
            const tier=elem("span",table.tiers[r.tier]);tier.className="enc-help";
            title.append("难度: ",tier);if(mcdm)title.title=table.mcdmTitles[r.tier]||"";
            d.append(title,right);
        }
    }
    /** @param {EncounterItem | {h: string; scale?: EncounterItemScale | null; customHashId?: string | null}} item */
    async function add(item){
        if(!lookup.has(item.h))lookup=indexLookup((await fullCatalog()).rows);
        const sc=parseEncounterItemScale(item);
        const customHashId=formatEncounterCustomHashId(item.h,sc);
        if(customHashId && !modelCache.has(customHashId)){const r=await scaled({...item,scale:sc,customHashId});if(r)modelCache.set(customHashId,r);}
        adjust(item.h,1,customHashId,sc);
    }
    /**
     * @param {string} h
     * @param {number} delta
     * @param {string | null} [customHashId]
     * @param {EncounterItemScale | null} [scale]
     */
    function adjust(h,delta,customHashId,scale){
        if(!lookup.has(h)){const row=visible().find(r=>r.h===h);if(row)lookup.set(h,row);}
        const sc=parseEncounterItemScale({scale,customHashId});
        const normHash=formatEncounterCustomHashId(h,sc);
        const i=/** @type {EncounterItem | undefined} */ (doc.items.find((/** @type {EncounterItem} */ item)=>item.h===h && (item.customHashId||null)===(normHash||null)));
        if(i){i.c=String(+(i.c??1)+delta);if(+i.c<=0)doc.items.splice(doc.items.indexOf(i),1);}
        else if(delta>0)doc.items.push({h,c:String(delta),...(sc&&normHash?{scale:sc,customHashId:normHash}:{})});
        drawRoster();renderResult();persist();
    }
    function drawRoster(){
        const list=$(".enc-roster-scroll"),header=$(".enc-mon-head"),scrollSnap=captureScroll(list);
        list.replaceChildren();header.replaceChildren();
        roster.hidden=!doc.items.length;
        const bar=$(".enc-named");bar.hidden=!doc.items.length;
        const resetSaved=/** @type {HTMLButtonElement | null} */ (bar.querySelector("button:last-child"));
        if(resetSaved)resetSaved.disabled=!doc.manager_isSaved;
        const nameInput=bar.querySelector("input");if(nameInput && nameInput!==document.activeElement)nameInput.value=doc.name||"";
        const pins=bar.querySelector("output");if(pins)pins.replaceChildren(icon("pin",{size:11}),String(doc.items.length));
        const encBar=document.querySelector(".enc-mobile-bar");
        if(encBar){
            const totalC=doc.items.reduce((/** @type {number} */ s,/** @type {EncounterItem} */ i)=>s+(+(i.c??1)),0);
            const sumEl=encBar.querySelector(".enc-mobile-summary");
            if(sumEl)sumEl.textContent=totalC?`已选 ${totalC} 只怪物`:"尚未添加怪物";
        }
        if(!doc.items.length)return;
        /** @type {Array<["name" | "" | "cr" | "count", string]>} */
        const headers=[["name","名称"],[""," "],["cr","CR"],["count","数量"]];
        for(const [key,label] of headers){
            const b=button(label,()=>{if(!key)return;descending=key===sortKey?!descending:false;sortKey=key;drawRoster();});
            b.disabled=!key;if(key===sortKey)b.dataset.direction=descending?"down":"up";header.append(b);
        }
        /**
         * @param {string | number | null} a
         * @param {string | number | null} b
         */
        const compare=(a,b)=>{const av=a??0,bv=b??0;return av>bv?1:av<bv?-1:0;};
        const ordered=doc.items.map((/** @type {EncounterItem} */ item)=>({item,g:group(item)})).sort((/** @type {{g: ReturnType<typeof group>}} */ a,/** @type {{g: ReturnType<typeof group>}} */ b)=>(descending?-1:1)*(compare(a.g[sortKey],b.g[sortKey])||compare(a.g.name,b.g.name)));
        for(const {item,g} of ordered){
            const row=elem("div");row.className="enc-mon";
            const buttons=elem("span");
            const shuffle=iconButton("shuffle","随机怪物",()=>{if(item.l)return;const pool=visibleChoices().filter(r=>crNumber(r.cr)===g.cr && !doc.items.some((/** @type {EncounterItem} */ i)=>i.h===r.h));
                if(!pool.length)return;item.h=pick(pool).h;delete item.customHashId;delete item.scale;drawRoster();renderResult();persist();});
            shuffle.title="随机怪物";
            const lock=iconButton("lock","锁定怪物防止被随机/调整",()=>{item.l=!item.l;drawRoster();persist();});lock.title="锁定怪物防止被随机/调整";lock.setAttribute("aria-pressed",String(!!item.l));
            buttons.append(iconButton("plus","新增 (按住SHIFT加5个)",e=>adjust(item.h,e.shiftKey?5:1,item.customHashId,item.scale)),iconButton("minus","减少 (按住SHIFT减5个)",e=>adjust(item.h,e.shiftKey?-5:-1,item.customHashId,item.scale)),shuffle,lock);
            row.append(buttons,elem("span",g.name));
            for(const [label] of [["数据卡","stats"],["Token","images"],["图片","images"]]){
                const act=el("button","enc-link",label);
                act.type="button";
                if(label==="数据卡"){act.dataset.hoverPage="bestiary";act.dataset.hoverHash=item.h;}
                act.onclick=async e=>{
                    e.preventDefault();e.stopPropagation();
                    if(label==="数据卡"){
                        try{
                            const loaded=await loadEntityById(item.h,"bestiary");
                            if(!loaded)return;
                            const sc=parseEncounterItemScale(item);
                            const ent=sc?scaleMonsterEntity(loaded.entity,sc).entity:loaded.entity;
                            const manifest=await getManifest().catch(()=>null);
                            const {table:card}=renderEntityCard(/** @type {any} */ (ent),"bestiary",{manifest,preferredLang:uniStore.getState().lang});
                            openModalDialog({title:g.name,cls:"card-popout",body:card,host:root});
                        }catch(err){warn(err);}
                        return;
                    }
                    const path=await picture(item,label==="Token");
                    if(!path)return;
                    const src=mediaUrl(path);
                    if(src){const img=new Image();img.alt=`${g.name} ${label}`;img.src=src;openImageLightbox(img,{alt:img.alt});}
                };
                if(label!=="数据卡"){
                    /** @type {HTMLImageElement | null} */
                    let preview=null;
                    const hide=()=>{preview?.remove();preview=null;};
                    act.onmouseenter=act.onfocus=async()=>{
                        if(window.matchMedia?.("(hover: none)")?.matches)return;
                        hide();const image=elem("img");preview=image;image.className="enc-preview";image.alt=label;
                        const path=await picture(item,label==="Token");if(!path||preview!==image||!act.isConnected)return;
                        image.onerror=()=>{if(!tryImageMirror(image))hide();};
                        const resolvedSrc=mediaUrl(path);if(resolvedSrc)image.src=resolvedSrc;
                        const rect=act.getBoundingClientRect();image.style.left=Math.max(8,Math.min(innerWidth-230,rect.left))+"px";image.style.top=Math.max(8,Math.min(innerHeight-230,rect.bottom))+"px";act.append(image);
                    };
                    act.onmouseleave=act.onblur=hide;
                }
                row.append(act);
            }
            const cr=elem("input"),count=elem("input");
            cr.setAttribute("aria-label","CR");const r=lookup.get(item.h);
            cr.value=((item.customHashId?modelCache.get(item.customHashId):undefined)||r)?.cr??"—";
            cr.onchange=async()=>{
                const targetCr=normalizeCrString(cr.value.trim());if(!targetCr||!table.cr.some(entry=>entry._cr===targetCr)){drawRoster();return;}
                const nextScale=targetCr===normalizeCrString(r?.cr)?null:{cr:targetCr};
                const custom=formatEncounterCustomHashId(item.h,nextScale);
                if(custom&&!modelCache.has(custom)){const updated=await scaled({...item,scale:nextScale,customHashId:custom});if(updated)modelCache.set(custom,updated);}
                const idx=doc.items.indexOf(item);
                if(idx<0)return;
                const other=/** @type {EncounterItem | undefined} */ (doc.items.find((/** @type {EncounterItem} */ i)=>i!==item && i.h===item.h && (i.customHashId||null)===custom));
                if(other){other.c=String(+(other.c??1)+g.count);doc.items.splice(idx,1);}
                else if(nextScale&&custom){item.scale=nextScale;item.customHashId=custom;}
                else{delete item.scale;delete item.customHashId;}
                drawRoster();renderResult();persist();
            };
            count.value=String(g.count);count.setAttribute("aria-label","数量");
            count.onchange=()=>{const v=Number(count.value);if(Number.isSafeInteger(v) && v>=0)adjust(item.h,v-g.count,item.customHashId,item.scale);else count.value=String(g.count);};
            const crCell=elem("span"),countCell=elem("span");
            if(g.cr==null)crCell.textContent=r?.cr??"—";
            else crCell.append(cr);
            countCell.append(count);row.append(crCell,countCell);list.append(row);
        }
        scrollSnap.restore();
    }
    function partyRows(){
        const host=$(".enc-party"),adv=advanced();host.replaceChildren();
        const advState=doc.statePartyComps.customAdvanced.state,simpleState=doc.statePartyComps.custom.state;
        const rows=/** @type {Array<Record<string, any>>} */ (adv?advState.playersAdvanced:simpleState.playersSimple),cols=advState.colsExtraAdvanced||[];host.classList.toggle("enc-advanced",adv);
        const hdr=elem("div");hdr.className="enc-party-row enc-party-head";hdr.append(elem("span",adv?"Name":"玩家:"),elem("span",adv?"Level":"等级:"));host.append(hdr);
        /**
         * @param {string | undefined} value
         * @param {(v: string) => void} fn
         */
        const input=(value,fn)=>{const i=elem("input");i.value=value||"";i.oninput=()=>{fn(i.value);persist();};return i;};
        /** @type {HTMLButtonElement[]} */
        const removeCols=[];
        if(adv){
            for(const [j,c] of cols.entries()){
                const name=input(c.name,v=>c.name=v);
                const remove=iconButton("trash","删除列",()=>{cols.splice(j,1);for(const player of rows)player.extras?.splice(j,1);partyRows();persist();});
                removeCols.push(remove);hdr.append(name);
            }
            hdr.append(iconButton("plus","添加列",()=>{cols.push({name:""});partyRows();persist();}));
        }
        rows.forEach((r,i)=>{
            const line=elem("div");line.className="enc-party-row";
            /**
             * @param {string} key
             * @param {string} val
             */
            const change=(key,val)=>{r[key]=+val;renderResult();persist();};
            /** @type {HTMLInputElement | HTMLSelectElement} */
            let level;
            if(adv){
                const levelInput=elem("input");levelInput.type="number";levelInput.min="1";levelInput.max="20";levelInput.value=String(r.level);
                levelInput.onchange=()=>{if(levelInput.value && levelInput.validity.valid)change("level",levelInput.value);else levelInput.value=String(r.level);};
                level=levelInput;
            }else level=selector(integer(20),r.level,v=>change("level",v));
            line.append(adv?input(r.name,v=>r.name=v):selector(integer(Math.max(12,+r.count)),r.count,v=>change("count",v)),level);
            if(adv)cols.forEach((_,j)=>{r.extras||=[];line.append(input(r.extras[j]?.value,v=>{r.extras[j]={value:v};}));});
            if(rows.length>1)line.append(iconButton("trash",adv?"删除玩家":"删除玩家组",()=>{rows.splice(i,1);partyRows();renderResult();persist();}));host.append(line);
        });
        const addPlayer=iconButton("plus",adv?"新增玩家":"新增玩家",()=>{
            rows.push(adv?{name:"",level:rows.at(-1)?.level||1,extras:cols.map(()=>({value:""}))}:{count:1,level:rows.at(-1)?.level||1});
            partyRows();renderResult();persist();
        });
        addPlayer.append(" 新增玩家");
        const actions=elem("div");actions.className="enc-party-actions";
        const addCell=elem("div");addCell.append(addPlayer);
        actions.append(addCell,...removeCols);host.append(actions);
    }
    /** @param {number} budget */
    function updateShapeBudget(budget){
        const total=/** @type {HTMLElement | null} */ (root.querySelector(".enc-shape-total"));
        if(!total)return;
        const groups=/** @type {Array<{countMinMaxMin: number; countMinMaxMax: number; ratioPercentage: number}>} */ (doc.customShapeGroups),score=rules===MCDM?formatCr:fmt,unit=rules===MCDM?"CR":"XP";
        /** @param {number} pct */
        const spent=pct=>budget*(pct/100);
        /**
         * @param {Element} output
         * @param {number} pct
         * @param {string} label
         */
        function display(output,pct,label){
            output.replaceChildren(elem("span",pct+"%"),elem("small",label));
        }
        const percent=groups.reduce((sum,g)=>sum+g.ratioPercentage,0);
        display(total,percent,"("+score(spent(percent))+"/"+score(budget)+" "+unit+")");
        total.classList.toggle("enc-incomplete",percent!==100);
        root.querySelectorAll(".enc-shape-row").forEach((row,i)=>{
            const g=groups[i],max=g.countMinMaxMax,min=g.countMinMaxMin,pct=g.ratioPercentage;
            const rangeEl=/** @type {HTMLInputElement | null} */ (row.querySelector("[type=range]"));
            if(rangeEl)rangeEl.value=String(pct);
            const value=spent(pct);
            const highest=min?score(value/min):"0",lowest=max?score(value/max):"0";
            const outEl=row.querySelector("output");
            if(outEl)display(outEl,pct,"("+(min===max||!pct?highest:highest+"–"+lowest)+" "+unit+" ea.)");
        });
    }
    function drawShape(){
        const box=$(".enc-shape");box.replaceChildren();if(shape!=="custom")return;
        const groups=/** @type {Array<{countMinMaxMin: number; countMinMaxMax: number; ratioPercentage: number}>} */ (doc.customShapeGroups);
        const refresh=()=>{drawShape();persist();};
        const add=iconButton("plus","Add Creature Group",()=>{
            if(groups.length>=50)return;
            groups.push({countMinMaxMin:0,countMinMaxMax:1,ratioPercentage:0});refresh();
        });
        add.append(" Add Creature Group");
        const clear=iconButton("trash","Delete All Groups",()=>{if(groups.length&&confirm("Delete all creature groups?")){groups.length=0;refresh();}});
        const file=elem("input");file.type="file";file.accept=".json";file.hidden=true;
        file.onchange=async()=>{
            try{
                const chosen=file.files?.[0];
                if(!chosen)return;
                const template=JSON.parse(await chosen.text());
                const loaded=template.groups?.map((/** @type {{count: {exact?: number; min: number; max: number}; ratio: {exact: number}}} */ {count,ratio})=>({
                    countMinMaxMin:count.exact??count.min,countMinMaxMax:count.exact??count.max,ratioPercentage:Math.round(ratio.exact*100)
                }));
                if(!loaded?.length||loaded.length>50||loaded.some((/** @type {{countMinMaxMin: number; countMinMaxMax: number; ratioPercentage: number}} */ g)=>Object.values(g).some(v=>!Number.isSafeInteger(v)||v<0)||g.countMinMaxMin>g.countMinMaxMax||g.ratioPercentage>100))throw Error("Invalid creature groups");
                doc.customShapeGroups=loaded;refresh();
            }catch(e){warn(e);}
        };
        const down=iconButton("download","Export Creature Group Configuration",()=>downloadJson("custom-encounter-config",{
            fileType:"encounterbuilder-custom-shape-template",groups:groups.map(g=>({
                count:{min:g.countMinMaxMin,max:g.countMinMaxMax},
                ratio:{exact:g.ratioPercentage/100}
            }))
        }));
        const up=iconButton("upload","Import Creature Group Configuration",()=>file.click());
        const top=elem("div");top.className="enc-shape-top";top.append(elem("h4","Custom Encounter"),add,clear,down,up,file);
        const head=elem("div");head.className="enc-shape-head";
        const auto=iconButton("bars","Auto-Distribute Remaining Budget",event=>{
            const bySize=event.ctrlKey||event.metaKey,all=bySize||event.shiftKey;
            const weights=groups.map(g=>bySize?(g.countMinMaxMin+g.countMinMaxMax)/2:1);
            const total=weights.reduce((sum,w)=>sum+w,0);
            if(all)groups.forEach((g,i)=>{g.ratioPercentage=total?Math.floor(100*weights[i]/total):0;});
            let rest=100-groups.reduce((sum,g)=>sum+g.ratioPercentage,0);
            for(let i=0;rest&&groups.length;i=(i+1)%groups.length){
                const g=groups[i];
                if(rest>0&&g.ratioPercentage<100){g.ratioPercentage++;rest--;}
                else if(rest<0&&g.ratioPercentage>0){g.ratioPercentage--;rest++;}
            }
            updateShapeBudget(calc().budget[randomTier]);persist();
        });
        auto.disabled=!groups.length;
        const subtotal=elem("output");subtotal.className="enc-shape-total";
        head.append(elem("span","Creatures"),elem("span","Budget Allocation"),auto,subtotal);
        box.append(top,head);
        for(const [i,group] of groups.entries()){
            const row=elem("div");row.className="enc-shape-row";
            const range=elem("div");range.className="enc-shape-count";
            /**
             * @param {"countMinMaxMin" | "countMinMaxMax"} key
             * @param {number} min
             * @param {string} title
             */
            const makeCount=(key,min,title)=>{
                const input=elem("input");input.type="number";input.min=String(min);input.value=String(group[key]);input.title=title;
                input.onchange=()=>{
                    group[key]=Math.max(min,Math.floor(Number(input.value)||min));
                    if(group.countMinMaxMin>group.countMinMaxMax)[group.countMinMaxMin,group.countMinMaxMax]=[group.countMinMaxMax,group.countMinMaxMin];
                    refresh();
                };
                return input;
            };
            range.append(makeCount("countMinMaxMin",0,"Minimum Number of Creatures"),"–",makeCount("countMinMaxMax",1,"Maximum Number of Creatures"));
            const ratio=elem("input");ratio.type="range";ratio.min="0";ratio.max="100";ratio.setAttribute("aria-label","Budget Allocation");
            ratio.oninput=()=>{
                group.ratioPercentage=Number(ratio.value);
                let excess=groups.reduce((sum,g)=>sum+g.ratioPercentage,0)-100;
                while(excess>0){
                    for(const other of groups){
                        if(excess>0&&other!==group&&other.ratioPercentage>0){other.ratioPercentage--;excess--;}
                    }
                }
                updateShapeBudget(calc().budget[randomTier]);
            };
            ratio.onchange=persist;
            const remove=iconButton("trash","Delete",()=>{groups.splice(i,1);refresh();});
            row.append(range,ratio,elem("output"),remove);box.append(row);
        }
        if(!groups.length)box.append(elem("i","Add a Custom Creature Group to begin."));
        box.append(elem("hr"));updateShapeBudget(calc().budget[randomTier]);
    }
    /**
     * @param {string} t
     * @param {boolean} adjustExisting
     */
    function generate(t,adjustExisting){
        const {budget}=calc(),goal=budget[t],tiers=Object.keys(ruleTierTable(table,rules)),classic=rules==="classic",mcdm=rules===MCDM;
        const previous=budget[tiers[tiers.indexOf(t)-1]];
        const low=classic?goal:previous==null?0:Math.min(goal,previous+(mcdm?1/16:1));
        const high=classic?budget[tiers[tiers.indexOf(t)+1]||"absurd"]-1:goal;
        /** @param {EncounterItem[] | null} items */
        function finish(items){
            if(!items){status.textContent="当前条件下没有生成指定难度的遭遇";return;}
            doc.items=items;status.textContent="";drawRoster();renderResult();persist();
        }
        if(mcdm&&adjustExisting){finish(fitCrBudget(doc.items,group,high));return;}
        if(shape==="custom"&&!adjustExisting){
            if(!doc.customShapeGroups.length){
                status.textContent="Your custom encounter does not contain any creature groups! Please add a creature group first.";
                return;
            }
            if(doc.customShapeGroups.reduce((/** @type {number} */ sum,/** @type {{ratioPercentage: number}} */ g)=>sum+g.ratioPercentage,0)!==100){
                status.textContent="Your custom encounter has un-allocated budget! Please allocate the full budget first.";
                return;
            }
        }
        /** @param {EncounterRow} r */
        const cost=r=>mcdm?crNumber(r.cr):(r.xp??null);
        const pool=adjustExisting
            ? /** @type {EncounterRow[]} */ (doc.items.filter((/** @type {EncounterItem} */ i)=>!i.l).map((/** @type {EncounterItem} */ i)=>lookup.get(i.h)).filter(Boolean))
            : visibleChoices();
        const candidates=pool.filter(r=>{
            const c=cost(r);
            return mcdm?(c!=null&&c<=high):((r.xp??0)>0&&(r.xp??0)<=Math.max(high*2,1));
        });
        const locked=/** @type {EncounterItem[]} */ (doc.items.filter((/** @type {EncounterItem} */ i)=>i.l));
        if(!candidates.length){status.textContent="当前筛选下没有可用怪物";return;}
        /** @type {EncounterItem[] | null} */
        let best=null;
        let error=Infinity;
        for(let attempt=0;attempt<75;attempt++){
            /** @type {EncounterItem[]} */
            let items=structuredClone(locked);
            if(shape==="custom" && !adjustExisting && doc.customShapeGroups?.length){
                let complete=true;
                for(const g of doc.customShapeGroups){
                    const min=Math.max(0,g.countMinMaxMin),max=Math.max(min,g.countMinMaxMax);
                    const count=min+Math.floor(Math.random()*(max-min+1));if(!count)continue;
                    const target=high*g.ratioPercentage/100/count;
                    const choices=candidates.filter(r=>{const c=cost(r);return c!=null && c>=target*.25 && c<=target*1.2 && !items.some(i=>i.h===r.h);});
                    if(!choices.length){complete=false;break;}
                    items.push({h:pick(choices).h,c:String(count)});
                }
                if(!complete)continue;
                const result=calc(items);
                if(inBudget(result.adjusted) && high-result.adjusted<error){best=items;error=high-result.adjusted;}
                continue;
            }
            for(let n=0;n<25;n++){
                const r=pick(candidates),next=items.map(i=>({...i})),slot=next.find(i=>i.h===r.h&&!i.l);
                if(slot)slot.c=String(+slot.c+1);else if(!locked.some(i=>i.h===r.h))next.push({h:r.h,c:"1"});
                const spend=calc(next).adjusted;
                if(spend>high)continue;items=next;
                if(inBudget(spend) && high-spend<error){best=items;error=high-spend;}
                if(error===0)break;
            }
            if(error===0)break;
        }
        if(!best&&mcdm&&shape==="random"){
            // With a narrow filter the old builder can spend the budget on a
            // single low-CR species, including encounters larger than 25.
            /** @type {Map<number | null, EncounterRow[]>} */
            const byCost=new Map();
            const lockedHashes=new Set(locked.map(i=>i.h));
            for(const row of candidates){
                if(lockedHashes.has(row.h))continue;
                const key=cost(row),bucket=byCost.get(key)||[];
                bucket.push(row);byCost.set(key,bucket);
            }
            for(const bucket of byCost.values()){
                const candidate=fitCrBudget([...locked,{h:pick(bucket).h,c:"1"}],group,high);
                if(!candidate)continue;
                const spend=calc(candidate).adjusted;
                if(inBudget(spend)&&high-spend<error){best=candidate;error=high-spend;}
                if(error===0)break;
            }
        }
        finish(best);
        /** @param {number} spend */
        function inBudget(spend){return spend>=low&&spend<=high;}
    }
    function draw(){
        const modern=rules==="one";mode.value=doc.activePartyId;rulesSelect.value=rules;
        const book=elem("a",modern?"地下城城主指南(2024)":"地下城主指南");book.href=modern?"book.html#xdmg,3,战斗遭遇难度":"book.html#dmg,3,创建战斗遭遇";
        const note=$(".enc-settings p");
        if(rules===MCDM)note.innerHTML=table.mcdmNote;
        else{
            const explanation=elem("i");
            explanation.append("基于",book,modern?"第114页的“遭遇构筑”规则":"第81页的“遭遇构筑”规则");
            note.replaceChildren(explanation);
        }
        /** @type {Array<[string, string]>} */
        const choices=Object.keys(ruleTierTable(table,rules)).map(t=>[t,table.tiers[t]]);
        const tier=selector(choices,randomTier,v=>{randomTier=v;syncPreferences();updateShapeBudget(calc().budget[v]);});
        const shapePicker=selector([["random","随机"],["custom","自定义"]],shape,v=>{shape=v==="custom"?"custom":"random";syncPreferences();draw();});
        const adj=button("",()=>generate(adjustTier,true));adj.className="enc-adjust";
        const updateAdjust=()=>{
            const diffLbl=tierDifficultyLabel(table.tiers[adjustTier]);
            adj.textContent="调整至"+diffLbl;
            adj.title="调整当前遭遇至"+diffLbl;
        };
        updateAdjust();
        const toggle=button("",()=>{
            openActionMenu(
                toggle,
                choices.map(([key,label])=>({
                    label:"调整至"+tierDifficultyLabel(label),
                    selected:key===adjustTier,
                    onSelect:()=>{
                        adjustTier=key;syncPreferences();updateAdjust();generate(key,true);
                    }
                })),
                {align:"end",minWidth:148,label:"调整遭遇难度"}
            );
        });
        toggle.title="调整难度";toggle.setAttribute("aria-label","调整难度");toggle.setAttribute("aria-haspopup","menu");toggle.setAttribute("aria-expanded","false");toggle.className="enc-adj-tier";
        toggle.append(createChevron());
        const actions=elem("div");actions.className="enc-adjust-actions";actions.append(adj,toggle);
        const gen=iconButton("play","生成遭遇",()=>generate(randomTier,false));gen.title="生成遭遇";
        $(".enc-random").replaceChildren(tier,shapePicker,gen,actions);drawShape();partyRows();drawRoster();renderResult();
    }
    /**
     * @param {Record<string, any> | null | undefined} raw
     * @param {{restoreRules?: boolean}} [opts]
     */
    async function load(raw,{restoreRules=true}={}){
        const next=readEncounter(raw),ticket=++drawTicket;
        if(next.items.some((/** @type {EncounterItem} */ i)=>!lookup.has(i.h)))lookup=indexLookup((await fullCatalog()).rows);
        /** @type {EncounterItem[]} */
        const normalizedItems=[];
        /** @type {Map<string, EncounterItem>} */
        const seenItems=new Map();
        for(const item of next.items){
            const hit=lookup.get(item.h);
            if(hit && hit.h && hit.h!==item.h){
                item.h=hit.h;
                const sc=parseEncounterItemScale(item);
                if(sc){
                    item.scale=sc;
                    item.customHashId=formatEncounterCustomHashId(item.h,sc)??undefined;
                }
            }
            const mergeKey=`${item.h}|${item.customHashId||""}|${JSON.stringify(item.scale||null)}`;
            const existing=seenItems.get(mergeKey);
            if(existing){
                existing.c=String(+(existing.c??1)+ +(item.c??1));
            }else{
                seenItems.set(mergeKey,item);
                normalizedItems.push(item);
            }
        }
        next.items=normalizedItems;
        await Promise.all(next.items.filter((/** @type {EncounterItem} */ i)=>Boolean(i.customHashId)&&!modelCache.has(/** @type {string} */ (i.customHashId))).map(async (/** @type {EncounterItem} */ i)=>{const r=await scaled(i);if(r&&i.customHashId)modelCache.set(i.customHashId,r);}));
        if(ticket!==drawTicket||!root.isConnected)return;
        doc=next;
        if(restoreRules&&supportsRule(next.activeRulesId)){
            rules=next.activeRulesId;
            for(const [id,state] of Object.entries(next.stateRulesComps||{})){
                if(supportsRule(id)&&state?.state)prefRules[id]=state;
            }
            restoreRule();syncPreferences();
        }
        draw();persist();
    }
    const upload=elem("input");upload.type="file";upload.className="enc-file";upload.accept=".json";upload.hidden=true;
    upload.onchange=async()=>{try{const chosen=upload.files?.[0];if(chosen){
        const raw=JSON.parse(await chosen.text());
        if(!Array.isArray(raw?.items) && !Array.isArray(raw?.l?.items))throw Error("请选择从遭遇构筑器导出的 JSON 文件");
        await load(raw);
    }}catch(e){warn(e);}upload.value="";};
    const persistNamed=async()=>{const name=prompt("列表名",doc.name||"");if(name){doc.name=name;await saveNamed(exportEncounter());doc.manager_isSaved=true;drawRoster();persist();status.textContent="已保存 "+name;}};
    const showNamed=async()=>{
        try{
            const m=await namedSaves();
            const saves=m.state.saves.filter(x=>x.entity.manager_isSaved);
            const listBox=el("div","enc-load-list");
            const modal=openModalDialog({title:"载入遭遇",cls:"enc-load-dialog",body:listBox,host:root});
            if(!saves.length){
                listBox.append(el("p","enc-load-empty-note","暂无已保存的遭遇。"));
            }else{
                for(const s of saves){
                    listBox.append(button(s.entity.name||"未命名遭遇",async()=>{await load(s.entity);modal.close();}));
                }
            }
        }catch(e){warn(e);}
    };
    const exportFile=()=>downloadJson(doc.name||"encounter",{...exportEncounter(),fileType:"encounter"});
    const backBtn=iconButton("arrowLeft","回到数据卡",close);
    backBtn.className="enc-back";
    const addMoreBtn=button("+ 添加怪物",()=>document.body.classList.remove("hide-list"));
    addMoreBtn.className="enc-mobile-add";
    $(".enc-head-row").append(addMoreBtn,backBtn);
    const catalogSec=document.querySelector(".catalog");
    if(catalogSec && !catalogSec.querySelector(".enc-mobile-bar")){
        const mb=el("div","enc-mobile-bar");
        const sum=el("span","enc-mobile-summary","尚未添加怪物");
        const go=button("查看遭遇 →",()=>document.body.classList.add("hide-list"));
        go.className="enc-mobile-view";
        mb.append(sum,go);
        catalogSec.append(mb);
    }

    const footer=$("footer");
    const shareBtn=iconButton("link","保存到URL",async()=>{const u=new URL(location.href);u.searchParams.set("encounter",JSON.stringify(exportEncounter()));try{await navigator.clipboard.writeText(u.href);status.textContent="已复制链接";}catch{prompt("遭遇链接",u.href);}});
    shareBtn.className="enc-share";
    const downloadBtn=iconButton("download","保存到文件",exportFile);
    downloadBtn.className="enc-download";
    const uploadBtn=iconButton("upload","从文件加载",()=>upload.click());
    uploadBtn.className="enc-upload";
    const copyBtn=iconButton("copy","复制为文本",()=>navigator.clipboard.writeText(doc.items.map((/** @type {EncounterItem} */ i)=>group(i).name+" ×"+(i.c??1)).join("\n")).catch(warn));
    copyBtn.className="enc-copy";
    const resetBtn=iconButton("reset","重置遭遇",()=>{if(confirm("重置遭遇？"))load({...doc,items:[],saveId:crypto.randomUUID(),name:""},{restoreRules:false});});
    resetBtn.className="enc-reset";
    const loadBtn=iconButton("folder","载入遭遇",showNamed);
    loadBtn.className="enc-load-empty";
    footer.append(shareBtn,downloadBtn,uploadBtn,upload,copyBtn,resetBtn,loadBtn,status);
    // The old sublist toolbar appears between the roster and party once a creature is added.
    const bar=$(".enc-named"),name=elem("input");name.placeholder="(未命名列表)";
    name.onchange=()=>{doc.name=name.value;persist();};
    const pins=elem("output");pins.title="已固定的怪物种类";
    const nameGroup=elem("div");nameGroup.className="enc-name-group";
    nameGroup.append(elem("span","表:"),name,pins);
    const newDoc=()=>load({items:[],name:"",statePartyComps:doc.statePartyComps,activePartyId:doc.activePartyId});
    /** @param {() => void} fn */
    function discard(fn){if(confirm("放弃当前未保存的改动？"))fn();}
    bar.append(nameGroup,
        iconButton("filePlus","新建固定列表",()=>discard(newDoc)),
        iconButton("copy","拷贝固定列表",()=>load({...doc,saveId:crypto.randomUUID(),name:(doc.name||"(未命名列表)")+" (副本)"},{restoreRules:false})),
        iconButton("save","保存遭遇",persistNamed),iconButton("folder","载入遭遇",showNamed),
        iconButton("download","下载固定列表",exportFile),iconButton("upload","上传固定列表",()=>upload.click()),
        iconButton("reset","重置固定列表",async()=>{const saved=(await namedSaves()).state.saves.find(x=>x.entity.saveId===doc.saveId);if(saved)discard(()=>load(saved.entity));}));
    async function refreshLang(){
        const ticket=++drawTicket;
        lookup=indexLookup((await fullCatalog()).rows);
        modelCache.clear();
        await Promise.all(
            doc.items
                .filter((/** @type {EncounterItem} */ i)=>Boolean(i.customHashId))
                .map(async (/** @type {EncounterItem} */ i)=>{
                    const r=await scaled(i);
                    if(r&&i.customHashId)modelCache.set(i.customHashId,r);
                })
        );
        if(ticket!==drawTicket||!root.isConnected)return;
        draw();
    }
    const {sharedDoc:parsedLink}=parseEncounterParam(new URL(location.href).searchParams);
    const isLink=parsedLink!==null;
    await load(isLink?parsedLink:doc,{restoreRules:isLink});
    return {adjust,add,refreshLang};
}

/**
 * @param {string} kind
 * @param {ManifestData | null | undefined} manifest
 * @param {string} [locHref]
 * @returns {boolean}
 */
export function isCatalogEncounterOpen(kind, manifest, locHref = typeof location !== "undefined" ? location.href : "") {
    const tools = /** @type {{rules?: string} | undefined} */ (manifest?.tools);
    if (kind !== "bestiary" || !tools?.rules || !locHref) return false;
    const parsed = parseRouteState(locHref);
    return parsed.kind === "catalog" && parsed.pageKind === "bestiary" && parsed.encounterOpen;
}

export function unmountCatalogEncounter() {
    byId("encounter-workspace")?.remove();
    if (typeof document !== "undefined") {
        document.querySelector(".enc-mobile-bar")?.remove();
        document.body?.classList.remove("enc-open");
    }
}

/**
 * @param {MountCatalogEncounterOptions} opts
 * @returns {Promise<EncounterViewHandle | null>}
 */
export async function mountCatalogEncounter({
    ticket,
    getTicket,
    catalog,
    manifest,
    getLang,
    getVisibleIndices,
    detailParent,
    onClose,
}) {
    unmountCatalogEncounter();
    if (!catalog || !manifest || !detailParent) return null;
    const root = el("section");
    root.id = "encounter-workspace";
    detailParent.append(root);
    document.body.classList.add("enc-open");

    const tools = /** @type {{rules?: string} | undefined} */ (manifest?.tools);
    const table = /** @type {EncounterRulesTable} */ (await loadShard(tools?.rules || ""));
    if (ticket !== getTicket()) return null;

    /** @param {UniLang} targetLang */
    const populateAdapterRows = targetLang => {
        for (let i = 0; i < catalog.rows.length; i++) {
            const r = catalog.rows[i];
            adapterRows[i].n = (targetLang === "en" ? r.en || r.zh : r.zh || r.en) || r.id;
            adapterRows[i].e = (targetLang === "en" ? r.zh : r.en) ?? undefined;
            adapterRows[i].type = targetLang === "en" ? r.typeEn : r.typeZh;
        }
    };
    const lang = getLang();
    /** @type {EncounterRow[]} */
    const adapterRows = catalog.rows.map(r => ({
        ...r,
        legacyHash: typeof r.h === "string" ? r.h : undefined,
        h: r.id,
        n: (lang === "en" ? r.en || r.zh : r.zh || r.en) || r.id,
        e: (lang === "en" ? r.zh : r.en) ?? undefined,
        type: lang === "en" ? r.typeEn : r.typeZh,
    }));
    /** @type {EncounterCatalog} */
    const adapterCat = {rows: adapterRows, sources: manifest.sources};

    /**
     * @param {EncounterItem | {h: string; scale?: EncounterItemScale | null; customHashId?: string | null}} item
     * @returns {Promise<EncounterScaledModel | null>}
     */
    const scaled = async item => {
        const scOpts = parseEncounterItemScale(item);
        if (!scOpts) return null;
        const loaded = await loadEntityById(item.h, "bestiary");
        if (!loaded) return null;
        const {entity: sc} = scaleMonsterEntity(loaded.entity, scOpts);
        const normCr = normalizeCrString(sc.stats?.cr?.cr);
        const xpNum = normCr != null
            ? Number(String(table.cr.find(x => x._cr === normCr)?.xp || 0).replace(/,/g, ""))
            : 0;
        const stats = sc.stats || {};
        const hpAvg = stats.hp?.average;
        const firstAc = stats.ac?.[0];
        const acVal = firstAc?.t === "flat" ? firstAc.ac : undefined;
        return {
            n: resolveTextSide(sc, getLang()).primary.name,
            cr: normCr ?? undefined,
            xp: xpNum,
            hp: hpAvg,
            ac: acVal,
        };
    };

    /**
     * @param {EncounterItem} item
     * @param {boolean} tokenWanted
     */
    const picture = async (item, tokenWanted) => {
        const loaded = await loadEntityById(item.h, "bestiary");
        if (!loaded) return null;
        return tokenWanted ? extractMonsterToken(loaded.entity) : extractEntityImages(loaded.entity)[0];
    };

    const view = await showEncounter({
        root,
        table,
        catalog: adapterCat,
        fullCatalog: () => Promise.resolve(adapterCat),
        picture,
        visible: () => getVisibleIndices().map(i => adapterRows[i]),
        close: onClose,
        scaled,
    });
    if (ticket !== getTicket() || !view) return null;
    const baseRefreshLang = view.refreshLang;
    return {
        ...view,
        async refreshLang() {
            populateAdapterRows(getLang());
            await baseRefreshLang?.();
        },
    };
}
