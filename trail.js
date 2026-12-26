// @ts-check
// Rulebook side of the browsing trail (`kit/uni-trail.js`): which addresses count as one entry, and what each is called.

import {createTrail} from "./kit/uni-trail.js?v=b2006b253e6b";
import {TRAIL_LABELS, fallbackEntityNameFromPart, parseRouteState} from "./uni-routes.js?v=b2006b253e6b";
import {uniStore} from "./uni-store.js?v=b2006b253e6b";

export {scrollMemo, flushScrollMemos} from "./kit/uni-trail.js?v=b2006b253e6b";

/** @param {string} url */
function route(url) {
  const parsed = parseRouteState(url);
  const page = parsed.pageKind;
  if (parsed.kind === "catalog") {
    const part = parsed.entityId.toLowerCase();
    return {
      kind: parsed.kind,
      page,
      part,
      key: page + (part ? "#" + part + (parsed.uid !== null ? "@" + parsed.uid : "") : ""),
    };
  }
  if (parsed.kind === "classes") {
    const part = parsed.classHash.target.toLowerCase();
    const uid = parsed.url.searchParams.has("uid") ? parsed.url.searchParams.get("uid") : null;
    return {
      kind: parsed.kind,
      page,
      part,
      key: page + (part ? "#" + part + (uid !== null ? "@" + uid : "") : ""),
    };
  }
  if (parsed.kind === "reader") {
    const part = parsed.bookHash.slugRaw.toLowerCase();
    const chKey = parsed.bookHash.legacyFullBook ? "-1" : String(parsed.bookHash.chapter ?? 0);
    return {
      kind: parsed.kind,
      page,
      part,
      key: page + (part ? "#" + part + "," + chKey : ""),
    };
  }
  if (parsed.kind === "backlinks") {
    const part = parsed.targetId.toLowerCase();
    return {kind: parsed.kind, page, part, key: page + (part ? "#" + part : "")};
  }
  return {kind: parsed.kind, page, part: "", key: page};
}

const trail = createTrail({
  storageKey: "5etools-uni.trail",
  resolve(url) {
    const {kind, page, part, key} = route(url);
    const isEntity = (kind === "catalog" || kind === "classes" || kind === "backlinks") && Boolean(part);
    return {
      page,
      key,
      label: TRAIL_LABELS[page] || (page === document.body.dataset.page ? document.title.split(" · ")[0] : page),
      name: isEntity ? fallbackEntityNameFromPart(page, part, uniStore.getState().lang) : "",
    };
  },
  text() {
    const isEn = uniStore.getState().lang === "en";
    return {
      back: isEn ? "Back" : "返回",
      forward: isEn ? "Forward" : "前进",
      backTo: isEn ? "Back to " : "返回到 ",
      forwardTo: isEn ? "Forward to " : "前进到 ",
      more: isEn ? "History" : "浏览记录",
      moreTitle: isEn ? "Entries visited in this tab" : "这个标签页里看过的条目",
      current: "正在看",
    };
  },
});

export const setupTrail = trail.setup;
export const describeTrail = trail.describe;
export const sameTrail = trail.same;
