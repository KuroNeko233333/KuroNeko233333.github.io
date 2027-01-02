// @ts-check
import {appendHighlightedSnippet, attachBruteSearch, runPageFulltextSearch} from "./brute-search.js?v=2e41ee97c5a0";
import {getManifestSync, siteDataUrl} from "./data-client.js?v=2e41ee97c5a0";
import {compileFulltextMatcher} from "./fulltext-matcher.js?v=2e41ee97c5a0";
import {retireDialog, foldElement, captureListMotion} from "./kit/motion.js?v=2e41ee97c5a0";
import {bindDisclosure} from "./kit/uni-controls.js?v=2e41ee97c5a0";
import {upgradeSearchField} from "./kit/uni-ui.js?v=2e41ee97c5a0";
import {esc,icon} from "./statgen-view.js?v=2e41ee97c5a0";
import {CHEVRON_SVG} from "./kit/uni-select.js?v=2e41ee97c5a0";
import {closestEl} from "./kit/uni-dom.js?v=2e41ee97c5a0";

/** @typedef {import("../types/uni.js").StatgenData} StatgenData */
/** @typedef {"races" | "backgrounds" | "feats"} StatgenPickerKind */

/** @type {Record<StatgenPickerKind, string>} */
const chooserNames={races:"种族",backgrounds:"背景",feats:"专长"};

const sortCols=["name","category","ability","prerequisite","source"];
const heads=["名称","分类","属性值","先决条件","来源"];
/** @param {string} source */
const sourceClass=source=>"ve-source__"+source.replace(/[^A-Za-z0-9_-]/g,"_");

/**
 * Normalize feat rows to 5 display columns `[name, category, ability, prerequisite, source]`.
 * Live `tools/statgen.json` ships 3-element `columns: [category, ability, shortSource]`.
 * @param {import("../types/uni.js").StatgenEntityRow} e
 * @returns {string[]}
 */
function featColumns(e){
    const raw=e.columns;
    if(Array.isArray(raw)&&raw.length>=5)return raw.slice(0,5);
    if(Array.isArray(raw)&&raw.length===3)return [e.name,raw[0]||e.categoryTitle||e.category||"—",raw[1]||"—","—",raw[2]||e.shortSource];
    return [e.name,e.categoryTitle||e.category||"—",(e.abilityLabels||[]).join("；")||"—","—",e.shortSource];
}

/**
 * @param {{
 *   page: HTMLElement;
 *   data: StatgenData;
 *   kind: StatgenPickerKind;
 *   filtered: boolean;
 *   anchor: HTMLElement;
 *   category?: string;
 *   active?: number | null;
 *   select: (index: number | null) => void;
 *   signal: AbortSignal;
 *   selected: Map<number, Map<string, number>>;
 *   renderPreview: (host: HTMLElement, kind: StatgenPickerKind, hash: string) => Promise<void>;
 * }} opts
 */
export function openPicker({page,data,kind,filtered,anchor,category,active,select,signal,selected,renderPreview}){
    const oldDlg = page.querySelector(".sg-picker");
    if (oldDlg instanceof HTMLDialogElement) oldDlg.close();
    const dlg=document.createElement("dialog");
    dlg.className="sg-dialog sg-picker"+(filtered?" sg-picker-modal":" sg-picker-dropdown");
    dlg.dataset.kind=kind;
    const name=chooserNames[kind];
    const rows=data[kind];
    const facets=data.fields[kind];
    const editor=filtered&&kind!=="feats";
    const columns=filtered&&!editor;
    /** @type {number | null} */
    let index=active ?? null;
    let sort="name", reverse=false;
    const categoryField=facets.findIndex(field=>field.label.toLowerCase()==="category");
    const sourceField=facets.findIndex(field=>field.label==="来源"||field.label.toLowerCase()==="source");
    dlg.classList.toggle("sg-feat-picker",columns);
    dlg.innerHTML=`${filtered?`<h4>筛选/搜索 ${name}</h4>`:""}<div class="sg-picker-top">
        ${columns?`<button type="button" class="sg-btn sg-picker-facets-toggle">${icon("filter")}</button>
            <button type="button" class="sg-btn sg-picker-pills-toggle">${icon("resize")}</button>`:""}
        <div class="sg-picker-query">
            ${columns?icon("search"):""}<input type="search" class="sg-input sg-picker-search" aria-label="搜索${name}" placeholder="${columns?"搜索专长、来源…":""}" spellcheck="false">
            ${columns?'<output></output>':filtered?"":CHEVRON_SVG}
        </div>
        ${filtered?`<button type="button" class="sg-btn sg-picker-reset" title="重置筛选" aria-label="重置筛选">${icon("refresh")}</button>`:""}${columns?`<button type="button" class="sg-btn sg-picker-close" title="关闭" aria-label="关闭">✕</button>`:""}
        </div>
        ${filtered?`<div class="sg-picker-facets"${editor?"":" hidden"}>${facets.map(({label,options},i)=>`<details${editor?" open":""}><summary>${esc(label)}</summary>
            <div>${options.map(([value,label])=>{
                const mode=selected.get(i)?.get(value)||0;
                const srcAttr=i===sourceField?` data-source-code="${esc(value)}"`:"";
                return `<button type="button" class="sg-btn sg-xs" data-facet="${i}" data-value="${esc(value)}"${srcAttr} data-mode="${mode}" aria-pressed="${mode!==0}">${esc(label)}</button>`;
            }).join("")}</div></details>`).join("")}</div>`:""}
        ${columns?`<div class="sg-picker-summary" hidden></div><div class="sg-picker-head"><span class="sg-btn"></span><button type="button" class="sg-btn sg-xs" data-preview-all aria-expanded="false" title="展开全部预览" aria-label="展开全部预览">${icon("plus")}</button>
            ${sortCols.map((key,i)=>`<button type="button" class="sg-btn sg-xs" data-sort="${key}">${heads[i]}<span class="sg-sort-caret" aria-hidden="true"></span></button>`).join("")}</div>`:""}
        <div class="sg-picker-list" data-scroll-preserve="sg-picker" role="listbox" aria-label="${name}"${editor?" hidden":""}></div>
        ${columns?'<footer><button type="button" class="sg-btn sg-picker-confirm">确认</button></footer>':""}`;
    page.append(dlg);
    const search=/** @type {HTMLInputElement} */ (dlg.querySelector("input"));
    const list=/** @type {HTMLElement} */ (dlg.querySelector(".sg-picker-list"));
    const footer=dlg.querySelector("footer");
    const count=/** @type {HTMLElement | null} */ (dlg.querySelector(".sg-picker-query output"));
    const queryWrap=/** @type {HTMLElement | null} */ (dlg.querySelector(".sg-picker-query"));
    const trailingEl=count||/** @type {HTMLElement | null} */ (dlg.querySelector(".sg-picker-query > .uni-chevron"));
    upgradeSearchField(search,{fieldEl:queryWrap,size:"sm",trailing:trailingEl});
    const summary=/** @type {HTMLElement | null} */ (dlg.querySelector(".sg-picker-summary"));
    const sortButtons=/** @type {NodeListOf<HTMLElement>} */ (dlg.querySelectorAll("[data-sort]"));
    for(const [button,panel,labels,open] of /** @type {Array<[HTMLElement | null, HTMLElement | null, {open: string; closed: string}, boolean]>} */ ([
        [dlg.querySelector(".sg-picker-facets-toggle"),dlg.querySelector(".sg-picker-facets"),{open:"收起筛选面板",closed:"展开筛选面板"},editor],
        [dlg.querySelector(".sg-picker-pills-toggle"),summary,{open:"收起筛选摘要",closed:"展开筛选摘要"},false],
    ]))if(button&&panel)bindDisclosure(button,panel,{open,labels});
    const controller=new AbortController();
    let frame=0;
    const listen={signal:controller.signal};
    const observer=new IntersectionObserver(entries=>{
        for(const {target,isIntersecting} of entries){
            if(!isIntersecting || !(target instanceof HTMLElement))continue;
            observer.unobserve(target);
            const targetRow = rows[Number(target.dataset.for)];
            if (targetRow) renderPreview(target,kind,targetRow.hash);
        }
    },{root:list});
    let closed=false;
    const remove=()=>{
        if(closed)return;
        closed=true;
        controller.abort();
        observer.disconnect();
        cancelAnimationFrame(frame);
        signal.removeEventListener("abort",remove);
        if(dlg.open)dlg.close();
        if(signal.aborted)dlg.remove();else retireDialog(dlg);
    };
    signal.addEventListener("abort",remove,{once:true});
    dlg.addEventListener("close",remove,{once:true});
    const collator=new Intl.Collator("zh-CN");
    const ixOrder=new Map((data.featOrder||[]).map((id,pos)=>[id,pos]));
    const entries=rows.map((e,i)=>({e,i,search:[e.name,e.english,e.source,e.shortSource,...(e.columns||[])].join(" ").toLocaleLowerCase()}));
    /** @type {Map<string, import("../types/uni.js").PageFulltextHit> | null} */
    let bruteHits=null;
    /** @type {Set<number> | null} */
    let bruteMetaIds=null;
    /** @type {import("./brute-search.js?v=2e41ee97c5a0").BruteSearchHandle | null} */
    let bruteCtrl=null;
    /**
     * @param {HTMLElement} row
     * @param {boolean} open
     * @param {{animate?: boolean}} [opts]
     */
    function setPreview(row,open,{animate=true}={}){
        const i=row.dataset.option || "";
        const btn=row.querySelector("[data-preview]");
        const next=row.nextElementSibling;
        let preview=next instanceof HTMLElement && next.dataset.for===i ? next : null;
        if((btn?.getAttribute("aria-expanded")==="true")===open)return;
        if(btn){btn.innerHTML=icon(open?"minus":"plus");btn.setAttribute("aria-expanded",String(open));}
        if(open&&!preview){
            preview=document.createElement("div");
            preview.className="sg-picker-preview";
            preview.dataset.for=i;
            preview.hidden=true;
            row.after(preview);
            observer.observe(preview);
        }
        const panel=preview;
        foldElement(panel,open,{animate,onDone:()=>{if(!open)panel?.remove();}});
    }
    /** @param {() => void} change */
    function repaint(change){
        const settle=captureListMotion(list,".sg-picker-row");
        change();
        render();
        settle();
    }
    function render(){
        cancelAnimationFrame(frame);
        observer.disconnect();
        const useBrute=Boolean(bruteHits&&bruteMetaIds);
        const tokens=useBrute?[]:search.value.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
        const visible=entries.filter(({e,i,search:haystack})=>{
            if(!selected.has(categoryField)
                && (category==="!EB" ? e.category?.includes("EB") : category&&!category.split(",").includes(e.category || "")))return false;
            if(!e.visible && !selected.has(0))return false;
            if(useBrute){
                const key=String(e.id || e.hash || "");
                if(!bruteHits?.has(key)&&!bruteHits?.has(e.hash)&&!bruteMetaIds?.has(i))return false;
            }else if(!tokens.every(t=>haystack.includes(t)))return false;
            return Array.from(selected).every(([i,values])=>{
                const actual=e.facets[i]||[];
                const includes=[...values].filter(([,mode])=>mode===1);
                if(includes.length&&!includes.some(([v])=>actual.includes(v)))return false;
                return actual.every(v=>values.get(v)!==-1);
            });
        });
        if(columns){
            sortButtons.forEach(button=>{
                const key=button.dataset.sort || "";
                const label=heads[sortCols.indexOf(key)];
                button.dataset.direction=key===sort?(reverse?"desc":"asc"):"";
                button.setAttribute("aria-label",key===sort?label+(reverse?"，降序":"，升序"):label);
            });
            visible.sort((a,b)=>{
                const col=sortCols.indexOf(sort);
                const cmp=sort==="name"&&ixOrder.size ? (ixOrder.get(a.i) ?? 0)-(ixOrder.get(b.i) ?? 0)
                    : collator.compare(featColumns(a.e)[col]||a.e.name,featColumns(b.e)[col]||b.e.name);
                return (reverse?-1:1)*cmp || a.i-b.i;
            });
        }
        /** @param {{e: import("../types/uni.js").StatgenEntityRow; i: number}} item */
        const html=({e,i})=>columns?`<div class="sg-picker-row" tabindex="0" data-option="${i}" data-key="${i}" data-hash="${esc(e.hash)}" role="option" aria-selected="${i===index}">
                <span><input type="radio" name="sg-feat-radio"${i===index?" checked":""} tabindex="-1" aria-hidden="true"></span>
                <div class="sg-picker-row-preview"><button type="button" data-preview="${i}" aria-expanded="false" title="预览 ${esc(e.name)}" aria-label="预览 ${esc(e.name)}">${icon("plus")}</button></div>
                ${featColumns(e).map((val,c)=>{
                    const cls=c===4?"sg-picker-source "+sourceClass(e.source)
                        : (c===1&&!e.category || c>1&&["无","None","—"].includes(val))?"sg-picker-none":"";
                    const tipAttr = c===1 && e.categoryTitle ? ` title="${esc(e.categoryTitle)}"` : "";
                    return `<span class="${cls}"${c===4&&e.source?` data-source-code="${esc(e.source)}"`:""}${tipAttr}>${esc(val)}</span>`;
                }).join("")}</div>`:
                `<button type="button" class="sg-picker-row" data-option="${i}" data-key="${i}" data-hash="${esc(e.hash)}" role="option" aria-selected="${i===index}">${esc(e.label)}</button>`;
        if(!editor){
            list.innerHTML=!filtered?`<button type="button" class="sg-picker-row sg-picker-empty" data-option="-1" role="option" aria-selected="${index==null}">—</button>`:"";
            delete list.dataset.complete;
            const chunkSize=72;
            /** @param {number} start */
            function append(start){
                if(!list.isConnected)return;
                const end=start+chunkSize;
                const slice=visible.slice(start,end);
                list.insertAdjacentHTML("beforeend",slice.map(html).join(""));
                if(useBrute){
                    for(const {e} of slice){
                        const hit=bruteHits?.get(String(e.id||e.hash||""))||bruteHits?.get(e.hash);
                        if(!hit)continue;
                        const rowEl=/** @type {HTMLElement | null} */ (list.querySelector(`[data-hash="${CSS.escape(e.hash)}"]`));
                        if(!rowEl)continue;
                        if(columns){
                            const snip=document.createElement("div");
                            snip.className="sg-picker-snippet";
                            if(hit.count>1){
                                const b=document.createElement("b");
                                b.className="result-count";
                                b.textContent=hit.count>=50?"×50+":`×${hit.count}`;
                                snip.append(b);
                            }
                            appendHighlightedSnippet(snip,hit.snippet,hit.ranges);
                            rowEl.classList.add("has-brute-hit");
                            rowEl.append(snip);
                        }else{
                            rowEl.title=hit.snippet;
                        }
                    }
                }
                if(end<visible.length)frame=requestAnimationFrame(()=>append(end));
                else list.dataset.complete="true";
            }
            append(0);
        }
        if(count){
            count.textContent=`${visible.length}/${rows.length}`;
            if (summary) summary.textContent=Array.from(selected.values()).flatMap(values=>Array.from(values.keys())).join(" · ");
        }
    }
    /** @param {number | null} i */
    const accept=i=>{remove();select(i);};
    dlg.addEventListener("click",event=>{
        if(event.target===dlg){
            const r=dlg.getBoundingClientRect();
            if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)remove();
            return;
        }
        const target=closestEl(event.target,"button,[data-option]");
        if(!(target instanceof HTMLElement))return;
        if(target.classList.contains("sg-picker-reset")){
            dlg.querySelectorAll("[data-facet]").forEach(b=>{b.removeAttribute("data-mode");b.setAttribute("aria-pressed","false");});
            bruteHits=null;
            bruteMetaIds=null;
            bruteCtrl?.reset({close:false,animate:false,silent:true});
            return repaint(()=>{selected.clear();search.value="";});
        }
        if(target.classList.contains("sg-picker-confirm"))return editor||index==null?remove():accept(index);
        if(target.dataset.preview!=null){
            const row=target.closest("[data-option]");
            if (row instanceof HTMLElement) setPreview(row,target.getAttribute("aria-expanded")!=="true");
            return;
        }
        if(target.hasAttribute("data-preview-all")){
            const expanded=target.getAttribute("aria-expanded")==="true";
            const nextOpen=!expanded;
            target.setAttribute("aria-expanded",String(nextOpen));
            target.innerHTML=icon(nextOpen?"minus":"plus");
            const tip=nextOpen?"收起全部预览":"展开全部预览";
            target.title=tip;
            target.setAttribute("aria-label",tip);
            const settle=captureListMotion(list,".sg-picker-row");
            for(const row of /** @type {NodeListOf<HTMLElement>} */ (list.querySelectorAll("[data-option]")))setPreview(row,nextOpen,{animate:false});
            settle();
            return;
        }
        if(target.dataset.option!=null){
            const next=Number(target.dataset.option);
            if(!filtered || event.detail>1)return accept(next>=0?next:null);
            const previous=list.querySelector('[aria-selected="true"]');
            if(previous){
                previous.setAttribute("aria-selected","false");
                const prevInput = previous.querySelector("input");
                if (prevInput) prevInput.checked=false;
            }
            index=next;
            target.setAttribute("aria-selected","true");
            const curInput = target.querySelector("input");
            if (curInput) curInput.checked=true;
            const confirmBtn = footer?.querySelector("button");
            if (confirmBtn) confirmBtn.disabled=false;
            return;
        }
        if(target.dataset.sort){
            const key=target.dataset.sort;
            return repaint(()=>{
                reverse=sort===key&&!reverse;
                sort=key;
            });
        }
        if(target.dataset.facet){
            const i=Number(target.dataset.facet),key=target.dataset.value || "";
            if(!selected.has(i))selected.set(i,new Map());
            const values=/** @type {Map<string, number>} */ (selected.get(i));
            const before=values.get(key)||0, next=before===0?1:before===1?-1:0;
            if(next)values.set(key,next);else values.delete(key);
            if(!values.size)selected.delete(i);
            target.dataset.mode=String(next);
            target.setAttribute("aria-pressed",String(next!==0));
            repaint(()=>{});
        }
    },listen);
    if(!editor){
        const topRow=dlg.querySelector(".sg-picker-top");
        bruteCtrl=attachBruteSearch({
            input:search,
            fieldEl:queryWrap,
            scopeKey:"statgen-picker",
            size:"sm",
            trailing:trailingEl,
            signal:controller.signal,
            submitEnterOnlyWhenDirty:true,
            onNormalInput:render,
            onExitBrute:()=>{
                bruteHits=null;
                bruteMetaIds=null;
                render();
            },
            onBruteSubmit:async({query:rawQ,regex,caseSensitive,isCurrent})=>{
                if(!rawQ.trim()){
                    bruteHits=null;
                    bruteMetaIds=null;
                    bruteCtrl?.clearStatus();
                    render();
                    return;
                }
                const matcher=compileFulltextMatcher(rawQ,{regex,caseSensitive});
                /** @type {Set<number>} */
                const metaIds=new Set();
                for(const item of entries){
                    if(matcher.findFirst(item.search))metaIds.add(item.i);
                }
                const manifest=getManifestSync();
                const pageMeta=manifest?.fulltext?.pages?.[kind];
                if(!pageMeta?.file){
                    bruteHits=new Map();
                    bruteMetaIds=metaIds;
                    bruteCtrl?.setStatus(`匹配 ${metaIds.size} 项`);
                    render();
                    return;
                }
                bruteCtrl?.setStatus("正在加载全文分片…");
                const url=siteDataUrl(pageMeta.file,{useGzip:manifest?.objectEncoding==="gzip"});
                const res=await runPageFulltextSearch({
                    shards:[{id:kind,url}],
                    query:rawQ,
                    scopeKey:"statgen-picker",
                    options:{regex,caseSensitive,preferredLang:"zh",dedupByEntity:true},
                    onProgress:p=>{
                        if(!isCurrent())return;
                        bruteCtrl?.setStatus(p.phase==="fetching"?"正在加载全文分片…":`正在扫描…（已命中 ${p.hitsSoFar}）`);
                    },
                });
                if(!isCurrent())return;
                bruteHits=new Map(res.items.map(h=>[h.id,h]));
                bruteMetaIds=metaIds;
                bruteCtrl?.setStatus(`正文命中 ${res.total} 条`);
                render();
            },
        });
        if(topRow&&topRow.parentElement){
            const stack=document.createElement("div");
            stack.className="sg-picker-top-stack";
            topRow.before(stack);
            stack.append(topRow,bruteCtrl.strip);
        }
    }
    dlg.addEventListener("keydown",event=>{
        if(event.isComposing||bruteCtrl?.isComposing()||event.keyCode===229)return;
        if(event.key==="Enter"&&event.target===search&&!editor){
            if(bruteCtrl?.isBrute()&&bruteCtrl.isDirty())return;
            event.preventDefault();
            const firstOpt = /** @type {HTMLElement | null} */ ([...list.querySelectorAll("[data-option]")].find(el => /** @type {HTMLElement} */ (el).dataset.option !== "-1") || null);
            const chosen=filtered&&index!=null?index:+(firstOpt?.dataset.option ?? -1);
            if(chosen>=0)accept(chosen);
        }
        if(event.key==="ArrowDown"&&event.target===search){
            event.preventDefault();
            /** @type {HTMLElement | null} */ (list.querySelector("[data-option]"))?.focus();
        }
        if(event.target instanceof HTMLElement && closestEl(event.target,".sg-picker-list") && ["ArrowUp","ArrowDown"].includes(event.key)){
            event.preventDefault();
            const nextFocus = event.key==="ArrowDown"?event.target.nextElementSibling:event.target.previousElementSibling||search;
            if (nextFocus instanceof HTMLElement) nextFocus.focus();
        }
    },listen);
    dlg.querySelector(".sg-picker-close")?.addEventListener("click",()=>remove(),listen);
    const isCoarse=Boolean(window.matchMedia?.("(pointer: coarse)")?.matches);
    if(filtered)dlg.showModal();
    else{
        const r=anchor.getBoundingClientRect();
        const width=Math.min(Math.max(r.width,220),Math.max(180,innerWidth-16));
        const left=Math.max(8,Math.min(r.left,innerWidth-width-8));
        const openVw=window.innerWidth;
        const applyDropdownPos=()=>{
            const vv=window.visualViewport;
            const vh=vv?vv.height:innerHeight;
            const vTop=vv?vv.offsetTop:0;
            const spaceBelow=vTop+vh-r.bottom-10;
            const spaceAbove=r.top-vTop-10;
            const placeTop=spaceBelow<130&&spaceAbove>spaceBelow;
            const maxListH=Math.min(224,Math.max(72,Math.floor((placeTop?spaceAbove:spaceBelow)-4)));
            dlg.dataset.side=placeTop?"top":"bottom";
            list.style.maxHeight=maxListH+"px";
            Object.assign(
                dlg.style,
                placeTop
                    ? {left:Math.round(left)+"px",top:"auto",bottom:Math.max(8,Math.round(innerHeight-r.bottom))+"px",width:Math.round(width)+"px"}
                    : {left:Math.round(left)+"px",top:Math.max(vTop+8,Math.round(r.top))+"px",bottom:"auto",width:Math.round(width)+"px"}
            );
        };
        applyDropdownPos();
        dlg.show();
        render();
        document.addEventListener("pointerdown",e=>{const t=e.target instanceof Node ? e.target : null;if(!dlg.contains(t)&&!anchor.contains(t))remove();},listen);
        const onViewportResize=()=>{if(Math.abs(window.innerWidth-openVw)>=12)remove();else applyDropdownPos();};
        window.addEventListener("resize",onViewportResize,listen);
        window.visualViewport?.addEventListener("resize",onViewportResize,listen);
        document.addEventListener("scroll",e=>{if(document.activeElement===search)return;if(!(e.target instanceof Node&&dlg.contains(e.target)))remove();},{...listen,capture:true});
        document.addEventListener("keydown",e=>{if(e.isComposing||bruteCtrl?.isComposing()||e.keyCode===229)return;if(e.key==="Escape"){e.preventDefault();e.stopPropagation();remove();if(anchor.isConnected)anchor.focus({preventScroll:true});}},{...listen,capture:true});
        if(!isCoarse)search.focus({preventScroll:true});
        return;
    }
    render();
    if(!isCoarse)search.focus({preventScroll:true});
}
