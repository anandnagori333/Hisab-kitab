/**
 * Money Entry — Google Drive Auto Backup
 * Ye script aapke Google Drive me "Money Entry Backup" folder banata hai aur
 * app se aaya data wahan save karta hai.
 *  - "Money Entry Backup (latest).json"  -> hamesha sabse naya backup
 *  - "Money Entry Backup DD-MM-YYYY.json" -> har din ki ek copy (last 60 din rakhe jate hain)
 * Sirf aapka app hi likh sakta hai: pehli baar connect hote hi app ka secret code yahan lock ho jata hai.
 * Naya phone / code reset karna ho to editor me upar se "resetKey" function chuno aur Run dabao.
 */

const FOLDER_NAME = 'Money Entry Backup';
const KEEP_DAYS = 60;

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const body = JSON.parse(e.postData.contents);
    const props = PropertiesService.getScriptProperties();
    const saved = props.getProperty('KEY');
    if (!body.key || String(body.key).length < 16) return out({ ok: false, err: 'Secret code galat hai' });
    if (!saved) props.setProperty('KEY', body.key);
    else if (saved !== body.key) return out({ ok: false, err: 'Ye link kisi aur app/phone se juda hai. Script me resetKey chalao.' });

    const data = body.data || {};
    if (!Array.isArray(data.txns)) return out({ ok: false, err: 'Data galat hai' });
    const json = JSON.stringify(data);
    const folder = getFolder_();
    writeFile_(folder, 'Money Entry Backup (latest).json', json);
    const day = Utilities.formatDate(new Date(), 'Asia/Kolkata', 'dd-MM-yyyy');
    writeFile_(folder, 'Money Entry Backup ' + day + '.json', json);
    cleanup_(folder);
    return out({ ok: true, at: new Date().toISOString(), count: data.txns.length });
  } catch (err) {
    return out({ ok: false, err: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function doGet() {
  return out({ ok: true, app: 'Money Entry Drive Backup' });
}

function resetKey() {
  PropertiesService.getScriptProperties().deleteProperty('KEY');
  Logger.log('Secret code reset ho gaya. Ab app se dobara Connect karo.');
}

function getFolder_() {
  const it = DriveApp.getFoldersByName(FOLDER_NAME);
  return it.hasNext() ? it.next() : DriveApp.createFolder(FOLDER_NAME);
}

function writeFile_(folder, name, content) {
  const it = folder.getFilesByName(name);
  if (it.hasNext()) it.next().setContent(content);
  else folder.createFile(name, content, MimeType.PLAIN_TEXT);
}

function cleanup_(folder) {
  const cutoff = Date.now() - KEEP_DAYS * 86400000;
  const it = folder.getFiles();
  while (it.hasNext()) {
    const f = it.next();
    if (/^Money Entry Backup \d{2}-\d{2}-\d{4}\.json$/.test(f.getName()) && f.getDateCreated().getTime() < cutoff) f.setTrashed(true);
  }
}

function out(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
