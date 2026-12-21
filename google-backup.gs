/**
 * Pitcher trainer: automatische back-up naar je eigen Google Drive (gratis).
 * Map "Pitcher trainer back-up": docs/ (laatste versie van alles), snapshots/ (één volledige kopie per dag),
 * health.json (slaap, HRV en rusthartslag uit je iPhone-Opdracht) en de spreadsheet "Pitcher trainer data".
 * Instellen: kies de functie setup en klik Uitvoeren. Kopieer de key uit het uitvoeringslogboek.
 * Daarna: Implementeren > Nieuwe implementatie > Web-app. Uitvoeren als: Ik. Toegang: Iedereen.
 */
const FOLDER = 'Pitcher trainer back-up';

function setup() {
  const p = PropertiesService.getScriptProperties();
  if (!p.getProperty('KEY')) p.setProperty('KEY', Utilities.getUuid());
  root_();
  Logger.log('Back-up key (plak deze in de app): ' + p.getProperty('KEY'));
}

function doPost(e) {
  let b;
  try { b = JSON.parse(e.postData.contents); } catch (err) { return out_({ ok: false, error: 'invalid JSON' }); }
  if (!auth_(b.key)) return out_({ ok: false, error: 'wrong backup key' });
  if (b.ping) return out_({ ok: true });
  // Opdracht vanaf de iPhone: { key, sleep, hrv, rhr } (datum = vandaag)
  if (b.sleep != null || b.hrv != null || b.rhr != null) return health_(b);
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const root = root_(), D = sub_(root, 'docs'), S = sub_(root, 'snapshots');
    Object.keys(b.docs || {}).forEach(function (k) {
      const name = k.replace(/\//g, '__') + '.json', v = b.docs[k];
      if (v === null) trash_(D, name); else write_(D, name, v);
    });
    if (b.full) write_(S, 'pitcher-trainer-' + b.full.date + '.json', b.full.data);
    if (b.full && b.full.sheet) sheet_(root, b.full.sheet);
    return out_({ ok: true, t: Date.now() });
  } catch (err) {
    return out_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

// Terugzetten: GET <url>?key=... geeft alle documenten terug.
function doGet(e) {
  if (!auth_(e.parameter.key)) return out_({ ok: false, error: 'wrong backup key' });
  if (e.parameter.only === 'health') return out_({ ok: true, health: readH_() });
  const D = sub_(root_(), 'docs'), docs = {}, it = D.getFiles();
  while (it.hasNext()) {
    const f = it.next();
    try { docs[f.getName().replace(/\.json$/, '').replace(/__/g, '/')] = JSON.parse(f.getBlob().getDataAsString()); } catch (err) {}
  }
  return out_({ ok: true, app: 'pitcher-trainer', docs: docs });
}

function auth_(k) { return !!k && k === PropertiesService.getScriptProperties().getProperty('KEY'); }
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function root_() { const it = DriveApp.getFoldersByName(FOLDER); return it.hasNext() ? it.next() : DriveApp.createFolder(FOLDER); }
function sub_(parent, name) { const it = parent.getFoldersByName(name); return it.hasNext() ? it.next() : parent.createFolder(name); }
function write_(dir, name, obj) {
  const json = JSON.stringify(obj), it = dir.getFilesByName(name);
  if (it.hasNext()) it.next().setContent(json); else dir.createFile(name, json, MimeType.PLAIN_TEXT);
}
function trash_(dir, name) { const it = dir.getFilesByName(name); while (it.hasNext()) it.next().setTrashed(true); }

function num_(v) { const n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(n) && n > 0 ? n : null; }
function health_(b) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const H = readH_(), d = b.date || Utilities.formatDate(new Date(), 'Europe/Amsterdam', 'yyyy-MM-dd');
    let s = num_(b.sleep);
    if (s != null) { if (s > 1440) s = s / 3600; else if (s > 24) s = s / 60; } // seconden of minuten naar uren
    H[d] = { s: s, hrv: num_(b.hrv), rhr: num_(b.rhr) };
    const keys = Object.keys(H).sort(); while (keys.length > 400) delete H[keys.shift()];
    write_(root_(), 'health.json', H);
    return out_({ ok: true, date: d, health: H[d] });
  } finally { lock.releaseLock(); }
}
function readH_() { const it = root_().getFilesByName('health.json'); if (!it.hasNext()) return {}; try { return JSON.parse(it.next().getBlob().getDataAsString()); } catch (err) { return {}; } }
// Spreadsheet met al je data, bijgewerkt bij elke volledige back-up.
function sheet_(root, tabs) {
  const P = PropertiesService.getScriptProperties();
  let ss = null;
  try { if (P.getProperty('SHEET')) ss = SpreadsheetApp.openById(P.getProperty('SHEET')); } catch (err) { ss = null; }
  if (!ss) { ss = SpreadsheetApp.create('Pitcher trainer data'); DriveApp.getFileById(ss.getId()).moveTo(root); P.setProperty('SHEET', ss.getId()); }
  Object.keys(tabs).forEach(function (name) {
    const rows = tabs[name] || [], w = rows.reduce(function (m, r) { return Math.max(m, r.length); }, 1);
    const sh = ss.getSheetByName(name) || ss.insertSheet(name);
    sh.clearContents();
    if (rows.length) {
      sh.getRange(1, 1, rows.length, w).setValues(rows.map(function (r) { const x = r.slice(); while (x.length < w) x.push(''); return x; }));
      sh.setFrozenRows(1);
    }
  });
  ['Sheet1', 'Blad1'].forEach(function (n) { const sh = ss.getSheetByName(n); if (sh && ss.getSheets().length > 1) ss.deleteSheet(sh); });
}
