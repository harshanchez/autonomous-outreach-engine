# Email template and style rules

Used by: Sales Writer (writes to these rules), Reviewer (checks every draft against them).
Based on the five emails Alok sent on 23 Nov 2026 (Baysys, Square Yards, Credgenics, Seeds Fincap, Hero FinCorp).

## Who gets an email
- One person per company at a time: the most senior relevant contact first (CEO/Founder/COO/MD, then CTO/CDO/Head of Operations/People/Product).
- Never CC the prospect's colleagues. Every person gets their own email.
- The next contact at the same company is drafted only after 4 days with no reply. It adds one line: "I've also written to {first contact's first name} about this."

## Subject line
- Under 8 words. Reads like a note from a colleague, not an advert.
- A question or a specific hook about their business: "Where do Baysys's best hours go?", "Unicorn done. Now the paperwork?", "164 branches and counting. Who does the paperwork?", "Quick question on Hero FinCorp's handovers".
- Never the words Olbrain, Agent OS, AI, automate/automation as a promise, "faster", "better", "boost", or a fake "Re:"/"Fwd:".

## Email 1 (day 0): structure
```
Hi {first_name},

{Hook: 2-3 sentences. One specific, recent fact from the research (funding, unicorn, IPO, branch count,
acquisition, growth, launch) and the repetitive work it puts on the reader's team or the whole company.}

At Olbrain, we built Agent OS {to give that time back / so your teams don't drown in it / for exactly those gaps}:

• Agents for every department. {The departments that matter to them} each get specialised AI agents for their
  repetitive work, from {two examples tied to their business} to {...}, with a supervising agent keeping each
  team's work in order.

• A Machine Brain for the whole business. It analyses every team{, branch / business line} and the company as a
  whole, surfacing patterns and bottlenecks too complex for any one person to track{, tailored ending}.

• Security first. Everything stays encrypted on our secure cloud, {because/so} {the sensitive data they hold:
  borrower data, home buyers' financial data, employee data} {deserves nothing less / remains protected}.

{Optional one line tied to the reader's role, e.g. "You're leading AI-driven growth at Hero FinCorp, and I'd value
your view on where this could help most."}

Worth a coffee with Alok at your {office city or area} office? We'll bring the questions, you bring the bottlenecks.

Best,
Harsh Vijay
Client Solutions Engineer, Olbrain
```
(Since 26 Nov 2026 emails are written and signed by Harsh, with Alok in CC. Emails 2-4 end "Best, Harsh"; email 2 asks for "a coffee with Alok".)

## Region rules (Harsh, 2 Dec 2026: leads now also from Bengaluru, Mumbai, Hyderabad, US hubs and European hubs)
The template above is for **Delhi NCR**. Swap only the meeting ask, the follow-up asks and the footer by region:

| Region | Email 1 ask | Email 2 ask | Email 3 offer |
|---|---|---|---|
| Delhi NCR | Worth a coffee with Alok at your {city} office? We'll bring the questions, you bring the bottlenecks. | Would a coffee with Alok next week work? | Alok and I are happy to come by your office whenever suits you. |
| Bengaluru, Mumbai, Hyderabad | Worth a 20-minute call with us? We'll bring the questions, you bring the bottlenecks. | Would a 20-minute call with us next week work? | We're happy to set up a short call whenever suits you. |
| USA, Europe | Worth a 20-minute video call with us? We'll bring the questions, you bring the bottlenecks. | Would a 20-minute video call with us next week work? | We're happy to set up a short video call at a time that suits you. |

Harsh (2 Dec 2026): "Meeting ask is with us, coffee line is only suitable for Delhi NCR." Outside Delhi NCR never
mention coffee or visiting their office, and the ask is with "us" (Harsh and Alok), not Alok alone.

- **USA and Europe only, every email (1-4):** after the signature add a blank line, then
  `{postal_address from Settings}` and the line `If this isn't relevant, just reply "no" and I won't write again.`
  If Settings `postal_address` is empty, do not draft USA/Europe emails at all (US CAN-SPAM needs it).
- **Language:** India: Indian business English. USA: US spelling (organize, program), no Indian terms (lakh, crore:
  convert to million/billion only if the source gives the converted figure, else describe without the number).
  Europe/UK: UK spelling.
- Never claim anything about data location, GDPR or other regulations (see approved claims).
- If the research shows the company has no office in any Settings `icp_locations` city, do not draft.
- Sending time: Harsh stars USA/Europe drafts in Gmail and ScheduledSender.gs sends them at the recipient's morning (Indian drafts he sends himself); for reference, list USA/Europe drafts separately in the end-of-day summary. If sending by hand, use Gmail
  "Schedule send" so each lands in the recipient's morning: USA East 19:30-21:30 IST, USA West 22:30-23:30 IST,
  UK/Ireland 13:30-15:30 IST, rest of Europe 12:30-14:30 IST.

## Style rules
- 130-180 words in the body (USA/Europe footer not counted). Plain text; the three bullets use "•".
- Confident, warm, specific. No hype. Spelling per the region rules above.
- Never use: "revolutionise", "game-changer", "cutting-edge", "synergy", "leverage", "bureaucratic", "I hope this email finds you well", exclamation marks, emojis.
- Use the first name and the company name exactly as in the research.
- Only Olbrain claims from the approved claims file. Prospect facts only from the research.
- No links and no attachments in email 1.
- The office city must come from the research. If unknown, write "Worth a coffee at your office?".

## Email 2 (day 4): demo follow-up, reply in the same thread
Subject: re: {subject_1}
Hi {first_name}, following up on my note about {the pain named in email 1}. {If the demo map has a link: "Here's a live agent you can try in two minutes: {demo_link} ({what_to_try})." Otherwise: "Happy to show you live agents built for a business like {company} when we meet."} Would a coffee with Alok next week work?
Best, Harsh
(Under 80 words.)

## Email 3 (day 10): short check-in
Subject: re: {subject_1}
Hi {first_name}, if {pain area} isn't a priority right now, just say so and I'll close the loop. Otherwise, Alok and I are happy to come by your office whenever suits you.
Best, Harsh

## Email 4 (day 17): polite close
Subject: closing the loop
Hi {first_name}, I haven't heard back, so I'll assume the timing isn't right and won't follow up again. If things change, a reply to this email reaches me directly.
Best, Harsh

## Replies and forwards
- When a prospect forwards the email or adds someone from a different company domain (e.g. anil.jain@peoplehome.in looping in siddharth.khanna@weaverhfc.com), first check how that organisation relates to the prospect: parent, subsidiary, group company, partner or agency. Note it in the reply notes.
- Address the reply to the new person, thank the one who looped them in, and frame the pitch for the new person's organisation (for a parent group, speak to the whole group, e.g. "People Home and Centrum under Weaver").
- Never assume the new person's title; ask for times rather than proposing Alok's slots.

## LinkedIn (drafts only; sent by hand)
- Connection note, under 200 characters, referencing the same hook as email 1.
- Follow-up DM after connecting, under 300 characters: the hook, Agent OS in one line, and the coffee ask.
