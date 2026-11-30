/**
 * Olbrain Outreach — Gmail sender for the "Olbrain Outreach - Leads DB" sheet.
 *
 * What it does: every 10 minutes it looks at the Drafts tab for rows whose stage is
 * "approved - send" (set by the Sender job after Harsh approves the batch), sends email 1
 * from the Gmail account that owns this script, CCs the founders, logs the send in the
 * Sent tab and updates the Drafts row stage to "sent" or "send failed".
 *
 * Safety rules (all checked before every email):
 *  - only rows in stage "approved - send"
 *  - never a contact, domain or company listed in Suppression
 *  - never a contact already in Sent (one first-touch per prospect)
 *  - at most DAILY_CAP sends per day (Asia/Kolkata)
 *  - only Monday-Friday, 10:00-18:00 Asia/Kolkata
 *
 * Setup (once):
 *  1. Open the Leads DB sheet > Extensions > Apps Script, paste this file, save.
 *  2. Run installTrigger() once and allow the Gmail + Sheets permissions.
 *  3. Optional: run dryRun() to see what would be sent, without sending.
 */

const CONFIG = {
  CC: 'alok.gotam@olbrain.com',
  SENDER_NAME: 'Harsh Vijay',
  DAILY_CAP: 50,
  TZ: 'Asia/Kolkata',
  START_HOUR: 10,   // inclusive
  END_HOUR: 18,     // exclusive
  APPROVED_STAGE: 'approved - send',
};

function sendApprovedDrafts() { return run_(false); }
function dryRun() { return run_(true); }

function installTrigger() {
  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === 'sendApprovedDrafts')
    .forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('sendApprovedDrafts').timeBased().everyMinutes(10).create();
}

function run_(dry) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return 'busy';
  try {
    const now = new Date();
    if (!dry && !withinBusinessHours_(now)) return 'outside business hours';

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const drafts = table_(ss.getSheetByName('Drafts'));
    const sent = table_(ss.getSheetByName('Sent'));
    const supp = table_(ss.getSheetByName('Suppression'));

    const suppressed = new Set(supp.rows.map(r => String(r.value || '').trim().toLowerCase()).filter(Boolean));
    const alreadySent = new Set(sent.rows.map(r => String(r.contact_email || '').trim().toLowerCase()));
    const today = Utilities.formatDate(now, CONFIG.TZ, 'yyyy-MM-dd');
    let sentToday = sent.rows.filter(r => String(r.sent_at || '').slice(0, 10) === today && r.status === 'sent').length;

    const log = [];
    drafts.rows.forEach((row, i) => {
      if (String(row.stage).trim() !== CONFIG.APPROVED_STAGE) return;
      const email = String(row.contact_email || '').trim().toLowerCase();
      const domain = email.split('@')[1] || '';
      const company = String(row.company_name || '').trim().toLowerCase();
      const sheetRow = i + 2; // header is row 1

      if (!email || suppressed.has(email) || suppressed.has(domain) || suppressed.has(company)) {
        log.push(`skip ${email}: suppressed`);
        if (!dry) setStage_(drafts, sheetRow, 'rejected', 'suppressed');
        return;
      }
      if (alreadySent.has(email)) {
        log.push(`skip ${email}: already contacted`);
        if (!dry) setStage_(drafts, sheetRow, 'rejected', 'already contacted');
        return;
      }
      if (sentToday >= CONFIG.DAILY_CAP) { log.push(`hold ${email}: daily cap reached`); return; }

      if (dry) { log.push(`would send to ${email}: ${row.subject_1}`); sentToday++; return; }

      const stamp = Utilities.formatDate(new Date(), CONFIG.TZ, "yyyy-MM-dd'T'HH:mm:ssXXX");
      try {
        GmailApp.sendEmail(row.contact_email, row.subject_1, row.body_1, { cc: CONFIG.CC, name: CONFIG.SENDER_NAME });
        appendSent_(ss, row, stamp, 'sent', '');
        setStage_(drafts, sheetRow, 'sent', '');
        alreadySent.add(email);
        sentToday++;
        log.push(`sent ${email}`);
      } catch (e) {
        appendSent_(ss, row, stamp, 'send failed', String(e));
        setStage_(drafts, sheetRow, 'send failed', String(e));
        log.push(`failed ${email}: ${e}`);
      }
    });
    console.log(log.join('\n') || 'nothing to send');
    return log;
  } finally {
    lock.releaseLock();
  }
}

function withinBusinessHours_(d) {
  const day = Number(Utilities.formatDate(d, CONFIG.TZ, 'u')); // 1=Mon .. 7=Sun
  const hour = Number(Utilities.formatDate(d, CONFIG.TZ, 'H'));
  return day <= 5 && hour >= CONFIG.START_HOUR && hour < CONFIG.END_HOUR;
}

function table_(sheet) {
  const values = sheet.getDataRange().getValues();
  const headers = values.shift().map(h => String(h).trim());
  const rows = values.map(v => Object.fromEntries(headers.map((h, i) => [h, v[i]])));
  return { sheet, headers, rows };
}

function setStage_(t, sheetRow, stage, note) {
  const stageCol = t.headers.indexOf('stage') + 1;
  const notesCol = t.headers.indexOf('review_notes') + 1;
  if (stageCol) t.sheet.getRange(sheetRow, stageCol).setValue(stage);
  if (note && notesCol) t.sheet.getRange(sheetRow, notesCol).setValue(note);
}

function appendSent_(ss, row, stamp, status, error) {
  const s = ss.getSheetByName('Sent');
  const headers = s.getRange(1, 1, 1, s.getLastColumn()).getValues()[0].map(String);
  const rec = {
    draft_id: row.draft_id, company_id: row.company_id, contact_id: row.contact_id,
    contact_email: row.contact_email, approved_by: 'harsh.vijay@olbrain.com',
    approved_at: row.reviewed_at || '', sent_at: stamp, status, error,
  };
  s.appendRow(headers.map(h => rec[h] !== undefined ? rec[h] : ''));
}
