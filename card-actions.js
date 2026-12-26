// @ts-check
import {createBacklinksTrigger} from "./backlinks-trigger.js?v=b2006b253e6b";
import {btn, closestEl, copyTextWithFeedback, el} from "./kit/uni-dom.js?v=b2006b253e6b";
import {icon} from "./kit/uni-icons.js?v=b2006b253e6b";
import {uniStore} from "./uni-store.js?v=b2006b253e6b";
import {openModalDialog} from "./kit/uni-ui.js?v=b2006b253e6b";

/** @typedef {import("../types/uni.js").EntityRecord} EntityRecord */
/** @typedef {import("../types/uni.js").UniIconName} UniIconName */

/** @type {Array<[string, string, UniIconName]>} */
const actions = [
  ["弹出卡片", "open", "popout"],
  ["复制链接", "copy", "link"],
  ["在 5e.tools 打开英文原页", "english", "external"],
];

/**
 * @param {HTMLElement | null | undefined} _container
 * @param {HTMLElement} table
 * @param {EntityRecord | null | undefined} entity
 * @param {string} kind
 */
export function bindCardActions(_container, table, entity, kind) {
  const toolbar = document.getElementById("detail-tools");
  if (!toolbar) return;
  toolbar.querySelector(".card-actions")?.remove();
  const group = el("div", "card-actions");
  const lang = uniStore.getState().lang;
  for (const [label, action, iconName] of actions) {
    group.append(btn(label, null, {icon: icon(iconName, {size: 14}), dataset: {action}}));
    if (action === "copy") {
      const blTrigger = createBacklinksTrigger(entity?.id, entity?.backlinks, {
        variant: "toolbar",
        action: "backlinks",
        size: 14,
        lang,
      });
      if (blTrigger) group.append(blTrigger);
    }
  }
  toolbar.append(group);

  const english = entity?.text?.en?.name || "";
  const source = entity?.meta?.source || "";
  const enBtn = /** @type {HTMLButtonElement | null} */ (group.querySelector('[data-action="english"]'));
  if (enBtn) enBtn.disabled = !(english && source);

  group.onclick = async event => {
    const button = /** @type {HTMLButtonElement | null} */ (closestEl(event.target, "button"));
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
      const clone = /** @type {HTMLElement} */ (table.cloneNode(true));
      clone.querySelectorAll?.(".scale-button, .bk-h-action, .bk-h-tools--runin").forEach(n => n.remove());
      openModalDialog({
        title,
        cls: "card-popout",
        body: clone,
      });
    }
  };
}
