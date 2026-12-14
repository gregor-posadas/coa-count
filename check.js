/* COA coding check page, version 1.0 (13 Dec 2026).
   A blind human check of the model's coding of COA Part II findings. One passage per screen, answered from the keyboard.
   Version 1.1 (13 Dec 2026): no key needed. Gregor is the only checker (decided 13 Dec 2026, 7:35 PM PT).
   The model's answers are never loaded here. Each saved answer goes to the Google Sheet "COA count records"
   (tab "checks") through the same Apps Script as the count page. A copy waits in this browser until the Sheet confirms it.
   Codes and definitions: codebook draft v0.2 (12 Dec 2026).
   Version 2.0 (13 Dec 2026, Gregor chose "Shorter blind form" at 8:05 PM PT): 7 questions instead of 13.
   Subject and the JV question are dropped. Reasons are asked once, and each reason is marked C (COA says it)
   or D (the district says it: staff quoted by COA, or Management's reply). Answers saved under 1.x are not counted as done. */
const PAGE_VERSION = "check-2.0";
const P = new URLSearchParams(location.search);
const KEY = P.get("k") || "";  // optional since 1.1; the script treats a request with no key as Gregor's
const BATCH = (P.get("b") || "f1").replace(/[^\w-]/g, "");
const ENDPOINT = window.COA_ENDPOINT || "";
const QKEY = "coa-check-queue-" + BATCH + "-" + KEY.slice(0, 8);
const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "q", "w", "e", "r", "t", "y", "u", "i", "o", "p"];
const $ = id => document.getElementById(id);

const CAUSES = [
  ["aging_or_failing_assets", "Aging or failing assets", "Old pipes, old meters, wear and tear"],
  ["illegal_connections", "Illegal connections", "Theft, pilferage, tampering"],
  ["damage_by_other_agencies_works", "Damage by other agencies' works", "Pipes damaged by road, drainage or other public works"],
  ["measurement_error", "Measurement error", "Meters or records misstate the figure"],
  ["natural_or_source_conditions", "Natural or source conditions", "Drought, source quality, terrain, calamity damage"],
  ["external_shock", "External shock", "COVID restrictions and similar"],
  ["private_partner_or_contractor_nonperformance", "Partner or contractor did not deliver", "JV partner, bulk supplier or contractor"],
  ["other_cause", "Other cause", "A stated cause not listed. Write it in the notes"],
  ["none", "None stated", "No cause stated by anyone"]
];
const CONSTRAINTS = [
  ["money_or_tariff", "Money or tariff", "No budget, financial limits, tariff not adjusted"],
  ["staff_or_skills", "Staff or skills", "Too few staff, no qualified staff, no technical knowledge"],
  ["unaware_of_rule", "Unaware of the rule", "Staff say they did not know the requirement"],
  ["leadership_or_staff_turnover", "Leadership or staff turnover", "Retirements, new management, vacant posts"],
  ["records_or_systems", "Records or systems", "Billing or accounting systems, missing records"],
  ["procurement_failure", "Procurement failure", "Failed biddings, late delivery of goods"],
  ["contract_terms", "Contract terms", "Contract unclear or lacks the needed clause"],
  ["waiting_on_other_government_body", "Waiting on another government body", "LGU ordinance, LWUA, DOH, DENR, NWRB, OGCC, GSIS, a court"],
  ["waiting_on_non_government_body", "Waiting on a non-government body", "A donor or other outside body"],
  ["other_constraint", "Other constraint", "A stated constraint not listed. Write it in the notes"],
  ["none", "None stated", "No constraint stated by anyone"]
];
const QUESTIONS = [
  { id: "segment", label: "Is the marked passage one finding?", max: 1, opts: [
    ["one", "One whole finding", "The green bar starts at the finding and ends before the next one"],
    ["part", "Only part of a finding", "The bar starts late or stops short"],
    ["several", "More than one finding", "The bar runs into another finding"],
    ["not_finding", "Not a finding", "Heading, summary, table or compliance note with nothing found. The rest is skipped"]] },
  { id: "engineering", label: "Engineering issue (up to 3)", max: 3, opts: [
    ["nrw_level", "NRW level", "NRW compared with a limit, above or within"],
    ["nrw_not_measured", "NRW not measured", "NRW or production not measured or not reported"],
    ["pressure_or_hours", "Pressure or hours", "Low pressure, intermittent supply, service hours"],
    ["supply_capacity", "Supply capacity", "Source or production short of demand or of a contract volume"],
    ["water_quality_results", "Water quality results", "Test results fail a standard"],
    ["water_quality_testing", "Water quality testing", "Tests not done, too few samples, lab not accredited"],
    ["water_safety_plan", "Water Safety Plan", "Missing, unfinished, not submitted, or approved"],
    ["water_permit_and_source", "Water permit and source", "Water permits, NWRB charges, source development"],
    ["project_delay", "Project delay", "Project late, unfinished or not started"],
    ["idle_or_defective_asset", "Idle or defective asset", "Unused, defective or unserviceable in a way that affects service"],
    ["metering", "Metering", "Customer or production meters: age, accuracy, testing"],
    ["septage_and_sewerage", "Septage and sewerage", "Program missing or not run"],
    ["drrm_plan", "DRRM plan", "No disaster risk reduction plan or budget"],
    ["maintenance_program", "Maintenance program", "No preventive maintenance program"],
    ["partner_performance", "Partner performance", "JV partner, bulk supplier or contractor missed a duty"],
    ["other_engineering", "Other engineering", "Engineering or service issue not listed. Write it in the notes"],
    ["not_engineering", "Not engineering", "Accounting, payroll, procurement papers, GAD, taxes, land titles, insurance"]] },
  { id: "valence", label: "Valence", max: 1, opts: [
    ["deficiency", "Deficiency", ""], ["partial", "Partial", "Some parts met"], ["compliance_noted", "Compliance noted", ""], ["commended", "Commended", ""]] },
  { id: "actor", label: "Responsible actor named by COA (up to 2)", max: 2, opts: [
    ["district", "District", ""], ["jv_or_private_partner", "JV or private partner", ""], ["bulk_supplier", "Bulk supplier", ""],
    ["contractor", "Contractor", ""], ["lgu", "LGU", ""], ["national_agency", "National agency", "Name it in the notes"], ["none_named", "None named", ""]] },
  { id: "stance", label: "Management stance", max: 1, opts: [
    ["agrees", "Agrees", ""], ["agrees_and_reports_action", "Agrees and reports action", ""],
    ["explains_without_agreeing", "Explains without agreeing", ""], ["disputes", "Disputes", ""], ["no_comment_recorded", "No comment recorded", ""]] },
  { id: "cause", label: "Causes stated (up to 3), each marked C or D", max: 3, src: true, opts: CAUSES },
  { id: "constraint", label: "Constraints stated (up to 3), each marked C or D", max: 3, src: true, opts: CONSTRAINTS }
];

const SRC = { C: "COA", D: "district", B: "both" };
const code = x => String(x).split(":")[0];
const srcOf = x => String(x).split(":")[1] || "";
let ITEMS = [], cur = 0, q = 0, ans = {}, started = Date.now(), dirty = false;
const saved = {};

/* ---------- storage: queue in this browser, Sheet as the record ---------- */
function readQ() { try { return JSON.parse(localStorage.getItem(QKEY) || "[]"); } catch (e) { return []; } }
function writeQ(x) { try { localStorage.setItem(QKEY, JSON.stringify(x)); } catch (e) {} }
async function send(doc) {
  const r = await fetch(ENDPOINT, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(Object.assign({ key: KEY }, doc)) });
  const j = await r.json(); if (!j.ok) throw new Error(j.error || "refused"); return j;
}
let flushing = false;
async function flush() {
  if (flushing || !ENDPOINT) return; flushing = true;
  let err = "";
  try {
    let x = readQ();
    while (x.length) {
      const doc = x[0];
      try { await send(doc); } catch (e) { err = String(e.message || e); break; }
      x = readQ(); x.shift(); writeQ(x);
      saved[doc.item_id] = Object.assign({}, doc, { confirmed: true });
    }
  } finally {
    flushing = false; renderPicker();
    if (err) setStatus(`${readQ().length} saved answer(s) kept in this browser. ` + (err === "bad_ids" || err === "bad_action" || err === "bad_key" ? "The Sheet script has not been updated for this page yet." : `The Sheet said: ${err}.`) + " They will be sent again.", "bad");
  }
}
setInterval(flush, 20000); addEventListener("online", flush);

/* ---------- loading ---------- */
async function boot() {
  $("foot").textContent = `Page ${PAGE_VERSION} · batch ${BATCH} · codebook draft v0.2, check form 2.0 · source: github.com/gregor-posadas/coa-count`;
  try {
    const b = await fetch(`checks/${BATCH}.json`, { cache: "no-store" }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
    ITEMS = b.items;
    $("title").textContent = b.title || `COA coding check, batch ${BATCH}`; document.title = $("title").textContent;
  } catch (e) { banner(`Batch "${BATCH}" was not found.`); return; }
  readQ().forEach(d => { if (!(d.answers && d.answers.v1_cause)) saved[d.item_id] = d; });
  go(firstOpen());
  if (ENDPOINT) {
    try {
      const j = await fetch(`${ENDPOINT}?action=checks&key=${encodeURIComponent(KEY)}&batch=${encodeURIComponent(BATCH)}`).then(r => r.json());
      if (!j.ok) {
        banner(j.error === "bad_key" ? (KEY ? "This key is not valid." : "The Sheet script has not been updated for this page yet (it still asks for a key). Your answers are kept in this browser and will be sent once it is.") :
          j.error === "bad_action" ? "The Sheet script has not been updated for this page yet. Your answers are kept in this browser and will be sent once it is." :
          "The Sheet refused the request: " + j.error);
      } else if (!j.checks) {
        banner("The Sheet script has not been updated for this page yet. Your answers are kept in this browser and will be sent once it is.");
      } else {
        Object.entries(j.checks || {}).forEach(([id, d]) => {
          if (d.answers && d.answers.v1_cause) return;  // saved with the 1.x form: asked again under 2.0
          if (!saved[id] || saved[id].confirmed !== false) saved[id] = Object.assign(d, { confirmed: true });
        });
        if (!dirty) go(firstOpen());
      }
    } catch (e) { setStatus("Could not reach the Sheet. Answers are kept in this browser and sent later.", "bad"); }
    flush();
  }
}
function firstOpen() { const i = ITEMS.findIndex(it => !saved[it.id]); return i < 0 ? 0 : i; }
function banner(msg) { const b = $("banner"); b.hidden = false; b.textContent = msg; }
function setStatus(msg, cls) { const s = $("status"); s.textContent = msg; s.className = "status " + (cls || ""); }

/* ---------- picker ---------- */
function renderPicker() {
  const p = $("picker"); p.innerHTML = "";
  const pend = new Set(readQ().map(d => d.item_id));
  ITEMS.forEach((it, i) => {
    const b = document.createElement("button"); b.type = "button"; b.className = "chip";
    b.textContent = it.id.replace(/^.*-/, "");
    if (saved[it.id]) b.classList.add(pend.has(it.id) ? "pending" : "done");
    if (i === cur) { b.classList.add("current"); b.setAttribute("aria-current", "true"); }
    b.title = `${it.id} · ${it.district} ${it.year}` + (pend.has(it.id) ? " · waiting to be sent" : saved[it.id] ? " · saved" : "");
    b.onclick = () => go(i);
    p.appendChild(b);
  });
  const done = ITEMS.filter(it => saved[it.id]).length;
  $("progress").textContent = `${done} of ${ITEMS.length} saved` + (pend.size ? ` · ${pend.size} waiting to be sent` : "");
}

/* ---------- item ---------- */
function go(i) {
  if (!ITEMS.length) return;
  cur = (i + ITEMS.length) % ITEMS.length;
  const it = ITEMS[cur];
  $("who").textContent = `${it.district || "District not printed"} ${it.year || ""}`.trim();
  $("sub").textContent = `${it.id} · item ${cur + 1} of ${ITEMS.length}` + (saved[it.id] ? " · saved before (saving again adds a new version)" : "");
  $("passage").innerHTML = markCues(it.passage);
  $("before").textContent = it.before ? "…" + it.before : ""; $("after").textContent = it.after ? it.after + "…" : "";
  $("before").hidden = $("after").hidden = true;
  $("cutnote").hidden = !it.cut_note; $("cutnote").textContent = it.cut_note ? "Note on the cut: " + it.cut_note : "";
  renderPages(it);
  const prev = saved[it.id];
  ans = prev && prev.answers && !prev.answers.v1_cause ? JSON.parse(JSON.stringify(prev.answers)) : {};
  $("notes").value = prev ? (prev.notes || "") : "";
  q = 0; started = Date.now(); dirty = false; setStatus("");
  renderQs(); renderPicker(); scrollTo(0, 0); $("passageBox").scrollTop = 0;
}
/* ---------- district-side cue words (2.0), same list as the page images ---------- */
const CUE_RE = /\b(inquir(?:y|ies)|interview(?:ed)?|according to|explained|averred|informed|claimed|alleged|management(?:['\u2019]s)? (?:commented|comments?|replied|reply|agreed|stated|responded|response|assured|justified|informed|explained|averred))\b/gi;
function esc(t) { return t.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }
function markCues(t) { return esc(t).replace(CUE_RE, m => `<mark>${m}</mark>`); }

/* ---------- page images (1.2) ---------- */
const VKEY = "coa-check-view";
let view = localStorage.getItem(VKEY) === "text" ? "text" : "img";
function renderPages(it) {
  const box = $("pageimgs"); box.innerHTML = "";
  const imgs = it.imgs || [];
  const file = (it.pages || "").replace(/, page .*$/, "");
  imgs.forEach((f, i) => {
    const im = document.createElement("img");
    im.loading = i < 2 ? "eager" : "lazy"; im.decoding = "async";
    im.src = `checks/${BATCH}/img/${it.id}/${f}`;
    im.alt = `Page ${parseInt(f.replace(/\D/g, ""), 10)} of ${file}`;
    box.appendChild(im);
  });
  $("pages").textContent = it.pages ? `Shown: ${it.pages} (counted in the file, so printed page numbers can differ)` +
    (/\.docx?$/i.test(file) ? ". Word file laid out by LibreOffice, so line breaks can differ a little from the original." : "") : "";
  const words = it.passage.trim().split(/\s+/);
  $("starts").innerHTML = "";
  if (it.marked) {
    $("starts").innerHTML = '<span class="lg bar"></span> Green bar: the passage to judge. <mark>Yellow</mark>: words that often bring in the district\u2019s side (staff quoted by COA, or Management\u2019s reply). Check each one, since COA uses some of them too.' +
      (it.end_marked ? "" : " The end could not be marked here. The passage ends with \u201c\u2026 " + esc(words.slice(-15).join(" ")) + "\u201d");
  } else {
    $("starts").textContent = "No marks on these pages. The passage starts with \u201c" + words.slice(0, 20).join(" ") + " \u2026\u201d and ends with \u201c\u2026 " + words.slice(-15).join(" ") + "\u201d";
  }
  const nx = ITEMS[(cur + 1) % ITEMS.length];
  if (nx && nx.imgs && nx.imgs.length) new Image().src = `checks/${BATCH}/img/${nx.id}/${nx.imgs[0]}`;
  applyView();
}
function applyView() {
  const it = ITEMS[cur]; const has = !!(it && it.imgs && it.imgs.length);
  const img = view === "img" && has;
  $("pageimgs").hidden = $("starts").hidden = $("pages").hidden = !img;
  $("passage").hidden = img;
  if (img) $("before").hidden = $("after").hidden = true;
  $("viewBtn").hidden = !has;
  $("viewBtn").innerHTML = img ? "Show plain text <kbd>V</kbd>" : "Show page images <kbd>V</kbd>";
}
function toggleView() { view = view === "img" ? "text" : "img"; localStorage.setItem(VKEY, view); applyView(); $("passageBox").scrollTop = 0; }

function skipped(qi) { return qi > 0 && (ans.segment || [])[0] === "not_finding"; }
function renderQs() {
  const ol = $("qs"); ol.innerHTML = "";
  QUESTIONS.forEach((Q, qi) => {
    const li = document.createElement("li"); li.className = "q";
    const chosen = ans[Q.id] || [];
    if (qi === q) li.classList.add("active");
    if (skipped(qi)) li.classList.add("skipped");
    if (chosen.length) li.classList.add("answered");
    const head = document.createElement("button"); head.type = "button"; head.className = "qhead";
    head.innerHTML = `<span class="qn">${qi + 1}</span><span class="ql"></span><span class="qa"></span>`;
    head.querySelector(".ql").textContent = Q.label;
    head.querySelector(".qa").textContent = skipped(qi) ? "skipped" : chosen.map(c => (Q.opts.find(o => o[0] === code(c)) || [c, c])[1] + (srcOf(c) ? ` (${SRC[srcOf(c)] || "C or D?"})` : "")).join(", ");
    head.onclick = () => { q = qi; renderQs(); };
    li.appendChild(head);
    if (qi === q && !skipped(qi)) {
      const opts = document.createElement("div"); opts.className = "opts"; opts.setAttribute("role", Q.max === 1 ? "radiogroup" : "group");
      opts.setAttribute("aria-label", Q.label);
      Q.opts.forEach((o, oi) => {
        const b = document.createElement("button"); b.type = "button"; b.className = "opt";
        const hit = chosen.find(c => code(c) === o[0]);
        b.setAttribute("aria-pressed", hit ? "true" : "false");
        b.innerHTML = `<kbd></kbd><span class="on"></span><span class="od"></span>`;
        if (hit && srcOf(hit)) { const t = document.createElement("span"); t.className = "src" + (srcOf(hit) === "?" ? " want" : "");
          t.textContent = srcOf(hit) === "?" ? "C or D?" : SRC[srcOf(hit)]; b.querySelector(".on").after(t); }
        b.querySelector("kbd").textContent = KEYS[oi].toUpperCase();
        b.querySelector(".on").textContent = o[1];
        b.querySelector(".od").textContent = o[2] || "";
        b.onclick = () => pick(oi);
        opts.appendChild(b);
      });
      li.appendChild(opts);
      if (Q.max > 1) { const h = document.createElement("div"); h.className = "qhint";
        h.textContent = Q.src ? `Pick up to ${Q.max}. After each pick press C if COA says it, D if the district says it (staff quoted by COA or Management's reply), B if both. Then Enter.` : `Pick up to ${Q.max}, then press Enter.`;
        li.appendChild(h); }
    }
    ol.appendChild(li);
  });
  const act = ol.querySelector(".q.active"); if (act) act.scrollIntoView({ block: "nearest" });
}
function pick(oi) {
  const Q = QUESTIONS[q]; if (skipped(q)) return;
  const o = Q.opts[oi]; if (!o) return;
  let c = ans[Q.id] || [];
  if (Q.src) {
    if (c.some(x => srcOf(x) === "?") && !c.some(x => code(x) === o[0])) { setStatus("First press C, D or B for the reason you just picked.", "bad"); return; }
    if (c.some(x => code(x) === o[0])) c = c.filter(x => code(x) !== o[0]);
    else if (o[0] === "none") c = ["none"];
    else { c = c.filter(x => x !== "none"); if (c.length >= Q.max) { setStatus(`Up to ${Q.max} here. Pick one again to take it off.`, "bad"); return; } c.push(o[0] + ":?"); }
    ans[Q.id] = c; dirty = true;
    setStatus(c.some(x => srcOf(x) === "?") ? "Who gives this reason? C = COA, D = the district, B = both." : "", "");
    renderQs(); return;
  }
  if (c.includes(o[0])) c = c.filter(x => x !== o[0]);
  else if (Q.max === 1) c = [o[0]];
  else if (o[0] === "none") c = ["none"];
  else { c = c.filter(x => x !== "none"); if (c.length >= Q.max) { setStatus(`Up to ${Q.max} here. Pick one again to take it off.`, "bad"); return; } c.push(o[0]); }
  ans[Q.id] = c; dirty = true; setStatus("");
  if (Q.max === 1 && c.length && c[0] !== "not_finding") { renderQs(); setTimeout(next, 120); return; }
  if (c[0] === "not_finding") setStatus("Not a finding: add a note if you like, then press Enter to save.", "");
  renderQs();
}
function missing() {
  if (!(ans.segment || []).length) return [0];
  if (skipped(1)) return [];
  return QUESTIONS.map((Q, qi) => (ans[Q.id] || []).length && !(ans[Q.id] || []).some(x => srcOf(x) === "?") ? -1 : qi).filter(x => x >= 0);
}
function setSrc(letter) {
  const Q = QUESTIONS[q]; if (!Q || !Q.src) return false;
  const c = ans[Q.id] || []; if (!c.length || c[0] === "none") return false;
  let i = c.findIndex(x => srcOf(x) === "?"); if (i < 0) i = c.length - 1;   // no open pick: change the last one
  c[i] = code(c[i]) + ":" + letter; ans[Q.id] = c; dirty = true; setStatus(""); renderQs(); return true;
}
function next() {
  const Q = QUESTIONS[q];
  if (Q && Q.src && (ans[Q.id] || []).some(x => srcOf(x) === "?")) { setStatus("Press C, D or B first: who gives this reason?", "bad"); return; }
  if (skipped(q + 1) || q === QUESTIONS.length - 1) { save(); return; }
  q = Math.min(q + 1, QUESTIONS.length - 1); renderQs();
}
function prevQ() { if (q > 0) { q--; renderQs(); } }

async function save() {
  const it = ITEMS[cur]; const m = missing();
  if (m.length) { q = m[0]; renderQs(); setStatus(`Question ${m[0] + 1} has no answer yet.`, "bad"); return; }
  const answers = {}; QUESTIONS.forEach(Q => { if (!skipped(QUESTIONS.indexOf(Q))) answers[Q.id] = ans[Q.id] || []; });
  const doc = { action: "check", batch: BATCH, item_id: it.id, answers, notes: $("notes").value.trim(),
    seconds: Math.round((Date.now() - started) / 1000), client_saved_utc: new Date().toISOString(), page_version: PAGE_VERSION, confirmed: false };
  const x = readQ(); x.push(doc); writeQ(x); saved[it.id] = doc; dirty = false;
  setStatus("Saved here. Sending to the Sheet…", "");
  flush().then(() => { if (!readQ().some(d => d.item_id === it.id)) setStatus(`${it.id} saved to the Sheet.`, "ok"); });
  const n = ITEMS.findIndex((t, i) => i > cur && !saved[t.id]);
  go(n >= 0 ? n : (ITEMS.findIndex(t => !saved[t.id]) >= 0 ? ITEMS.findIndex(t => !saved[t.id]) : cur));
  if (ITEMS.every(t => saved[t.id])) setStatus("All items in this batch are saved. Thank you.", "ok");
}

/* ---------- keys ---------- */
document.addEventListener("keydown", e => {
  const tag = (e.target.tagName || "").toLowerCase();
  if (tag === "textarea" || tag === "input") { if (e.key === "Escape") e.target.blur(); return; }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (e.key === "Enter") { e.preventDefault(); if (e.shiftKey) prevQ(); else next(); return; }
  if (e.key === "Backspace") { e.preventDefault(); prevQ(); return; }
  if (k === "]") { e.preventDefault(); go(cur + 1); return; }
  if (k === "[") { e.preventDefault(); go(cur - 1); return; }
  if (k === "m") { e.preventDefault(); $("notes").focus(); return; }
  if (k === "v") { e.preventDefault(); toggleView(); return; }
  if ((k === "c" || k === "d" || k === "b") && QUESTIONS[q] && QUESTIONS[q].src) { e.preventDefault(); setSrc(k.toUpperCase()); return; }
  if (k === "x") { e.preventDefault(); if (view === "img") { view = "text"; localStorage.setItem(VKEY, view); applyView(); }
    const h = !$("before").hidden; $("before").hidden = $("after").hidden = h; return; }
  const oi = KEYS.indexOf(k);
  if (oi >= 0) { e.preventDefault(); pick(oi); }
});
$("save").onclick = save;
$("skip").onclick = () => go(cur + 1);
$("viewBtn").onclick = toggleView;
$("notes").addEventListener("input", () => { dirty = true; });
addEventListener("beforeunload", e => { if (dirty) { e.preventDefault(); e.returnValue = ""; } });
boot();
