import {btn, copyTextWithFeedback, el} from "./uni-dom.js?v=9704384460ab";
import {icon} from "./uni-icons.js?v=9704384460ab";
import {openModalDialog} from "./uni-ui.js?v=9704384460ab";

const actions = [
  ["弹出卡片", "open", "popout"],
  ["复制链接", "copy", "link"],
  ["在 5e.tools 打开英文原页", "english", "external"],
];

export function bindCardActions(container, table, entity, kind) {
  const toolbar = document.getElementById("detail-tools");
  if (!toolbar) return;
  toolbar.querySelector(".card-actions")?.remove();
  const group = el("div", "card-actions");
  for (const [label, action, iconName] of actions) {
    group.append(btn(label, null, {icon: icon(iconName, {size: 14}), dataset: {action}}));
  }
  toolbar.append(group);

  const english = entity?.text?.en?.name || "";
  const source = entity?.meta?.source || "";
  group.querySelector('[data-action="english"]').disabled = !(english && source);

  group.onclick = async event => {
    const button = event.target.closest("button");
    if (!button || button.disabled) return;
    if (button.dataset.action === "english") {
      const key = [english, source].map(s => encodeURIComponent(s.toLowerCase()).toLowerCase()).join("_");
      window.open("https://5e.tools/" + kind + ".html#" + key, "_blank", "noopener");
    } else if (button.dataset.action === "copy") {
      const url = new URL(location.href);
      await copyTextWithFeedback(button, url.href, {
        copiedLabel: "已复制链接",
        idleLabel: "复制链接",
        copiedIcon: icon("check", {size: 14}),
        restoreIcon: icon("link", {size: 14}),
        fallbackPrompt: "复制筛选链接",
      });
    } else {
      const title = entity?.text?.zh?.name || entity?.text?.en?.name || "";
      openModalDialog({
        title,
        cls: "card-popout",
        body: table.cloneNode(true),
      });
    }
  };
}
