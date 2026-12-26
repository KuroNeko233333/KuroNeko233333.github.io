// @ts-check
// Source Library (`library.html`) — Complete Directory of 565 Unified Sources
import {el} from "./kit/uni-dom.js?v=b2006b253e6b";
import {captureListMotion} from "./kit/motion.js?v=b2006b253e6b";
import {bindSearchInput, createSegmented} from "./kit/uni-ui.js?v=b2006b253e6b";
import {renderSourceTag} from "./uni-source.js?v=b2006b253e6b";

/** @typedef {import("../types/uni.js").ManifestData} ManifestData */
/** @typedef {import("../types/uni.js").UniLang} UniLang */
/** @typedef {"zh" | "abv" | "section" | "edition" | "year" | "author"} LibrarySortKey */

/**
 * @param {HTMLElement} root
 * @param {ManifestData} manifest
 * @param {UniLang} [lang]
 * @param {AbortSignal} [signal]
 */
export function showLibrary(root, manifest, lang = "zh", signal) {
  /**
   * @param {string} zh
   * @param {string} en
   */
  const L = (zh, en) => (lang === "en" ? en : zh);
  const sourcesList = Object.values(manifest.sources || {});

  root.innerHTML = `
    <div class="bk5" style="max-width:1180px;margin:0 auto">
      <div class="bk5-head" style="display:flex;align-items:baseline;gap:16px;flex-wrap:wrap;margin-bottom:18px">
        <h1 class="bk5-title">${L("全部收录书目", "Unified Source Library")}</h1>
        <a href="index.html">← ${L("回到大厅", "Back to Hall")}</a>
        <span class="ve-muted">${L(
          `共整合 ${sourcesList.length} 部官方、合作、第三方与自制书目`,
          `${sourcesList.length} official, partnered, community & custom sources`
        )}</span>
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:16px;align-items:center">
        <input id="lib-q" type="search" class="shelf-query" placeholder="${L("搜书名、英文名、作者、译者或缩写…", "Search title, author, translator or code…")}" style="flex:1 1 220px;min-width:0;padding:6px 10px">
        <div id="lib-filter" style="display:flex;flex-wrap:wrap;gap:10px"></div>
      </div>
      <output id="lib-count" class="ve-muted" style="display:block;margin-bottom:10px"></output>
      <div style="overflow-x:auto">
        <table class="ve-tbl" style="width:100%;min-width:720px;table-layout:fixed;overflow-wrap:anywhere">
          <colgroup>${[32, 13, 17, 9, 7, 22].map(width => `<col style="width:${width}%">`).join("")}</colgroup>
          <thead>
            <tr>
              <th data-k="zh" style="cursor:pointer;text-align:left;padding:8px">${L("书名", "Title")}</th>
              <th data-k="abv" style="cursor:pointer;text-align:left;padding:8px">${L("代码 / 缩写", "Code")}</th>
              <th data-k="section" style="cursor:pointer;text-align:left;padding:8px">${L("分区 / 档位", "Tier")}</th>
              <th data-k="edition" style="cursor:pointer;text-align:left;padding:8px">${L("版本", "Edition")}</th>
              <th data-k="year" style="cursor:pointer;text-align:left;padding:8px">${L("年份", "Year")}</th>
              <th data-k="author" style="cursor:pointer;text-align:left;padding:8px">${L("作者 / 译者", "Authors / Translators")}</th>
            </tr>
          </thead>
          <tbody id="lib-tb"></tbody>
        </table>
      </div>
    </div>
  `;

  const rows = sourcesList.map(s => {
    const primary = (lang === "en" ? s.en || s.zh : s.zh || s.en) || s.code;
    const secondary = (lang === "en" ? s.zh : s.en) || "";
    return {
      s,
      zh: primary,
      sub: secondary && secondary !== primary ? secondary : "",
      abv: s.abv || s.code,
      section: s.ours ? "我们的扩充" : s.official ? "官方" : s.partnered ? "合作" : s.ua ? "UA 测试" : `第三方 (${s.tier || "C"})`,
      edition: s.edition || "2014",
      year: s.year || "—",
      author: [...new Set([...(s.authors || []), ...(s.translators || [])].filter(Boolean))].join("、"),
      search: [s.zh, s.en, s.code, s.abv, ...(s.aliasedFrom || []), ...(s.authors || []), ...(s.translators || [])]
        .filter(Boolean)
        .join(" ")
        .toLowerCase(),
    };
  });

  let filter = "all";
  /** @type {LibrarySortKey} */
  let sortK = "zh";
  let sortDir = 1;
  /** @type {IntersectionObserver | null} */
  let observer = null;
  signal?.addEventListener("abort", () => observer?.disconnect(), {once: true});

  const qInput = /** @type {HTMLInputElement} */ (root.querySelector("#lib-q"));
  const initQ = new URLSearchParams(location.search).get("q") || "";
  if (initQ) qInput.value = initQ;
  const countOut = /** @type {HTMLElement} */ (root.querySelector("#lib-count"));
  const tbody = /** @type {HTMLElement} */ (root.querySelector("#lib-tb"));

  function render() {
    const q = qInput.value.trim().toLowerCase();
    const filtered = rows
      .filter(r => {
        if (filter === "official" && !r.s.official) return false;
        if (filter === "ours" && !r.s.ours) return false;
        if (filter === "good3p" && (r.s.official || !r.s.good)) return false;
        if (filter === "2024" && r.s.edition !== "2024") return false;
        return !q || r.search.includes(q);
      })
      .sort((a, b) => String(a[sortK]).localeCompare(String(b[sortK]), "zh-Hans-CN", {numeric: true}) * sortDir);

    countOut.textContent = L(`符合条件：${filtered.length} 本`, `${filtered.length} sources`);
    observer?.disconnect();
    tbody.replaceChildren();
    let offset = 0;

    const appendBatch = () => {
      const limit = Math.min(offset + 40, filtered.length);
      const frag = document.createDocumentFragment();
      for (const r of filtered.slice(offset, limit)) {
        const tr = el("tr");
        tr.dataset.key = r.s.code;

        const tdTitle = el("td");
        tdTitle.style.padding = "8px";
        tdTitle.append(el("b", "", r.zh));
        if (r.sub) {
          const subDiv = el("div", "ve-muted", r.sub);
          subDiv.style.fontSize = "12px";
          tdTitle.append(subDiv);
        }

        const tdCode = el("td");
        tdCode.style.padding = "8px";
        const tag = renderSourceTag({srcCode: r.s.code, sourcesMap: manifest.sources, variant: "nt"});
        tdCode.append(tag);
        if (r.s.code !== r.abv) {
          const codeEl = el("code", "ve-muted", r.s.code);
          codeEl.style.fontSize = "11.5px";
          tdCode.append(" ", codeEl);
        }
        if (r.s.aliasedFrom?.length) {
          tdCode.append(el("small", "ve-muted", ` (${r.s.aliasedFrom.join(", ")})`));
        }

        const makeCell = (/** @type {unknown} */ txt) => {
          const td = el("td", "", String(txt ?? ""));
          td.style.padding = "8px";
          return td;
        };

        tr.append(
          tdTitle,
          tdCode,
          makeCell(r.section),
          makeCell(r.edition),
          makeCell(r.year),
          makeCell(r.author || "—")
        );
        frag.append(tr);
      }
      tbody.append(frag);
      offset = limit;
      if (offset < filtered.length && tbody.lastElementChild) {
        observer?.observe(tbody.lastElementChild);
      }
    };
    observer = new IntersectionObserver(
      entries => {
        if (entries.some(e => e.isIntersecting)) {
          observer?.disconnect();
          appendBatch();
        }
      },
      {root, rootMargin: "160px"}
    );
    appendBatch();
  }

  function syncSortHeaders() {
    root.querySelectorAll("th[data-k]").forEach(th => {
      if (!(th instanceof HTMLElement)) return;
      if (th.dataset.k === sortK) th.setAttribute("aria-sort", sortDir === 1 ? "ascending" : "descending");
      else th.removeAttribute("aria-sort");
    });
  }
  bindSearchInput(qInput, render, {signal});
  /** @param {() => void} change */
  const repaint = change => {
    const settle = captureListMotion(tbody, "tr");
    change();
    render();
    settle();
  };
  createSegmented({
    mount: root.querySelector("#lib-filter"),
    buttonCls: "chip",
    valueAttr: "f",
    ariaLabel: L("书目分类", "Source Groups"),
    value: filter,
    options: [
      {value: "all", label: `${L("全部", "All")} (${sourcesList.length})`},
      {value: "official", label: L("官方规则与模组", "Official")},
      {value: "ours", label: L("我们的扩充", "Ours")},
      {value: "good3p", label: L("推荐第三方 (甲/乙)", "Recommended 3P")},
      {value: "2024", label: "2024 (5.5e)"},
    ],
    onChange: next => repaint(() => (filter = next)),
  });
  /** @type {NodeListOf<HTMLElement>} */ (root.querySelectorAll("th[data-k]")).forEach(th => {
    th.onclick = () => {
      const k = /** @type {LibrarySortKey} */ (th.dataset.k || "zh");
      repaint(() => {
        if (sortK === k) sortDir = -sortDir;
        else {
          sortK = k;
          sortDir = 1;
        }
        syncSortHeaders();
      });
    };
  });
  syncSortHeaders();
  render();
}
