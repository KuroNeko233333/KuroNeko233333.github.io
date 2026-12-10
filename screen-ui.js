import {el} from "./uni-dom.js?v=9704384460ab";
import {icon as makeIcon, ICON_PATHS} from "./uni-icons.js?v=9704384460ab";
import {openActionMenu} from "./uni-select.js?v=9704384460ab";
import {openModalDialog} from "./uni-ui.js?v=9704384460ab";
export {el};
export const $ = (q, root=document) => root.querySelector(q);
export function btn(label, fn, iconName="", color="", iconSize=14) {
    const node=el("button",color); node.type="button"; node.title=label; node.setAttribute("aria-label",label);
    if (iconName) {
        const wrap=el("span","glyph");
        if (Object.hasOwn(ICON_PATHS, iconName)) wrap.append(makeIcon(iconName, {size: iconSize}));
        else wrap.textContent=iconName;
        node.append(wrap);
    } else node.textContent=label;
    node.onclick=e=>Promise.resolve().then(()=>fn(e)).catch(e=>notice(e.message));
    return node;
}
export function input(label,value,change) {
    const node=el("input"); node.value=value ?? "";node.title=label;node.setAttribute("aria-label",label);
    node.autocomplete="off";node.onchange=()=>change(node.value,node);
    node.onkeydown=e=>{if(e.key==="Enter")node.blur();};
    return node;
}
export function notice(text) {
    const out=$("#message");if(!out)return;out.textContent=text;out.hidden=false;
}
export function dialog(title) {
    const {dialog: d, body} = openModalDialog({
        title,
        cls: "screen-dialog",
        bodyTag: "section",
        host: document.querySelector(".screen-workspace") || document.body,
    });
    return {d, body};
}
export function screenWindow(title, className, withFooter=false) {
    const {dialog: d, body, footer} = openModalDialog({
        title,
        cls: ["screen-dialog", "screen-window", className].filter(Boolean).join(" "),
        closable: false,
        bodyTag: "section",
        withFooter,
        host: document.querySelector(".screen-workspace") || document.body,
    });
    return {d, body, footer};
}
export function screenMenu(anchor, actions) {
    openActionMenu(
        anchor,
        actions.map(([label, choose]) => ({
            label,
            onSelect: () => Promise.resolve().then(() => choose()).catch(e => notice(e.message)),
        })),
        {minWidth: 112}
    );
}
export function download(doc) {
    const url=URL.createObjectURL(new Blob([JSON.stringify({...doc,fileType:"dm-screen"},null,2)],{type:"application/json"}));
    Object.assign(el("a"),{href:url,download:"dm-screen.json"}).click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export function fileInput(label,load) {
    const node=el("input");node.type="file";node.accept=".json,application/json";node.setAttribute("aria-label",label);
    node.onchange=async()=>{try {if(node.files.length) await load(JSON.parse(await node.files[0].text()));}catch(e){notice(e.message);}};
    return node;
}
export function theme() {
    document.documentElement.dataset.uniTheme=localStorage.getItem("5etools-uni.theme") || "day";
}

