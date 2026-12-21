/**
 * Pitcher trainer: automatische back-up naar je eigen Google Drive (gratis).
 * Map "Pitcher trainer back-up": docs/ (laatste versie van alles) en snapshots/ (één volledige kopie per dag).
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
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const root = root_(), D = sub_(root, 'docs'), S = sub_(root, 'snapshots');
    Object.keys(b.docs || {}).forEach(function (k) {
      const name = k.replace(/\//g, '__') + '.json', v = b.docs[k];
      if (v === null) trash_(D, name); else write_(D, name, v);
    });
    if (b.full) write_(S, 'pitcher-trainer-' + b.full.date + '.json', b.full.data);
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
