import {kvStore} from "./kv-store.js?v=9704384460ab";

const slot = "statgen.state";

export async function readState() {
  return (await kvStore()).getItem(slot);
}

export async function writeState(value) {
  return (await kvStore()).setItem(slot, value);
}

export function downloadState(state) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify({...state, fileType: "statgen"}, null, 2)], {type: "application/json"})
  );
  Object.assign(document.createElement("a"), {href: url, download: "statgen.json"}).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
