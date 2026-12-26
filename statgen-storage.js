// @ts-check
import {kvStore} from "./kv-store.js?v=b2006b253e6b";
import {downloadJson} from "./kit/uni-dom.js?v=b2006b253e6b";

const slot = "statgen.state";

/** @returns {Promise<Record<string, unknown> | null | undefined>} */
export async function readState() {
  return /** @type {Record<string, unknown> | null | undefined} */ (await (await kvStore()).getItem(slot));
}

/** @param {Record<string, unknown>} value */
export async function writeState(value) {
  return (await kvStore()).setItem(slot, value);
}

/** @param {Record<string, unknown>} state */
export function downloadState(state) {
  downloadJson("statgen.json", {...state, fileType: "statgen"});
}
