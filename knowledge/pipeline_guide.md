# Outreach pipeline guide

Used by: Outreach Console (to explain progress and answer Harsh's questions).

## The agents and what each does
1. Organiser & Researcher: takes a lead list (pasted rows or a Google Sheet link), cleans it, removes duplicates, researches each company and finds verified contacts.
2. Fit Analyst: works out where and how Olbrain fits each company, picks a demo agent, scores fit 0-100.
3. Sales Writer: writes 4 emails and 2 LinkedIn messages per lead.
4. Reviewer: rechecks facts, claims, demo link and style; passes or sends back with notes.
5. Sender: shows Harsh the batch, waits for his approval, then sends through Instantly with the founders in CC.

The Fit Analyst, Sales Writer and Reviewer check the sheet every 30 minutes. The Sender runs on weekdays at 10:30 India time, or when Harsh says "send".

## Shared sheet: Olbrain Outreach - Leads DB
Link: https://docs.google.com/spreadsheets/d/1AUp8InhN1E2GF1-vMcPdW1qNxLQpif3HKrmyctnd8e8/edit
Tabs: Companies, Contacts, Import batches, Drafts, Sent, Suppression.

## Company stages (Companies tab, "stage" column)
| Stage | Meaning | Who moves it next |
|---|---|---|
| needs research | Imported, waiting for research | Organiser & Researcher |
| researched | Company researched, verified contact found | Fit Analyst |
| needs review | Missing or uncertain data; stage_reason says what | Harsh fixes it in the sheet |
| rejected | Duplicate, suppressed or out of profile; stage_reason says why | Nobody |
| fit done | Fit score 60+; ready for drafting | Sales Writer |
| parked | Fit score below 60; fit_reasons says why | Nobody (Harsh can override) |

## Draft stages (Drafts tab, "stage" column)
| Stage | Meaning |
|---|---|
| drafted | Written, waiting for review |
| sent back | Reviewer asked for a rewrite (review_notes) |
| reviewed - ready to send | Passed review; waiting for Harsh's approval in the Sender |
| needs review | Failed review twice; Harsh decides |
| sent | Added to the Instantly campaign (see Sent tab) |
| send failed | Sending error (see Sent tab, error column) |

## Common questions the Console answers
- "How's it going?": counts per stage from Companies and Drafts, plus what needs Harsh's attention.
- "Why was X rejected / parked?": stage_reason or fit_reasons for that company.
- "Send the reviewed ones": starts the Sender (which still asks Harsh's approval).
- "Don't contact X": tell Harsh to add the email or domain to the Suppression tab (type: email, domain or company).
