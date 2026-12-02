/**
 * Olbrain Outreach: scheduled sender ("Send queue" tab of the Leads DB sheet).
 *
 * Gmail does not let any script or tool set "Schedule send" on a draft, so this does the same job:
 *  - the supervisor adds one row to the "Send queue" tab for every USA/Europe draft it creates
 *    (Indian drafts stay plain drafts that Harsh sends himself);
 *  - Harsh reads the draft in Gmail Drafts (he may edit it) and STARS it instead of pressing Send;
 *  - every 10 minutes this script sends each starred draft at the recipient's next weekday morning,
 *    09:00-10:30 in their own city (replies: as soon as starred);
 *  - the planned send time is written to the row (Harsh does not need to open the tab).
 * It sends only starred (or ticked) drafts; unstar before the send time to hold one back.
 * It never sends anything else, and never edits a draft. The supervisor logs sends in the Sent tab.
 *
 * Setup (once): Extensions > Apps Script > + > Script, name it ScheduledSender, paste, save.
 * Run installSendTrigger() once and allow the permissions.
 */

const SENDQ = {
  TAB: 'Send queue',
  IST: 'Asia/Kolkata',
  INDIA_START: 9, INDIA_END: 19,        // IST hours for India sends
  LOCAL_START_MIN: 9 * 60,              // 09:00 recipient time
  LOCAL_WINDOW_MIN: 90,                 // ... to 10:30
};

const SENDQ_HEADERS = [
  'draft_id', 'queue_id', 'kind', 'region', 'city', 'company', 'contact_name', 'to', 'subject',
  'open_draft', 'approve', 'planned_send_ist', 'status', 'sent_at_ist', 'note', 'added_at',
];

// City words -> IANA time zone (first match wins). Anything unmatched falls back by region.
const SENDQ_TZ = [
  [/london|uk\b|united kingdom|manchester|edinburgh/i, 'Europe/London'],
  [/dublin|ireland/i, 'Europe/Dublin'],
  [/amsterdam|netherlands/i, 'Europe/Amsterdam'],
  [/paris|france/i, 'Europe/Paris'],
  [/stockholm|sweden/i, 'Europe/Stockholm'],
  [/copenhagen|denmark/i, 'Europe/Copenhagen'],
  [/new york|nyc|boston|miami|atlanta|washington|\bdc\b|\bny\b|\bma\b|\bfl\b|\bga\b/i, 'America/New_York'],
  [/chicago|dallas|austin|houston|\bil\b|\btx\b/i, 'America/Chicago'],
  [/denver|\bco\b/i, 'America/Denver'],
  [/san francisco|bay area|palo alto|mountain view|san jose|los angeles|seattle|\bca\b|\bwa\b/i, 'America/Los_Angeles'],
];
const SENDQ_REGION_TZ = { 'usa': 'America/New_York', 'europe': 'Europe/London' };

function sendScheduled() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return 'busy';
  try {
    const tab = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SENDQ.TAB);
    if (!tab || tab.getLastRow() < 2) return 'empty';
    const values = tab.getRange(1, 1, tab.getLastRow(), SENDQ_HEADERS.length).getValues();
    const h = values[0].map(String);
    const c = name => h.indexOf(name);
    const now = new Date();
    let sent = 0;

    for (let i = 1; i < values.length; i++) {
      const r = values[i];
      if (!String(r[c('draft_id')] || '').trim()) continue;   // empty row (tick box only)
      const status = String(r[c('status')] || '').toLowerCase();
      if (status === 'sent' || status === 'discarded' || status === 'failed') continue;

      const draftId = String(r[c('draft_id')] || '').trim();
      let draft = null;
      try { draft = GmailApp.getDraft(draftId); } catch (e) { draft = null; }
      if (!draft) { sq_set_(tab, i + 1, c, { status: 'discarded', note: 'Draft no longer in Gmail (sent by hand or deleted).' }); continue; }

      // Approval = Harsh stars the draft in Gmail (or ticks approve in this tab).
      let starred = false;
      try { starred = draft.getMessage().isStarred(); } catch (e) { starred = false; }
      const ticked = r[c('approve')] === true || String(r[c('approve')]).toUpperCase() === 'TRUE';
      if (!starred && !ticked) {
        if (status !== 'waiting for star') sq_set_(tab, i + 1, c, { status: 'waiting for star' });
        continue;
      }
      let planned = sq_toDate_(r[c('planned_send_ist')]);
      if (!planned) {
        planned = sq_plan_(String(r[c('kind')] || ''), String(r[c('region')] || ''), String(r[c('city')] || ''), now);
        sq_set_(tab, i + 1, c, { planned_send_ist: "'" + Utilities.formatDate(planned, SENDQ.IST, 'yyyy-MM-dd HH:mm') });
      }
      if (planned < new Date(now.getTime() - 3 * 3600000)) {
        // Starred long after the planned morning: move to the recipient's next morning.
        planned = sq_plan_(String(r[c('kind')] || ''), String(r[c('region')] || ''), String(r[c('city')] || ''), now);
        sq_set_(tab, i + 1, c, { planned_send_ist: "'" + Utilities.formatDate(planned, SENDQ.IST, 'yyyy-MM-dd HH:mm') });
      }
      if (status !== 'scheduled') sq_set_(tab, i + 1, c, { status: 'scheduled' });
      if (now < planned) continue;
      try {
        draft.send();
        sent++;
        sq_set_(tab, i + 1, c, { status: 'sent', sent_at_ist: "'" + Utilities.formatDate(new Date(), SENDQ.IST, 'yyyy-MM-dd HH:mm') });
      } catch (e) {
        sq_set_(tab, i + 1, c, { status: 'failed', note: String(e).slice(0, 200) });
      }
    }
    return `sent ${sent}`;
  } finally {
    lock.releaseLock();
  }
}

/** When to send: replies and India now (within IST hours); Europe/USA at the recipient's next weekday morning. */
function sq_plan_(kind, region, city, now) {
  const reg = region.trim().toLowerCase();
  if (/reply/i.test(kind) || reg.indexOf('india') === 0 || reg === '') return sq_nextIndia_(now);
  let tz = '';
  for (const [re, zone] of SENDQ_TZ) { if (re.test(city)) { tz = zone; break; } }
  tz = tz || SENDQ_REGION_TZ[reg] || SENDQ.IST;
  return sq_nextLocalMorning_(now, tz);
}

function sq_nextIndia_(now) {
  const t = new Date(now.getTime());
  for (let k = 0; k < 8; k++) {
    const day = Number(Utilities.formatDate(t, SENDQ.IST, 'u'));   // 1=Mon .. 7=Sun
    const hour = Number(Utilities.formatDate(t, SENDQ.IST, 'H'));
    if (day <= 5 && hour >= SENDQ.INDIA_START && hour < SENDQ.INDIA_END) return t;
    // move to the next IST 09:00
    const next = sq_atLocal_(t, SENDQ.IST, hour >= SENDQ.INDIA_START ? 1 : 0, SENDQ.INDIA_START * 60);
    t.setTime(next.getTime());
  }
  return now;
}

/** Next weekday 09:00-10:30 in the recipient's zone (a random minute inside the window, so emails don't all land at once). */
function sq_nextLocalMorning_(now, tz) {
  const minuteNow = Number(Utilities.formatDate(now, tz, 'H')) * 60 + Number(Utilities.formatDate(now, tz, 'm'));
  const jitter = Math.floor(Math.random() * SENDQ.LOCAL_WINDOW_MIN);
  let addDays = minuteNow < SENDQ.LOCAL_START_MIN + SENDQ.LOCAL_WINDOW_MIN - 10 ? 0 : 1;
  for (let k = 0; k < 8; k++) {
    const cand = sq_atLocal_(now, tz, addDays, SENDQ.LOCAL_START_MIN + jitter);
    const day = Number(Utilities.formatDate(cand, tz, 'u'));
    if (day <= 5 && cand > now) return cand;
    addDays++;
  }
  return now;
}

/** The instant that is `minutes` after local midnight, `addDays` days after `base`'s local date, in zone `tz`. */
function sq_atLocal_(base, tz, addDays, minutes) {
  const ymd = Utilities.formatDate(new Date(base.getTime() + addDays * 86400000), tz, 'yyyy-MM-dd').split('-').map(Number);
  const guess = Date.UTC(ymd[0], ymd[1] - 1, ymd[2], Math.floor(minutes / 60), minutes % 60);
  // offset of tz at that moment: local wall time read back as if UTC, minus the real instant
  const asLocal = new Date(Utilities.formatDate(new Date(guess), tz, "yyyy-MM-dd'T'HH:mm:ss'Z'"));
  const offset = asLocal.getTime() - guess;
  return new Date(guess - offset);
}

function sq_set_(tab, row, c, fields) {
  Object.keys(fields).forEach(k => { const col = c(k); if (col >= 0) tab.getRange(row, col + 1).setValue(fields[k]); });
}

function sq_toDate_(v) {
  if (v instanceof Date) return v;
  const s = String(v || '').trim();
  if (!s) return null;
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{1,2}):(\d{2})/);
  if (!m) return null;
  // stored as IST wall time
  return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) - 330 * 60000);
}

/** Creates the tab (if missing) with headers and the approve tick boxes. */
function setupSendQueue() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let tab = ss.getSheetByName(SENDQ.TAB);
  if (!tab) tab = ss.insertSheet(SENDQ.TAB, 1);
  tab.getRange(1, 1, 1, SENDQ_HEADERS.length).setValues([SENDQ_HEADERS]).setFontWeight('bold');
  tab.setFrozenRows(1);
  const approveCol = SENDQ_HEADERS.indexOf('approve') + 1;
  // Tick-box rule only (no FALSE values), so empty rows stay empty and new rows append right after the last draft.
  tab.getRange(2, approveCol, tab.getMaxRows() - 1, 1)
    .setDataValidation(SpreadsheetApp.newDataValidation().requireCheckbox().build());
}

function installSendTrigger() {
  setupSendQueue();
  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === 'sendScheduled')
    .forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('sendScheduled').timeBased().everyMinutes(10).create();
}
