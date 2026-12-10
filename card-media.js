// Resolves bundled local assets (`assets/img/...`), local server cache (`img/...`),
// and static GitHub Pages image mirrors cleanly.
const SITE_ROOT = new URL("./", import.meta.url);
const web = typeof document !== "undefined" && !!document.querySelector('meta[name="catalog-web"]');
const primary = "https://5e.kiwee.top/img/";
const mirror = "https://raw.githubusercontent.com/5etools-mirror-3/5etools-img/main/";
const audioPrimary = "https://5e.kiwee.top/audio/";
const audioMirror = "https://raw.githubusercontent.com/5etools-mirror-3/5etools-img/main/audio/";

export function mediaUrl(path) {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  let rel = String(path).replace(/^(?:\.\.\/|\.\/)+/, "").replace(/^\/+/, "");
  if (rel.startsWith("races/Ours") || /^Ours[A-Za-z0-9]+\//.test(rel)) {
    rel = "assets/img/" + rel.replace(/^races\//, "");
  }
  if (rel.startsWith("assets/")) return new URL(rel, SITE_ROOT).href;
  if (!rel.startsWith("img/") && !rel.startsWith("audio/")) {
    rel = "img/" + rel;
  }
  if (web) {
    if (rel.startsWith("img/")) return primary + rel.slice(4);
    if (rel.startsWith("audio/")) return audioPrimary + rel.slice(6);
  }
  return new URL(rel, SITE_ROOT).href;
}

export function tryImageMirror(img) {
  if (!img?.src) return false;
  if (img.src.startsWith(primary)) {
    img.src = mirror + img.src.slice(primary.length);
    return true;
  }
  if (img.src.startsWith(audioPrimary)) {
    img.src = audioMirror + img.src.slice(audioPrimary.length);
    return true;
  }
  return false;
}
