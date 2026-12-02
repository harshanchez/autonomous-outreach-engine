/**
 * Olbrain Outreach: Clients view (team-facing) for the "Olbrain Outreach - Leads DB" sheet.
 *
 * Rebuilds the "Clients" tab every hour: one row per person we have emailed, with the company,
 * a short company summary, the contact's title, email and LinkedIn, where the conversation stands,
 * and what the most recent message in the thread was about. It only READS Gmail and the other tabs;
 * it never sends, deletes or labels anything.
 *
 * Where each column comes from
 *   Sent tab ............ who has been emailed and when (one row per email address)
 *   Client profiles tab . company, city, industry, summary, contact name, title, LinkedIn
 *                         (backfilled for older clients; the supervisor adds/fills rows)
 *   Queue tab ........... the same profile fields for clients found by the supervisor since 1 Dec
 *   Conversations tab ... status, next action, due date, counts, thread link (ConversationTracker.gs)
 *   Gmail ............... the most recent message in the thread (who, when, subject, first lines)
 *   team_notes .......... typed by the team in the Clients tab; kept across every rebuild
 *
 * Setup (once), in the same Apps Script project as ConversationTracker.gs:
 *  1. Extensions > Apps Script > + > Script, name it ClientsView, paste this file, save.
 *  2. Run refreshClients() once and allow the permissions (Gmail read, Sheets).
 *  3. Run installClientsTrigger() once so it refreshes every hour.
 */

const CLIENTS = {
  TZ: 'Asia/Kolkata',
  TAB: 'Clients',
  PROFILES_TAB: 'Client profiles',
  OWN_DOMAIN: 'olbrain.com',
  OWNER: 'harsh.vijay@olbrain.com', // the inbox this script reads
  EXCERPT_CHARS: 220,
  THREADS_PER_CONTACT: 5,
};

const CLIENTS_HEADERS = [
  'company', 'contact_name', 'title', 'email', 'linkedin', 'city', 'industry', 'company_summary',
  'status', 'emails_sent', 'replies', 'first_contacted', 'last_activity', 'latest_message',
  'next_action', 'due_date', 'thread_link', 'other_contacts_at_company', 'team_notes', 'updated_at',
];

function refreshClients() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const now = new Date();
  const stamp = Utilities.formatDate(now, CLIENTS.TZ, 'yyyy-MM-dd HH:mm');

  const sent = cv_readTab_(ss, 'Sent');
  const profiles = cv_byEmail_(cv_readTab_(ss, CLIENTS.PROFILES_TAB), 'email');
  const queue = cv_byEmail_(cv_readTab_(ss, 'Queue'), 'email');
  const convs = cv_byEmail_(cv_readTab_(ss, 'Conversations'), 'contact_email');
  const notes = {};
  cv_readTab_(ss, CLIENTS.TAB).forEach(r => {
    const e = cv_clean_(r.email).toLowerCase();
    if (e && cv_clean_(r.team_notes)) notes[e] = r.team_notes;
  });

  // One entry per email address in Sent (earliest send = first contacted).
  const people = {};
  sent.forEach(r => {
    const email = cv_clean_(r.contact_email).toLowerCase();
    if (!email || email.indexOf('@') < 0) return;
    const when = cv_toDate_(r.sent_at);
    const p = people[email] || { email, sentCompany: cv_clean_(r.company_id), sentName: cv_clean_(r.contact_id), first: when, status: cv_clean_(r.status), sentBy: cv_clean_(r.approved_by) };
    if (when && (!p.first || when < p.first)) p.first = when;
    people[email] = p;
  });

  // Names of everyone emailed at each domain, for "other contacts at company".
  const byDomain = {};
  Object.values(people).forEach(p => {
    const d = p.email.split('@')[1];
    const prof = profiles[p.email] || {};
    const q = queue[p.email] || {};
    p.name = cv_clean_(prof.contact_name) || cv_clean_(q.contact_name) || (cv_looksLikeId_(p.sentName) ? '' : p.sentName);
    (byDomain[d] = byDomain[d] || []).push(p.name || p.email);
  });

  const rows = Object.values(people).map(p => {
    const prof = profiles[p.email] || {};
    const q = queue[p.email] || {};
    const c = convs[p.email] || {};
    const company = cv_clean_(prof.company) || cv_clean_(q.company) || (cv_looksLikeId_(p.sentCompany) ? '' : p.sentCompany) || p.email.split('@')[1];
    const title = cv_clean_(prof.title) || cv_clean_(q.title);
    const linkedin = cv_clean_(prof.linkedin_url) || cv_clean_(q.linkedin_url);
    const summary = cv_clean_(prof.company_summary) || cv_summaryFromQueue_(q);
    const latest = cv_latestMessage_(p.email);
    const domain = p.email.split('@')[1];
    const others = (byDomain[domain] || []).filter(n => n !== (p.name || p.email));
    return [
      company,
      p.name,
      title,
      p.email,
      linkedin ? linkedin : cv_linkedinSearch_(p.name, company),
      cv_clean_(prof.city) || cv_clean_(q.city),
      cv_clean_(prof.industry) || cv_clean_(q.industry),
      summary,
      cv_clean_(c.status) || (p.status === 'bounced' ? 'bounced' : 'no reply'),
      c.emails_sent || '',
      c.replies || '',
      cv_fmtDate_(p.first),
      latest.when || cv_day_(c.last_inbound) || cv_day_(c.last_outbound),
      latest.text || (p.sentBy && p.sentBy.indexOf(CLIENTS.OWNER) < 0
        ? `Emailed by ${p.sentBy} from their own mailbox; the thread is not in this inbox.` : ''),
      cv_clean_(c.next_action),
      cv_day_(c.due_date),
      cv_clean_(c.thread_link) || latest.link || '',
      others.join(', '),
      notes[p.email] || '',
      stamp,
    ];
  });

  // Conversations that need us first, then live ones, newest activity first; bounces last.
  const rank = { 'needs reply': 0, 'replied': 1, 'auto-reply': 2, 'no reply': 3, 'bounced': 4 };
  rows.sort((a, b) => ((a[8] in rank ? rank[a[8]] : 3) - (b[8] in rank ? rank[b[8]] : 3)) || String(b[12]).localeCompare(String(a[12])));

  let tab = ss.getSheetByName(CLIENTS.TAB);
  if (!tab) tab = ss.insertSheet(CLIENTS.TAB, 0);
  tab.clearContents();
  tab.getRange(1, 1, 1, CLIENTS_HEADERS.length).setValues([CLIENTS_HEADERS]).setFontWeight('bold');
  if (rows.length) {
    tab.getRange(2, 1, rows.length, CLIENTS_HEADERS.length).setValues(rows);
    tab.getRange(2, 8, rows.length, 1).setWrap(true);   // company_summary
    tab.getRange(2, 14, rows.length, 1).setWrap(true);  // latest_message
  }
  tab.setFrozenRows(1);
  tab.setFrozenColumns(2);
  [160, 140, 160, 220, 120, 110, 140, 320, 90, 70, 60, 100, 100, 340, 200, 90, 120, 180, 220, 120]
    .forEach((w, i) => tab.setColumnWidth(i + 1, w));
  console.log(`Clients tab: ${rows.length} contacts`);
  return rows.length;
}

/** The most recent message with this person: date, who wrote it, subject and its first lines. */
function cv_latestMessage_(email) {
  const threads = GmailApp.search(`(to:${email} OR from:${email} OR cc:${email})`, 0, CLIENTS.THREADS_PER_CONTACT);
  let best = null, bestThread = null;
  threads.forEach(t => t.getMessages().forEach(m => {
    if (!best || m.getDate() > best.getDate()) { best = m; bestThread = t; }
  }));
  if (!best) return {};
  const from = cv_addrOf_(best.getFrom());
  const ours = from.endsWith('@' + CLIENTS.OWN_DOMAIN);
  const who = ours ? 'Us' : (cv_nameOf_(best.getFrom()) || from);
  const body = cv_stripQuoted_(best.getPlainBody());
  const when = Utilities.formatDate(best.getDate(), CLIENTS.TZ, 'yyyy-MM-dd');
  return {
    when,
    text: `${Utilities.formatDate(best.getDate(), CLIENTS.TZ, 'd MMM')} · ${who}: "${best.getSubject()}" — ${body}`,
    link: 'https://mail.google.com/mail/u/0/#all/' + bestThread.getId(),
  };
}

/** Keeps only the new part of an email: drops quoted replies, signatures' reply chains and extra spaces. */
function cv_stripQuoted_(body) {
  const lines = String(body || '').split(/\r?\n/);
  const keep = [];
  for (const line of lines) {
    if (/^\s*>/.test(line)) continue;
    if (/^On .+wrote:\s*$/.test(line) || /^-{2,}\s*Original Message/i.test(line) || /^From: .+/.test(line)) break;
    keep.push(line);
  }
  let text = keep.join(' ').replace(/\s+/g, ' ').trim();
  // Quoted history that wraps over several lines ("On Fri, 27 Nov 2026 at 10:02, Harsh ... wrote:"),
  // and the sign-off, are cut off so only the new message remains.
  text = text.split(/\s+On (Mon|Tue|Wed|Thu|Fri|Sat|Sun)[a-z]*,? /)[0];
  text = text.split(/\s+(Best|Regards|Thanks|Warm regards),?\s+(Harsh|Alok)\b/)[0].trim();
  return text.length > CLIENTS.EXCERPT_CHARS ? text.slice(0, CLIENTS.EXCERPT_CHARS).trim() + '…' : text;
}

function cv_summaryFromQueue_(q) {
  const parts = [cv_clean_(q.industry), cv_clean_(q.hook)].filter(Boolean);
  return parts.join('. ');
}

function cv_linkedinSearch_(name, company) {
  if (!name) return '';
  const url = 'https://www.linkedin.com/search/results/people/?keywords=' + encodeURIComponent(`${name} ${company}`);
  return `=HYPERLINK("${url}","search LinkedIn")`;
}

function cv_readTab_(ss, name) {
  const tab = ss.getSheetByName(name);
  if (!tab || tab.getLastRow() < 2) return [];
  const values = tab.getDataRange().getValues();
  const headers = values.shift().map(h => String(h).trim());
  return values.map(v => { const o = {}; headers.forEach((h, i) => { if (h) o[h] = v[i]; }); return o; });
}

function cv_byEmail_(rows, key) {
  const out = {};
  rows.forEach(r => { const e = cv_clean_(r[key]).toLowerCase(); if (e && e.indexOf('@') > 0) out[e] = r; });
  return out;
}

function cv_clean_(v) { return v === null || v === undefined ? '' : String(v).trim(); }
/** A sheet cell that may hold a Date (Sheets turns '2026-12-07' into a date) as 'yyyy-MM-dd'. */
function cv_day_(v) { return v instanceof Date ? Utilities.formatDate(v, CLIENTS.TZ, 'yyyy-MM-dd') : cv_clean_(v); }
function cv_looksLikeId_(s) { return /^(B1-|C-B2-|P-B2-|B1-P-|Q-\d|r-?\d)/.test(String(s)); }
function cv_addrOf_(s) { const m = String(s || '').match(/<([^>]+)>/); return (m ? m[1] : String(s || '')).trim().toLowerCase(); }
function cv_nameOf_(s) { const m = String(s || '').match(/^\s*"?([^"<]+?)"?\s*</); return m ? m[1].trim() : ''; }
function cv_toDate_(v) { if (v instanceof Date) return v; const d = new Date(v); return isNaN(d) ? null : d; }
function cv_fmtDate_(d) { return d ? Utilities.formatDate(d, CLIENTS.TZ, 'yyyy-MM-dd') : ''; }

function installClientsTrigger() {
  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === 'refreshClients')
    .forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('refreshClients').timeBased().everyHours(1).create();
}
