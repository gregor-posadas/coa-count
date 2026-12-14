/**
 * COA Part III count records: Google Apps Script web app.
 * Bound to the Google Sheet "COA count records" in Gregor Posadas's Drive.
 * The counting page (GitHub Pages) sends each saved count or review here.
 * Rows are only ever appended, never edited, so the Sheet is the audit trail.
 * Each counter has a private key (tab "coders"). A request without a valid key is refused.
 * Version 1.2, 13 Dec 2026 (1.1: versions saved as text, e.g. v1.0, so the Sheet does not turn them into numbers;
 *   1.2: adds the coding check page (check.html): action "check" appends to tab "checks", GET action=checks reads them back;
 *   1.3: a request with no key is recorded as Gregor's (G). He is the only checker now (13 Dec 2026, 7:35 PM PT). Keys still work.)
 * @OnlyCurrentDoc  (the script can reach only this one Sheet)
 */
const VERSION = 'v1.3';
const NO_KEY_CODER = 'G';
const TABS = {
  coders: ['key', 'coder', 'active', 'note'],
  counts: ['received_utc', 'coder', 'batch', 'report_id', 'district', 'year', 'fully', 'partially', 'not', 'ongoing', 'other',
           'total', 'no_table', 'incomplete', 'notes', 'initials', 'client_saved_utc', 'page_version', 'script_version'],
  reviews: ['received_utc', 'coder', 'batch', 'report_id', 'verdict', 'fully', 'partially', 'not', 'ongoing', 'other', 'total',
            'notes', 'initials', 'client_saved_utc', 'page_version', 'script_version'],
  review_data: ['batch', 'coder', 'report_id', 'json'],
  checks: ['received_utc', 'coder', 'batch', 'item_id', 'answers_json', 'notes', 'seconds', 'client_saved_utc', 'page_version', 'script_version']
};

/** Run once from the editor: makes the tabs and two keys (G and M). */
function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(TABS).forEach(name => {
    let sh = ss.getSheetByName(name);
    if (!sh) sh = ss.insertSheet(name);
    if (sh.getLastRow() === 0) { sh.appendRow(TABS[name]); sh.setFrozenRows(1); sh.getRange(1, 1, 1, TABS[name].length).setFontWeight('bold'); }
  });
  const coders = ss.getSheetByName('coders');
  if (coders.getLastRow() === 1) {
    coders.appendRow([Utilities.getUuid(), 'G', true, 'Gregor']);
    coders.appendRow([Utilities.getUuid(), 'M', true, 'Marren']);
  }
  const first = ss.getSheetByName('Sheet1');
  if (first && first.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(first);
}

function coderFor_(key) {
  if (!key) return NO_KEY_CODER;
  const rows = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('coders').getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) if (rows[i][0] === key && rows[i][2] === true) return rows[i][1];
  return null;
}
function out_(obj) { return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }
function num_(v) { const n = parseInt(v, 10); return isNaN(n) || n < 0 ? 0 : n; }

function doPost(e) {
  let d;
  try { d = JSON.parse(e.postData.contents); } catch (err) { return out_({ ok: false, error: 'bad_json' }); }
  const coder = coderFor_(d.key);
  if (!coder) return out_({ ok: false, error: 'bad_key' });
  if (d.action === 'check') return saveCheck_(coder, d);
  if (!/^[\w-]{1,40}$/.test(String(d.batch || '')) || !/^R\d{4}-\d{3}$/.test(String(d.report_id || ''))) return out_({ ok: false, error: 'bad_ids' });
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const now = new Date().toISOString(); const ss = SpreadsheetApp.getActiveSpreadsheet();
    const c = ['fully', 'partially', 'not', 'ongoing', 'other'].map(k => num_(d[k]));
    const total = c.reduce((a, b) => a + b, 0);
    if (d.action === 'count') {
      ss.getSheetByName('counts').appendRow([now, coder, d.batch, d.report_id, String(d.district || ''), num_(d.year), ...c, total,
        !!d.no_table, !!d.incomplete, String(d.notes || '').slice(0, 2000), String(d.initials || '').slice(0, 8),
        String(d.client_saved_utc || ''), 'v' + String(d.page_version || ''), VERSION]);
    } else if (d.action === 'review') {
      if (['hand', 'claude', 'neither'].indexOf(d.verdict) < 0) return out_({ ok: false, error: 'bad_verdict' });
      ss.getSheetByName('reviews').appendRow([now, coder, d.batch, d.report_id, d.verdict, ...c, total,
        String(d.notes || '').slice(0, 2000), String(d.initials || '').slice(0, 8), String(d.client_saved_utc || ''),
        'v' + String(d.page_version || ''), VERSION]);
    } else return out_({ ok: false, error: 'bad_action' });
    return out_({ ok: true, coder: coder, received_utc: now, total: total });
  } finally { lock.releaseLock(); }
}

/** One answer from the coding check page. Rows are only appended. */
function saveCheck_(coder, d) {
  if (!/^[\w-]{1,40}$/.test(String(d.batch || '')) || !/^[\w-]{1,40}$/.test(String(d.item_id || ''))) return out_({ ok: false, error: 'bad_ids' });
  const answers = JSON.stringify(d.answers || {});
  if (answers.length > 5000) return out_({ ok: false, error: 'too_long' });
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    let sh = ss.getSheetByName('checks');
    if (!sh) { sh = ss.insertSheet('checks'); sh.appendRow(TABS.checks); sh.setFrozenRows(1); sh.getRange(1, 1, 1, TABS.checks.length).setFontWeight('bold'); }
    const now = new Date().toISOString();
    sh.appendRow([now, coder, d.batch, d.item_id, answers, String(d.notes || '').slice(0, 2000), num_(d.seconds),
      String(d.client_saved_utc || ''), String(d.page_version || ''), VERSION]);
    return out_({ ok: true, coder: coder, received_utc: now });
  } finally { lock.releaseLock(); }
}

/** GET ?action=checks&key=...&batch=... returns only this coder's latest answer per item. */
function listChecks_(coder, batch) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('checks'); const o = {};
  if (sh) {
    const rows = sh.getDataRange().getValues();
    for (let i = 1; i < rows.length; i++) {
      const r = rows[i];
      if (r[1] !== coder || String(r[2]) !== batch) continue;
      let a = {}; try { a = JSON.parse(r[4]); } catch (err) {}
      o[r[3]] = { item_id: r[3], answers: a, notes: r[5], seconds: r[6], received_utc: r[0] instanceof Date ? r[0].toISOString() : r[0] };
    }
  }
  return out_({ ok: true, coder: coder, batch: batch, script_version: VERSION, checks: o });
}

/** GET ?action=list&key=...&batch=... returns only this coder's latest counts and reviews, and review data meant for them. */
function doGet(e) {
  const p = e.parameter || {};
  const coder = coderFor_(p.key);
  if (!coder) return out_({ ok: false, error: 'bad_key' });
  const batch = String(p.batch || '');
  if (p.action === 'checks') return listChecks_(coder, batch);
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const latest = (tab, cols) => {
    const rows = ss.getSheetByName(tab).getDataRange().getValues(); const o = {};
    for (let i = 1; i < rows.length; i++) {
      const r = rows[i];
      if (r[1] !== coder || String(r[2]) !== batch) continue;
      const doc = {}; cols.forEach((c, j) => doc[c] = r[j] instanceof Date ? r[j].toISOString() : r[j]); o[r[3]] = doc;
    }
    return o;
  };
  const rd = {}; const rows = ss.getSheetByName('review_data').getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) if (String(rows[i][0]) === batch && rows[i][1] === coder) { try { rd[rows[i][2]] = JSON.parse(rows[i][3]); } catch (err) {} }
  return out_({ ok: true, coder: coder, batch: batch, script_version: VERSION,
    counts: latest('counts', TABS.counts), reviews: latest('reviews', TABS.reviews), review_data: rd });
}
