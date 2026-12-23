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

1. **Search and pick.** Katy asks for a search. Claude checks the stop line, applies her filters, and
   lists every match, newest first. She picks: "draft 1 and 2". Claude never ranks or recommends.
2. **Draft.** For the jobs she picked, up to three at a time, it checks there is no earlier proposal or invitation, writes the
   draft, and opens Upwork's preview to get the real Connects cost. A preview sends nothing.
3. **Review.** Katy gets one message in the format below.
4. **Answer.** She replies per job: "yes 1", "edit 2: shorter", "no 3".
5. **Send.** Claude opens a fresh preview for job 1, compares it with what she approved, and confirms
   only if they match.
6. **Make.** After a win, Claude prepares the files, Katy checks them, and her yes releases them.
7. **Count.** Numbers go in the ledger. Claude asks "about how many minutes was that?" once.

After every step, Claude adds that turn to the step's Figma page (T9).

### The list she picks from

Each match is one line: title, link, price, Connects cost, when it was posted and what it asks for.
Below it is a count of jobs skipped after reading, such as AI bans. Upwork's search removes hourly jobs,
low budgets and other titles first, so those can't be counted. There is no "best match" and no opinion.

### The review message

Example with **invented** details:

> **Upwork review: 2 jobs** · 51 Connects left · day 6 of 30 · running total -$24
>
> **1. Instagram template set for a bakery** (link to the job on Upwork)
>
> - **Asks for:** 6 Canva templates, brand kit supplied, 2 revision rounds
> - **Money:** bid $180 · fee $27 · 9 Connects ($1.35) · about 2 hours of you ($60) · **expected
>   profit $91.65**
> - **From the post:** the client prefers past reviews, which you don't have yet
> - **Attachments:** none. Tell me if you want one.
> - **Draft:** the full proposal text, including the AI line
>
> **2.** Same layout
>
> Reply per job: **yes 1**, **edit 1: …** or **no 1**. No reply means nothing is sent.

**Design checks on this message:** the money line sits above the draft, because it is the quickest
reason to say no. Every state is in words, not color or icons. Job numbers stay fixed for that
review, so "yes 1" can't drift to another job.

### How each kind of job gets made

| Job            | Made with (exact skill name)                                                    | Handed over as                   | Katy checks                       | Gap                                                                                                        |
| -------------- | ------------------------------------------------------------------------------- | -------------------------------- | --------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Template sets  | `canva:canva-bulk-create`, `canva:canva-edit-design`, `canva:canva-brand-check` | Canva template link              | Look, brand match, every size     | Bulk creation not tried: its skill says it needs Canva Enterprise. Pages were edited one at a time instead |
| One-page print | `canva:canva-edit-design` or `adobe-for-creativity:adobe-design-from-template`  | Print PDF                        | Trim, bleed, small text, spelling | Claude's Canva export has no bleed, crop marks or CMYK. Katy downloads press files by hand                 |
| Slide clean-up | `anthropic-skills:pptx`                                                         | The client's own PowerPoint file | Every slide opened in PowerPoint  | Checked in LibreOffice only; fonts can shift, so Katy opens it in PowerPoint                               |

All three also get `design:design-critique` before Katy looks.

#### What the practice pieces showed (2026-12-23, made-up clients)

All three were built and checked in about five minutes in total, side by side. That leaves out a
real client's brief, brand files, changes and Katy's own review, so it is **not** a figure for the
ledger. `design:design-critique` and `canva:canva-brand-check` were not run on them.

- **Template set:** six matching posts, made with the Canva connector directly, not through
  `canva:canva-edit-design`. One color change failed on text and was redone. Every page kept the
  first page's hidden title, so page titles need setting before handover. Handing over by template
  link was not tried.
- **One-page print:** a US Letter flyer, also made with the Canva connector directly. Text is real
  and fonts are embedded. The exported PDF is RGB with the trim and bleed edges in the same place,
  so it suits an office printer, not a press. For a press, Katy extends the background past the edge
  and downloads from Canva with "Crop marks and bleed" and CMYK on.
- **Hidden name:** the Canva PDF carries the account owner's name as its author. Claude clears or
  corrects that field before any file goes to a client.
- **Slide clean-up:** three messy slides, made with `anthropic-skills:pptx`. The file check passed.
  A table became an editable chart, and some wording was tightened. On a real job, changing a
  client's words or swapping a table for a chart needs their yes first.

## Visual design / Figma

Katy asked for this on 2026-12-23: "I'd like figma to be verbose in this experiment, with a page for
each of these steps that right now say no ui. so I can have the option of looking back and see what
got said or asked for in every turn between me and my client."

So Figma is the **look-back record**. The review and her answers still happen in chat, and Claude
copies each turn into Figma. Every turn shows who spoke, when, what was said, and what happened next.

| Item                | Value                                                                                                                            |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Primary file URL    | [upwork-design-desk (Figma design file, opens in the browser or Figma app)](https://www.figma.com/design/DXTcGRAWWfCrT0A9Ezdaku) |
| As-is frame(s)      | `01 Current state`, frame `2:14`                                                                                                 |
| Proposed frame(s)   | Nine steps, listed below. `02.1 Index` (frame `7:241`) links to each current page                                                |
| Local component     | `Turn` on `00 Components`, set `1:74`: Katy, Claude, Client, Upwork                                                              |
| Libraries / version | MVDS Core (team library, latest on 2026-12-23): Badge, text styles, color, spacing and radius variables                          |
| Code Connect        | N/A, no code surface                                                                                                             |
| Breakpoints         | L 1024 only. This is a record read in Figma, so there is no S 480 frame                                                          |
| Status              | First version approved 2026-12-23. The `02.1` and `02.2` pages follow D10 A. All content is invented                             |

| Step           | Page                                                                                                       | Frame   |
| -------------- | ---------------------------------------------------------------------------------------------------------- | ------- |
| Search, pick   | [`02.2 Proposed — 1 Search and pick`](https://www.figma.com/design/DXTcGRAWWfCrT0A9Ezdaku?node-id=8-3)     | `8:3`   |
| Draft          | [`02 Proposed — 2 Draft and preview`](https://www.figma.com/design/DXTcGRAWWfCrT0A9Ezdaku?node-id=2-47)    | `2:47`  |
| Review         | [`02.1 Proposed — 3 Daily review`](https://www.figma.com/design/DXTcGRAWWfCrT0A9Ezdaku?node-id=7-124)      | `7:124` |
| Answer         | [`02 Proposed — 4 Katy's answer`](https://www.figma.com/design/DXTcGRAWWfCrT0A9Ezdaku?node-id=2-89)        | `2:89`  |
| Send           | [`02 Proposed — 5 Send check`](https://www.figma.com/design/DXTcGRAWWfCrT0A9Ezdaku?node-id=2-117)          | `2:117` |
| Client replies | [`02 Proposed — 6 Client messages`](https://www.figma.com/design/DXTcGRAWWfCrT0A9Ezdaku?node-id=2-138)     | `2:138` |
| Make           | [`02 Proposed — 7 Make and file check`](https://www.figma.com/design/DXTcGRAWWfCrT0A9Ezdaku?node-id=2-187) | `2:187` |
| Count          | [`02.1 Proposed — 8 Ledger`](https://www.figma.com/design/DXTcGRAWWfCrT0A9Ezdaku?node-id=7-145)            | `7:145` |
| Stop           | [`02 Proposed — 9 Stop summary`](https://www.figma.com/design/DXTcGRAWWfCrT0A9Ezdaku?node-id=2-243)        | `2:243` |

A filled-in practice record is on `Test job 3 · Client messages (made up)`, frame `10:50`.

Earlier versions (`2:26`, `7:96`, `2:68`, `2:215`) stay in the file, unchanged. `02.2` fixes the
skipped count, which had included jobs Upwork filters out before Claude sees them.

**Page convention:** a built page is never edited in place, apart from `02.1 Index`, whose links are
kept current. A change to this design gets a `02.1` page.
Once real work starts, each review and each client gets a new page, such as `R07 · Daily review` or
`Job 3 · Client messages`. New turns are added to the end of that client's page; old turns stay as
they were, apart from what is cleared when a job closes.

## Terms check (task 3.1)

Read in full on 2026-12-23, from PDFs Katy saved:
[Upwork API & MCP Terms of Use (legal page, opens in the browser)](https://www.upwork.com/legal#apimcpterms) and
[Canva's Content License Agreement (legal page, opens in the browser)](https://www.canva.com/policies/content-license-agreement/).
Also read in full that day, from [Upwork's Legal Center (legal page, opens in the browser)](https://www.upwork.com/legal):
User Agreement v8.2, Terms of Use v4.12, Fixed-Price Escrow Instructions v4.9, Optional Service Contract
Terms v1.7, Freelancer Membership Agreement v5.7 and Fee Agreement v12.8. Not read: the agreements for
programs this work doesn't use, and the Privacy Policy, whose PDF is only a link. The API & MCP API & MCP terms win where they
conflict (22.2). This is a plain reading, not legal advice. The terms apply to anyone who connects to
Upwork's connector, so they apply here.

### Conflicts with the first design, and the fixes (settled by D10 A)

| Rule                                                                                                                                                                                                                          | What the first design did                                               | Fix made                                                                                                                          |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| **5.9** An agent can't pick, rank, score or recommend job posts or proposals by criteria it sets itself. It may show jobs using only the person's own search or filter criteria, and act on a specific post the person picked | Claude judges fit, drops "vague" jobs and drafts for the three it likes | **D10.** Katy sets the filters. Claude lists every match in Upwork's order. She picks, then Claude drafts                         |
| **5.8(a), (d)** An agent can't accept binding agreements, or fund, withdraw or carry out payment actions                                                                                                                      | The spec lets Claude accept an offer or buy something after Katy's yes  | Katy does these herself on Upwork: offers, contract terms, buying Connects, withdrawals. Claude can summarize and remind          |
| **4.1** Searches must be a specific task the person directed, not continuous monitoring                                                                                                                                       | D8 A moves to a weekday schedule after five searches                    | Katy starts every search. No schedule unless Upwork confirms one in writing. Its FAQ excerpt allows one, but the terms are vaguer |
| **8.6** Connector results stay in an AI system only for the immediate task, 30 days at most                                                                                                                                   | T6 reminds Katy to delete chats at day 21                               | Remind her as soon as a job is lost or closed. 30 days is the outer limit                                                         |
| **10.6** Keep a log of each agent action: who approved it, which agent, what permission. Upwork can ask for it within 5 business days                                                                                         | No log is planned                                                       | Add an action log to the private ledger: time, job code, action, her yes. No client content                                       |

### Second reading: User Agreement, Terms of Use and contract terms

Nothing here stops the design. The skill now follows each rule below.

| Rule                                                                                                                                                               | What it changes                                                                                                                  |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| **User Agreement 7.2** Before a contract, no contact details in a profile, proposal, message or file, including anything that leads to them, such as a website     | **D7's first pick changes:** the profile doesn't name BHD Labs. Samples go as an image or PDF, not a link                        |
| **User Agreement 2.4** Unless she opts out, Upwork may train AI on what she sends and receives, client work included, and she vouches for the rights               | She can't give that right for Canva's content or a client's files, so she opts out before any client file moves (task 2.9)       |
| **Optional Service Contract Terms 6, 7** These apply unless both sides agree otherwise. The client owns the finished work, and gets a list of anything third-party | The Canva licence line goes in the proposal, each delivery lists fonts and stock, and no client work goes in a portfolio unasked |
| **User Agreement 3.3, Optional Terms 6.3, 7** Client material is confidential, and is returned or destroyed at the end or when asked                               | Files are cleared from Canva and Figma too. Anything marked confidential waits for the client's written OK                       |
| **Escrow 4.1, 4.2, 4.4, 6, 7** Late replies can lose the money: 7 days for messages and cancellations, 5 for a dispute, 24 hours' notice of a missed deadline      | The skill tracks these dates and Katy submits work for payment, which starts the client's 14-day clock                           |
| **Terms of Use 3.2** AI can't be used where a client restricts it                                                                                                  | Already covered by the filters and the "no AI" rule                                                                              |
| **Terms of Use 3.5** No robots or access outside Upwork's own interface without permission                                                                         | The official connector is that permission, under the API & MCP terms                                                             |
| **Membership 2, User Agreement 1.6** Upwork can ask for ID at any time, and it may cost Connects that aren't refunded                                              | D6 stays A. An ID request could use Connects that proposals need                                                                 |

**Unclear:** the terms don't say whether using Claude or Canva on ordinary client files counts as sharing
them. The AI line tells clients before they hire, but it isn't a client's written OK.

### Confirmed, no conflict

- **Drafting and sending after a yes is allowed** (4.1, 5.9b).
- **AI disclosure is required** at the outset and when asked (9.7). D5 stays, and the line can't be dropped.
- **Figma isn't under the 30-day limit** (8.6), because it isn't an AI system. Copies saved there last
  only as long as the job needs them. Katy's own notes and proposal text can stay. It is unclear
  whether Claude's summaries of client messages count as her notes, so they are **cleared when the
  job closes**, and the Figma file is shared with nobody.
- **Upwork results never go into** memory notes, project knowledge or anything that trains AI (5.3, 8.6).
  Katy checks that model training is off in her Claude and Figma settings.
- **Only the connector is used to read Upwork.** No screenshots, extensions or page copying (5.2).
- **No contact or payment outside Upwork** (5.12).
- **Upwork can end access at any time** (17.4). Stored Upwork content is then deleted within 30 days.
- **Worth knowing: 14.2** bars charging for an app, or output that depends on the connector, without
  consent. Its heading is about developers charging Upwork users for an app, so this reads it as not
  covering design work sold on Upwork. The wording is broad enough to ask Upwork about.

### Canva

- **One design, one client** (4A), with a written agreement that the client follows Canva's terms. Katy
  stays liable. So each client gets their own design, and the terms go in the offer.
- **Templates with Canva content are for use on Canva only** (5.5). T7's template link rule stands.
- **Canva content can't be part of a logo or trademark**, fonts excepted (9.2).
- **Not for client work:** Education, Disney, "Editorial Use Only" and non-commercial music content.
- **Canva fonts stay in Canva** and its exports (9A), so they aren't moved into a client's PowerPoint file.
- **No Canva stock content goes into AI tools** (9.14). Sets use text, shapes and the client's own files.

## Decisions

- **T1. One skill file, no code.** `skills/upwork-design-desk/SKILL.md` holds the filters, the review
  format, the send check and the stop line. An app would add upkeep before there is a paid job.
- **T2. Previews are the safety catch.** A yes is matched to the job number, text, price, attachments
  and Connects cost in that review. A second preview is compared before confirming. **Client messages have no
  preview:** Upwork's message tool sends at once. So Claude compares the text and the room with the
  approved draft first, sends once, then checks that it appears. Any difference
  goes back to Katy. The connector's "always allow" setting stays off. If a send fails, Claude checks
  Katy's sent proposals and Connects balance. If neither shows it, Claude doesn't keep retrying and
  Katy contacts Upwork Support, as
  [Upwork's AI agents article (opens in the browser)](https://support.upwork.com/hc/en-us/articles/55446516654611-How-to-use-Upwork-with-AI-agents-through-MCP) says.
- **T3. One yes, one action.** "Yes to all" is accepted only when Katy types it in reply to a review
  she has seen. It covers that review's jobs and nothing later.
- **T4. The filters are Katy's, and each is a yes or no check.** Pay type, lowest budget, words in the
  title, no AI ban, not already applied to and, for now, no job success score asked for (Katy has none
  yet). The values are D11 A. Vague briefs and low profit are no
  longer dropped by Claude: she sees the facts and decides. Katy's time starts at a guess of 2 hours per job, then uses her
  recorded average for that kind of job.
- **T5. The ledger is a private Notion database.** Formulas work out the fee, Connects cost and
  profit, and a job with no minutes shows "time missing". Fields: job code, kind, dates, bid, fee,
  Connects, minutes, decision, result, profit. It is created only when Katy says yes to it, and
  kept apart from the BHD Labs Database, which tracks experiments.
- **T6. Upwork text is cleared when a job closes, and within 30 days at most.** Job posts and clients' exact words live only in the
  chat that read them, and on Upwork. The Figma record follows T9. Claude reminds Katy to delete the chats as each job is lost, skipped or closed,
  because Claude can't delete them itself. A job still open near 30 days moves to a new chat, read
  again from Upwork.
- **T7. Client files follow Canva's licence.** From search excerpts: a finished design can pass to
  **one** client under a written agreement that they follow the same terms. Templates containing Pro
  content go over only as a Canva template link, never as a PDF or other file. Canva's stock
  templates can't be resold as they are. So each set starts from a blank page or Katy's own
  template, uses free or client-supplied content where possible, and the terms go in the offer.
- **T8. Replies are faster than bids.** Client messages don't wait for the daily review. Claude checks
  for them when Katy asks. Claude never
  checks in a loop: [Upwork's bots article (opens in the browser)](https://support.upwork.com/hc/en-us/articles/43342677368467-Use-bots-and-other-automation-properly)
  lists background polling as a reason accounts get flagged.

- **T9. Figma keeps Katy's side in full and the client's side as a summary (D9 A, decided 2026-12-23).** Drafts,
  edits, Katy's answers and the text sent are kept word for word. Each client turn gets a plain
  summary, the time, and a link to the exact words on Upwork. Two reasons: Upwork's connector limits
  how long its data can be kept (30 days without written consent), and a client's words are theirs.
  Clients appear as "Job 3", never by name, and quotes of a client inside Katy's drafts are left out.
  The file isn't shared by public link. The terms don't settle whether summaries count as Upwork data, so they are
  cleared when the job closes.

**Sources for T7** (open in the browser):
[Content License Agreement (Canva legal page)](https://www.canva.com/policies/content-license-agreement/),
[Making products for sale (Canva help article)](https://www.canva.com/help/using-canva-to-create-products-for-sale/).

## Risks / Trade-offs

| Risk                                    | What we do                                                                      | What's left                                        |
| --------------------------------------- | ------------------------------------------------------------------------------- | -------------------------------------------------- |
| No reviews yet, so clients pass         | Bid small, use practice pieces as samples if Katy approves them for her profile | May still win nothing in 60 Connects               |
| Three kinds of job spread few bids thin | Record the kind on every bid; aim the next bids at whichever gets replies       | About 2 bids per kind is too few to compare fairly |
| A reply comes too late to keep escrow   | The skill tracks each date and suggests a check every 2 days on open jobs       | Claude can't watch for messages, so Katy must ask  |
| A contract runs past 30 days            | Keep job details in Upwork's own message room and reopen them there             | Rereading takes a little longer                    |
| A Figma summary misses a detail         | Every client turn links to the exact words on Upwork                            | Looking back at exact words needs Upwork access    |
| Picking adds a reply, and a long list   | Ten at a time; Katy tightens her filters if the list drags                      | Less hands-off than she first asked for            |
| Slow replies lose jobs                  | T8                                                                              | Katy's yes is still the slowest step, on purpose   |
| Her time creeps up                      | Minutes are on every job and in the running total                               | Relies on her estimate                             |

**The biggest trade-off:** the wider lane (D3 B) gives more jobs to choose from, and it weakens the
answer about which kind pays. The stop summary will say so.
