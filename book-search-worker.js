// Whole-Book Search Web Worker for `5etools-uni` Prose (`[chapterIdx, anchorHash, snippet, blockIdx, lang]`)
let cachedRows = null;
let cachedUrl = null;

self.onmessage = async ({data}) => {
  const {id, src, query, lang} = data;
  try {
    if (src !== cachedUrl) {
      cachedUrl = src;
      cachedRows = (async () => {
        const resp = await fetch(src);
        if (!resp.ok) throw new Error("找不到本书搜索索引");
        const bytes = new Uint8Array(await resp.arrayBuffer());
        if (bytes[0] === 0x1f && bytes[1] === 0x8b) {
          return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).json();
        }
        return JSON.parse(new TextDecoder().decode(bytes));
      })();
    }
    const q = String(query || "").trim().toLowerCase();
    if (!q) {
      self.postMessage({id, results: []});
      return;
    }
    const allLines = await cachedRows;
    const results = [];
    const seen = new Set();
    for (const row of allLines) {
      const [cIdx, anchor, line, blockIdx, rowLang] = row;
      if (lang && rowLang && rowLang !== lang && !/[\u3400-\u9fff]/.test(q) && lang === "zh") {
        // Still allow English hits when searching ASCII in Chinese mode, deduplicated below
      }
      const low = String(line || "").toLowerCase();
      const pos = low.indexOf(q);
      if (pos < 0) continue;
      const dedupKey = `${cIdx}|${anchor}|${blockIdx}`;
      if (seen.has(dedupKey)) continue;
      seen.add(dedupKey);
      const snippet = line.slice(Math.max(0, pos - 28), pos + q.length + 64);
      results.push([cIdx, anchor, snippet, blockIdx, rowLang]);
    }
    self.postMessage({id, results});
  } catch (err) {
    cachedRows = cachedUrl = null;
    self.postMessage({id, error: err.message || String(err)});
  }
};
