/* COA Part III count page, version 1.0 (3 Nov 2026).
   Ported from the batch 1 counting page. Counting, keys and review work the same.
   Saving: each count is sent to the Google Sheet "COA count records" through a small Apps Script (apps_script/Code.gs).
   A copy waits in this browser until the Sheet confirms it, so a dropped connection loses nothing. */
const PAGE_VERSION = "1.1";
const P = new URLSearchParams(location.search);
const KEY = P.get("k") || "";
const BATCH = (P.get("b") || "test").replace(/[^\w-]/g, "");
const ENDPOINT = window.COA_ENDPOINT || "";
const QKEY = "coa-count-queue-" + BATCH + "-" + KEY.slice(0, 8);
const STATUSES = [
  { k: "fully", label: "Fully implemented", c: "--st-f", key: "F", alt: "1" },
  { k: "partially", label: "Partially implemented", c: "--st-p", key: "P", alt: "2" },
  { k: "not", label: "Not implemented", c: "--st-n", key: "N", alt: "3" },
  { k: "ongoing", label: "On-going", c: "--st-o", key: "O", alt: "4" },
  { k: "other", label: "Other or unclear", c: "--st-x", key: "X", alt: "5" }
];
const LABEL = Object.fromEntries(STATUSES.map(s => [s.k, s.label]));
const $ = id => document.getElementById(id);
let REPORTS = [], REVIEW = {}, RIDS = [];
const saved = {}, reviewSaved = {};
let cur = 0, rcur = 0, mode = "count", dirty = false, pageToken = 0, coder = "";
const undoStack = [];

/* ---------- storage: queue in this browser, Sheet as the record ---------- */
function readQ() { try { return JSON.parse(localStorage.getItem(QKEY) || "[]"); } catch (e) { return []; } }
function writeQ(q) { try { localStorage.setItem(QKEY, JSON.stringify(q)); } catch (e) {} }
function pendingIds() { return new Set(readQ().filter(x => x.action === "count").map(x => x.report_id)); }
async function send(doc) {
  const r = await fetch(ENDPOINT, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(Object.assign({ key: KEY }, doc)) });
  const j = await r.json(); if (!j.ok) throw new Error(j.error || "refused"); return j;
}
let flushing = false;
async function flush() {
  if (flushing || !ENDPOINT || !KEY) return; flushing = true;
  try {
    let q = readQ();
    while (q.length) {
      const doc = q[0];
      try { await send(doc); } catch (e) { break; }
      q = readQ(); q.shift(); writeQ(q);
      if (doc.action === "count") saved[doc.report_id] = doc; else reviewSaved[doc.report_id] = doc;
    }
  } finally { flushing = false; renderAnyPicker(); }
}
setInterval(flush, 20000); addEventListener("online", flush);

/* ---------- loading ---------- */
async function boot() {
  $("foot").textContent = `Page ${PAGE_VERSION} · batch ${BATCH} · source: github.com/gregor-posadas/coa-count`;
  if (!KEY) banner("This link has no counter key. Use the personal link you were sent. You can look at the pages, but nothing will be saved.");
  if (!ENDPOINT) banner("Saving is not set up yet (no Sheet address). Nothing will be saved.");
  try {
    const b = await fetch(`batches/${BATCH}.json`, { cache: "no-store" }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
    REPORTS = b.reports;
    if (b.shuffle && KEY) REPORTS = REPORTS.slice().sort((x, y) => fnv(KEY + x.id) - fnv(KEY + y.id));
    $("title").textContent = b.title || `Part III count, batch ${BATCH}`; document.title = $("title").textContent;
  } catch (e) { banner(`Batch "${BATCH}" was not found.`); return; }
  buildTally(); buildFix(); go(0);
  if (ENDPOINT && KEY) {
    try {
      const j = await fetch(`${ENDPOINT}?action=list&key=${encodeURIComponent(KEY)}&batch=${encodeURIComponent(BATCH)}`).then(r => r.json());
      if (!j.ok) { banner(j.error === "bad_key" ? "This counter key is not valid. Ask Gregor for your link." : "The Sheet refused the request: " + j.error); return; }
      coder = j.coder; Object.assign(saved, j.counts); Object.assign(reviewSaved, j.reviews); REVIEW = j.review_data || {};
      RIDS = REPORTS.map((r, i) => [r, i]).filter(([r]) => REVIEW[r.id]);
      $("modeReview").hidden = !RIDS.length;
      if (!dirty) fill(REPORTS[cur]); renderPicker();
    } catch (e) { $("progress").textContent = "Could not reach the Sheet. Counts will be kept here and sent later."; }
    flush();
  }
}
function fnv(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h; }
function banner(msg) { const b = $("banner"); b.hidden = false; b.textContent = msg; }

/* ---------- count mode ---------- */
function buildTally() {
  const t = $("tally");
  STATUSES.forEach(s => {
    const row = document.createElement("div"); row.className = "row";
    row.innerHTML = `<span class="sw" style="background:var(${s.c})"></span><label for="n_${s.k}">${s.label} <kbd>${s.key}</kbd></label>
      <button type="button" aria-label="Minus one ${s.label}" data-k="${s.k}" data-d="-1">−</button>
      <input id="n_${s.k}" inputmode="numeric" value="0" aria-label="${s.label} count">
      <button type="button" aria-label="Plus one ${s.label}" data-k="${s.k}" data-d="1">+</button>`;
    t.appendChild(row);
  });
  t.addEventListener("click", e => { const b = e.target.closest("button[data-k]"); if (b) bump(b.dataset.k, parseInt(b.dataset.d, 10)); });
  t.addEventListener("input", changed);
  ["noTable", "incomplete", "notes", "initials"].forEach(id => $(id).addEventListener("input", changed));
}
function counts() { const o = {}; STATUSES.forEach(s => o[s.k] = Math.max(0, parseInt($("n_" + s.k).value, 10) || 0)); return o; }
function changed() { dirty = true; $("total").textContent = Object.values(counts()).reduce((a, b) => a + b, 0); setStatus("Not saved yet", ""); }
function setStatus(msg, cls) { const s = $("status"); s.textContent = msg; s.className = "status " + (cls || ""); }
function renderAnyPicker() { mode === "review" ? renderReviewPicker() : renderPicker(); }
function renderPicker() {
  const p = $("picker"); p.innerHTML = ""; const pend = pendingIds();
  REPORTS.forEach((r, i) => {
    const b = document.createElement("button"); b.type = "button";
    b.className = "chip" + (saved[r.id] ? " done" : "") + (pend.has(r.id) ? " pending" : "") + (i === cur ? " current" : "");
    b.textContent = String(i + 1).padStart(2, "0"); b.title = r.district + " " + r.year + (saved[r.id] ? " (saved)" : pend.has(r.id) ? " (waiting to send)" : "");
    b.setAttribute("aria-label", `Report ${i + 1}, ${r.district} ${r.year}${saved[r.id] ? ", saved" : pend.has(r.id) ? ", waiting to send" : ""}`);
    b.addEventListener("click", () => go(i)); p.appendChild(b);
  });
  const n = REPORTS.filter(r => saved[r.id]).length;
  $("progress").textContent = `${n} of ${REPORTS.length} saved to the Sheet` + (pend.size ? ` · ${pend.size} waiting to send` : "") + (coder ? ` · counter ${coder}` : "");
}
function fill(r) {
  const q = readQ().filter(x => x.action === "count" && x.report_id === r.id).pop();
  const d = q || saved[r.id] || {};
  STATUSES.forEach(s => $("n_" + s.k).value = d[s.k] ?? 0);
  $("noTable").checked = !!d.no_table; $("incomplete").checked = !!d.incomplete; $("notes").value = d.notes || "";
  if (d.initials) $("initials").value = d.initials;
  $("total").textContent = Object.values(counts()).reduce((a, b) => a + b, 0);
  dirty = false;
  if (q) setStatus("Kept on this computer; will be sent to the Sheet", "bad");
  else setStatus(d.received_utc ? "Saved to the Sheet " + new Date(d.received_utc).toLocaleString() : "", d.received_utc ? "ok" : "");
}
function go(i) {
  cur = i; const r = REPORTS[i]; undoStack.length = 0;
  $("who").textContent = `${r.district} Water District, ${r.year}`;
  $("sub").textContent = `Report ${i + 1} of ${REPORTS.length} · ${r.id} · ${r.imgs.length} page${r.imgs.length === 1 ? "" : "s"}`;
  showPages(r); fill(r); renderPicker(); scrollTo(0, 0);
}
function showPages(r) {
  const tok = ++pageToken; const pg = $("pages"); pg.innerHTML = "";
  r.imgs.forEach((f, j) => {
    if (tok !== pageToken) return;
    const fig = document.createElement("figure"); fig.id = "img-" + f;
    fig.innerHTML = `<img src="batches/${BATCH}/img/${r.id}/${f}" alt="Page ${j + 1} of ${r.id}" loading="${j < 3 ? "eager" : "lazy"}"><figcaption>image ${j + 1} of ${r.imgs.length} · ${f}</figcaption>`;
    pg.appendChild(fig);
  });
}
async function save() {
  const r = REPORTS[cur]; const c = counts();
  if (!$("initials").value.trim()) { setStatus("Add your initials before saving.", "bad"); $("initials").focus(); return; }
  if (!KEY || !ENDPOINT) { setStatus("This link cannot save. Use your personal link.", "bad"); return; }
  const doc = Object.assign({ action: "count", batch: BATCH, report_id: r.id, district: r.district, year: r.year }, c, {
    total: Object.values(c).reduce((a, b) => a + b, 0), no_table: $("noTable").checked, incomplete: $("incomplete").checked,
    notes: $("notes").value.trim(), initials: $("initials").value.trim(), client_saved_utc: new Date().toISOString(), page_version: PAGE_VERSION });
  const q = readQ(); q.push(doc); writeQ(q); dirty = false;
  $("save").disabled = true; setStatus("Sending to the Sheet…", "");
  await flush();
  $("save").disabled = false;
  if (pendingIds().has(r.id)) setStatus("Kept on this computer; the Sheet could not be reached. It will be sent automatically.", "bad");
  else setStatus("Saved to the Sheet", "ok");
  renderPicker();
}
function bump(k, d, fromUndo) {
  const inp = $("n_" + k); const before = parseInt(inp.value, 10) || 0; const after = Math.max(0, before + d);
  if (after === before) return;
  inp.value = after; if (!fromUndo) undoStack.push([k, d]);
  const row = inp.closest(".row"); row.classList.remove("flash"); void row.offsetWidth; row.classList.add("flash");
  changed();
}
function undo() { const last = undoStack.pop(); if (last) bump(last[0], -last[1], true); else setStatus("Nothing to undo", ""); }

function other(R) { return R.other || R.claude; }
/* ---------- review mode (data comes only from the Sheet, only for this counter) ---------- */
function setRStatus(msg, cls) { const s = $("rstatus"); s.textContent = msg; s.className = "status " + (cls || ""); }
function buildFix() { $("fix").innerHTML = STATUSES.map(s => `<label for="f_${s.k}">${s.label.replace(" implemented", "")}<input id="f_${s.k}" inputmode="numeric"></label>`).join(""); }
function renderReviewPicker() {
  const p = $("picker"); p.innerHTML = "";
  RIDS.forEach(([r, i], j) => {
    const b = document.createElement("button"); b.type = "button";
    b.className = "chip" + (reviewSaved[r.id] ? " done" : "") + (j === rcur ? " current" : "");
    b.textContent = String(i + 1).padStart(2, "0"); b.title = r.district + " " + r.year;
    b.setAttribute("aria-label", `Disagreement ${j + 1}, report ${i + 1}, ${r.district} ${r.year}${reviewSaved[r.id] ? ", reviewed" : ""}`);
    b.addEventListener("click", () => goReview(j)); p.appendChild(b);
  });
  $("progress").textContent = `${RIDS.filter(([r]) => reviewSaved[r.id]).length} of ${RIDS.length} disagreements reviewed`;
}
function renderRows() {
  const [r] = RIDS[rcur]; const R = REVIEW[r.id];
  const O = other(R); const diff = new Set(STATUSES.map(s => s.k).filter(k => R.hand[k] !== O[k]));
  const all = $("rAll").checked; const ol = $("crows"); ol.innerHTML = "";
  (R.rows || []).forEach((x, n) => {
    if (!all && !diff.has(x.s)) return;
    const li = document.createElement("li"); const imgN = r.imgs.indexOf(x.p) + 1;
    li.innerHTML = `<span class="num">${n + 1}</span><span><span class="st"></span> <span class="w"></span><button type="button" class="jump">image ${imgN || "?"}</button><br><span class="t"></span></span>`;
    li.querySelector(".st").textContent = (x.i ? x.i + " · " : "") + LABEL[x.s];
    li.querySelector(".w").textContent = x.w && x.w.toLowerCase() !== LABEL[x.s].toLowerCase() ? `("${x.w}")` : "";
    li.querySelector(".t").textContent = x.t || "";
    li.querySelector(".jump").addEventListener("click", () => { const f = document.getElementById("img-" + x.p); if (f) f.scrollIntoView({ block: "start" }); });
    ol.appendChild(li);
  });
  if (!ol.children.length) ol.innerHTML = "<li><span></span><span>No entries in the statuses that differ.</span></li>";
}
function verdictChanged() {
  const [r] = RIDS[rcur]; const R = REVIEW[r.id]; const v = document.querySelector('input[name="verdict"]:checked');
  const src = v && v.value === "claude" ? other(R) : v && v.value === "hand" ? R.hand : null;
  STATUSES.forEach(s => { const f = $("f_" + s.k); f.disabled = !!src; if (src) f.value = src[s.k]; });
  setRStatus("Not saved yet", "");
}
function goReview(j) {
  rcur = j; const [r, i] = RIDS[j]; const R = REVIEW[r.id]; const d = reviewSaved[r.id];
  $("rwho").textContent = `${r.district} Water District, ${r.year}`;
  $("rsub").textContent = `Disagreement ${j + 1} of ${RIDS.length} · report ${i + 1} · ${r.id} · ${r.imgs.length} pages`;
  const tot = o => Object.values(o).reduce((a, b) => a + b, 0);
  const O = other(R), L = R.label || "Claude";
  document.querySelector('label[for="vClaude"], #vClaude').parentElement.lastChild.textContent = ` ${L}'s count`;
  document.querySelector(".crowlabel").textContent = R.rows ? `${L}'s status entries, in table order` : `${L} gave no entry list`;
  $("cmp").innerHTML = `<tr><th>Status</th><th>You</th><th>${L}</th></tr>` + STATUSES.map(s =>
    `<tr class="${R.hand[s.k] !== O[s.k] ? "diff" : ""}"><td>${s.label}</td><td class="n">${R.hand[s.k]}</td><td class="n">${O[s.k]}</td></tr>`).join("") +
    `<tr><td><b>Total</b></td><td class="n"><b>${tot(R.hand)}</b></td><td class="n"><b>${tot(O)}</b></td></tr>`;
  document.querySelectorAll('input[name="verdict"]').forEach(x => x.checked = !!d && x.value === d.verdict);
  STATUSES.forEach(s => { const f = $("f_" + s.k); f.value = d ? d[s.k] : R.hand[s.k]; f.disabled = !!d && d.verdict !== "neither"; });
  $("rnotes").value = d ? d.notes || "" : ""; if (!$("rinit").value) $("rinit").value = (d && d.initials) || $("initials").value || "";
  setRStatus(d ? "Saved to the Sheet" : "", d ? "ok" : "");
  renderRows(); showPages(r); renderReviewPicker(); scrollTo(0, 0);
}
async function saveReview() {
  const [r] = RIDS[rcur]; const v = document.querySelector('input[name="verdict"]:checked');
  if (!v) { setRStatus("Choose which count is right first.", "bad"); return; }
  if (!$("rinit").value.trim()) { setRStatus("Add your initials before saving.", "bad"); $("rinit").focus(); return; }
  const c = {}; STATUSES.forEach(s => c[s.k] = Math.max(0, parseInt($("f_" + s.k).value, 10) || 0));
  const doc = Object.assign({ action: "review", batch: BATCH, report_id: r.id, verdict: v.value }, c, {
    total: Object.values(c).reduce((a, b) => a + b, 0), notes: $("rnotes").value.trim(), initials: $("rinit").value.trim(),
    client_saved_utc: new Date().toISOString(), page_version: PAGE_VERSION });
  const q = readQ(); q.push(doc); writeQ(q);
  $("rsave").disabled = true; setRStatus("Sending to the Sheet…", ""); await flush(); $("rsave").disabled = false;
  setRStatus(readQ().some(x => x.action === "review" && x.report_id === r.id) ? "Kept on this computer; will be sent automatically." : "Saved to the Sheet", reviewSaved[r.id] ? "ok" : "bad");
}
function setMode(m) {
  if (m === mode) return;
  if (mode === "count" && dirty) { setStatus("Save this count first, or it will be lost.", "bad"); return; }
  mode = m;
  $("modeCount").setAttribute("aria-pressed", m === "count"); $("modeReview").setAttribute("aria-pressed", m === "review");
  $("countSheet").hidden = m !== "count"; $("reviewSheet").hidden = m !== "review"; $("rule").hidden = m !== "count";
  if (m === "review") goReview(rcur); else go(cur);
}

/* ---------- keys (same as the batch 1 page) ---------- */
document.addEventListener("keydown", e => {
  const tg = e.target, tag = tg && tg.tagName;
  if (e.key === "Escape" && (tag === "INPUT" || tag === "TEXTAREA")) { tg.blur(); return; }
  if (tag === "TEXTAREA" || (tag === "INPUT" && tg.type !== "checkbox" && tg.type !== "radio") || e.ctrlKey || e.metaKey || e.altKey) return;
  if (!REPORTS.length) return;
  const k = e.key.toLowerCase();
  if (mode === "review") {
    if (k === "h") { e.preventDefault(); $("vHand").checked = true; verdictChanged(); }
    else if (k === "c" || k === "o") { e.preventDefault(); $("vClaude").checked = true; verdictChanged(); }
    else if (k === "w") { e.preventDefault(); $("vNeither").checked = true; verdictChanged(); }
    else if (e.key === "Enter") { e.preventDefault(); saveReview(); }
    else if (e.key === "]") { e.preventDefault(); goReview((rcur + 1) % RIDS.length); }
    else if (e.key === "[") { e.preventDefault(); goReview((rcur - 1 + RIDS.length) % RIDS.length); }
    return;
  }
  const s = STATUSES.find(x => x.key.toLowerCase() === k || x.alt === e.key || (e.shiftKey && "!@#$%".indexOf(e.key) === STATUSES.indexOf(x)));
  if (s) { e.preventDefault(); bump(s.k, e.shiftKey ? -1 : 1); return; }
  if (k === "z" || e.key === "Backspace") { e.preventDefault(); undo(); }
  else if (e.key === "Enter" || k === "s") { e.preventDefault(); save(); }
  else if (e.key === "]") { e.preventDefault(); $("next").click(); }
  else if (e.key === "[") { e.preventDefault(); if (dirty) { setStatus("Save this count first, or it will be lost.", "bad"); return; } go((cur - 1 + REPORTS.length) % REPORTS.length); }
  else if (k === "t") { e.preventDefault(); $("noTable").checked = !$("noTable").checked; changed(); }
  else if (k === "c") { e.preventDefault(); $("incomplete").checked = !$("incomplete").checked; changed(); }
  else if (k === "i") { e.preventDefault(); $("initials").focus(); }
  else if (k === "m") { e.preventDefault(); $("notes").focus(); }
});
document.querySelectorAll('input[name="verdict"]').forEach(x => x.addEventListener("change", verdictChanged));
$("fix").addEventListener("input", () => setRStatus("Not saved yet", ""));
$("rAll").addEventListener("change", renderRows);
$("rsave").addEventListener("click", saveReview);
$("rnext").addEventListener("click", () => goReview((rcur + 1) % RIDS.length));
$("modeCount").addEventListener("click", () => setMode("count"));
$("modeReview").addEventListener("click", () => setMode("review"));
$("save").addEventListener("click", save);
$("next").addEventListener("click", () => { if (dirty) { setStatus("Save this count first, or it will be lost.", "bad"); return; } go((cur + 1) % REPORTS.length); });
addEventListener("beforeunload", e => { if (dirty) { e.preventDefault(); e.returnValue = ""; } });
boot();
