// Source Library (`library.html`) — Complete Directory of 565 Unified Sources
export function showLibrary(root, manifest, lang = "zh", signal) {
  const esc = s =>
    String(s ?? "").replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));
  const L = (zh, en) => (lang === "en" ? en : zh);
  const stats = manifest.stats || {official: {}, brew: {}, ours: {}};
  const sourcesList = Object.values(manifest.sources || {});

  root.innerHTML = `
    <div class="bk5" style="max-width:1180px;margin:0 auto;padding:24px 20px 64px">
      <div class="bk5-head" style="display:flex;align-items:baseline;gap:16px;flex-wrap:wrap;margin-bottom:18px">
        <h1 class="bk5-title">${L("全部收录书目", "Unified Source Library")}</h1>
        <a href="index.html">← ${L("回到大厅", "Back to Hall")}</a>
        <span class="ve-muted">${L(
          `共整合 ${sourcesList.length} 部官方、合作、第三方与自制书目`,
          `${sourcesList.length} official, partnered, community & custom sources`
        )}</span>
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:16px;align-items:center">
        <input id="lib-q" type="search" class="shelf-query" placeholder="${L("搜书名、英文名、作者、译者或缩写…", "Search title, author, translator or code…")}" style="min-width:260px;padding:6px 10px">
        <button type="button" class="chip on" data-f="all" aria-pressed="true">${L("全部", "All")} (${sourcesList.length})</button>
        <button type="button" class="chip" data-f="official" aria-pressed="false">${L("官方规则与模组", "Official")}</button>
        <button type="button" class="chip" data-f="ours" aria-pressed="false">${L("我们的扩充", "Ours")}</button>
        <button type="button" class="chip" data-f="good3p" aria-pressed="false">${L("推荐第三方 (甲/乙)", "Recommended 3P")}</button>
        <button type="button" class="chip" data-f="2024" aria-pressed="false">2024 (5.5e)</button>
      </div>
      <output id="lib-count" class="ve-muted" style="display:block;margin-bottom:10px"></output>
      <div style="overflow-x:auto">
        <table class="ve-tbl" style="width:100%">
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

  const rows = sourcesList.map(s => ({
    s,
    zh: s.zh || s.en || s.code,
    en: s.en || "",
    abv: s.abv || s.code,
    section: s.ours ? "我们的扩充" : s.official ? "官方" : s.partnered ? "合作" : s.ua ? "UA 测试" : `第三方 (${s.tier || "C"})`,
    edition: s.edition || "2014",
    year: s.year || "—",
    author: [...new Set([...(s.authors || []), ...(s.translators || [])].filter(Boolean))].join("、"),
    search: [s.zh, s.en, s.code, s.abv, ...(s.aliasedFrom || []), ...(s.authors || []), ...(s.translators || [])]
      .filter(Boolean)
      .join(" ")
      .toLowerCase(),
  }));

  let filter = "all";
  let sortK = "zh";
  let sortDir = 1;
  let observer = null;
  signal?.addEventListener("abort", () => observer?.disconnect(), {once: true});

  const qInput = root.querySelector("#lib-q");
  const countOut = root.querySelector("#lib-count");
  const tbody = root.querySelector("#lib-tb");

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
      const html = filtered
        .slice(offset, limit)
        .map(r => {
          const subEn = r.en && r.en !== r.zh ? `<div class="ve-muted" style="font-size:12px">${esc(r.en)}</div>` : "";
          const aliasNote = r.s.aliasedFrom?.length
            ? `<small class="ve-muted"> (${esc(r.s.aliasedFrom.join(", "))})</small>`
            : "";
          return `<tr>
            <td style="padding:8px"><b>${esc(r.zh)}</b>${subEn}</td>
            <td style="padding:8px"><code>${esc(r.s.code)}</code>${aliasNote}</td>
            <td style="padding:8px">${esc(r.section)}</td>
            <td style="padding:8px">${esc(r.edition)}</td>
            <td style="padding:8px">${esc(r.year)}</td>
            <td style="padding:8px">${esc(r.author || "—")}</td>
          </tr>`;
        })
        .join("");
      tbody.insertAdjacentHTML("beforeend", html);
      offset = limit;
      if (offset < filtered.length && tbody.lastElementChild) {
        observer.observe(tbody.lastElementChild);
      }
    };
    observer = new IntersectionObserver(
      entries => {
        if (entries.some(e => e.isIntersecting)) {
          observer.disconnect();
          appendBatch();
        }
      },
      {root, rootMargin: "160px"}
    );
    appendBatch();
  }

  qInput.oninput = render;
  root.querySelectorAll("[data-f]").forEach(btn => {
    btn.onclick = () => {
      root.querySelectorAll("[data-f]").forEach(x => {
        x.classList.remove("on");
        x.setAttribute("aria-pressed", "false");
      });
      btn.classList.add("on");
      btn.setAttribute("aria-pressed", "true");
      filter = btn.dataset.f;
      render();
    };
  });
  root.querySelectorAll("th[data-k]").forEach(th => {
    th.onclick = () => {
      const k = th.dataset.k;
      if (sortK === k) sortDir = -sortDir;
      else {
        sortK = k;
        sortDir = 1;
      }
      render();
    };
  });
  render();
}
