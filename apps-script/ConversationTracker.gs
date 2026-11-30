/**
 * Olbrain Outreach: Conversation Tracker for the "Olbrain Outreach - Leads DB" sheet.
 *
 * Keeps track of every client we have emailed. Every hour it reads Harsh's Gmail for each
 * address in the Sent tab and rebuilds the "Conversations" tab: one row per contact with the
 * thread status, last message each way, who else joined the thread, and the next action.
 * It only reads Gmail; it never sends, deletes or labels anything.
 *
 * Status values
 *   needs reply   : the last message in the thread is from them (answer it)
 *   replied       : they replied and we have answered since
 *   bounced       : a delivery failure came back for this address
 *   auto-reply    : only an out-of-office / automatic reply came back
 *   no reply      : only our emails so far
 *
 * Next action for "no reply" follows the sequence: email 2 on day 4, email 3 on day 10,
 * email 4 (close) on day 17, then "stop".
 *
 * Setup (once), in the same Apps Script project as OutreachSender.gs:
 *  1. Extensions > Apps Script > + (Add file) > Script, name it ConversationTracker, paste this file, save.
 *  2. Run trackConversations() once and allow the Gmail (read) and Sheets permissions.
 *  3. Run installTrackerTrigger() once so it refreshes every hour.
 *  4. Optional: run sendDailyDigest() or installDigestTrigger() for a 9:30 am summary email to yourself.
 *  5. Run installBounceTrigger() once: checkBounces() then runs every 15 minutes (9:00-20:00 IST, not Sundays),
 *     marks bounced rows in the Sent tab and emails you an alert for each new bounce.
 */

const TRACKER = {
  TZ: 'Asia/Kolkata',
  OWN_DOMAIN: 'olbrain.com',
  TAB: 'Conversations',
  FOLLOWUP_DAYS: [4, 10, 17], // email 2, 3, 4 (days after email 1)
  MAX_THREADS_PER_CONTACT: 10,
};

const CONV_HEADERS = [
  'contact_email', 'company', 'contact_name', 'status', 'next_action', 'due_date',
  'first_sent', 'last_outbound', 'last_inbound', 'emails_sent', 'replies',
  'others_in_thread', 'new_domains', 'last_reply_snippet', 'thread_link', 'checked_at',
];

function trackConversations() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sent = ss.getSheetByName('Sent');
  const values = sent.getDataRange().getValues();
  const headers = values.shift().map(h => String(h).trim());
  const col = name => headers.indexOf(name);

  // One entry per contact email (the earliest send wins for first_sent).
  const contacts = {};
  values.forEach(v => {
    const email = String(v[col('contact_email')] || '').trim().toLowerCase();
    if (!email || email.indexOf('@') < 0) return;
    const sentAt = toDate_(v[col('sent_at')]);
    const rec = contacts[email] || { email, company: String(v[col('company_id')] || ''), name: String(v[col('contact_id')] || ''), firstSent: sentAt, sheetStatus: String(v[col('status')] || '') };
    if (sentAt && (!rec.firstSent || sentAt < rec.firstSent)) rec.firstSent = sentAt;
    contacts[email] = rec;
  });

  const now = new Date();
  const rows = Object.values(contacts).map(c => buildRow_(c, now));

  const order = { 'needs reply': 0, 'bounced': 1, 'auto-reply': 2, 'no reply': 3, 'replied': 4 };
  rows.sort((a, b) => (order[a[3]] - order[b[3]]) || String(a[5]).localeCompare(String(b[5])));

  let tab = ss.getSheetByName(TRACKER.TAB);
  if (!tab) tab = ss.insertSheet(TRACKER.TAB);
  tab.clearContents();
  tab.getRange(1, 1, 1, CONV_HEADERS.length).setValues([CONV_HEADERS]).setFontWeight('bold');
  if (rows.length) tab.getRange(2, 1, rows.length, CONV_HEADERS.length).setValues(rows);
  tab.setFrozenRows(1);
  console.log(`tracked ${rows.length} contacts`);
  return rows.length;
}

function buildRow_(c, now) {
  const threads = GmailApp.search(`(to:${c.email} OR from:${c.email} OR cc:${c.email})`, 0, TRACKER.MAX_THREADS_PER_CONTACT);
  let lastOut = null, lastIn = null, sentCount = 0, replyCount = 0, autoOnly = true, lastMsgFromThem = false;
  let lastSnippet = '', link = '', lastMsgDate = null;
  const others = new Set();

  threads.forEach(t => {
    t.getMessages().forEach(m => {
      const from = addr_(m.getFrom());
      const d = m.getDate();
      const all = [m.getTo(), m.getCc()].join(',').split(',').map(addr_).filter(Boolean);
      if (from.endsWith('@' + TRACKER.OWN_DOMAIN)) {
        if (all.indexOf(c.email) >= 0) { sentCount++; if (!lastOut || d > lastOut) lastOut = d; }
      } else if (from === c.email || from.split('@')[1] === c.email.split('@')[1]) {
        replyCount++;
        const subj = (m.getSubject() || '').toLowerCase();
        if (!/automatic reply|auto.?reply|out of (the )?office|on leave/.test(subj)) autoOnly = false;
        if (!lastIn || d > lastIn) { lastIn = d; lastSnippet = m.getPlainBody().replace(/\s+/g, ' ').slice(0, 200); }
      }
      all.concat([from]).forEach(a => {
        if (a && a !== c.email && !a.endsWith('@' + TRACKER.OWN_DOMAIN) && a.indexOf('mailer-daemon') < 0) others.add(a);
      });
      if (!lastMsgDate || d > lastMsgDate) { lastMsgDate = d; lastMsgFromThem = !from.endsWith('@' + TRACKER.OWN_DOMAIN); link = 'https://mail.google.com/mail/u/0/#all/' + t.getId(); }
    });
  });

  const bounced = c.sheetStatus === 'bounced' ||
    GmailApp.search(`from:mailer-daemon "${c.email}"`, 0, 1).length > 0;

  let status;
  if (bounced) status = 'bounced';
  else if (replyCount > 0 && autoOnly) status = 'auto-reply';
  else if (replyCount > 0) status = lastMsgFromThem ? 'needs reply' : 'replied';
  else status = 'no reply';

  // People from a different company domain who joined the thread (forwarded or added to CC).
  // Example: anil.jain@peoplehome.in looped in siddharth.khanna@weaverhfc.com (Weaver is the parent).
  const contactDomain = c.email.split('@')[1];
  const newDomains = Array.from(new Set(Array.from(others).map(a => a.split('@')[1])))
    .filter(d => d && d !== contactDomain);

  const first = c.firstSent || lastOut;
  let next = '', due = '';
  if (status === 'needs reply') {
    next = newDomains.length
      ? `Check how ${newDomains.join(', ')} is related to ${c.company || contactDomain} (parent, subsidiary, partner, agency?), then answer and address the new person`
      : 'Answer their reply';
    due = fmt_(now);
  }
  else if (status === 'bounced') { next = 'Find a new address or another contact'; due = fmt_(now); }
  else if (status === 'replied') { next = 'Wait for them / book the meeting'; }
  else if (first) {
    const n = Math.max(sentCount, 1); // emails sent so far
    if (n <= TRACKER.FOLLOWUP_DAYS.length) {
      next = `Send email ${n + 1}`;
      due = fmt_(new Date(first.getTime() + TRACKER.FOLLOWUP_DAYS[n - 1] * 86400000));
    } else { next = 'Stop (sequence finished)'; }
  }

  return [
    c.email, c.company, c.name, status, next, due,
    fmt_(first), fmt_(lastOut), fmt_(lastIn), sentCount, autoOnly ? 0 : replyCount,
    Array.from(others).join(', '), newDomains.join(', '), lastSnippet, link, Utilities.formatDate(now, TRACKER.TZ, 'yyyy-MM-dd HH:mm'),
  ];
}

/**
 * Bounce watcher. Runs on its own short cycle (every 15 minutes, 9:00-20:00 IST, Mon-Sat;
 * it skips the quiet hours) and, for every NEW delivery failure in Gmail:
 *   - finds which address failed (matched against the Sent tab),
 *   - marks that Sent row "bounced" with the reason (e.g. "delivery loop", "address not found"),
 *   - emails Harsh one alert listing the bounce and the next step.
 * Each failure notice is handled once (remembered in Script Properties).
 */
const BOUNCE = { EVERY_MINUTES: 15, START_HOUR: 9, END_HOUR: 20, LOOKBACK: 'newer_than:3d' };

function checkBounces() {
  const now = new Date();
  const hour = Number(Utilities.formatDate(now, TRACKER.TZ, 'H'));
  const day = Number(Utilities.formatDate(now, TRACKER.TZ, 'u')); // 1=Mon .. 7=Sun
  if (day === 7 || hour < BOUNCE.START_HOUR || hour >= BOUNCE.END_HOUR) return 'quiet hours';

  const props = PropertiesService.getScriptProperties();
  const seen = new Set(JSON.parse(props.getProperty('handledBounces') || '[]'));
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sent = ss.getSheetByName('Sent');
  const values = sent.getDataRange().getValues();
  const h = values[0].map(x => String(x).trim());
  const emailCol = h.indexOf('contact_email'), statusCol = h.indexOf('status'), errCol = h.indexOf('error'), compCol = h.indexOf('company_id');
  const byEmail = {};
  values.slice(1).forEach((r, i) => { const e = String(r[emailCol] || '').trim().toLowerCase(); if (e) byEmail[e] = { row: i + 2, company: r[compCol] }; });

  const alerts = [];
  GmailApp.search(`from:(mailer-daemon OR postmaster) ${BOUNCE.LOOKBACK}`, 0, 50).forEach(t => {
    t.getMessages().forEach(m => {
      const id = m.getId();
      if (seen.has(id)) return;
      seen.add(id);
      const body = m.getPlainBody();
      const found = (body.match(/[A-Za-z0-9._%+'-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) || [])
        .map(s => s.toLowerCase()).filter(e => byEmail[e]);
      const reason = reason_(body);
      Array.from(new Set(found)).forEach(e => {
        const rec = byEmail[e];
        sent.getRange(rec.row, statusCol + 1).setValue('bounced');
        if (errCol >= 0) sent.getRange(rec.row, errCol + 1).setValue(`Bounced ${Utilities.formatDate(m.getDate(), TRACKER.TZ, 'yyyy-MM-dd HH:mm')}: ${reason}`);
        alerts.push(`- ${rec.company} (${e}): ${reason}`);
      });
    });
  });
  props.setProperty('handledBounces', JSON.stringify(Array.from(seen).slice(-500)));

  if (alerts.length) {
    GmailApp.sendEmail(Session.getEffectiveUser().getEmail(), `Outreach: ${alerts.length} bounce(s)`,
      'These emails did not reach the prospect:\n\n' + alerts.join('\n') +
      '\n\nNext step: find another address (Apollo or Hunter) or another contact at the company, then send again.' +
      '\nIf the reason is a delivery loop or a temporary error, the company\'s mail server is at fault: retry in 2-3 days.');
    trackConversations(); // refresh the Conversations tab so the rows show "bounced" straight away
  }
  return alerts.length ? alerts : 'no new bounces';
}

function reason_(body) {
  const b = body.toLowerCase();
  if (b.indexOf('delivery loop') >= 0) return 'delivery loop at their mail server (retry later)';
  if (/address not found|does not exist|no such user|user unknown|unknown user|recipient not found/.test(b)) return 'address not found';
  if (/mailbox (is )?full|over quota/.test(b)) return 'mailbox full (retry later)';
  if (/blocked|rejected|policy|spam/.test(b)) return 'blocked by their mail server';
  if (/temporar|try again|deferred|timed out/.test(b)) return 'temporary failure (retry later)';
  return 'delivery failed';
}

function installBounceTrigger() {
  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === 'checkBounces')
    .forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('checkBounces').timeBased().everyMinutes(BOUNCE.EVERY_MINUTES).create();
}

function installTrackerTrigger() {
  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === 'trackConversations')
    .forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('trackConversations').timeBased().everyHours(1).create();
}

/** Emails Harsh a short summary: who needs a reply, bounces, and follow-ups due today. */
function sendDailyDigest() {
  trackConversations();
  const tab = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(TRACKER.TAB);
  const rows = tab.getDataRange().getValues().slice(1);
  const today = fmt_(new Date());
  const pick = f => rows.filter(f).map(r => `- ${r[1]} (${r[2]}, ${r[0]}): ${r[4]}${r[12] ? ' [new company domain in thread: ' + r[12] + ']' : ''}`).join('\n') || '- none';
  const body = [
    'NEEDS A REPLY', pick(r => r[3] === 'needs reply'), '',
    'BOUNCED', pick(r => r[3] === 'bounced'), '',
    'FOLLOW-UPS DUE (today or overdue)', pick(r => r[3] === 'no reply' && r[5] && r[5] <= today), '',
    'Full list: ' + SpreadsheetApp.getActiveSpreadsheet().getUrl() + '#gid=' + tab.getSheetId(),
  ].join('\n');
  GmailApp.sendEmail(Session.getEffectiveUser().getEmail(), `Outreach tracker ${today}`, body);
}

function installDigestTrigger() {
  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === 'sendDailyDigest')
    .forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('sendDailyDigest').timeBased().atHour(9).nearMinute(30).everyDays(1).inTimezone(TRACKER.TZ).create();
}

function addr_(s) {
  const m = String(s || '').match(/[A-Za-z0-9._%+'-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/);
  return m ? m[0].toLowerCase() : '';
}
function toDate_(v) {
  if (v instanceof Date) return v;
  const d = new Date(String(v || '').slice(0, 10));
  return isNaN(d) ? null : d;
}
function fmt_(d) { return d ? Utilities.formatDate(d, TRACKER.TZ, 'yyyy-MM-dd') : ''; }
