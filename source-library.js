// @ts-check
// Source Library (`library.html`) — Complete Directory of 563 Unified Sources
import {appendHighlightedText, attachInlineBruteSearch} from "./brute-search.js?v=2e41ee97c5a0";
import {loadShard, sourceInScope} from "./data-client.js?v=2e41ee97c5a0";
import {el} from "./kit/uni-dom.js?v=2e41ee97c5a0";
import {captureListMotion} from "./kit/motion.js?v=2e41ee97c5a0";
import {createSegmented} from "./kit/uni-ui.js?v=2e41ee97c5a0";
import {renderSourceTag} from "./uni-source.js?v=2e41ee97c5a0";
import {uniStore} from "./uni-store.js?v=2e41ee97c5a0";

/** @typedef {import("../types/uni.js").ManifestData} ManifestData */
/** @typedef {import("../types/uni.js").SourceBookMeta} SourceBookMeta */
/** @typedef {import("../types/uni.js").UniLang} UniLang */
/** @typedef {"zh" | "abv" | "section" | "edition" | "year" | "author"} LibrarySortKey */
/** @typedef {{kind: "book" | "adventure"; slug: string}} ProseJumpTarget */
/** @typedef {{s?: string; code?: string; slug?: string}} ShelfEntryLike */

/**
 * Index book/adventure reader slugs by lowercase source code from manifest maps or shelves JSON.
 * @param {ManifestData} manifest
 * @param {{books?: ShelfEntryLike[]; adventures?: ShelfEntryLike[]} | null} [shelvesDoc]
 * @returns {Map<string, ProseJumpTarget[]>}
 */
function buildProseJumpIndex(manifest, shelvesDoc = null) {
  /** @type {Map<string, ProseJumpTarget[]>} */
  const map = new Map();
  /**
   * @param {string} key
   * @param {ProseJumpTarget} target
   */
  const add = (key, target) => {
    const low = String(key || "").trim().toLowerCase();
    const slug = String(target.slug || "").trim();
    if (!low || !slug) return;
    let list = map.get(low);
    if (!list) {
      list = [];
      map.set(low, list);
    }
    if (!list.some(item => item.kind === target.kind && item.slug === slug)) {
      list.push({kind: target.kind, slug});
    }
  };

  /**
   * @param {"book" | "adventure"} kind
   * @param {Record<string, string> | undefined} directMap
   */
  const ingestDirect = (kind, directMap) => {
    if (!directMap || typeof directMap !== "object") return;
    for (const [key, val] of Object.entries(directMap)) {
      const fileSlug = typeof val === "string" ? val.split("/").pop()?.replace(/\.json$/i, "") || key : key;
      add(key, {kind, slug: fileSlug});
    }
  };
  ingestDirect("book", manifest.prose?.books);
  ingestDirect("adventure", manifest.prose?.adventures);

  if (shelvesDoc) {
    for (const entry of shelvesDoc.books || []) {
      const code = entry.s || entry.code || entry.slug || "";
      const slug = entry.slug || code.toLowerCase();
      add(code, {kind: "book", slug});
    }
    for (const entry of shelvesDoc.adventures || []) {
      const code = entry.s || entry.code || entry.slug || "";
      const slug = entry.slug || code.toLowerCase();
      add(code, {kind: "adventure", slug});
    }
  }
  return map;
}

/**
 * Format a source's tier/section label in the active UI language.
 * @param {SourceBookMeta} s
 * @param {UniLang} lang
 * @returns {string}
 */
function formatSectionLabel(s, lang) {
  if (s.ours) return lang === "en" ? "Custom Expansion" : "我们的扩充";
  if (s.official) return lang === "en" ? "Official" : "官方";
  if (s.partnered) return lang === "en" ? "Partnered" : "合作";
  if (s.ua) return lang === "en" ? "UA" : "UA 测试";
  const tier = s.tier || "C";
  return lang === "en" ? `Third-Party (${tier})` : `第三方 (${tier})`;
}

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
  const listSep = lang === "en" ? ", " : "、";
  let proseIndex = buildProseJumpIndex(manifest);

  root.innerHTML = `
    <div class="bk5 lib-page">
      <div class="bk5-head lib-head">
        <h1 class="bk5-title">${L("全部收录书目", "Unified Source Library")}</h1>
        <a href="index.html">← ${L("回到大厅", "Back to Hall")}</a>
        <span class="ve-muted">${L(
          `共整合 ${sourcesList.length} 部官方、合作、第三方与自制书目`,
          `${sourcesList.length} official, partnered, community & custom sources`
        )}</span>
      </div>
      <div class="lib-toolbar">
        <div class="uni-search uni-brute-field lib-q-wrap"><input id="lib-q" type="search" class="shelf-query lib-q uni-search__input" placeholder="${L("搜书名、英文名、作者、译者或缩写…", "Search title, author, translator or code…")}"></div>
        <div id="lib-filter" class="lib-filter"></div>
      </div>
      <output id="lib-count" class="ve-muted lib-count"></output>
      <div class="lib-table-wrap">
        <table class="ve-tbl lib-table">
          <colgroup>
            <col class="lib-col-title">
            <col class="lib-col-code">
            <col class="lib-col-tier">
            <col class="lib-col-edition">
            <col class="lib-col-year">
            <col class="lib-col-author">
          </colgroup>
          <thead>
            <tr>
              <th data-k="zh" aria-sort="ascending"><button type="button" class="lib-sort-btn">${L("书名", "Title")}</button></th>
              <th data-k="abv" aria-sort="none"><button type="button" class="lib-sort-btn">${L("代码 / 缩写", "Code")}</button></th>
              <th data-k="section" aria-sort="none"><button type="button" class="lib-sort-btn">${L("分区 / 档位", "Tier")}</button></th>
              <th data-k="edition" aria-sort="none"><button type="button" class="lib-sort-btn">${L("版本", "Edition")}</button></th>
              <th data-k="year" aria-sort="none"><button type="button" class="lib-sort-btn">${L("年份", "Year")}</button></th>
              <th data-k="author" aria-sort="none"><button type="button" class="lib-sort-btn">${L("作者 / 译者", "Authors / Translators")}</button></th>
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
      section: formatSectionLabel(s, lang),
      edition: s.edition || "2014",
      year: s.year || "—",
      author: [...new Set([...(s.authors || []), ...(s.translators || [])].filter(Boolean))].join(listSep),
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
  const unsubScope = uniStore.subscribe(["mode", "edition", "manual"], () => {
    if (filter === "scope" && !signal?.aborted) render();
  });
  signal?.addEventListener(
    "abort",
    () => {
      observer?.disconnect();
      unsubScope();
    },
    {once: true}
  );

  const qInput = /** @type {HTMLInputElement} */ (root.querySelector("#lib-q"));
  const qWrap = /** @type {HTMLElement | null} */ (root.querySelector(".lib-q-wrap"));
  const toolbarEl = /** @type {HTMLElement | null} */ (root.querySelector(".lib-toolbar"));
  const initQ = new URLSearchParams(location.search).get("q") || "";
  if (initQ) qInput.value = initQ;
  const countOut = /** @type {HTMLElement} */ (root.querySelector("#lib-count"));
  const tbody = /** @type {HTMLElement} */ (root.querySelector("#lib-tb"));
  /** @type {Set<string> | null} */
  let bruteKeys = null;
  /** @type {import("./fulltext-matcher.js?v=2e41ee97c5a0").FulltextMatcher | null} */
  let bruteMatcher = null;

  function render() {
    const q = qInput.value.trim().toLowerCase();
    const scopeCtx = filter === "scope" ? uniStore.getScopeContext() : null;
    const filtered = rows
      .filter(r => {
        if (filter === "scope" && !sourceInScope(r.s.code, undefined, "library", scopeCtx, manifest.sources, r.s.ours ? r.s.code : null)) {
          return false;
        }
        if (filter === "official" && !r.s.official) return false;
        if (filter === "ours" && !r.s.ours) return false;
        if (filter === "good3p" && (r.s.official || !r.s.good)) return false;
        if (filter === "2024" && r.s.edition !== "2024") return false;
        if (bruteKeys) return bruteKeys.has(r.s.code);
        return !q || r.search.includes(q);
      })
      .sort((a, b) => String(a[sortK]).localeCompare(String(b[sortK]), lang === "en" ? "en" : "zh-Hans-CN", {numeric: true}) * sortDir);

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

        const tdTitle = el("td", "lib-cell");
        const titleB = el("b");
        appendHighlightedText(titleB, r.zh, bruteMatcher);
        tdTitle.append(titleB);
        if (r.sub) {
          const subEl = el("div", "ve-muted lib-sub");
          appendHighlightedText(subEl, r.sub, bruteMatcher);
          tdTitle.append(subEl);
        }

        const linksRow = el("div", "lib-row-links");
        const jumpTargets =
          proseIndex.get(r.s.code.toLowerCase()) ||
          proseIndex.get(r.abv.toLowerCase()) ||
          [];
        for (const jt of jumpTargets) {
          const readA = document.createElement("a");
          readA.className = "lib-action-link";
          readA.href = `${jt.kind}.html#${encodeURIComponent(jt.slug)}`;
          readA.textContent = jt.kind === "adventure" ? L("阅读模组", "Read Adventure") : L("阅读正文", "Read Book");
          linksRow.append(readA);
        }
        const termsA = document.createElement("a");
        termsA.className = "lib-action-link";
        termsA.href = `terms.html?source=${encodeURIComponent(r.s.code)}`;
        termsA.textContent = L("术语", "Terms");
        linksRow.append(termsA);
        tdTitle.append(linksRow);

        const tdCode = el("td", "lib-cell");
        const tag = renderSourceTag({srcCode: r.s.code, sourcesMap: manifest.sources, variant: "nt"});
        tdCode.append(tag);
        if (r.s.code !== r.abv) {
          const codeEl = el("code", "ve-muted lib-code-meta");
          appendHighlightedText(codeEl, r.s.code, bruteMatcher);
          tdCode.append(" ", codeEl);
        }
        if (r.s.aliasedFrom?.length) {
          const alEl = el("small", "ve-muted");
          appendHighlightedText(alEl, ` (${r.s.aliasedFrom.join(", ")})`, bruteMatcher);
          tdCode.append(alEl);
        }

        const tdAuthor = el("td", "lib-cell");
        appendHighlightedText(tdAuthor, r.author || "—", bruteMatcher);

        tr.append(
          tdTitle,
          tdCode,
          el("td", "lib-cell", r.section),
          el("td", "lib-cell", r.edition),
          el("td", "lib-cell", String(r.year)),
          tdAuthor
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
      th.setAttribute("aria-sort", th.dataset.k === sortK ? (sortDir === 1 ? "ascending" : "descending") : "none");
    });
  }
  const libBrute = attachInlineBruteSearch({
    input: qInput,
    fieldEl: qWrap,
    scopeKey: "library",
    size: "md",
    getLang: () => lang,
    signal,
    onNormalInput: render,
    getEntries: () =>
      rows.map(r => ({
        key: r.s.code,
        title: `${r.zh} ${r.sub}`,
        text: [r.s.zh, r.s.en, r.s.code, r.s.abv, ...(r.s.aliasedFrom || []), ...(r.s.authors || []), ...(r.s.translators || [])]
          .filter(Boolean)
          .join(" "),
      })),
    scanningText: () => L("正在扫描书目…", "Scanning sources…"),
    hitText: total => L(`命中 ${total} 本`, `${total} matched`),
    onResult: (keys, matcher) => {
      bruteKeys = keys;
      bruteMatcher = matcher;
      render();
    },
  });
  toolbarEl?.after(libBrute.strip);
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
      {value: "scope", label: L("当前收录范围", "Current Scope")},
      {value: "official", label: L("官方规则与模组", "Official")},
      {value: "ours", label: L("我们的扩充", "Ours")},
      {value: "good3p", label: L("推荐第三方 (甲/乙)", "Recommended 3P")},
      {value: "2024", label: "2024 (5.5e)"},
    ],
    onChange: next => repaint(() => (filter = next)),
  });
  /** @type {NodeListOf<HTMLElement>} */ (root.querySelectorAll("th[data-k]")).forEach(th => {
    const btn = /** @type {HTMLButtonElement | null} */ (th.querySelector(".lib-sort-btn"));
    if (!btn) return;
    btn.onclick = () => {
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

  if (manifest.prose?.shelves && !proseIndex.size) {
    void loadShard(manifest.prose.shelves)
      .then(doc => {
        if (signal?.aborted || !doc) return;
        proseIndex = buildProseJumpIndex(manifest, doc);
        render();
      })
      .catch(() => {
        // Optional reader links remain hidden when the shelves index is unavailable.
      });
  }
}
