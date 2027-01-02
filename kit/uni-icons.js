// @ts-check
// Unified Hardcover Linear SVG Icon Kit (`5etools-uni`)
// Unified 16x16 stroke SVG icon primitives across the hardcover tome and tool pages.

/** @typedef {import("./types.js?v=2e41ee97c5a0").UniIconName} UniIconName */
/** @typedef {import("./types.js?v=2e41ee97c5a0").IconOptions} IconOptions */

const SVG_NS = "http://www.w3.org/2000/svg";

export const ICON_PATHS = /** @type {const} */ ({
  chevron: '<path d="m4 6.5 4 4 4-4"/>',
  chevronUp: '<path d="m4 9.5 4-4 4 4"/>',
  check: '<path d="m3.2 8.2 3 3 6.5-6.8"/>',
  close: '<path d="M4 4l8 8M12 4l-8 8"/>',
  plus: '<path d="M8 3.2v9.6M3.2 8h9.6"/>',
  minus: '<path d="M3.5 8h9"/>',
  search: '<circle cx="7" cy="7" r="4.5"/><path d="m10.5 10.5 3.5 3.5"/>',
  menu: '<path d="M3 4.5h10M3 8h10M3 11.5h10"/>',
  sliders: '<path d="M2.5 4.5h7M12.5 4.5h1M2.5 11.5h1M6.5 11.5h7"/><circle cx="11" cy="4.5" r="1.5"/><circle cx="5" cy="11.5" r="1.5"/>',
  panelLeftClose: '<rect x="1.5" y="2.5" width="13" height="11" rx="2"/><path d="M6 2.5v11M11.5 5.5 9 8l2.5 2.5"/>',
  panelLeftOpen: '<rect x="1.5" y="2.5" width="13" height="11" rx="2"/><path d="M6 2.5v11M9 5.5 11.5 8 9 10.5"/>',
  arrowUp: '<path d="M8 13V3.5M4.5 7 8 3.5 11.5 7"/>',
  arrowDown: '<path d="M8 3v9.5M4.5 9 8 12.5 11.5 9"/>',
  arrowLeft: '<path d="M13 8H3.5M7 4.5 3.5 8 7 11.5"/>',
  arrowRight: '<path d="M3 8h9.5M9 4.5 12.5 8 9 11.5"/>',
  bookOpen: '<path d="M2 3.5h4.2a2 2 0 0 1 1.8 1.2 2 2 0 0 1 1.8-1.2H14v9.2H9.8a2 2 0 0 0-1.8 1.1 2 2 0 0 0-1.8-1.1H2z"/><path d="M8 4.7v9.1"/>',
  popout: '<rect x="2" y="3" width="12" height="10" rx="1.8"/><path d="M8.5 6H11v2.5M11 6 7.5 9.5"/>',
  link: '<path d="M6.8 9.2a3 3 0 0 0 4.2 0l2-2a3 3 0 0 0-4.2-4.2L7.7 4.1"/><path d="M9.2 6.8a3 3 0 0 0-4.2 0l-2 2a3 3 0 0 0 4.2 4.2l1.1-1.1"/>',
  external: '<path d="M7 3H3.5A1.5 1.5 0 0 0 2 4.5v8A1.5 1.5 0 0 0 3.5 14h8a1.5 1.5 0 0 0 1.5-1.5V9"/><path d="M9.5 2H14v4.5M14 2 7.8 8.2"/>',
  bilingual: '<path d="M2.5 3.5h5v9h-5z"/><path d="M7.5 3.5h6v9h-6z" opacity=".6"/><path d="M4 6h2M4 8.5h2M9.2 6.2h2.5M9.2 8.7h2.5"/>',
  volume: '<path d="M2.5 6.2h2.6l3.4-2.8v9.2L5.1 9.8H2.5z"/><path d="M11 5.6a3.4 3.4 0 0 1 0 4.8M13 3.8a6 6 0 0 1 0 8.4"/>',
  filter: '<path d="M2.5 3.5h11L9.4 8.2v4.3l-2.8 1.2V8.2z"/>',
  reset: '<path d="M3 8a5 5 0 1 0 1.3-3.4"/><path d="M3 3.2v2.8h2.8"/>',
  download: '<path d="M8 2.5v7.5M5 7.2 8 10.2l3-3"/><path d="M2.8 11.5v1.3A1.2 1.2 0 0 0 4 14h8a1.2 1.2 0 0 0 1.2-1.2v-1.3"/>',
  upload: '<path d="M8 10V2.5M5 5.5 8 2.5l3 3"/><path d="M2.8 11.5v1.3A1.2 1.2 0 0 0 4 14h8a1.2 1.2 0 0 0 1.2-1.2v-1.3"/>',
  trash: '<path d="M3 4.5h10M6 4.5V3a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v1.5M4.5 4.5l.6 8.3a1.2 1.2 0 0 0 1.2 1.2h3.4a1.2 1.2 0 0 0 1.2-1.2l.6-8.3M6.8 7.5v4M9.2 7.5v4"/>',
  eye: '<path d="M1.8 8s2.4-4 6.2-4 6.2 4 6.2 4-2.4 4-6.2 4-6.2-4-6.2-4z"/><circle cx="8" cy="8" r="1.8"/>',
  lock: '<rect x="3.5" y="7.2" width="9" height="6.8" rx="1.4"/><path d="M5.5 7.2V5.2a2.5 2.5 0 0 1 5 0v2"/>',
  shuffle: '<path d="M2.5 4.5h2.2l5.6 7h3.2M11.5 9.5l2 2-2 2M2.5 11.5h2.2l1.8-2.2M8.8 6.4l1.5-1.9h3.2M11.5 2.5l2 2-2 2"/>',
  resize: '<path d="M9.5 2.5h4v4M13.5 2.5l-4 4M6.5 13.5h-4v-4M2.5 13.5l4-4"/>',
  folder: '<path d="M2 4.2A1.2 1.2 0 0 1 3.2 3h3l1.4 1.5h5.2A1.2 1.2 0 0 1 14 5.7v6.1A1.2 1.2 0 0 1 12.8 13H3.2A1.2 1.2 0 0 1 2 11.8z"/>',
  play: '<path d="M4.5 3.2 12.5 8l-8 4.8z"/>',
  pin: '<path d="M6 2.5h4l-.6 3.5 1.8 2v1H4.8V8l1.8-2zM8 9v4.5"/>',
  save: '<path d="M3 2.5h8.2L13.5 4.8V13a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1V3.5a1 1 0 0 1 1-1z"/><path d="M5.2 2.5v3.2h4.8V2.5M5 14v-4.2h6V14"/>',
  scale: '<path d="M2.5 13.5v-3M6.2 13.5v-5.5M9.8 13.5v-8M13.5 13.5v-11" stroke-width="2"/>',
  bars: '<path d="M3 13V9M6.3 13V6.5M9.7 13V4M13 13V2.5"/>',
  filePlus: '<path d="M4 2.5h5.2L12.5 5.8V13a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V3.5a1 1 0 0 1 1-1z"/><path d="M9 2.5v3.5h3.5M8 8v3.6M6.2 9.8h3.6"/>',
  copy: '<rect x="5.5" y="5.5" width="8" height="8" rx="1.2"/><path d="M3.5 10.5H3a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1h6.5a1 1 0 0 1 1 1v.5"/>',
  backlinks: '<path d="M7.5 3H3.5A1.5 1.5 0 0 0 2 4.5v7A1.5 1.5 0 0 0 3.5 13h8a1.5 1.5 0 0 0 1.5-1.5V9"/><path d="M14 2 7.5 8.5M7.5 4.8v3.7h3.7"/>',
  sun: '<circle cx="8" cy="8" r="3"/><path d="M8 1.5v1.5M8 13v1.5M1.5 8H3M13 8h1.5M3.4 3.4l1 1M11.6 11.6l1 1M3.4 12.6l1-1M11.6 4.4l1-1"/>',
  moon: '<path d="M13 9.6A5.6 5.6 0 0 1 6.4 3a5.6 5.6 0 1 0 6.6 6.6z"/>',
  monitor: '<rect x="2" y="2.5" width="12" height="8.5" rx="1.2"/><path d="M5.2 13.8h5.6M8 11v2.8"/>',
  users: '<circle cx="6.2" cy="5.2" r="2.3"/><path d="M2 13a4.2 4.2 0 0 1 8.4 0"/><circle cx="11.2" cy="5.8" r="1.8"/><path d="M11.2 9.4A3.1 3.1 0 0 1 14.3 12.5"/>',
  crown: '<path d="M2.5 11 3.6 4.2 6.4 7.2 8 3.2l1.6 4 2.8-3 1.1 6.8z"/><path d="M2.8 13h10.4"/>',
  tome: '<path d="M3.5 12.2V3.6A1.4 1.4 0 0 1 4.9 2.2h7.6v11.6H4.9a1.4 1.4 0 0 1-1.4-1.6z"/><path d="M3.5 12.2a1.4 1.4 0 0 1 1.4-1.4h7.6"/><path d="M8.2 4.7 9.4 6.5 8.2 8.3 7 6.5z"/>',
  award: '<circle cx="8" cy="6.2" r="3.8"/><path d="m6.1 9.6-.8 4.4L8 12.5l2.7 1.5-.8-4.4"/>',
  portrait: '<rect x="2.5" y="2" width="11" height="12" rx="1.6"/><circle cx="8" cy="6.3" r="1.9"/><path d="M4.8 11.8a3.2 3.2 0 0 1 6.4 0"/>',
  compass: '<circle cx="8" cy="8" r="5.8"/><path d="m10.4 5.6-1.3 3.5-3.5 1.3 1.3-3.5z"/>',
  shield: '<path d="M8 2.2 13 4.1v3.7c0 3.1-2.1 5.2-5 6.1-2.9-.9-5-3-5-6.1V4.1z"/><path d="M8 5v5.5" opacity=".5"/>',
  dragon: '<path d="M3.2 13.2c0-2.6.8-5.1 1.6-6.8L3.4 2.8l3.5 2L9 4.2l4.2 3.2-1 2.1H9.2l2.3 1.5-2.1 1.2c-1 .5-1.6 1-2 1.8"/><circle cx="8" cy="6.8" r=".7" fill="currentColor" stroke="none"/>',
  library: '<path d="M2.5 13.5h11M3.5 3v10.5M6.5 3v10.5M9.5 5v8.5M12 4.5l1.8 9"/>',
  dice: '<rect x="2.5" y="2.5" width="11" height="11" rx="2"/><circle cx="5.6" cy="5.6" r=".8" fill="currentColor" stroke="none"/><circle cx="10.4" cy="5.6" r=".8" fill="currentColor" stroke="none"/><circle cx="8" cy="8" r=".8" fill="currentColor" stroke="none"/><circle cx="5.6" cy="10.4" r=".8" fill="currentColor" stroke="none"/><circle cx="10.4" cy="10.4" r=".8" fill="currentColor" stroke="none"/>',
  chart: '<path d="M2.5 2.5v11h11"/><path d="M6 10.8V8M9.2 10.8V5M12.4 10.8V6.8"/>',
  wrench: '<path d="M11 2.6a3.1 3.1 0 0 0-3.8 4.2l-4 4a1.5 1.5 0 0 0 2.1 2.1l4-4a3.1 3.1 0 0 0 4.2-3.8L11.7 6.9 9.1 4.3z"/>',
});

/** @type {Record<string, string>} */
const ICON_PATH_TABLE = ICON_PATHS;

/** @type {Map<string, Element>} */
const iconTemplateCache = new Map();

/**
 * @param {UniIconName | (string & {})} name
 * @param {IconOptions} [options]
 * @returns {string}
 */
export function iconSvg(name, {size = 14, cls = "uni-icon"} = {}) {
  const paths = ICON_PATH_TABLE[name] || ICON_PATHS.menu;
  const classAttr = cls ? ` class="${cls}"` : "";
  return `<svg${classAttr} width="${size}" height="${size}" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
}

/**
 * @param {UniIconName | (string & {})} name
 * @param {IconOptions} [options]
 * @returns {Element}
 */
export function icon(name, {size = 14, cls = "uni-icon"} = {}) {
  const key = `${name}:${size}:${cls}`;
  let proto = iconTemplateCache.get(key);
  if (!proto) {
    if (typeof document === "undefined") {
      throw new Error("icon() requires a browser document; use iconSvg() in headless environments.");
    }
    const tpl = document.createElement("template");
    tpl.innerHTML = iconSvg(name, {size, cls});
    proto = tpl.content?.firstElementChild || undefined;
    if (!proto) {
      proto = document.createElementNS(SVG_NS, "svg");
      if (cls) proto.setAttribute("class", cls);
      proto.setAttribute("viewBox", "0 0 16 16");
      proto.setAttribute("aria-hidden", "true");
    }
    iconTemplateCache.set(key, proto);
  }
  if (typeof proto.cloneNode === "function") {
    return /** @type {Element} */ (proto.cloneNode(true));
  }
  const fallback = document.createElementNS(SVG_NS, "svg");
  if (cls) fallback.setAttribute("class", cls);
  fallback.setAttribute("viewBox", "0 0 16 16");
  fallback.setAttribute("aria-hidden", "true");
  return fallback;
}
