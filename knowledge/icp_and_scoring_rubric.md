# Ideal customer profile and fit scoring rubric

Used by: Fit Analyst (scores), Reviewer (checks the score holds), Outreach Console (explains scores).

## Who we target
Companies in India (Delhi NCR, Bengaluru, Mumbai, Hyderabad), the USA and Europe's business hubs (see Settings
`icp_locations`; widened by Harsh on 2 Dec 2026), 51+ employees, growing fast enough that repetitive work (approvals, reports, follow-ups,
documentation, handovers, onboarding, routine queries) is piling up across departments. Agent OS is sold to the
whole company, so the buyer is a decision maker, not a single team.

Update 28 Nov 2026 (Harsh): "we don't just have to target finance companies. any company which needs agentic ai
infrastructure is fine." Finance stays priority 1, but any industry with several departments and repetitive work qualifies.

Update 2 Dec 2026 (Harsh): no upper size limit (51+ employees); locations add Faridabad and Ghaziabad; contact titles
widened to all C-level, founders, MD, President, Business Head, VP/SVP/EVP, Director and function heads. Half of each
day's target goes to companies already contacted: follow-ups in the same thread or a different senior person at the
same company (see SUPERVISOR.md, "Daily split").

### Priority segments (in order)
1. Lending and BFSI: NBFCs, digital lenders, loan marketplaces, collections/recovery companies, fintech platforms
2. PropTech, real estate platforms and other multi-business-line groups
3. Other fast-growing Indian companies with several departments (SaaS, healthcare chains, education, logistics, D2C at scale)

### Location
Delhi NCR (Gurugram, Noida, New Delhi, Faridabad, Ghaziabad) gets the in-person coffee ask; Bengaluru, Mumbai and
Hyderabad, US hubs (SF Bay Area, NYC, Boston, LA, Seattle, Austin, Chicago, Dallas, Miami, Atlanta, Denver, DC) and
European hubs (London, Dublin, Amsterdam, Paris, Stockholm) get a call ask. Germany, Spain, Italy and
Austria are excluded until legal confirms cold B2B email is allowed there; Denmark is excluded (Harsh, 2 Dec 2026:
Danish law needs prior consent even for B2B email). Region shares: Settings `region_mix`.

### Contacts
- Priority A (decision makers): CEO, Founder, Co-founder, MD, COO.
- Priority B (champions): CTO, CDO, Head of Engineering/Operations/People/Product/Digital Transformation.

### Out of profile (park, do not draft)
- Fewer than 50 employees, or no working website
- Government bodies and PSUs; companies in insolvency
- IT services vendors and companies whose core business is selling AI agents or automation software
- Companies with no office in any Settings `icp_locations` city
- Companies already contacted (any contact in the Sent tab) unless the stage is an escalation

## Fit score (0-100)
Six fixed fields. Each needs evidence from the research; no evidence = 0 for that field.

| Field | Points | How to judge |
|---|---|---|
| segment_match | 0-20 | 20 = priority 1, 15 = priority 2, 10 = priority 3, 0 = other |
| size_band | 0-15 | 15 = 51-5,000 employees, 8 = 20-50 or 5,001-20,000, 0 = outside or unknown |
| automation_need | 0-25 | 25 = several departments with clear repetitive load (many branches, multiple business lines, heavy compliance/documentation, fast hiring), 15 = one clear area, 5 = weak signs |
| buying_signal | 0-20 | Recent funding round, unicorn or IPO plans (10), expansion: new branches, markets, acquisition (5), hiring at scale or a leader focused on AI/digital transformation (5) |
| office_reachable | 0-10 | 10 = office in any Settings `icp_locations` city, 0 = unknown or elsewhere |
| contact_quality | 0-10 | 10 = priority A contact with an email, 5 = priority B contact with an email, 0 = no email yet |

- **60 or more:** stage `fit done` (goes to the Sales Writer).
- **Below 60:** stage `parked`, with the reasons.
- A contact with no email cannot be drafted: stage `needs email` until Harsh adds one.
- Never raise a score without evidence. When unsure between two values, take the lower one.

## Evidence examples
- "Raised INR 100 Cr Series B in Oct 2026 to open more branches (YourStory)" -> buying signal + expansion
- "164 branches, hiring field teams" -> automation_need (HR, operations paperwork across branches)
- "Four business lines: Square Yards, Urban Money, Azuro, Interior Company" -> automation_need (cross-business coordination)
- "Acquired Arrise; 40% revenue growth FY24-25" -> buying signal
- "Office: Sohna Road, Gurugram" -> office_reachable 10
