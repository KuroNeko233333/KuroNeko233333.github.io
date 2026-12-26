// @ts-check
// Resolves bundled local assets (`assets/img/...`), local server cache (`img/...`),
// and static GitHub Pages image mirrors cleanly.
const SITE_ROOT = new URL("./", import.meta.url);
const web = typeof document !== "undefined" && !!document.querySelector('meta[name="catalog-web"]');
const primary = "https://5e.kiwee.top/img/";
const mirror = "https://raw.githubusercontent.com/5etools-mirror-3/5etools-img/main/";
const audioPrimary = "https://5e.kiwee.top/audio/";
const audioMirror = "https://raw.githubusercontent.com/5etools-mirror-3/5etools-img/main/audio/";

/**
 * @param {string | null | undefined} path
 * @returns {string | null}
 */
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

/**
 * @param {HTMLImageElement | HTMLAudioElement | {src?: string} | null | undefined} img
 * @returns {boolean}
 */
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

/**
 * Samples alpha channel values (0–255) at normalized `(rx, ry)` image coordinates.
 * Returns `null` when dimensions are invalid or pixels cannot be read (e.g. cross-origin).
 * @param {HTMLImageElement | {naturalWidth?: number; naturalHeight?: number} | null | undefined} img
 * @param {ReadonlyArray<readonly [number, number]>} points
 * @returns {number[] | null}
 */
export function sampleArtAlphas(img, points) {
  const w = img?.naturalWidth || 0;
  const h = img?.naturalHeight || 0;
  if (w < 2 || h < 2 || !points.length || typeof document === "undefined") return null;
  const ctx = document.createElement("canvas").getContext?.("2d", {willReadFrequently: true});
  if (!ctx) return null;
  ctx.canvas.width = points.length;
  ctx.canvas.height = 1;
  try {
    points.forEach(([rx, ry], i) => {
      ctx.drawImage(/** @type {CanvasImageSource} */ (img), Math.round(rx * (w - 1)), Math.round(ry * (h - 1)), 1, 1, i, 0, 1, 1);
    });
    const rgba = ctx.getImageData(0, 0, points.length, 1).data;
    return points.map((_, i) => rgba[i * 4 + 3]);
  } catch {
    return null;
  }
}

const EDGE_POINTS = /** @type {const} */ ([[0, 0], [0.5, 0], [1, 0], [0, 0.5], [1, 0.5], [0, 1], [0.5, 1], [1, 1]]);

/**
 * True when all 8 perimeter pixels are opaque (solid full-bleed artwork).
 * Defaults to `false` when unreadable so self-framed portraits never double-frame.
 * @param {HTMLImageElement | {naturalWidth?: number; naturalHeight?: number} | null | undefined} img
 */
export function hasOpaqueEdges(img) {
  const alphas = sampleArtAlphas(img, EDGE_POINTS);
  return Boolean(alphas && alphas.every(a => a >= 245));
}
