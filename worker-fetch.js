// @ts-check
// Transparent Gzip / Plain JSON Fetcher (`5etools-uni`)
// Shared by main-thread `data-client.js` and module Web Workers (`search-worker.js`, `book-search-worker.js`).

/**
 * Decode an HTTP Response body as JSON, transparently decompressing gzip payloads (`0x1f 0x8b`)
 * whether served as raw `.json.gz` bytes or already decompressed by the HTTP layer.
 * @param {Response} resp
 * @returns {Promise<any>}
 */
export async function decodeMaybeGzipJson(resp) {
  if (typeof resp.arrayBuffer !== "function") return resp.json();
  const bytes = new Uint8Array(await resp.arrayBuffer());
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) {
    if (typeof DecompressionStream !== "function") {
      throw new Error("当前浏览器不支持 gzip 分片解压（缺少 DecompressionStream）");
    }
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
    return new Response(stream).json();
  }
  return JSON.parse(new TextDecoder().decode(bytes));
}

/**
 * Fetch a URL and parse its JSON body (with transparent gzip magic-byte detection).
 * @param {string | URL} url
 * @param {(status: number) => string} [formatHttpError]
 * @returns {Promise<any>}
 */
export async function fetchMaybeGzipJson(url, formatHttpError) {
  const resp = await fetch(url);
  if (!resp.ok) {
    throw new Error(formatHttpError ? formatHttpError(resp.status) : `HTTP ${resp.status}`);
  }
  return decodeMaybeGzipJson(resp);
}
