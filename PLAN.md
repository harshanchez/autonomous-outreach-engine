# Olbrain Outreach Agent: Plan (v0.2, 23 Nov 2026)

Status: **draft for review**. Nothing is built yet. Alchemist is used only in Phase 1+, after this plan is agreed.

**Changes since v0.1:** v1 is **text-only** (email, LinkedIn, website contact forms; WhatsApp only on opt-in). AI voice calls move to a later phase (§14). Added a **Lead Intake & Research agent** (§5) that takes your raw Excel lists and turns them into organised, researched leads.

---

## 1. Goal

An outreach system for **Olbrain Labs** that takes raw lists of Indian businesses that may need automation (customer support, sales, operations, management, productivity), researches and organises them, writes personalised outreach, and contacts them through **text channels**. It runs from an **agentic dashboard** where you can:

- drop in an Excel file or tell it what to do in plain words ("research the new list and draft outreach for the D2C companies"),
- review, edit, approve or reject every first touch, or let approved campaigns run automatically within caps,
- see replies, meetings and results in one place.

Outreach goes from your identity with the **founders in CC**. The ask is a **20-minute discovery call** for Olbrain's done-for-you enterprise agents (built by Olbrain FDEs, run on Agent OS).

## 2. Decisions made

| Topic | Decision |
|---|---|
| Market | **India only** (DPDP rules apply) |
| v1 channels | **Text only:** email (automated + 1:1), LinkedIn (assisted), website contact forms (assisted), WhatsApp only when the prospect opts in or asks. **No calls in v1.** |
| Lead input | **Raw Excel files** (company name, contact person, anything else) → **Lead Intake & Research agent** organises and researches them. Apollo fills gaps. |
| Email | Google Workspace. Automated cold email goes from **warmed secondary domains**; hand-picked 1:1 emails go from your real olbrain.com address. Founders in CC. |
| LinkedIn | **Assisted**: agent researches and drafts; you send with one click (no automation on your account) |
| Offer / CTA | Enterprise agents + **discovery call** |
| Dashboard | **Olbrain Screen** (screens.olbrain.com, Noesis → Sales) + Olbrain data store |
| Autonomy at launch | **Approval queue for every first touch, ~50 new prospects/day**; follow-ups on approved threads send automatically |

## 3. What the research changed

1. **Alchemist can't send from a personal Gmail inbox yet.** → All email goes through **Instantly's API**, which connects both the secondary-domain inboxes and your olbrain.com inbox. Olbrain agents call it through HTTP tools.
2. **No LinkedIn connector**, and LinkedIn's terms ban automation (Unipile's own docs say automated invites and messages are barred even for partners). → Assisted mode.
3. **Cold WhatsApp is risky.** Meta requires opt-in before a business starts a conversation, and unsolicited messages get numbers restricted. → WhatsApp is used only when the prospect asks for it or replies there. Alchemist can connect a WhatsApp number when that's needed.
4. **Jobs can start when a file lands in a Google Drive folder, run sandboxed Python (good for parsing messy Excel), call any REST API, use Claude for AI steps, pause for a named person's approval, and write multi-sheet Excel workbooks.** This makes the Intake agent straightforward to build.
5. **Screens** let Olbrain staff publish a private app inside Noesis, which makes it the dashboard's home. *To verify in Phase 0:* how a Screen reads and writes the data store and starts jobs.
6. **DPDP Rules (notified Nov 2025):** most obligations apply from **~13 May 2027**. The system should be built compliant from day one: a notice link, an honoured opt-out, erasure on request, and a record of each contact's data source.

## 4. Architecture

```
  Excel file ──► Google Drive folder "Outreach/Inbox"  ─┐      (or upload in the Screen / Run form)
  Apollo search (from a campaign) ──────────────────────┤
                                                        ▼
  ┌──────────────── Olbrain TEAM: "Olbrain Outreach" (built with Alchemist) ────────────────────┐
  │                                                                                             │
  │  [Chat]  Outreach Copilot ── front door: turns your instructions into job runs, answers     │
  │          "how is campaign X doing", explains a lead, edits drafts on request                │
  │                                                                                             │
  │  [Job 1] Lead Intake & Research ── raw rows → clean, deduped, researched, scored leads      │
  │          + "Needs review" list + organised Excel back to you            (spec in §5)        │
  │  [Job 2] Outreach Writer ── per approved-for-outreach lead: channel plan + email sequence,   │
  │          LinkedIn note/DM, contact-form message → APPROVAL STEP (dashboard queue)            │
  │  [Job 3] Dispatcher ── on approval: Instantly (email, CC founders) · LinkedIn / contact-form │
  │          task cards; enforces caps, quiet hours, suppression list, kill switch              │
  │  [Job 4] Reply Handler ── Instantly reply webhook → classify → stop/continue sequence →      │
  │          draft response (approval) → book meeting → notify founders                         │
  │  [Job 5] Daily Digest ── 9:00 IST: yesterday's sends, replies, meetings, issues             │
  │                                                                                             │
  │  Shared data store: companies · contacts · touches · replies · suppression · import_batches │
  │  Knowledge base: Olbrain offer, proof points, approved claims, objection handling, ICP      │
  └──────────────┬───────────────────────────────────────────────────▲─────────────────────────┘
                 │ reads/writes                                      │ approve / edit / instruct
                 ▼                                                   │
        Noesis Screen "Outreach Console" ────────────────────────────┘
        HTTP tools (keys in Olbrain vault): Apollo · Instantly · Google Calendar/Calendly · web search
```

Five jobs plus one chat agent keep runtime cost and failure points low. Each job does one stage of the funnel and hands off through the data store.

## 5. Lead Intake & Research agent (Job 1): spec

**Purpose:** you give it whatever you have. That might be a column of company names, a sheet from an event with names and phone numbers, or a scraped list with odd headers. It returns organised, researched, outreach-ready leads.

**Starts:** a new `.xlsx`/`.csv` in the Drive folder `Outreach/Inbox`, a manual upload from the Screen or Run form, or a request to the Copilot ("research this list").

**Input:** any columns, any header names, multiple sheets. **Only a company name (or website) is required.** Everything else helps.

**Steps**

| # | Step | How |
|---|---|---|
| 1 | **Parse** | Python reads every sheet. Claude maps messy headers to the schema ("Org", "Firm", "Company Name" → `company_name`; "POC", "Contact" → `contact_name`), and splits combined cells ("Rahul Mehta – CTO") |
| 2 | **Normalise** | Trim, fix case; website → root domain; emails lowercased + syntax-checked; phones → +91 E.164; cities standardised; titles → seniority + function |
| 3 | **Dedupe** | Within the file and against the data store (by domain, then fuzzy company name); suppressed companies/contacts dropped immediately |
| 4 | **Company research** | Website (what they do, products, customers, contact channels on the site), Apollo org enrichment (industry, headcount, revenue band, location, tech stack), Apollo job postings (hiring signals), recent news via web search |
| 5 | **Contact resolution** | If a person is given, find their verified work email and LinkedIn URL (Apollo people match + email validation). If only a company is given, find up to 2 best-fit people by persona (Founder/CEO, COO, Head of CX/Support, Head of Sales, depending on size and pain area) |
| 6 | **Channel discovery** | Record which channels the company actually uses: work email, LinkedIn company page and person profile, website contact form URL, WhatsApp click-to-chat on site, Instagram/X. These feed the Writer's channel plan |
| 7 | **Need diagnosis** | Claude classifies the likely automation needs (support / sales / ops / management / productivity), with **evidence** for each (e.g. "hiring 5 support executives", "no chat on site, 3,000+ SKUs"), and maps them to Olbrain use cases |
| 8 | **Fit score (0–100)** | Weighted: segment match, size band, evidence strength, buying signals, contact quality (verified email + right persona). The rubric lives in a knowledge file so you can tune it |
| 9 | **Route** | Score ≥ threshold and verified contact → **Ready**; missing/uncertain data → **Needs review**; out of ICP/duplicate/suppressed → **Rejected** (with reason) |
| 10 | **Report back** | Writes rows to the data store and emails you an **organised Excel workbook** (sheets: Ready, Needs review, Rejected & duplicates, Research notes, Import summary), which also appears in the Screen |

**Output schema (data store)**

- **companies:** `company_id, company_name, domain, website, industry, sub_segment, city, state, employee_band, revenue_band, tech_stack, hiring_signals, recent_news, contact_channels {email, linkedin_page, contact_form_url, whatsapp, instagram}, need_areas[], evidence[], olbrain_use_cases[], fit_score, fit_reasons, status, source_file, import_batch_id, imported_at`
- **contacts:** `contact_id, company_id, full_name, first_name, title, seniority, function, email, email_status (verified/risky/invalid), phone, linkedin_url, persona_match, source (your file/Apollo/website), consent_basis, status, suppressed`
- **import_batches:** `batch_id, file_name, rows_in, ready, needs_review, rejected, duplicates, started_at, finished_at, errors`

**Quality checks Alchemist will test before publishing:** messy headers mapped correctly; duplicates caught across files; no invented emails (only Apollo-verified or present in your file); every need diagnosis cites evidence; a 200-row file finishes within one run; failures land in "Needs review", not silently dropped.

## 6. Lead lifecycle

```
imported → researched → scored ─┬─ rejected (reason)
                                ├─ needs_review ─(you fix/approve)─┐
                                └─ ready ──────────────────────────┴→ drafted → awaiting_approval
awaiting_approval ─reject→ rejected · ─approve→ in_sequence
in_sequence → replied_positive → meeting_booked → handed_to_founders
            → replied_neutral → nurture (re-touch in 60–90 days)
            → replied_negative / unsubscribed → SUPPRESSED (permanent)
            → bounced → try next contact at company
            → sequence_done → closed_no_response
```

Rules: no more than **2 contacts per company** in parallel, one active sequence per contact, and a suppression check before **every** send.

## 7. Default text sequence

| Day | Channel | Action | Mode |
|---|---|---|---|
| 0 | Email | Personalised first touch, founders CC | Approval |
| 1 | LinkedIn | Connection note (≤200 chars) | Assisted task |
| 3 | Email | Follow-up: one specific use case + mini case study | Auto |
| 5 | Contact form | Short message via the company's site form, only if no email reply and the company has a form | Assisted task |
| 7 | LinkedIn | DM if connected | Assisted task |
| 10 | Email | Short "worth a look?" with 2-min demo video link | Auto |
| 17 | Email | Break-up email, with an opt-out that always works | Auto |

The Writer drops steps for channels a company doesn't have (from Intake step 6). Any reply stops the sequence. If the prospect replies on WhatsApp or asks for it, the conversation moves there.

## 8. Targeting (ICP) and personalisation

**Starting segments** (to confirm and prioritise, §12):

| Segment | Why they need Olbrain | Olbrain proof we can point to |
|---|---|---|
| D2C / e-commerce | Order-status and returns support volume, WhatsApp queries | Olbrain for Shopify, WhatsApp agent, Freshdesk/Zendesk handoff |
| BFSI / NBFCs / fintech | Lead qualification, document processing, regulated data | Agent OS governance, document processing, Cratio CRM connector |
| CA / tax / accounting firms | TDS/TRACES checks, reconciliations | TRACES browser automation, FP&A apps |
| Healthcare clinics / diagnostics | Appointments, reports, WhatsApp queries | WhatsApp + website agents |
| Real estate / education / services | Lead response speed, follow-ups | Sales qualification agents, Calendly booking |
| Mid-market manufacturing / distribution | Ops reporting, ERP queries | SAP HANA / Dynamics 365 connectors, scheduled jobs |

**Personalisation per message:** one observed fact (from Intake evidence), a pain hypothesis tied to it, one matching Olbrain use case with a concrete outcome, and a soft CTA. The writer may only use claims from the **approved-claims knowledge file**. No invented customers or metrics.

## 9. Email template (starting point; the Writer fills the {slots})

> **Subject:** {company}'s {pain_area}: quick idea
>
> Hi {first_name},
>
> I noticed {observed_fact, e.g. "you're hiring 4 customer support executives in Pune"}. Teams at that stage usually find {pain_hypothesis, e.g. "most tickets are order-status and return questions that don't need a human"}.
>
> At Olbrain we build AI agents that take that work off the team: {use_case, e.g. "a WhatsApp + website agent that answers order queries from Shopify and hands the rest to Freshdesk"}. {proof_point}.
>
> Would a 20-minute call next week be useful? I've copied our founders, {founder_names}, who'd join.
>
> {your_name}
> {title}, Olbrain Labs · olbrain.com
>
> *Not relevant? Reply "no" and we won't write again.*

Style rules: plain text, under 120 words, no links in the first touch, no open-tracking pixel, no attachments, Indian English, and no hype words.

## 10. Channel implementation

### Email (Instantly + Google Workspace)
- **Secondary domains:** buy 2 lookalikes (e.g. `getolbrain.com`, `olbrainhq.com`; names to confirm) that redirect to olbrain.com. Set up **2–3 Workspace inboxes each** under real names. Configure SPF, DKIM, DMARC and turn open tracking off.
- **Warm-up:** 3–4 weeks in Instantly before campaigns. Then each inbox sends at most **30/day**, so 4–6 inboxes cover 50 prospects/day plus follow-ups.
- **1:1 hand-picked emails:** your olbrain.com inbox is also connected to Instantly, kept at ≤20/day. **This can start in week 1**, while the new domains warm up.
- **CC founders:** a setting per mode (default on for first touches). *Verify:* Instantly campaign-level CC and the CC field on its send/reply API. Fallback: send first touches through the single-email endpoint with CC.
- **Replies:** Instantly `reply_received` webhook → Job 4 (webhooks need Instantly's Hyper Growth plan). Map by `campaign_id` + `lead_email`.
- Unsubscribes and "no" replies go to the suppression list immediately, for every channel.

### LinkedIn (assisted)
The Writer drafts a connection note and a follow-up DM and creates a **LinkedIn task** in the dashboard. You click "Open profile", paste, send, then click "Mark sent" (later "Connected"/"Replied"). Keep it to about 15–20 a day.

### Website contact forms (assisted)
The Writer drafts a short form message and the dashboard shows the form URL. You paste and submit, then mark it done. Alchemist's browser-automation connector could submit forms later, but CAPTCHAs and site terms make assisted mode the right start.

### WhatsApp (opt-in only)
Used only when a prospect shares a WhatsApp number for follow-up or messages us first. Connect an Olbrain WhatsApp number in Phase 3 if replies show demand.

### Meetings
Calendly or Google Calendar (both Alchemist connectors). When a lead wants to talk, the Reply Handler proposes 2–3 founder slots or sends the booking link, then creates the event with you and the founders.

## 11. Dashboard (Noesis Screen: "Outreach Console")

| View | What you do there |
|---|---|
| **Command bar** | Talk to the Copilot: "Research the list I just uploaded", "Why is Acme scored 82?", "Rewrite this email shorter" |
| **Imports** | Upload Excel or watch the Drive folder; per-batch progress; download the organised workbook; fix "Needs review" rows inline |
| **Campaigns** | Pick leads (from imports or an Apollo search), segment, channel mix, template/tone, autonomy, daily caps, CC list |
| **Approval queue** | A card per lead with research summary, evidence, fit score, and the drafted email, LinkedIn note and form message. Actions: approve, edit, regenerate, reject (with reason), send now; bulk approve |
| **Pipeline** | Kanban by lifecycle state; full timeline per lead |
| **Inbox** | Replies with the agent's classification and draft response, to approve/edit/send |
| **Tasks** | Today's LinkedIn and contact-form actions |
| **Analytics** | Sends, bounce, reply and positive-reply rates, and meetings, by segment, template, channel and import batch |
| **Settings** | Sending inboxes and health, caps, quiet hours, suppression list, founders' details, scoring rubric, **global kill switch** |

Rejection reasons and edits are logged, and they feed the Writer's examples, so drafts improve over time.

## 12. What I need from you

You can send all of this in one Excel workbook (one sheet per topic) along with your lead lists.

**About Olbrain and the offer**
1. Founders' names, titles, emails, LinkedIn URLs, and your own title for the signature.
2. Which proof points we're allowed to use: named customers, case studies, metrics, demo videos (or anonymised examples).
3. Top 2–3 segments to start with, company size range, and cities.
4. The specific agents you most want to sell first (e.g. WhatsApp support agent, lead qualification, document processing, FP&A).
5. Pricing to mention: public ₹20k/month per agent, "custom", or none?
6. Calendly link, or which founder calendars to book on.
7. **A sample of your raw lead Excel** (even 20 rows) so the Intake agent is built and tested on your real format.

**Accounts and keys** (keys go into Olbrain's vault through Alchemist cards, never into chat)
8. Apollo **API key** and your plan's credit limits.
9. Instantly account (Hyper Growth plan for webhooks) and API key.
10. Two secondary domain names to buy, plus Workspace seats for the new inboxes.
11. Google Workspace connector sign-in (Drive folder, Calendar) and a Slack channel for notifications (optional).

**Platform (you're Olbrain staff)**
12. OK to file these Olbrain platform requests via Alchemist? (a) send-as from a Gmail/Workspace inbox, (b) Screen ↔ data store/job API docs if not already available.

## 13. Roadmap

| Phase | Weeks | Deliverables |
|---|---|---|
| **0: Setup** | 1 | Answers to §12; domains and inboxes bought, **warm-up started**; knowledge files written (offer, proof points, approved claims, objection handling, ICP, scoring rubric); verify Screen ↔ data store/job API |
| **1: Intake + 1:1 email** | 2–3 | Data store tables; **Job 1 Lead Intake & Research** (tested on your sample file); Job 2 Writer; Job 3 Dispatcher (1:1 from olbrain.com with CC); Job 4 Reply Handler; Screen MVP (imports, approval queue, pipeline, inbox) |
| **2: Scale** | 4–5 | Campaign sends on warmed domains at 50/day; LinkedIn and contact-form tasks; Outreach Copilot + Team; Daily Digest; analytics |
| **3: Optimise** | 6+ | Alchemist reviews real runs and turns failures into tests; template A/B by segment; raise autonomy for high-fit leads if quality bar met; WhatsApp for opted-in leads; nurture re-touches |

**Success metrics (first 60 days):** bounce rate <2%, spam complaints <0.1%, reply rate ≥5%, positive reply rate ≥1.5%, ≥8 discovery calls/month at 50 prospects/day, and ≥80% of imported rows ending Ready or Rejected without manual fixing.

## 14. Later: AI voice calls (deferred)

Kept for when text outreach is proven:
- Promotional calls in India must come from a **140-series number registered on DLT**. The Feb 2025 TCCCPR amendment also treats "service" calls to prospects as promotional. Start registration ~6 weeks before you want calls live.
- Stack: Exotel 140-series number + Bolna or Sarvam voice agent (Hindi/English, outbound API, outcome webhooks) → the Reply Handler takes transcript text.
- Platform request to consider: outbound Exotel calls from Olbrain's own voice agents (inbound already exists).

## 15. Risks

| Risk | Mitigation |
|---|---|
| Domain reputation damage | Secondary domains, warm-up, caps, verified emails only, no tracking pixel; main domain used only for 1:1 |
| Messy Excel produces bad leads | Header mapping tested on your sample; uncertain rows go to "Needs review"; no invented contact data |
| AI writes something wrong or off-brand | Approved-claims knowledge, approval queue, Alchemist tests, edit logging |
| DPDP enforcement from May 2027 | Notice, opt-out, erasure, source tracking and retention built in now |
| Screen ↔ agent integration unclear | Verify in Phase 0; fallback is the Noesis share link + Copilot chat, with Google Sheets as the data store |
| Apollo India coverage thin for SMBs | Your lists + website research + contact-form channel |

## Sources

- Alchemist capabilities (live service call, 23 Nov 2026); Olbrain site: [olbrain.com](https://olbrain.com/), [pricing](https://olbrain.com/pricing), [implementation](https://olbrain.com/implementation/)
- DPDP: [PIB Rules document](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/nov/doc20251117695301.pdf), [Taxmann timeline](https://www.taxmann.com/post/blog/analysis-indias-dpdp-act-and-rules/)
- Email: [Instantly API v2 webhooks](https://developer.instantly.ai/api/v2/webhook), [Hookdeck guide to Instantly webhooks](https://hookdeck.com/webhooks/platforms/guide-to-instantly-webhooks-features-and-best-practices), [Gmail/Yahoo/Microsoft 2026 sender requirements](https://generate.folderly.com/blog/gmail-yahoo-outlook-sender-requirements-2026)
- LinkedIn: [Unipile on LinkedIn API limits](https://www.unipile.com/best-linkedin-api/), [rate limits](https://www.unipile.com/linkedin-api-rate-limits/)
- Voice (deferred): [TRAI PR 11/2025](https://cms.trai.gov.in/sites/default/files/2025-02/PR_No.11of2025.pdf), [TRAI PR 91/2026](https://trai.gov.in/sites/default/files/2026-07/PR_No91of2026.pdf), [Exotel Connect Voice AI](https://docs.exotel.com/exotel-agentstream/connect-voice-ai-api), [Sarvam + Exotel](https://docs.sarvam.ai/api/integration/build-voice-agent-with-exotel), [Bolna](https://www.bolna.ai)
