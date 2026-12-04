/**
 * Google Drive Auto Backup — Money Entry, Stock Hisab, Sandstone Bill
 * Har app ka backup apne alag folder me jata hai:
 *   Money Entry    -> "Money Entry Backup"
 *   Stock Hisab    -> "Stock hisab backup"
 *   Sandstone Bill -> "Sandstone Bill Backup"
 * Har folder me: "<App> Backup (latest).json" (hamesha naya) + har din ki ek copy (last 60 din).
 * Har app pehli baar connect hote hi apna secret code yahan lock kar deta hai — koi aur nahi likh sakta.
 * Naya phone ho to upar function list se "resetKey" chuno aur Run dabao (saare apps ka lock hat jayega).
 */

const APPS = {
  'Money Entry': 'Money Entry Backup',
  'Stock Hisab': 'Stock hisab backup',
  'Sandstone Bill': 'Sandstone Bill Backup'
};
const KEEP_DAYS = 60;

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const body = JSON.parse(e.postData.contents);
    const app = body.app || 'Money Entry';
    const folderName = APPS[app];
    if (!folderName) return out({ ok: false, err: 'Ye app script me nahi hai' });
    const props = PropertiesService.getScriptProperties();
    const prop = app === 'Money Entry' ? 'KEY' : 'KEY_' + app;
    const saved = props.getProperty(prop);
    if (!body.key || String(body.key).length < 16) return out({ ok: false, err: 'Secret code galat hai' });
    if (!saved) props.setProperty(prop, body.key);
    else if (saved !== body.key) return out({ ok: false, err: 'Ye link kisi aur phone se juda hai. Script me resetKey chalao.' });

    const data = body.data;
    if (!data || typeof data !== 'object') return out({ ok: false, err: 'Data galat hai' });
    if (app === 'Money Entry' && !Array.isArray(data.txns)) return out({ ok: false, err: 'Data galat hai' });
    const json = JSON.stringify(data);
    const folder = getFolder_(folderName);
    writeFile_(folder, app + ' Backup (latest).json', json);
    const day = Utilities.formatDate(new Date(), 'Asia/Kolkata', 'dd-MM-yyyy');
    writeFile_(folder, app + ' Backup ' + day + '.json', json);
    cleanup_(folder, app);
    return out({ ok: true, at: new Date().toISOString() });
  } catch (err) {
    return out({ ok: false, err: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function doGet() {
  return out({ ok: true, app: 'Drive Backup', apps: Object.keys(APPS) });
}

function resetKey() {
  const props = PropertiesService.getScriptProperties();
  props.deleteProperty('KEY');
  Object.keys(APPS).forEach(function (a) { props.deleteProperty('KEY_' + a); });
  Logger.log('Saare apps ka secret code reset ho gaya. Ab apps se dobara Connect karo.');
}

function getFolder_(name) {
  const it = DriveApp.getFoldersByName(name);
  return it.hasNext() ? it.next() : DriveApp.createFolder(name);
}

function writeFile_(folder, name, content) {
  const it = folder.getFilesByName(name);
  if (it.hasNext()) it.next().setContent(content);
  else folder.createFile(name, content, MimeType.PLAIN_TEXT);
}

function cleanup_(folder, app) {
  const cutoff = Date.now() - KEEP_DAYS * 86400000;
  const prefix = app + ' Backup ';
  const it = folder.getFiles();
  while (it.hasNext()) {
    const f = it.next();
    const n = f.getName();
    if (n.indexOf(prefix) === 0 && /\d{2}-\d{2}-\d{4}\.json$/.test(n) && f.getDateCreated().getTime() < cutoff) f.setTrashed(true);
  }
}

function out(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
