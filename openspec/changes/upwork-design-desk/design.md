## Context

The [proposal](proposal.md) and [specs](specs/) are approved. Katy's own profile bids first (D1), and
the lane is template sets, one-page print and slide clean-up (D3).

What already exists, checked on 2026-12-23:

- **Upwork's official connector** is connected. It shows a preview of every proposal, with the
  Connects cost and balance, and submits only after a separate confirm step.
- **Canva's connector** is connected, and the account already has reusable brand templates.
- **Nothing in the repo or the installed skills** covers finding or bidding on Upwork jobs.

Codes: **D** codes are Katy's decisions, listed in the proposal. **T** codes below are technical
choices that come with approving this design.

## Goals / Non-Goals

**Goals:**

- Katy can finish a review of three jobs on her phone in about five minutes.
- "Nothing without a yes" holds because of how the steps are built, on top of being a rule.
- Profit is worked out by a formula, never by Claude's mental arithmetic.

**Non-Goals:**

- An app, a dashboard, a database in the hub, or a new key.
- Winning on speed or volume.
- Paid placement. Boosts stay off, even when the connector suggests one.

## User flow / IA

1. **Search.** Claude checks the stop line first. Then it searches the lane and drops misfits.
2. **Draft.** For up to three jobs, it checks there is no earlier proposal or invitation, writes the
   draft, and opens Upwork's preview to get the real Connects cost. A preview sends nothing.
3. **Review.** Katy gets one message in the format below.
4. **Answer.** She replies per job: "yes 1", "edit 2: shorter", "no 3".
5. **Send.** Claude opens a fresh preview for job 1, compares it with what she approved, and confirms
   only if they match.
6. **Make.** After a win, Claude prepares the files, Katy checks them, and her yes releases them.
7. **Count.** Numbers go in the ledger. Claude asks "about how many minutes was that?" once.

### The review message

Example with **invented** details:

> **Upwork review: 2 jobs** · 51 Connects left · day 6 of 30 · running total -$24
>
> **1. Instagram template set for a bakery** (link to the job on Upwork)
>
> - **Fit:** 6 Canva templates, brand kit supplied, 2 revision rounds
> - **Money:** bid $180 · fee $27 · 9 Connects ($1.35) · about 2 hours of you ($60) · **expected
>   profit $91.65**
> - **Watch:** the client prefers past reviews, which you don't have yet
> - **Attachments:** none. Tell me if you want one.
> - **Draft:** the full proposal text, including the AI line
>
> **2.** Same layout
>
> **Skipped 14:** 9 out of lane, 3 vague, 2 ban AI
>
> Reply per job: **yes 1**, **edit 1: …** or **no 1**. No reply means nothing is sent.

**Design checks on this message:** the money line sits above the draft, because it is the quickest
reason to say no. Every state is in words, not color or icons. Job numbers stay fixed for that
review, so "yes 1" can't drift to another job.

### How each kind of job gets made

| Job            | Made with (exact skill name)                                                    | Handed over as                   | Katy checks                       | Gap                                                                 |
| -------------- | ------------------------------------------------------------------------------- | -------------------------------- | --------------------------------- | ------------------------------------------------------------------- |
| Template sets  | `canva:canva-bulk-create`, `canva:canva-edit-design`, `canva:canva-brand-check` | Canva template link              | Look, brand match, every size     | Each client needs its own template                                  |
| One-page print | `canva:canva-edit-design` or `adobe-for-creativity:adobe-design-from-template`  | Print PDF                        | Trim, bleed, small text, spelling | No skill checks print readiness, and color for press isn't checked  |
| Slide clean-up | `anthropic-skills:pptx`                                                         | The client's own PowerPoint file | Every slide opened in PowerPoint  | Skill instructions not opened yet; fonts can shift between programs |

All three also get `design:design-critique` before Katy looks. None of these has been tried on a
sample job yet, so the build includes **one practice piece per kind** before the first bid.

## Visual design / Figma

| Item                | Value                                                                               |
| ------------------- | ----------------------------------------------------------------------------------- |
| Primary file URL    | N/A, no UI. The review is a chat message, and Upwork's confirm step is Upwork's own |
| As-is frame(s)      | N/A, no UI                                                                          |
| Proposed frame(s)   | N/A, no UI                                                                          |
| Libraries / version | N/A, no UI. Any later screen uses MVDS and gets its own Figma round                 |
| Code Connect        | N/A, no code surface                                                                |
| Breakpoints         | N/A, chat message                                                                   |
| Status              | N/A, no UI                                                                          |

## Decisions

- **T1. One skill file, no code.** `skills/upwork-design-desk/SKILL.md` holds the filters, the review
  format, the send check and the stop line. An app would add upkeep before there is a paid job.
- **T2. Previews are the safety catch.** A yes is matched to the job number, text, price, attachments
  and Connects cost in that review. A second preview is compared before confirming. Any difference
  goes back to Katy. The connector's "always allow" setting stays off.
- **T3. One yes, one action.** "Yes to all" is accepted only when Katy types it in reply to a review
  she has seen. It covers that review's jobs and nothing later.
- **T4. Filters run before drafting.** Fixed price, in the lane, clear deliverables, no AI ban, and an
  expected profit above zero. Katy's time starts at a guess of 2 hours per job, then uses her
  recorded average for that kind of job.
- **T5. The ledger is a private Notion database.** Formulas work out the fee, Connects cost and
  profit, and a job with no minutes shows "time missing". Fields: job code, kind, dates, bid, fee,
  Connects, minutes, decision, result, profit. It is created only when Katy says yes to it, and
  kept apart from the BHD Labs Database, which tracks experiments.
- **T6. Upwork text is cleared within 30 days.** Drafts and job details live only in the chat that
  produced them. Claude reminds Katy at day 21 to delete finished review chats, because Claude
  can't delete them itself. Active contracts are the open question: see Risks.
- **T7. Client files follow Canva's licence.** From search excerpts: a finished design can pass to
  **one** client under a written agreement that they follow the same terms. Templates containing Pro
  content go over only as a Canva template link, never as a PDF or other file. Canva's stock
  templates can't be resold as they are. So each set starts from a blank page or Katy's own
  template, uses free or client-supplied content where possible, and the terms go in the offer.
- **T8. Replies are faster than bids.** Client messages don't wait for the daily review. Claude checks
  for them whenever Katy opens a session, and on each scheduled run if D8 adds one.

**Sources for T7** (open in the browser):
[Content License Agreement (Canva legal page)](https://www.canva.com/policies/content-license-agreement/),
[Making products for sale (Canva help article)](https://www.canva.com/help/using-canva-to-create-products-for-sale/).

## Risks / Trade-offs

| Risk                                    | What we do                                                                      | What's left                                        |
| --------------------------------------- | ------------------------------------------------------------------------------- | -------------------------------------------------- |
| No reviews yet, so clients pass         | Bid small, use practice pieces as samples if Katy approves them for her profile | May still win nothing in 60 Connects               |
| Three kinds of job spread few bids thin | Record the kind on every bid; aim the next bids at whichever gets replies       | About 2 bids per kind is too few to compare fairly |
| Rules read only as excerpts             | Read Upwork's full terms before the first send                                  | A rule may differ, and the skill is fixed first    |
| A contract runs past 30 days            | Keep job details in Upwork's own message room and reopen them there             | Needs the full terms to confirm                    |
| Slow replies lose jobs                  | T8                                                                              | Katy's yes is still the slowest step, on purpose   |
| Her time creeps up                      | Minutes are on every job and in the running total                               | Relies on her estimate                             |

**The biggest trade-off:** the wider lane (D3 B) gives more jobs to choose from, and it weakens the
answer about which kind pays. The stop summary will say so.
