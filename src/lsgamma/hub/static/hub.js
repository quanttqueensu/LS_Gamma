const D = JSON.parse(document.getElementById("hub-data").textContent);
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const DAY = 864e5;
const VERDICTS = { passed: "Passed", promoted: "Promoted", failed: "Failed", inconclusive: "Inconclusive", running: "Running", planned: "Planned" };
const STAGES = ["Card", "Run", "Report", "Summary", "OOS", "Shadow", "Live"];
const TAGS = { experiment: "Experiment", paper: "Paper", general: "General research" };
const HEADS = { experiment: "Experiments", paper: "Papers", general: "General research" };
const TOPIC = Object.fromEntries(D.topics);
const byId = Object.fromEntries(D.cards.map(c => [c.id, c]));
const STATUS = { done: "Done", next: "Next", active: "Active", idea: "Idea" };
const ICON = {
  github: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/></svg>`,
  linkedin: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg>`,
};
const TOPIC_C = { RV_Forecasting: "rv", Deep_Hedging: "dh", Agentic_Routing: "ar", Risk_Management: "rm" };
const TOPIC_KEY = Object.fromEntries(D.topics.map(([k, l]) => [l, k]));
const RESULT = { passed: ["✓", "pass"], promoted: ["✓", "pass"], failed: ["✕", "fail"], inconclusive: ["–", "neutral"], running: ["◐", "neutral"], planned: ["○", "neutral"] };
const state = { topic: "all", verdict: "all", tag: "all", when: "all", view: innerWidth <= 760 ? "list" : "timeline", kind: "all", allDocs: false, allCards: false, allDone: false, q: "", eq: "" };
const DONE_LIMIT = 8;
const PHONE = innerWidth <= 760;
// phones and tablets cannot scroll an embedded PDF
const EMBED = !PHONE && !matchMedia("(pointer: coarse)").matches;
const CARD_LIMIT = PHONE ? 8 : 15;
const topicChip = (key, label) => `<span class="kind c-${TOPIC_C[key] || "rv"}"><span class="dot"></span>${esc(label)}</span>`;
const resultPill = v => `<span class="result r-${RESULT[v][1]}"><span class="ri" aria-hidden="true">${RESULT[v][0]}</span>${VERDICTS[v]}</span>`;

const date = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const days = (a, b) => Math.round((b - a) / DAY);
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
const cap = s => s && s[0].toUpperCase() + s.slice(1);
// a minus stays with its number
const glue = s => s.replace(/−(?=[$\d])/g, "−\u2060");
// "a · b · c" that only wraps at the dots
const dots = (...parts) => parts.filter(Boolean).map((p, i, a) => `<span class="nb">${p}${i < a.length - 1 ? " ·" : ""}</span>`).join(" ");
const statHtml = ([n, ...l]) => `<div class="dstat"><div class="dnum">${esc(n)}</div><div class="gs-meta">${dots(...l.filter(Boolean).map(esc))}</div></div>`;

/* side-scrolling rows: fade the edge hiding more */
function hint(el) {
  const set = () => {
    el.classList.toggle("more-l", el.scrollLeft > 4);
    el.classList.toggle("more-r", el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  };
  if (!el.dataset.hint) {
    el.dataset.hint = "1";
    el.addEventListener("scroll", set, { passive: true });
    new ResizeObserver(set).observe(el);
  }
  set();
}
const money = v => v == null ? "—" : `${v < 0 ? "−\u2060" : ""}$${Math.round(Math.abs(v)).toLocaleString("en-US")}`;
const fixed = (v, d = 2) => v == null ? "—" : `${v < 0 ? "−\u2060" : ""}${Math.abs(v).toFixed(d)}`;
const href = l => /^(https?:|files\/)/.test(l) ? l : `${D.repo}/blob/main/${l}`;

/* chips */
function chips(el, options, active, pick) {
  el.innerHTML = options.map(([v, label, tag, n]) =>
    `<button type="button" data-v="${esc(v)}" class="${v === active ? "is-active" : ""}${tag ? ` c-${tag}` : ""}" aria-pressed="${v === active}">${tag ? `<span class="dot"></span>` : ""}${esc(label)}${n != null ? `<span class="n">${n}</span>` : ""}</button>`).join("");
  hint(el);
  el.onclick = e => {
    const b = e.target.closest("button");
    if (!b) return;
    $$("button", el).forEach(c => { c.classList.toggle("is-active", c === b); c.setAttribute("aria-pressed", c === b); });
    pick(b.dataset.v);
  };
}

/* page chrome */
function chrome() {
  $("#repo").href = $("#menu-repo").href = D.repo;
  const btn = $("#menu-btn"), menu = $("#menu");
  const set = open => {
    menu.hidden = !open;
    btn.setAttribute("aria-expanded", open);
    btn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  };
  btn.addEventListener("click", () => set(menu.hidden));
  menu.addEventListener("click", e => { if (e.target.closest("a")) set(false); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && !menu.hidden) { set(false); btn.focus(); } });
  document.addEventListener("click", e => { if (!menu.hidden && !e.target.closest(".gs-nav")) set(false); });
  addEventListener("resize", () => { if (innerWidth > 1100) set(false); });
  const nav = $("#nav"), hero = $("#about");
  const over = on => nav.classList.toggle("is-over-hero", on && !document.body.classList.contains("sub"));
  new IntersectionObserver(([e]) => over(e.isIntersecting), { rootMargin: "-80px 0px 0px 0px" }).observe(hero);
  // underline the nav link of the section in view
  const links = $$(".nav-links a[href^='#']");
  const spy = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) links.forEach(a => a.hash === `#${e.target.id}` ? a.setAttribute("aria-current", "location") : a.removeAttribute("aria-current"));
  }), { rootMargin: "-45% 0px -55% 0px" });
  $$("main > section[id]").forEach(el => spy.observe(el));
  const sha = D.build.commit.replace("-dirty", "");
  $("#built").innerHTML = `Built from <a href="${D.repo}/commit/${esc(sha)}" target="_blank" rel="noopener">${esc(D.build.commit)}</a> · ${esc(D.build.date)}`;
}

/* team */
function memberHtml(m) {
  const pm = m.role === "PM";
  const initials = m.name.split(/\s+/).map(w => w[0]).join("").slice(0, 2).toUpperCase();
  return `<article class="gs-card member${pm ? " pm" : ""}">
    ${m.photo ? `<img class="avatar" src="${esc(m.photo)}" alt="${esc(m.name)}" loading="lazy">` : `<div class="avatar" aria-hidden="true">${esc(initials)}</div>`}
    <div class="gs-cardh">${esc(m.name)}</div>
    <span class="vpill ${pm ? "v-pm" : "v-analyst"}">${pm ? "Portfolio manager" : "Analyst"}</span>
    <div class="mfoot"><div class="links">${m.github ? `<a class="icon-link" href="https://github.com/${esc(m.github)}" target="_blank" rel="noopener" aria-label="${esc(m.name)} on GitHub" title="@${esc(m.github)} on GitHub">${ICON.github}</a>` : ""}${m.linkedin ? `<a class="icon-link" href="${esc(m.linkedin)}" target="_blank" rel="noopener" aria-label="${esc(m.name)} on LinkedIn" title="${esc(m.name)} on LinkedIn">${ICON.linkedin}</a>` : ""}</div></div>
  </article>`;
}

function team() {
  $("#team-grid").innerHTML = D.team.map(memberHtml).join("");
}

/* experiments */
function cardHtml(c) {
  const when = date(c.started).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  const search = [c.id.slice(11), c.title, c.topicLabel, VERDICTS[c.verdict], c.detail, c.owner].join(" ").toLowerCase();
  return `<article class="xrow" id="card-${c.id}" data-id="${c.id}" data-topic="${c.topic}" data-verdict="${c.verdict}" data-search="${esc(search)}">
    <button class="xhead" type="button" aria-expanded="false" aria-controls="body-${c.id}">
      <span class="xwhen"><span class="ldate">${when}</span><span class="hyp">${esc(c.id.slice(11))}</span></span>
      <span class="xmain"><span class="xname">${esc(c.title)}</span>
        <span class="xfind">${resultPill(c.verdict)}${c.detail ? `<span class="xdetail">${glue(esc(c.detail))}</span>` : ""}</span></span>
      ${topicChip(c.topic, c.topicLabel)}
      <span class="chev" aria-hidden="true">›</span>
    </button>
    <div class="xbody" id="body-${c.id}" hidden></div>
  </article>`;
}

function trialsHtml(c) {
  const rows = c.trials.map(t => `<tr><td>${esc(t.variant || "run")}</td><td class="num">${t.spread_mult ? `${t.spread_mult}x` : "—"}</td>
    <td class="num">${money(t.pnl)}</td><td class="num">${fixed(t.sharpe)}</td><td class="num">${money(t.max_dd)}</td>
    <td class="num">${money(t.es_5)}</td><td class="num">${t.trades == null ? "—" : t.trades}</td>
    <td class="num">${t.win_rate == null ? "—" : `${Math.round(t.win_rate * 100)}%`}</td><td>${esc(t.run)} · ${esc(t.commit)}</td></tr>`).join("");
  const bare = c.trials.every(t => t.pnl == null);
  return `<p class="gs-meta" style="margin:0 0 14px">${plural(c.trials.length, "trial")} logged for this card, all shown.${bare ? " Forecast experiments log runs without P&L metrics." : " Window 2014-06-02 to 2024-12-31 unless noted on the card."}</p>
    <div class="tscroll"><table class="trials"><thead><tr><th>Variant</th><th class="num">Spread</th><th class="num">Net P&amp;L</th><th class="num">Sharpe</th><th class="num">Max DD</th>
    <th class="num">ES 5%</th><th class="num">Trades</th><th class="num">Win</th><th>Run · commit</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

function paneHtml(c, tab) {
  if (tab === "summary") return `<div class="prose">${c.summaryHtml}</div>`;
  if (tab === "card") return `<div class="prose">${c.cardHtml}</div>`;
  if (tab === "trials") return trialsHtml(c);
  if (tab === "charts") return `<div class="figs">${c.figures.map((f, i) =>
    `<button class="fig" type="button" data-fig="${i}"><img loading="lazy" src="${f.src}" alt="${esc(f.caption)}"><span class="gs-meta">${esc(f.caption)}</span></button>`).join("")}</div>`;
  const foot = `<div class="pane-foot"><span class="gs-meta">The full write-up, compiled from LaTeX.</span>${EMBED ? `<a href="${c.report}" target="_blank" rel="noopener">Open PDF ↗</a>` : `<a class="gs-pill gs-pill-primary" href="${c.report}" target="_blank" rel="noopener">Open PDF</a>`}</div>`;
  return EMBED ? `<iframe class="pdf" data-src="${c.report}#view=FitH&navpanes=0" title="Report PDF for ${esc(c.id)}"></iframe>${foot}` : foot;
}

function bodyHtml(c) {
  const tabs = [["summary", "Summary", c.summaryHtml], ["card", "Card", true], ["charts", "Charts", c.figures.length],
    ["trials", "Trials", c.trials.length], ["report", "Report", c.report]].filter(t => t[2]);
  const n = c.trials.length, done = c.stages.filter(Boolean).length;
  const bits = [c.owner && esc(c.owner), n ? plural(n, "trial") : "no trials logged", c.figures.length && plural(c.figures.length, "chart"), c.report && "report"].filter(Boolean);
  return `<div class="xinfo"><ol class="stepper" aria-label="Lifecycle, ${done} of 7 stages">${STAGES.map((s, i) => `<li class="${c.stages[i] ? "done" : ""}">${s}</li>`).join("")}</ol>
      <div class="stage-text">${done} of 7 stages · ${STAGES[c.stages.lastIndexOf(true)]}</div><span class="gs-meta">${bits.join(" · ")}</span></div>
    <div class="gs-segment chips tabs" role="tablist">${tabs.map(([k, l], i) =>
      `<button type="button" role="tab" data-tab="${k}" class="${i ? "" : "is-active"}" aria-selected="${!i}">${l}</button>`).join("")}</div>
    <div class="pane">${tabs.map(([k], i) => `<div data-pane="${k}" role="tabpanel"${i ? " hidden" : ""}>${paneHtml(c, k)}</div>`).join("")}</div>
    <div class="pane-foot gs-meta"><span>${c.summaryHtml ? "" : "Summary not written yet · "}${esc(c.id)}</span><a href="${c.github}" target="_blank" rel="noopener">Folder on GitHub ↗</a></div>`;
}

function toggle(el, open) {
  const body = $(".xbody", el), btn = $(".xhead", el);
  open = open ?? body.hidden;
  if (open && !body.dataset.ready) { body.innerHTML = bodyHtml(byId[el.dataset.id]); body.dataset.ready = "1"; }
  body.hidden = !open;
  el.classList.toggle("open", open);
  btn.setAttribute("aria-expanded", open);
  if (open) $$(".chips, .tscroll", body).forEach(hint);
}

function showTab(btn) {
  const body = btn.closest(".xbody");
  $$("[data-tab]", body).forEach(b => { b.classList.toggle("is-active", b === btn); b.setAttribute("aria-selected", b === btn); });
  $$("[data-pane]", body).forEach(p => { p.hidden = p.dataset.pane !== btn.dataset.tab; });
  const frame = $(`[data-pane="${btn.dataset.tab}"] iframe[data-src]`, body);
  if (frame && !frame.getAttribute("src")) frame.src = frame.dataset.src;
}

function filterCards() {
  const words = state.eq.toLowerCase().split(/\s+/).filter(Boolean);
  let match = 0;
  $$(".xrow").forEach(el => {
    const ok = (state.topic === "all" || el.dataset.topic === state.topic) && (state.verdict === "all" || el.dataset.verdict === state.verdict)
      && words.every(w => el.dataset.search.includes(w));
    match += ok;
    el.hidden = !ok || (!state.allCards && !words.length && match > CARD_LIMIT);
    if (ok) {
      const c = byId[el.dataset.id];
      $(".xname", el).innerHTML = marked(c.title, words);
      $(".hyp", el).innerHTML = marked(c.id.slice(11), words);
      if (c.detail) $(".xdetail", el).innerHTML = glue(marked(c.detail, words));
    }
  });
  const capped = !state.allCards && !words.length && match > CARD_LIMIT;
  $("#exp-count").textContent = words.length ? `${match} of ${D.cards.length} match “${state.eq.trim()}”`
    : `${plural(match, "experiment")}${capped ? `, newest ${CARD_LIMIT} shown` : ""}`;
  $("#cards-empty").hidden = match > 0;
  $("#cards-more").hidden = !capped;
  $("#cards-more button").textContent = `Show all ${match} →`;
}

function experimentFilters() {
  const count = (k, v) => D.cards.filter(c => c[k] === v).length;
  const topics = D.topics.filter(([t]) => count("topic", t)).map(([t, l]) => [t, l, TOPIC_C[t], count("topic", t)]);
  chips($("#f-topic"), [["all", "All topics"], ...topics], state.topic, v => { state.topic = v; filterCards(); });
  const verdicts = Object.keys(VERDICTS).filter(v => count("verdict", v)).map(v => [v, VERDICTS[v], RESULT[v][1], count("verdict", v)]);
  chips($("#f-verdict"), [["all", "Any result"], ...verdicts], state.verdict, v => { state.verdict = v; filterCards(); });
}

function experiments() {
  experimentFilters();
  $("#cards").innerHTML = D.cards.map(cardHtml).join("") + `<p class="gs-meta empty" id="cards-empty" hidden>No experiments match. Try fewer words or another filter.</p>
    <div class="more" id="cards-more" hidden><button class="lmore" type="button">Show all</button></div>`;
  filterCards();
  $("#cards-more button").addEventListener("click", () => { state.allCards = true; filterCards(); });
  const q = $("#exp-q");
  q.addEventListener("input", () => { state.eq = q.value; filterCards(); });
  q.addEventListener("keydown", e => { if (e.key === "Escape") { q.value = state.eq = ""; filterCards(); } });
  $("#cards").addEventListener("click", e => {
    const t = e.target.closest(".xhead");
    if (t) {
      const el = t.closest(".xrow");
      toggle(el);
      history.replaceState(null, "", el.classList.contains("open") ? `#card-${el.dataset.id}` : "#experiments");
      return el.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
    const tab = e.target.closest("[data-tab]");
    if (tab) return showTab(tab);
    const fig = e.target.closest("[data-fig]");
    if (fig) lightbox(byId[fig.closest(".xrow").dataset.id], Number(fig.dataset.fig));
  });
}

function openCard(id) {
  const el = document.getElementById(`card-${id}`);
  if (!el) return;
  if (el.hidden) {
    state.topic = state.verdict = "all";
    state.eq = $("#exp-q").value = "";
    state.allCards = true;
    experimentFilters();
    filterCards();
  }
  toggle(el, true);
  el.scrollIntoView({ block: "start" });
  history.replaceState(null, "", `#card-${id}`);
}

/* modal */
const modal = $("#modal"), dialog = $("#dialog");
let lastFocus = null, keys = null;

function openModal(html, wide = false) {
  if (modal.hidden) lastFocus = document.activeElement;
  dialog.className = `gs-dialog${wide ? " wide" : ""}`;
  dialog.innerHTML = html;
  modal.hidden = false;
  document.body.style.overflow = "hidden";
  ($("[data-focus]", dialog) || $("button, a", dialog))?.focus();
}

function closeModal() {
  modal.hidden = true;
  dialog.innerHTML = "";
  keys = null;
  document.body.style.overflow = "";
  lastFocus?.focus();
}

modal.addEventListener("click", e => {
  if (e.target === modal || e.target.closest("[data-close]")) return closeModal();
  const open = e.target.closest("[data-open-card]");
  if (open) { closeModal(); openCard(open.dataset.openCard); }
});
document.addEventListener("keydown", e => {
  if (modal.hidden) return;
  if (e.key === "Escape") closeModal();
  else if (keys) keys(e);
});

function lightbox(c, i, focus = "close") {
  const f = c.figures[i], n = c.figures.length, at = k => k === focus ? " data-focus" : "";
  const step = n > 1 ? `<button class="gs-pill gs-pill-ghost sq" type="button" data-step="-1" aria-label="Previous chart"${at("-1")}>←</button>
    <button class="gs-pill gs-pill-ghost sq" type="button" data-step="1" aria-label="Next chart"${at("1")}>→</button>` : "";
  openModal(`<h2 id="dlg-title">${esc(f.caption)}</h2><div class="gs-meta">${esc(c.id)} · ${i + 1} of ${n}</div>
    <img class="shot" src="${f.src}" alt="${esc(f.caption)}">
    <div class="gs-actions">${step}<a class="gs-pill gs-pill-ghost" href="${f.src}" target="_blank" rel="noopener">Full size</a>
      <button class="gs-pill gs-pill-ghost" type="button" data-close${at("close")}>Close</button></div>`, true);
  const go = d => lightbox(c, (i + d + n) % n, String(d));
  keys = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) go(d); };
  $$("[data-step]", dialog).forEach(b => b.addEventListener("click", () => go(Number(b.dataset.step))));
}

const fullDay = s => date(s).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
const whenText = it => it.start ? (it.end && it.end !== it.start ? `${fullDay(it.start)} → ${fullDay(it.end)}` : fullDay(it.start)) : "Not scheduled";
const statusText = it => it.verdict ? VERDICTS[it.verdict] : STATUS[it.status] || it.status;

function itemModal(it) {
  const rows = [["Tag", `<span class="dot c-${it.tag}"></span> ${TAGS[it.tag]}`], ["Topic", esc(TOPIC[it.topic] || it.topic)],
    ["Owner", esc(it.owner || "Unassigned")], ["Dates", whenText(it)], [it.verdict ? "Result" : "Status", statusText(it)]];
  const act = it.card && byId[it.card] ? `<button class="gs-pill gs-pill-primary" type="button" data-open-card="${esc(it.card)}">Open card</button>`
    : it.link ? `<a class="gs-pill gs-pill-primary" href="${esc(href(it.link))}" target="_blank" rel="noopener">Open</a>` : "";
  openModal(`<h2 id="dlg-title">${esc(it.title)}</h2>
    <dl class="rows">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("")}</dl>
    ${it.note ? `<div class="note">${esc(it.note)}</div>` : ""}
    <div class="gs-actions"><button class="gs-pill gs-pill-ghost" type="button" data-close>Close</button>${act}</div>`);
}

/* roadmap */
const BACK = 6, AHEAD = 12, LANE = 26;
const today = new Date(); today.setHours(0, 0, 0, 0);
const g0 = new Date(today); g0.setDate(g0.getDate() - ((g0.getDay() + 6) % 7) - 7 * BACK);
const SPAN = 7 * (BACK + AHEAD);
const ctx = document.createElement("canvas").getContext("2d");
const textW = (s, weight) => { ctx.font = `${weight} 14px Inter, system-ui, sans-serif`; return ctx.measureText(s).width; };
const isNext = it => it.status !== "done";
const short = it => {
  if (it.short || it.title.length <= 34) return it.short || it.title;
  const cut = it.title.lastIndexOf(" ", 32);
  return `${it.title.slice(0, cut > 12 ? cut : 32)}…`;
};
const roadItems = () => D.timeline.filter(it => (state.tag === "all" || it.tag === state.tag)
  && (state.when === "all" || (state.when === "done") === !isNext(it)));

function layout(items, px, width, at) {
  const list = [];
  for (const it of items) {
    const a = days(g0, date(it.start)), b = days(g0, date(it.end || it.start));
    if (b < 0 || a >= SPAN) continue;
    const next = isNext(it), bar = b > a, a0 = Math.max(a, 0), b0 = Math.min(b, SPAN - 1);
    const lw = textW(short(it), next ? 500 : 400) + (it.verdict === "passed" ? 14 : 0);
    const mark = bar ? (b0 - a0 + 1) * px : next ? 12 : 10;
    const inside = bar && next && lw + 20 <= mark;
    list.push({ it, next, bar, inside, mark, x: bar ? a0 * px : (a0 + 0.5) * px - mark / 2, w: inside ? mark : mark + 7 + lw });
  }
  list.sort((p, q) => p.x - q.x);
  const lanes = [];
  for (const e of list) {
    e.flip = e.x + e.w + 8 > width;
    const lo = e.flip ? e.x + e.mark - e.w : e.x;
    let lane = lanes.findIndex(end => end + 14 <= lo);
    if (lane < 0) { lane = lanes.length; lanes.push(0); }
    lanes[lane] = lo + e.w;
    e.lane = lane;
    e.cross = !e.inside && lo < at + 3 && lo + e.w > at - 3;
  }
  return { list, lanes: Math.max(lanes.length, 1) };
}

function itemHtml(e, i, width) {
  const it = e.it, name = esc(short(it));
  const pos = e.flip ? `right:${width - e.x - e.mark}px;flex-direction:row-reverse` : `left:${e.x}px`;
  const pass = it.verdict === "passed" ? `<span class="g-pass">✓</span>` : "";
  const mark = e.bar ? `<span class="g-mark bar-mark" style="width:${e.mark}px">${e.inside ? name : ""}</span>` : `<span class="g-mark dot-mark"></span>`;
  return `<button class="g-item c-${it.tag}${e.next ? " next" : ""}${e.cross ? " cross" : ""}" type="button" data-i="${i}" style="top:${8 + e.lane * LANE}px;${pos}"
    aria-label="${esc(`${it.title}. ${TAGS[it.tag]}, ${whenText(it)}, ${statusText(it)}`)}">${mark}${e.inside ? "" : `<span>${name}</span>`}${pass}</button>`;
}

function gantt() {
  const root = $("#gantt");
  root.className = "gantt";
  const lab = innerWidth <= 760 ? 0 : 190;
  root.style.setProperty("--label", `${lab}px`);
  const width = Math.max(root.clientWidth, 960) - lab, px = width / SPAN;
  root.style.setProperty("--week", `${7 * px}px`);
  const at = (days(g0, today) + 0.5) * px;
  const head = [];
  for (let d = new Date(g0.getFullYear(), g0.getMonth() + 1, 1); days(g0, d) < SPAN; d.setMonth(d.getMonth() + 1)) {
    head.push(`<div class="g-month" style="left:${days(g0, d) * px}px"><b>${d.toLocaleString("en-US", { month: "short" })}</b> ${d.getFullYear()}</div>`);
  }
  for (let k = 0; k < SPAN; k += 7) {
    const d = new Date(g0); d.setDate(d.getDate() + k);
    head.push(`<div class="g-week" style="left:${k * px}px">${d.getDate()}</div>`);
  }
  head.push(`<div class="g-side" style="right:${width - at + 66}px">← Done</div><div class="g-side" style="left:${at + 66}px">Up next →</div>`);
  const items = roadItems().filter(it => it.start);
  gantt.items = [];
  const rows = D.topics.map(([topic, label]) => {
    const { list, lanes } = layout(items.filter(it => it.topic === topic), px, width, at);
    const html = list.map(e => itemHtml(e, gantt.items.push(e.it) - 1, width)).join("");
    return `<div class="g-row"><div class="g-label">${esc(label)}<span class="n">${list.length || ""}</span></div>
      <div class="g-track" style="height:${lanes * LANE + 16}px">${html || `<span class="g-empty">—</span>`}</div></div>`;
  }).join("");
  const none = gantt.items.length ? "" : `<div class="g-none">${state.when === "done" ? "Nothing finished in this window."
    : "Nothing scheduled yet."}</div>`;
  const day = today.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  root.innerHTML = `<div class="g-future" style="left:${lab + at}px"></div>
    <div class="g-row g-head"><div class="g-label"></div><div class="g-track">${head.join("")}</div></div>${none || rows}
    <div class="g-today" style="left:${lab + at}px"><span>Today · ${day}</span></div>`;
  const sc = root.parentElement;
  sc.scrollLeft = Math.max(0, at - (sc.clientWidth - lab) * 0.55);
  hint(sc);
}

function showTip(btn) {
  const it = gantt.items[Number(btn.dataset.i)], tip = $("#g-tip");
  const title = document.createElement("div"), meta = document.createElement("div"), dot = document.createElement("span");
  title.className = "t";
  title.textContent = it.title;
  meta.className = "m";
  dot.className = `dot c-${it.tag}`;
  meta.append(dot, `${TAGS[it.tag]} · ${TOPIC[it.topic] || it.topic} · ${whenText(it)} · ${statusText(it)}`);
  tip.replaceChildren(title, meta);
  tip.hidden = false;
  const card = $("#gantt-view").getBoundingClientRect(), r = btn.getBoundingClientRect();
  const below = r.bottom - card.top + 6;
  tip.style.left = `${Math.min(Math.max(r.left - card.left, 8), card.width - tip.offsetWidth - 8)}px`;
  tip.style.top = `${below + tip.offsetHeight > card.height ? r.top - card.top - tip.offsetHeight - 6 : below}px`;
}

function listView() {
  const items = roadItems(), rows = [];
  listView.items = [];
  const groups = [["Up next", items.filter(it => it.start && isNext(it)).sort((a, b) => a.start.localeCompare(b.start))],
    ["Ideas", items.filter(it => !it.start)],
    ["Done", items.filter(it => it.start && !isNext(it)).sort((a, b) => b.start.localeCompare(a.start))]];
  for (const [name, list] of groups) {
    if (!list.length) continue;
    rows.push(`<tr class="grp"><th colspan="6">${name} <span class="n">${list.length}</span></th></tr>`);
    const cut = name === "Done" && !state.allDone ? list.slice(0, DONE_LIMIT) : list;
    for (const it of cut) {
      const result = it.verdict ? `<span class="ri r-${RESULT[it.verdict][1]}" aria-hidden="true">${RESULT[it.verdict][0]}</span> ` : "";
      rows.push(`<tr><td class="when${it.start ? "" : " nodate"}">${it.start ? whenText(it) : "—"}</td>
        <td><button class="l-item" type="button" data-l="${listView.items.push(it) - 1}">${esc(it.short || it.title)}</button></td>
        <td class="tagcell"><span class="dot c-${it.tag}"></span>${TAGS[it.tag]}</td><td>${esc(TOPIC[it.topic] || it.topic)}</td>
        <td>${esc(it.owner || "—")}</td><td>${result}${statusText(it)}</td></tr>`);
    }
    if (cut.length < list.length) {
      rows.push(`<tr class="more-row"><td colspan="6"><button class="lmore" type="button" data-all-done>Show all ${list.length} done →</button></td></tr>`);
    }
  }
  $("#list-view").innerHTML = rows.length ? `<div class="list-scroll"><table class="ltable"><thead><tr><th>When</th><th>Item</th><th>Tag</th>
    <th>Topic</th><th>Owner</th><th>Status</th></tr></thead><tbody>${rows.join("")}</tbody></table></div>`
    : `<p class="gs-meta">Nothing matches these filters.</p>`;
}

function ideas() {
  const list = roadItems().filter(it => !it.start);
  ideas.list = list;
  $("#ideas-block").hidden = state.view === "list" || state.when === "done";
  $("#ideas-meta").textContent = list.length ? `${plural(list.length, "idea")} not yet scheduled` : "No unscheduled ideas";
  $("#ideas").className = "ideas";
  $("#ideas").innerHTML = Object.keys(TAGS).map(t => {
    const mine = list.map((it, i) => [it, i]).filter(([it]) => it.tag === t);
    return mine.length ? `<div class="idea-col c-${t}"><div class="colhead">${HEADS[t]}<span class="n">${mine.length}</span></div>
      <div class="idea-list">${mine.map(([it, i]) => `<button class="idea" type="button" data-idea="${i}">${esc(it.title)}</button>`).join("")}</div></div>` : "";
  }).join("");
}

function road() {
  const list = state.view === "list";
  $("#gantt-view").hidden = list;
  $("#g-key").hidden = list;
  $("#list-view").hidden = !list;
  $("#g-tip").hidden = true;
  list ? listView() : gantt();
  ideas();
}

function roadmap() {
  const count = t => D.timeline.filter(it => it.tag === t).length;
  chips($("#f-tag"), [["all", "All tags"], ...Object.keys(TAGS).map(t => [t, HEADS[t], t, count(t)])], state.tag, v => { state.tag = v; road(); });
  chips($("#f-when"), [["all", "Any time"], ["next", "Up next"], ["done", "Done"]], state.when, v => { state.when = v; road(); });
  chips($("#f-view"), [["timeline", "Timeline"], ["list", "List"]], state.view, v => { state.view = v; road(); });
  $("#g-key").innerHTML = `<span><i class="k-dot"></i>Finished</span><span><i class="k-next"></i><i class="k-bar"></i>Scheduled</span>
    <span><b class="g-pass">✓</b>Passed card</span><span><i class="k-past"></i>Before today</span><span>Select an item for details</span>`;
  road();
  const g = $("#gantt");
  g.addEventListener("click", e => { const b = e.target.closest(".g-item"); if (b) itemModal(gantt.items[Number(b.dataset.i)]); });
  g.addEventListener("pointerover", e => { const b = e.target.closest(".g-item"); b ? showTip(b) : ($("#g-tip").hidden = true); });
  g.addEventListener("pointerleave", () => { $("#g-tip").hidden = true; });
  g.addEventListener("focusin", e => { const b = e.target.closest(".g-item"); if (b) showTip(b); });
  g.addEventListener("focusout", () => { $("#g-tip").hidden = true; });
  g.parentElement.addEventListener("scroll", () => { $("#g-tip").hidden = true; });
  $("#list-view").addEventListener("click", e => {
    if (e.target.closest("[data-all-done]")) { state.allDone = true; return listView(); }
    const b = e.target.closest("[data-l]");
    if (b) itemModal(listView.items[Number(b.dataset.l)]);
  });
  $("#ideas").addEventListener("click", e => { const b = e.target.closest("[data-idea]"); if (b) itemModal(ideas.list[Number(b.dataset.idea)]); });
  let frame = 0;
  addEventListener("resize", () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(() => state.view === "timeline" && gantt()); });
  document.fonts?.ready.then(() => state.view === "timeline" && gantt());
}

/* library */
const KINDS = [["all", "All"], ["Literature report", "Literature"], ["Research note", "Notes"], ["General research", "General"], ["Paper", "Academic papers"]];
const KIND_C = { "Literature report": "lit", "Research note": "note", "General research": "note", Paper: "pub" };
const LIMIT = PHONE ? 8 : 15;

const reEsc = w => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function marked(text, words) {
  if (!words.length) return esc(text);
  const re = new RegExp(`(${words.map(reEsc).join("|")})`, "gi");
  return text.split(re).map((part, i) => i % 2 ? `<mark>${esc(part)}</mark>` : esc(part)).join("");
}

const GROUPS = { "Literature report": "Literature reports", "Research note": "Research notes", "General research": "General research", Paper: "Academic papers" };
const EXTERNAL = "Published research by outside authors, kept for reference. Not written by QUANTT.";
const GROUP_LIMIT = PHONE ? 4 : 10;

function docCard(d, words) {
  const when = d.kind !== "Paper" && d.date ? `${short_day(d.date)}, ${d.date.slice(0, 4)}` : "";
  return `<a class="lcard" href="${esc(d.href)}" target="_blank" rel="noopener" title="${esc(d.title)}">
    <span class="lthumb">${d.thumb ? `<img src="${esc(d.thumb)}" alt="" loading="lazy">` : `<span class="lblank">PDF</span>`}</span>
    <span class="ltitle">${marked(d.title, words)}</span>
    ${when ? `<span class="lmeta">${when}</span>` : ""}</a>`;
}

function docGroup(kind, list, words, cut) {
  const shown = cut ? list.slice(0, GROUP_LIMIT) : list;
  const noun = kind === "Paper" ? "paper" : kind === "Research note" ? "note" : "report";
  return `<section class="lgroup"><div class="lhead"><h3 class="gs-h3">${esc(GROUPS[kind] || kind)}</h3><span class="gs-meta">${plural(list.length, noun)}</span>
    ${shown.length < list.length ? `<button class="lmore" type="button" data-kind="${esc(kind)}">Show all ${list.length} <span aria-hidden="true">→</span></button>` : ""}</div>
    ${kind === "Paper" ? `<p class="lnote">${EXTERNAL}</p>` : ""}
    <div class="lgrid">${shown.map(d => docCard(d, words)).join("")}</div></section>`;
}

function docs() {
  const words = state.q.toLowerCase().split(/\s+/).filter(Boolean);
  const list = D.library.filter(d => (state.kind === "all" || d.kind === state.kind)
    && words.every(w => `${d.title} ${d.kind}`.toLowerCase().includes(w)));
  const kinds = Object.keys(GROUPS).filter(k => list.some(d => d.kind === k));
  const cut = state.kind === "all" && !words.length;
  $("#lib-count").textContent = words.length ? `${list.length} of ${D.library.length} match “${state.q.trim()}”` : "";
  $("#docs").innerHTML = kinds.map(k => docGroup(k, list.filter(d => d.kind === k), words, cut)).join("")
    + (list.length ? "" : `<p class="gs-meta empty">No matches. Try fewer words or another filter.</p>`);
  $$("#docs .lmore").forEach(b => b.addEventListener("click", () => {
    state.kind = b.dataset.kind;
    $$("#f-kind button").forEach(c => { const on = c.dataset.v === state.kind; c.classList.toggle("is-active", on); c.setAttribute("aria-pressed", on); });
    docs();
    $("#library").scrollIntoView();
  }));
}

function library() {
  const kinds = KINDS.filter(([k]) => k === "all" || D.library.some(d => d.kind === k))
    .map(([k, l]) => k === "all" ? [k, l] : [k, l, KIND_C[k], D.library.filter(d => d.kind === k).length]);
  chips($("#f-kind"), kinds, state.kind, v => { state.kind = v; state.allDocs = false; docs(); });
  const q = $("#lib-q");
  q.addEventListener("input", () => { state.q = q.value; docs(); });
  q.addEventListener("keydown", e => { if (e.key === "Escape") { q.value = state.q = ""; docs(); } });
  document.addEventListener("keydown", e => {
    if (e.key === "/" && !e.target.closest("input, textarea") && modal.hidden) { e.preventDefault(); q.focus(); }
  });
  docs();
}

/* this week */
const short_day = s => date(s).toLocaleDateString("en-US", { month: "short", day: "numeric" });
const long_day = s => date(s).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
const signed = v => v == null ? "—" : `${Math.round(v) < 0 ? "−\u2060" : Math.round(v) > 0 ? "+\u2060" : ""}$${Math.round(Math.abs(v)).toLocaleString("en-US")}`;
const contract = t => `${t.side} ${+t.strike} ${t.right === "P" ? "put" : "call"} (${short_day(t.expiry)})`;
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function weekTile(href, n, label, sub) {
  return `<a class="wstat" href="${href}"><div class="dnum">${esc(n)}</div><div class="wlab">${esc(label)}</div><div class="gs-meta">${esc(sub)}</div></a>`;
}

function week() {
  const start = new Date(today);
  start.setDate(start.getDate() - 6);
  const lo = iso(start), hi = iso(today);
  const inside = s => s && s >= lo && s <= hi;
  const done = D.cards.filter(c => inside(c.finished));
  const passed = done.filter(c => c.verdict === "passed" || c.verdict === "promoted").length;
  const failed = done.filter(c => c.verdict === "failed").length;
  const other = done.length - passed - failed;
  const runDay = r => `${r.slice(0, 4)}-${r.slice(4, 6)}-${r.slice(6, 8)}`;
  const trials = D.cards.flatMap(c => c.trials).filter(t => t.run && inside(runDay(t.run))).length;
  const reports = D.library.filter(d => d.kind !== "Paper" && inside(d.date));
  const lit = reports.filter(d => d.kind === "Literature report").length;
  const trades = (D.desk?.trades || []).filter(t => inside(t.date));
  const opened = trades.filter(t => t.action === "open").length;
  const book = D.desk?.book || [];
  const before = book.filter(b => b.date < lo).at(-1)?.total ?? 0;
  const now = book.filter(b => b.date <= hi).at(-1)?.total;
  $("#week-meta").textContent = `${short_day(lo)} – ${short_day(hi)}`;
  const moved = now != null && Math.round(now - before) !== 0;
  if (!done.length && !trials && !reports.length && !trades.length && !moved) {
    const last = D.cards.map(c => c.finished).filter(Boolean).sort().at(-1);
    $("#week-stats").className = "wquiet";
    $("#week-stats").textContent = `A quiet week: no experiments finished, and no new trials, reports or paper trades.${last ? ` The last experiment finished on ${fullDay(last)}.` : ""}`;
    return;
  }
  $("#week-stats").innerHTML = [
    weekTile("#experiments", done.length, done.length === 1 ? "experiment finished" : "experiments finished",
      `${passed} passed · ${failed} failed${other ? ` · ${other} other` : ""}`),
    weekTile("#experiments", trials, trials === 1 ? "trial logged" : "trials logged", "backtest and forecast runs"),
    weekTile("#library", reports.length, reports.length === 1 ? "report published" : "reports published",
      `${lit} literature · ${reports.length - lit} notes`),
    weekTile("#desk", trades.length, trades.length === 1 ? "paper trade" : "paper trades", `${opened} opened · ${trades.length - opened} closed`),
    weekTile("#desk", now == null ? "—" : signed(now - before), "book P&L this week", "realized + open, paper"),
  ].join("");
}

/* live desk */
const SIDE = { short: "Short gamma", long: "Long gamma", flat: "Flat" };
const pts = v => `${v < 0 ? "−\u2060" : "+\u2060"}${Math.abs(v * 100).toFixed(1)}\u00a0pts`;
const pct = v => `${(v * 100).toFixed(1)}%`;

function deskChart(k, W) {
  const S = k.signals, r = k.rules, H = 320, L = 44, R = 12, T = 14, B = 30;
  if (!S.length) return `<p class="gs-meta empty">No signals logged yet.</p>`;
  // always-short books have null bands
  const hi = r.short_band == null ? null : r.short_band * 100, lo = r.long_band == null ? null : r.long_band * 100;
  const vals = S.map(s => s.vrp * 100), top = Math.max(...vals, hi ?? -Infinity, 0) + 2, bot = Math.min(...vals, lo ?? Infinity, 0) - 2;
  const x = i => L + (S.length === 1 ? (W - L - R) / 2 : i * (W - L - R) / (S.length - 1));
  const y = v => T + (top - v) * (H - T - B) / (top - bot);
  const sb = hi == null ? null : y(hi), lb = lo == null ? null : y(lo), zero = y(0);
  const ticks = [[hi, `+${hi}`], [0, "0"], [lo, `${lo}`.replace("-", "−")]].filter(([v]) => v != null);
  const labels = dateIdx(S.length, fitTicks(W - L - R));
  return `<svg class="dchart" viewBox="0 0 ${W} ${H}" role="img" aria-label="VRP over the last ${S.length} signals${sb == null && lb == null ? "" : " with the signal bands"}">
    ${sb == null ? "" : `<rect x="${L}" y="${T}" width="${W - L - R}" height="${sb - T}" class="zone"/>
    <text x="${L + 8}" y="${T + 14}" class="zlab">Short gamma zone</text>`}
    ${lb == null ? "" : `<rect x="${L}" y="${lb}" width="${W - L - R}" height="${H - B - lb}" class="zone"/>
    <text x="${L + 8}" y="${H - B - 8}" class="zlab">Long gamma zone</text>`}
    <line x1="${L}" x2="${W - R}" y1="${zero}" y2="${zero}" class="axis0"/>
    ${sb == null ? "" : `<line x1="${L}" x2="${W - R}" y1="${sb}" y2="${sb}" class="band"/>`}
    ${lb == null ? "" : `<line x1="${L}" x2="${W - R}" y1="${lb}" y2="${lb}" class="band"/>`}
    ${ticks.map(([v, t]) => `<text x="${L - 8}" y="${y(v) + 4}" class="tick" text-anchor="end">${t}</text>`).join("")}
    ${labels.map(i => `<text x="${x(i)}" y="${H - 9}" class="tick" text-anchor="${i === 0 ? "start" : i === S.length - 1 ? "end" : "middle"}">${short_day(S[i].date)}</text>`).join("")}
    <polyline points="${S.map((s, i) => `${x(i)},${y(s.vrp * 100)}`).join(" ")}" class="vline"/>
    ${S.map((s, i) => `<circle cx="${x(i)}" cy="${y(s.vrp * 100)}" r="4.5" class="pt${s.signal === "flat" ? " flat" : ""}"/>
      <circle cx="${x(i)}" cy="${y(s.vrp * 100)}" r="13" class="hit" data-s="${i}" tabindex="0"/>`).join("")}
  </svg>`;
}

function gauge(p) {
  const hi = p.take ?? -p.stop, lo = p.stop, at = Math.min(Math.max(p.pnl ?? 0, lo), hi);
  const pos = v => ((v - lo) / (hi - lo)) * 100, z = pos(0), m = pos(at);
  const cls = (p.pnl ?? 0) >= 0 ? "r-pass" : "r-fail";
  return `<div class="gauge" aria-label="P&L ${signed(p.pnl)} between stop ${signed(p.stop)} and ${p.take == null ? "no profit take" : `take ${signed(p.take)}`}">
    <div class="gtrack"><span class="gfill ${cls}" style="left:${Math.min(z, m)}%;width:${Math.abs(m - z)}%"></span>
      <span class="gzero" style="left:${z}%"></span><span class="gmark" style="left:${m}%"></span></div>
    <div class="gends"><span>Stop ${signed(p.stop)}</span><span class="gnow ${cls}"><span class="ri">${(p.pnl ?? 0) >= 0 ? "▲" : "▼"}</span> ${signed(p.pnl)}</span>
      <span>${p.take == null ? "No profit take" : `Take ${signed(p.take)}`}</span></div>
  </div>`;
}

function positionHtml(k) {
  const p = k.position;
  const trades = k.trades.map(t => `<tr><td>${short_day(t.date)}</td><td>${t.action === "open" ? "Open" : "Close"}</td>
    <td>${esc(cap(contract(t)))}</td><td class="num">$${t.price}</td><td class="num${t.action === "close" ? "" : " nil"}">${t.action === "close" ? signed(t.pnl) : "—"}</td></tr>`).join("");
  const table = k.trades.length ? `<div class="tscroll"><table class="trials dtrades"><thead><tr><th>Date</th><th>Action</th><th>Contract</th><th class="num">Price</th>
    <th class="num">P&amp;L</th></tr></thead><tbody>${trades}</tbody></table></div>` : `<p class="gs-meta">No trades yet.</p>`;
  const marked = p?.mark_ts ? new Date(p.mark_ts).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/New_York" }) + " ET" : "—";
  const head = p ? `<h3 class="colh">Open position</h3>
    <div class="pos-name">${esc(SIDE[p.side].split(" ")[0])} ${+p.strike} ${p.right === "P" ? "put" : "call"} · ${short_day(p.expiry)}</div>
    <dl class="drows"><dt>Entry</dt><dd>$${p.entry_price} on ${short_day(p.entry_date)}</dd><dt>Size</dt><dd>${dots(plural(p.qty, "contract"), `hedge ${p.hedge_shares > 0 ? "+" : "−"}${Math.abs(p.hedge_shares)} SPY`)}</dd>
      <dt>P&amp;L</dt><dd>${dots(`option ${signed(p.option_pnl)}`, `hedge ${signed(p.hedge_pnl)}`, `<b>total ${signed(p.pnl)}</b>`)}</dd><dt>Marked</dt><dd>${marked}</dd></dl>
    ${gauge(p)}`
    : `<h3 class="colh">Open position</h3><div class="pos-name">Flat: no open position</div>`;
  return `${head}<h3 class="colh sub">Trades</h3>${table}<p class="gs-meta realized">Realized P&amp;L ${signed(k.realized)}</p>`;
}

/* chart helpers: round ticks, spread date labels */
function scale(vals, n = 4) {
  const lo0 = Math.min(...vals, 0), hi0 = Math.max(...vals, 0), raw = (hi0 - lo0) / n || 1;
  const mag = 10 ** Math.floor(Math.log10(raw)), f = raw / mag;
  const step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * mag;
  const lo = Math.floor(lo0 / step) * step, hi = Math.ceil(hi0 / step) * step, ticks = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Math.round(v * 1e6) / 1e6);
  return { lo, hi, ticks };
}

const fitTicks = w => Math.max(2, Math.min(5, Math.floor(w / 72)));

function dateIdx(n, k = 5) {
  if (n <= 1) return [0];
  return [...new Set(Array.from({ length: Math.min(k, n) }, (_, i) => Math.round(i * (n - 1) / (Math.min(k, n) - 1))))];
}

const anchor = (i, n) => i === 0 ? "start" : i === n - 1 ? "end" : "middle";

function grid(ticks, y, L, W, R, fmt) {
  return ticks.map(v => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="${v === 0 ? "axis0" : "gridl"}"/>
    <text x="${L - 10}" y="${y(v) + 4}" class="tick" text-anchor="end">${fmt(v)}</text>`).join("");
}

function bookChart(B, W) {
  const narrow = W < 520, H = 260, L = narrow ? 58 : 64, R = narrow ? 14 : 78, T = narrow ? 38 : 18, Bm = 34;
  if (!B.length) return `<p class="gs-meta empty">No book history yet.</p>`;
  const vals = B.map(b => b.total ?? 0), sc = scale(vals);
  const x = i => L + (B.length === 1 ? (W - L - R) / 2 : i * (W - L - R) / (B.length - 1));
  const y = v => T + (sc.hi - v) * (H - T - Bm) / (sc.hi - sc.lo);
  const line = B.map((b, i) => `${x(i)},${y(b.total ?? 0)}`).join(" ");
  const area = `M${x(0)},${y(0)} L${line.replaceAll(" ", " L")} L${x(B.length - 1)},${y(0)} Z`;
  const lastV = vals.at(-1), lx = x(B.length - 1), ly = y(lastV), tw = signed(lastV).length * 7.6 + 14;
  // narrow charts: the tag sits above the plot
  const tag = narrow ? [lx - tw + 5, 14] : [lx + 10, ly];
  return `<svg class="dchart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Book P&L over ${B.length} days, now ${signed(lastV)}">
    <defs><linearGradient id="bfill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" class="gstop"/><stop offset="1" class="gstop end"/></linearGradient></defs>
    ${grid(sc.ticks, y, L, W, R, signed)}
    ${dateIdx(B.length, fitTicks(W - L - R)).map(i => `<text x="${x(i)}" y="${H - 10}" class="tick" text-anchor="${anchor(i, B.length)}">${short_day(B[i].date)}</text>`).join("")}
    <path d="${area}" class="barea"/>
    <polyline points="${line}" class="vline"/>
    <circle cx="${lx}" cy="${ly}" r="4.5" class="pt"/>
    <g class="endtag" transform="translate(${tag[0]},${tag[1]})"><rect x="0" y="-11" width="${tw}" height="22" rx="3"/><text x="7" y="4">${signed(lastV)}</text></g>
    ${B.map((b, i) => `<circle cx="${x(i)}" cy="${y(b.total ?? 0)}" r="12" class="hit" data-b="${i}" tabindex="0"/>`).join("")}
  </svg>`;
}

function hoverTip(box, tip, render) {
  const show = el => {
    const [head, body] = render(el), title = document.createElement("div"), meta = document.createElement("div");
    title.className = "t";
    title.textContent = head;
    meta.className = "m";
    meta.textContent = body;
    tip.replaceChildren(title, meta);
    tip.hidden = false;
    const c = box.getBoundingClientRect(), b = el.getBoundingClientRect();
    tip.style.left = `${Math.min(Math.max(b.left - c.left - 40, 8), c.width - tip.offsetWidth - 8)}px`;
    tip.style.top = `${b.top - c.top - tip.offsetHeight - 6}px`;
  };
  box.addEventListener("pointerover", e => { const h = e.target.closest(".hit"); h ? show(h) : (tip.hidden = true); });
  box.addEventListener("pointerleave", () => { tip.hidden = true; });
  box.addEventListener("focusin", e => { const h = e.target.closest(".hit"); if (h) show(h); });
  box.addEventListener("focusout", () => { tip.hidden = true; });
}

const clean = s => String(s ?? "").replace(/\s*\(paper\.toml\)/, "");
const liveBook = () => clean(D.shadow?.books?.find(b => b.traded)?.name);

// weekdays since the snapshot; 2+ means the runner missed days
function age(ts) {
  if (!ts) return 0;
  const d = new Date(ts); d.setHours(0, 0, 0, 0);
  let n = 0;
  for (; d < today; d.setDate(d.getDate() + 1)) n += d.getDay() % 6 ? 1 : 0;
  return n;
}
const staleHtml = ts => age(ts) >= 2 ? ` <span class="stale">${age(ts)} trading days old</span>` : "";

function deskRule(r) {
  const tail = `Options near ${r.target_dte} DTE, closed at ${r.exit_dte} DTE; stop at ${r.short_stop_mult}× the credit, profit take at ${r.short_profit_frac * 100}% on shorts.`;
  if (r.short_band == null) {
    const strike = r.put_delta ? `a ${Math.round(r.put_delta * 100)}-delta put` : "an at-the-money put";
    const size = r.stress_budget ? `sized to a ${Math.round(r.stress_budget * 100)}% stress budget` : plural(r.quantity, "contract");
    return `Always short gamma: ${strike} ${size}, hedge band ${plural(r.min_shares, "share")}. ${tail}`;
  }
  const long = r.long_band == null ? "never long gamma" : `long gamma when more than ${-r.long_band * 100} pts below`;
  return `Short gamma when implied vol is more than ${r.short_band * 100} pts above the ${r.forecaster.toUpperCase()} forecast, ${long}, otherwise flat. ${tail}`;
}

function desk() {
  const k = D.desk;
  if (!k) return;
  $("#desk").hidden = false;
  const last = k.signals.at(-1), p = k.position, r = k.rules, book = k.book || [];
  const total = book.at(-1)?.total ?? k.realized;
  const when = k.asof ? new Date(k.asof).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/New_York" }) + " ET" : "—";
  $("#desk-meta").innerHTML = dots("Paper account", esc(liveBook()), `updated ${esc(when)}`) + staleHtml(k.asof);
  const tiles = [
    [last ? SIDE[last.signal] : "—", ...(last ? [long_day(last.date), `VRP ${pts(last.vrp)}`] : ["no signal yet"])],
    [last ? `${pct(last.iv)} vs ${pct(last.rv_forecast)}` : "—", "implied vol vs RV forecast"],
    [p ? `${SIDE[p.side].split(" ")[0]} ${+p.strike} ${p.right === "P" ? "put" : "call"}` : "Flat", ...(p ? [`${short_day(p.expiry)} expiry`, `${p.dte} DTE`] : ["no open position"])],
    [signed(total), "book P&L", `realized ${signed(k.realized)}`, `open ${signed(p ? p.pnl : 0)}`],
  ];
  $("#desk-stats").innerHTML = tiles.map(statHtml).join("");
  $("#book-note").textContent = book.length ? `Realized plus open P&L, option and hedge, since ${short_day(book[0].date)}. Days without a position count realized only.` : "";
  const draw = () => {
    $("#book-chart").innerHTML = bookChart(book, Math.max(300, Math.round($("#book-chart").clientWidth || 900)));
    $("#desk-chart").innerHTML = deskChart(k, Math.max(300, Math.round($("#desk-chart").clientWidth || 560)));
  };
  draw();
  let frame = 0;
  addEventListener("resize", () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(draw); });
  $("#desk-rule-box").open = !PHONE;
  $("#desk-rule").textContent = deskRule(r);
  $("#desk-pos").innerHTML = positionHtml(k);
  $$("#desk .tscroll").forEach(hint);
  $("#to-strategies").hidden = !D.shadow?.books?.length;
  hoverTip($(".desk-chart"), $("#d-tip"), el => {
    const s = k.signals[Number(el.dataset.s)];
    return [`${long_day(s.date)} · ${SIDE[s.signal]}`, `VRP ${pts(s.vrp)} · IV ${pct(s.iv)} vs forecast ${pct(s.rv_forecast)} · ${s.dte} DTE`];
  });
  hoverTip($(".desk-book"), $("#b-tip"), el => {
    const b = book[Number(el.dataset.b)];
    return [`${long_day(b.date)} · ${signed(b.total)}`, `realized ${signed(b.realized)} · open ${signed(b.open)}`];
  });
}

/* status strip under the hero */
function strip() {
  const k = D.desk, last = k?.signals?.at(-1);
  if (!k) return;
  $("#strip").hidden = false;
  $("#strip-book").textContent = liveBook() || "VRP band";
  $("#strip-signal").textContent = last ? `${SIDE[last.signal]} · VRP ${pts(last.vrp)}` : "No signal yet";
  $("#strip-meta").innerHTML = last ? `as of ${esc(long_day(last.date))}${staleHtml(k.asof)}` : "";
  $("#strip-link").hidden = !D.shadow?.books?.length;
}

/* live and shadow strategies */
const SHADES = ["#2a9d8f", "#7a5195", "#d99a2b", "#c8553d", "#a3a9b3", "#4d5a6b"];
const per = v => v == null ? "—" : `${Math.round(v * 100)}%`;
const posText = p => p ? `${p.side === "short" ? "Short" : "Long"} ${+p.strike} ${p.right === "P" ? "put" : "call"}${p.qty > 1 ? ` ×${p.qty}` : ""}` : "Flat";

function books() {
  const S = D.shadow, live = D.desk;
  let i = 0;
  const shadow = S.books.map((b, j) => ({ ...b, name: clean(b.name), key: `b${j}`,
    color: b.placeholder || b.error ? null : b.traded ? "#295caa" : SHADES[i++ % SHADES.length] }));
  const paper = live ? [{ name: "Paper account", key: "paper", live: true, color: "#0f2547", book: live.book || [],
    position: live.position, trades: live.trades, realized: live.realized, summary: S.paper }] : [];
  return [...paper, ...shadow];
}

function linesChart(series, W) {
  const H = 300, L = 64, R = 16, T = 18, Bm = 34;
  const dates = [...new Set(series.flatMap(s => s.book.map(b => b.date)))].sort();
  if (!dates.length) return `<p class="gs-meta empty">No book history yet.</p>`;
  const sc = scale(series.flatMap(s => s.book.map(b => b.total ?? 0)), 5);
  const at = Object.fromEntries(dates.map((d, i) => [d, i]));
  const x = i => L + (dates.length === 1 ? (W - L - R) / 2 : i * (W - L - R) / (dates.length - 1));
  const y = v => T + (sc.hi - v) * (H - T - Bm) / (sc.hi - sc.lo);
  const step = dates.length > 1 ? (W - L - R) / (dates.length - 1) : W - L - R;
  const lines = [...series].reverse().map(s => `<polyline points="${s.book.map(b => `${x(at[b.date])},${y(b.total ?? 0)}`).join(" ")}"
    class="sline${s.live ? " live" : s.traded ? " main" : ""}" data-k="${s.key}" style="--c:${s.color}"/>`).join("");
  return `<svg class="dchart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Book P&L of the paper account and ${series.length - 1} shadow books over ${dates.length} days">
    ${grid(sc.ticks, y, L, W, R, signed)}
    ${dateIdx(dates.length, fitTicks(W - L - R)).map(i => `<text x="${x(i)}" y="${H - 10}" class="tick" text-anchor="${anchor(i, dates.length)}">${short_day(dates[i])}</text>`).join("")}
    ${lines}
    ${dates.map((d, i) => `<rect x="${x(i) - step / 2}" y="${T}" width="${step}" height="${H - T - Bm}" class="hit" data-d="${d}" tabindex="0"/>`).join("")}
  </svg>`;
}

function compareHtml(b) {
  const s = b.summary || {}, e = b.expect, n = s.days || 0, yr = n ? 252 / n : null;
  const closed = b.trades?.filter(t => t.action === "close") || [];
  const rows = [
    ["Trades a year", yr && s.trades != null ? fixed(s.trades * yr, 1) : "—", e ? fixed(e.trades_year, 1) : "—"],
    ["P&L a trade", closed.length ? signed(b.realized / closed.length) : "—", e ? signed(e.pnl_trade) : "—"],
    ["Win rate", per(s.win_rate), e ? per(e.win_rate) : "—"],
    ["P&L a year", yr && s.pnl != null ? signed(s.pnl * yr) : "—", e ? signed(e.pnl_year) : "—"],
    ["Max drawdown", money(s.max_dd), e ? money(e.max_dd) : "—"],
  ];
  return `<h3 class="colh">Live vs backtest</h3>
    <div class="tscroll"><table class="trials scomp"><thead><tr><th></th><th class="num">Live, annualised</th><th class="num">Backtest, 1x</th></tr></thead>
    <tbody>${rows.map(([k, l, r]) => `<tr><td>${k}</td><td class="num">${l}</td><td class="num">${r}</td></tr>`).join("")}</tbody></table></div>
    <p class="gs-meta">${e ? `Backtest ${e.start.slice(0, 4)}–${e.end.slice(0, 4)} at 1x spreads, aggregates only.` : "No backtest on record."} Live figures use ${plural(n, "day")}, so they are noisy.</p>`;
}

function rulesText(r) {
  const side = r.long_band == null ? (r.short_band == null ? "always short" : `short above +${fixed(r.short_band * 100, 0)} pts, never long`)
    : `short above +${fixed(r.short_band * 100, 0)} pts, long below ${fixed(r.long_band * 100, 0)} pts`;
  const strike = r.put_delta ? `${Math.round(r.put_delta * 100)}-delta puts` : "at-the-money options";
  const size = r.stress_budget ? `sized to a ${Math.round(r.stress_budget * 100)}% stress budget` : plural(r.quantity, "contract");
  return `${side} · ${strike} · ${size} · hedge band ${plural(r.min_shares, "share")} · exit at ${r.exit_dte} DTE`;
}

function fillsHtml(b) {
  const live = D.desk?.trades || [];
  const rows = live.map(t => [t, b.trades.find(s => s.date === t.date && s.action === t.action && s.strike === t.strike && s.right === t.right)])
    .filter(([, s]) => s);
  if (!rows.length) return "";
  return `<h3 class="colh sub">Paper fills vs shadow quotes</h3>
    <div class="tscroll"><table class="trials sfills"><thead><tr><th>Date</th><th>Trade</th><th class="num">Paper</th><th class="num">Shadow</th><th class="num">Gap</th></tr></thead>
    <tbody>${rows.map(([t, s]) => `<tr><td>${short_day(t.date)}</td><td>${t.action === "open" ? "Open" : "Close"} ${t.side} ${+t.strike}${t.right}</td>
      <td class="num">$${t.price}</td><td class="num">$${s.price}</td><td class="num">${t.price >= s.price ? "+" : ""}${fixed(t.price - s.price)}</td></tr>`).join("")}</tbody></table></div>
    <p class="gs-meta">Gap is the paper fill minus the shadow quote. The shadow book fills at the morning snapshot's quote; the paper account fills later, at IBKR's price.</p>`;
}

function bookBody(b) {
  if (b.live) return `<div class="sgrid"><div class="pane">${positionHtml(b)}</div><div class="pane"><h3 class="colh">Paper account</h3>
    <p class="gs-meta">Real IBKR paper fills, before commissions, trading ${esc(liveBook() || "the current rules")}. The full view is on the live desk.</p>
    <a class="back" href="#desk">Open the live desk <span aria-hidden="true">→</span></a></div></div>`;
  if (b.error) return `<p class="gs-meta">This book failed to run: ${esc(b.error)}</p>`;
  const s = b.summary;
  const gaps = [`${plural(s.days, "day")}`, `${plural(s.hedges, "hedge order")}`, `fees ${money(s.fees)}`,
    s.skipped && `${s.skipped} skipped`, s.no_delta && `${s.no_delta} hedges missed (no delta)`, s.no_mark && `${s.no_mark} unmarked`].filter(Boolean);
  return `<div class="sgrid"><div class="pane">${positionHtml(b)}${b.traded ? fillsHtml(b) : ""}</div>
    <div class="pane">${compareHtml(b)}<h3 class="colh sub">Rules</h3><p class="gs-meta">${esc(cap(rulesText(b.rules)))}</p>
    <p class="gs-meta">${esc(gaps.join(" · "))}</p></div></div>`;
}

function bookRow(b) {
  const s = b.summary || {}, idle = b.placeholder || b.error;
  const sub = (b.live ? `IBKR paper fills · ${liveBook() || "current rules"}` : b.placeholder ? b.placeholder : b.error ? "Failed to run"
    : b.card ? `from experiment ${b.card.slice(11)}` : "current rules") + (b.traded ? " · traded live" : "");
  const cells = idle ? `<span class="snum" data-l="Days">—</span><span class="snum" data-l="Trades">—</span><span class="snum" data-l="P&L">—</span><span class="snum" data-l="Max DD">—</span><span class="snow">${b.placeholder ? "Not running" : "—"}</span>`
    : `<span class="snum" data-l="Days">${s.days ?? "—"}</span><span class="snum" data-l="Trades">${s.trades ?? 0}</span>
      <span class="snum spnl" data-l="P&L">${signed(s.pnl)}</span><span class="snum" data-l="Max DD">${money(s.max_dd)}</span><span class="snow">${esc(posText(b.position))}</span>`;
  const name = `<span class="sname"><i style="--c:${b.color || "var(--gs-line-hover)"}"></i><span class="smain"><span class="stitle">${esc(b.name)}</span><span class="ssub">${esc(sub)}</span></span></span>`;
  if (b.placeholder) return `<article class="srow idle"><div class="shead">${name}${cells}<span></span></div></article>`;
  return `<article class="srow" data-book="${b.key}"><button class="shead" type="button" aria-expanded="false">${name}${cells}<span class="chev" aria-hidden="true">›</span></button>
    <div class="sbody" hidden></div></article>`;
}

let sDrawn = false;
function strategies() {
  const S = D.shadow, all = books(), byKey = Object.fromEntries(all.map(b => [b.key, b]));
  const run = all.filter(b => !b.live && !b.placeholder && !b.error), drawn = all.filter(b => b.color && b.book?.length);
  const days = S.snapshots.length, when = S.asof ? new Date(S.asof).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/New_York" }) + " ET" : "—";
  const draw = () => {
    $("#sh-chart").innerHTML = linesChart(drawn, Math.max(300, Math.round($("#sh-chart").clientWidth || 900)));
  };
  if (!sDrawn) {
    sDrawn = true;
    $("#sh-tag").textContent = `${plural(run.length, "book")} · since ${short_day(S.start)}`;
    $("#sh-meta").innerHTML = dots("Shadow books trade on the morning snapshot", "no orders sent", `updated ${esc(when)}`);
    const held = run.filter(b => b.position).length;
    $("#sh-stats").innerHTML = [
      [String(run.length), "shadow books running", all.some(b => b.placeholder) && "1 waiting"],
      [String(days), `snapshot days since ${short_day(S.start)}`],
      [signed(S.paper?.pnl), "paper account P&L"],
      [String(held), "books holding a position"],
    ].map(statHtml).join("");
    $("#sh-note").textContent = days < S.min_days ? `Too early to compare P&L · ${days} of ${S.min_days} trading days.`
      : `Realized plus open P&L since ${short_day(S.start)}.`;
    $("#sh-key").innerHTML = drawn.map(b => `<span class="${b.live || b.traded ? "live" : ""}" data-k="${b.key}"><i style="--c:${b.color}"></i>${esc(b.name)}</span>`).join("");
    const focus = k => {
      const svg = $("#sh-chart svg");
      svg?.classList.toggle("hl", !!k);
      $$("#sh-chart .sline").forEach(l => l.classList.toggle("on", l.dataset.k === k));
    };
    $("#sh-key").addEventListener("pointerover", e => focus(e.target.closest("[data-k]")?.dataset.k));
    $("#sh-key").addEventListener("pointerleave", () => focus(null));
    $("#sh-books").innerHTML = all.map(bookRow).join("");
    $("#sh-foot").textContent = `Shadow books replay each idea's exact rules on the live snapshot, filled at the quoted bid or ask and net of modelled commissions. The paper account is IBKR paper fills before commissions, and its Days column counts every runner day; shadow books count snapshot days. Backtest columns are 1x-spread averages from the cards, aggregates only.`;
    $("#sh-books").addEventListener("click", e => {
      const h = e.target.closest(".shead");
      if (!h || h.tagName !== "BUTTON") return;
      const el = h.closest(".srow"), body = $(".sbody", el), open = body.hidden;
      if (open && !body.dataset.ready) { body.innerHTML = bookBody(byKey[el.dataset.book]); body.dataset.ready = "1"; $$(".tscroll", body).forEach(hint); }
      body.hidden = !open;
      el.classList.toggle("open", open);
      h.setAttribute("aria-expanded", open);
    });
    hoverTip($("#strategies .desk-book"), $("#s-tip"), el => {
      const d = el.dataset.d, at = b => b.book.find(p => p.date === d)?.total;
      return [long_day(d), drawn.filter(b => at(b) != null).map(b => `${b.name} ${signed(at(b))}`).join(" · ")];
    });
    let frame = 0;
    addEventListener("resize", () => { if (!$("#strategies").hidden) { cancelAnimationFrame(frame); frame = requestAnimationFrame(draw); } });
  }
  draw();
}

function route() {
  const h = location.hash, sub = h === "#strategies" && !!D.shadow;
  document.body.classList.toggle("sub", sub);
  if (sub) $("#nav").classList.remove("is-over-hero");
  $("#strategies").hidden = !sub;
  if (sub) { strategies(); return scrollTo(0, 0); }
  if (h.startsWith("#card-")) return openCard(h.slice(6));
  if (h.length > 1) document.getElementById(h.slice(1))?.scrollIntoView();
}

chrome();
team();
week();
desk();
strip();
experiments();
roadmap();
library();
addEventListener("hashchange", route);
route();
