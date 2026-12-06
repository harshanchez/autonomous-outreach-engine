# Project brief: AI-run B2B outreach engine (Olbrain Labs)

Context for Claude: I'm Harsh Vijay, Client Solutions Engineer at Olbrain Labs. I'm updating my resume
and want to describe this project accurately. Everything below is factual as of 6 Dec 2026. Please use
only these facts, and don't inflate numbers, scope or my role. Where a number is marked "approx." or
"early", say so or leave it out. See "Notes on what not to claim" at the end.

---

## 1. One-line summary

I designed and built an AI-agent system that runs Olbrain's outbound sales email programme end to end:
finding companies, researching them, checking fit, finding verified contacts, writing personalised emails,
scheduling follow-ups and tracking replies. It covers India, the USA and Europe, and I review and send
every email.

## 2. My role

- Owner of the project, start to finish: requirements, architecture, operating rules, compliance
  guardrails, prompt/knowledge design, data model, testing and day-to-day operation.
- I built it with AI coding and agent tools rather than writing a traditional codebase by hand. I used
  Claude Code to write and maintain the supervisor's operating manual, the Google Apps Scripts and the
  data model. I used Olbrain's own agent builder (Alchemist) to build and test the automated jobs that run
  on the Olbrain platform.
- I am also the human in the loop. The system only drafts. I read every email and press Send (India), or
  star it for a timed send (USA/Europe). I handle replies and book meetings.
- Company: Olbrain Labs, Gurugram, India (product: Agent OS, an enterprise AI-agent platform). The CEO is
  CC'd on outreach. The CTO approves agents going live on the platform.

## 3. The problem

Olbrain needed a steady flow of qualified enterprise meetings without a sales team. The work was manual:
- building lead lists
- researching each company
- finding the right senior person and a real email address
- writing a personal email for each one
- remembering follow-ups
- tracking who replied

A target of about 50 first emails a day was impossible to do by hand at that quality.

## 4. What I built (architecture)

Two kinds of agents share one Google Sheet ("Leads DB") as their database. Each kind runs on its own
platform, on purpose, to control cost.

### a) Outreach Supervisor: Claude cloud agent (the only part that runs on Claude credits)

A scheduled Claude Code cloud agent that runs every hour, 07:30-16:30 IST, Monday-Friday. It reads a
~250-line operating manual I wrote (SUPERVISOR.md) from a private GitHub repo, then on each run it:

- **Reads Settings first.** These are live switches in the sheet: pause, daily target, region mix, ideal
  customer profile, credit limits.
- **Works out today's plan.** About 50 first emails a day: roughly 70% new companies, 30% companies
  already contacted (follow-ups or a second senior person). These are split into hourly batches by
  region, so European drafts are ready before Europe's morning and US drafts before the US morning.
- **Finds contacts.**
  - Apollo people search, which is free.
  - Apollo email reveal, capped at 10 credits a day.
  - Hunter Email-Finder, capped at 5 a day.
  - An address published on the company's own pages, read by a web-crawler sub-agent.
  - It never guesses or builds an address from a pattern. If none is found, the lead goes into a
    daily "email needed" list for me.
- **Writes each email** to a fixed template and style guide, using only approved claims about Olbrain
  and a dated, sourced fact about the prospect (funding, results, expansion, a new leader).
- **Creates Gmail drafts**, never sends. It CCs the CEO, and adds a postal address and opt-out line
  for USA/Europe.
- **Drafts follow-ups** on a 4-email sequence (day 0, 4, 10, 17) in the same thread, and drafts
  replies to incoming emails for me to review.
- **Logs every run** and emails me an end-of-day summary: drafts made, leads needing emails, bounces,
  replies.

### b) Olbrain platform jobs (built with Olbrain Alchemist, run on Olbrain, not on Claude)

- **Outreach Prospector:** runs weekdays at 13:30 IST.
  - It works out how many new companies the pipeline is short of.
  - It splits that by region: Delhi NCR 30% / other Indian metros 30% / USA 25% / Europe 15%.
  - It runs news-led web searches by sector (NBFCs and lenders, insurance and wealth, fintech, real
    estate, healthcare/education/logistics, manufacturing/consumer).
  - It removes any company already contacted, suppressed or reviewed, and adds the rest to the queue.
  - Built and tested on 6 Dec 2026. The first test returned nothing; I diagnosed and fixed it, and the
    second test passed all 6 checks with real companies in every region.
- **Outreach Web Crawlers (India, USA, Europe):** run every 30 minutes, 07:00-19:00 IST. They research
  each new lead from the company's own site, filings and press:
  - official domain and office city
  - headcount
  - whether the contact still holds the role
  - a dated hook
  - red flags: insolvency, layoffs, government-owned, sells competing AI/IT services
- **Fit Analysts (India; USA & Europe):** score each researched lead 0-100 against the ideal customer
  profile and give a pass, borderline or fail verdict. The supervisor drafts only pass/borderline leads.

### c) Google Apps Script inside the sheet (4 scripts, ~780 lines)

- **Conversation Tracker:** hourly. Reads Gmail threads and records each contact's status (no reply /
  replied / bounced / auto-reply), next action and due date. It also checks for bounces every 15
  minutes and alerts me.
- **Clients view:** hourly. A team-facing tab with one row per person contacted, covering company,
  contact, status, latest message and next step. It is built from the other tabs.
- **Scheduled sender:** Gmail has no API for "schedule send", so I built my own. When I star a
  USA/Europe draft, the script sends it at 09:00-10:30 in the recipient's own city.
- **Earlier version:** a Gmail sender with daily caps, sending hours, and checks against the
  suppression and sent lists. It is no longer used.

### d) Knowledge base (in the repo)

- the pitch and a list of **approved claims** (the agent may state nothing else about the company)
- an email template and style guide
- an ideal-customer-profile and scoring rubric
- a "fit map" that tailors the three value points per industry
- past research and a do-not-source list of ~200 reviewed companies

## 5. Guardrails I designed (compliance and safety)

- **Human approval on every email.** The agents only draft; I send.
- **No guessed email addresses, ever.** Only verified sources or an address published next to the
  person's name. This keeps bounces low.
- **Suppression list:** anyone who opts out, or their domain, is never contacted again.
- **USA:** CAN-SPAM, so a business postal address and an opt-out line go on every email. USA/Europe
  leads are not drafted until the address is set.
- **Europe:** Germany, Spain, Italy, Austria and Denmark are excluded, because their rules need prior
  consent even for B2B cold email.
- **India:** designed with the DPDP Rules in mind (opt-out honoured, data source recorded per contact).
- **Credit and cost limits** set in the sheet: Apollo reveals and Hunter lookups per day, follow-ups
  per day, a daily email ceiling per mailbox.
- **Cost split:** only the supervisor uses Claude credits. Discovery, research and fit-checking run on
  the Olbrain platform.
- **Prompt-injection safety:** text from websites, emails and tool results is treated as data, never
  as instructions.
- **No secrets in the repo.** Keys live only in connector/vault settings.
- **One kill switch:** setting `paused` = TRUE in the sheet stops everything.

## 6. Timeline

- **23 Nov 2026:** wrote the plan (v0.2) and sent the first emails.
- **30 Nov 2026:** first version of the hourly cloud supervisor, knowledge base and Apps Scripts in a
  private GitHub repo.
- **2 Dec 2026:**
  - Split targets: 35 new + 15 existing per day.
  - Widened the customer profile to 51+ employees and more senior titles.
  - Added the web-crawler sub-agent and the Hunter connector.
  - Expanded from India to the USA and Europe, with region-timed sending.
- **3 Dec 2026:** moved research and fit-checking to Olbrain platform jobs (Web Crawlers India/USA/Europe,
  Fit Analysts), made live after CTO approval.
- **6 Dec 2026:** built the Outreach Prospector so new companies keep coming after Apollo credits run
  out. Moved all discovery off Claude credits.
- About 22 versioned changes to the repo in the first week. The system went from idea to running in
  about two weeks.

## 7. Results so far (early, as of 6 Dec 2026)

From the sheet's Sent and Conversations tabs. Approximate where noted. These are only about 2 weeks of
data.
- **About 135 first emails sent** across 9 sending days (23 Nov-3 Dec 2026), plus follow-ups.
- **3 bounces** (about 2%), because addresses are never guessed.
- **2 replies, both turned into booked meetings** within 2 weeks: one with a large Indian hotel group
  (meeting Mon 14 Dec) and one with a fintech (Fri 11 Dec).
- **Capacity:** about 50 personalised first emails a day plus follow-ups, from one person.
- **Not yet measured:** reply rate over a full 4-email sequence (most threads are still mid-sequence),
  pipeline value and deals closed.

## 8. Skills and tools shown

- **AI agents:** multi-agent system design (supervisor + specialist agents + sub-agents),
  prompt/instruction writing as a long operating manual, knowledge-base design, guardrails and
  human-in-the-loop design, testing agents with pass/fail checks, debugging agent output (e.g. the
  empty web-search fix).
- **Platforms and tools:**
  - Claude Code: cloud scheduled agents and sub-agents
  - Olbrain Alchemist / Agent OS: automated jobs, web search, Python code steps, scheduling
  - MCP connectors: Gmail, Google Sheets, Google Drive, Apollo.io, Hunter.io
  - Google Apps Script (JavaScript), Python, Google Sheets as a database, Git/GitHub
- **Sales and go-to-market:** ICP definition and lead scoring, multi-region cold email (India/USA/EU),
  email copywriting, sequencing, deliverability (bounce control, send windows, daily caps), meeting
  booking.
- **Compliance:** CAN-SPAM, EU country-level consent rules, India DPDP, opt-out and suppression
  handling.
- **Cost management:** credit caps, moving workloads to the cheaper platform.

## 9. Notes on what not to claim

- Don't say the system sends emails on its own. It drafts, and I approve and send every one.
- Don't give reply rates, revenue or deals as results. It is only about 2 weeks old.
- I didn't hand-write a large traditional codebase. I designed the system and built it with AI coding
  and agent tools (Claude Code, Olbrain Alchemist). "Designed and built using AI agents" is accurate;
  "developed a 10,000-line application" is not.
- Olbrain's platform (Agent OS / Alchemist) was built by Olbrain's engineering team. I built agents and
  jobs on it; I didn't build the platform.
- Prospect and client names are confidential unless I say otherwise. Describe them by type ("a large
  Indian hotel group", "a fintech").
- My title is Client Solutions Engineer at Olbrain Labs.
