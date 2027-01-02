## Human anchor

> "help me set up an experiment -- I want set up my freelancer upwork account to run
> autonomously except for a few light reviews on my side. The goal is to see if I can win work
> for simple, repeatable design tasks that turn a profit. I think maybe setting up the
> freelancer side as BHD Labs and Katy as the main person would be a good split of keeping me
> public and private."
> (founder, 2026-12-23)

**Experiment statement (proposed):** I'm attempting to run my Upwork freelancer account mostly
on autopilot to win simple, repeatable design tasks that turn a profit.

## Outcomes

- **Who:** Katy, as the freelancer. The buyers are small clients who need a templated design job
  done: a social template set, a one-page print piece, a slide clean-up.
- **Job:** Claude lists jobs that match Katy's filters, drafts proposals and messages for the ones
  she picks, and prepares the design files. Katy picks, reads a short review and says yes or no.
- **Done when:**
  - Katy gets one review a day at most. Each job in it shows the job link, what it asks for, the
    price, the Connects cost and balance, and the full draft.
  - Nothing is sent, spent or changed on Upwork without Katy's yes to that specific item.
  - One paid job has been delivered and its real profit is known, or the experiment has reached
    its stop line (D4) with a clear answer about why not.
  - Katy's review minutes are counted, so "light" is a number.
- **Not doing:**
  - Sending proposals or client messages unattended. "Always allow" stays off in the Upwork
    connector.
  - Buying Connects, a plan, a boost or a badge without her yes.
  - Editing the Upwork profile without her yes.
  - Browser bots, scrapers or extensions. Only Upwork's official connector.
  - Bidding on jobs that ban AI, or jobs that exclude agencies if an agency is ever used.
  - Logos, custom web builds, or anything needing open-ended discovery.
  - The "Beck Harris Design" client account. It stays unopened.
  - Building any screen (see Impact).

## Why

Upwork now lets an AI assistant search jobs and draft proposals through an official connector,
as long as the person confirms each submission. That is the same split Katy described: the
machine does the looking and drafting, and she does the light review.

**What could sink it**

- **No track record.** The account has no contracts or reviews, and some clients filter on both.
- **Thin prices.** Many posts are $10-60 an hour, so a job only pays if it repeats.
- **Few tries.** A small live sample on 2026-12-23 suggests 60 free Connects buys about 5 to 8
  proposals. That can show whether the process works. It is too few to prove a win rate.

**What "profit" means here (proposed)**

Price, minus Upwork's fee, minus every Connect spent so far at $0.15, minus Katy's minutes at an
hourly value. A worked example, using invented inputs:

| Line                                                       | Amount     |
| ---------------------------------------------------------- | ---------- |
| Fixed-price job                                            | $150.00    |
| Upwork fee at the 15% maximum                              | -$22.50    |
| All 60 Connects at $0.15 (free ones counted at full price) | -$9.00     |
| 2 hours of Katy's time at $30                              | -$60.00    |
| **Profit**                                                 | **$58.50** |

At 4 hours of her time, the same job loses $1.50. **Her time decides this**, more than fees do.

## Upwork's rules, checked

**How these were checked:** on 2026-12-23, from search summaries and excerpts of Upwork's own
pages. Since then, the AI agents article, the bots article and the API and MCP terms have been read in
full; see the terms check in [design.md](design.md). **The other pages haven't.**
Read the linked page before relying on exact wording. All links open in the browser.

### 1. BHD Labs as an agency, Katy as the named freelancer

- **Allowed.** An agency is created from an existing freelancer account.
- **It doesn't hide Katy.** The agency page publicly links to the owner's freelancer profile.
- **It costs money to bid.** The free agency plan can't bid on ordinary jobs. Agency Plus is
  $19.99 a month.
- **It can't use the 60 free Connects.** Agency and freelancer balances are separate.
- **BHD Labs can't be the freelancer's name.** Freelancer profiles need a real name.
- **Her own profile is already fairly private.** The public name is shortened to "Katy H.". A
  profile set to private stays out of search, and a client still sees it when she applies.
  Clients see her full verified name once there is a contract.
- **Not confirmed:** whether her name prints on an agency's proposal, and whether work history
  carries over to an agency.

Sources:
[Creating an agency (Upwork help article)](https://support.upwork.com/hc/en-us/articles/211067598-How-to-create-an-agency),
[Agency Plus plan (Upwork help article)](https://support.upwork.com/hc/en-us/articles/211062958-About-the-Agency-Plus-plan-on-Upwork),
[Agency profile (Upwork help article)](https://support.upwork.com/hc/en-us/articles/360009646433-Agency-profile),
[Who sees your profile (Upwork help article)](https://support.upwork.com/hc/en-us/articles/211060298-How-to-control-who-sees-your-Upwork-profile),
[Verified name (Upwork help article)](https://support.upwork.com/hc/en-us/articles/360038162013-Verified-name).

### 2. AI-drafted proposals and client messages

- **Claude can't choose the jobs.** The API and MCP terms (5.9) bar an assistant from picking, ranking
  or recommending job posts by its own criteria. Katy sets the filters and picks (D10).
- **Drafting is allowed** through Upwork's official connector. The person reviews and explicitly
  confirms before a proposal is submitted.
- **Say that AI helped.** Section 9.7 of Upwork's API and MCP terms covers content a user would
  reasonably take as human-written. It requires disclosure at the outset, and again if asked.
  The duty is written for the app or its developer. Whether Katy's own review removes it is
  **unclear**, so this proposal treats disclosure as required.
- **Some clients ban AI.** Those jobs are skipped, never argued with.
- **No bots or bulk sending.** Penalties run from a warning to a ban.
- **Upwork's data can't be kept.** Connector results may be held only for the immediate task, and
  never past 30 days without Upwork's written consent. Job posts and client messages therefore
  stay out of this public repo and out of any log. Only Katy's own numbers and decisions are kept.
  The review chats will contain job text too, so the design step has to say how those are cleared.
- **Katy starts every search.** Upwork's FAQ says an assistant that supports scheduled tasks
  can run a search on the person's criteria, within the rate limits. Sending still needs a person.
  Upwork's bots article, read in full on 2026-12-23, also warns that background polling can get an
  account flagged. The full API and MCP terms allow a specific task the person directed, not continuous
  monitoring (4.1). So no schedule is added unless Upwork confirms one in writing.

Sources:
[Using Upwork with AI agents (Upwork help article)](https://support.upwork.com/hc/en-us/articles/55446516654611-How-to-use-Upwork-with-AI-agents-through-MCP),
[API and MCP terms (Upwork Legal Center page)](https://www.upwork.com/legal),
[Upwork connector FAQ (Upwork page)](https://www.upwork.com/ai/mcp),
[Bots and automation (Upwork help article)](https://support.upwork.com/hc/en-us/articles/43342677368467-Use-bots-and-other-automation-properly),
[Connector rate limits (Upwork help article)](https://support.upwork.com/hc/en-us/articles/56577997707923-Rate-limits-for-Upwork-MCP).

### 3. ID verification

- **Not blocking today.** ID isn't verified, and the connector reports the account can submit
  proposals.
- **Upwork can ask at any time**, with about 7 days to finish. Missing that can stop proposals
  and withdrawals.
- **Volunteering early costs 35 Connects**, more than half of the 60. One article says the badge
  mostly appears only after a first contract.
- **Only Katy can do it.** It needs a current government ID, and possibly proof of address and a
  photo or video check. Her payout account name must match her ID.

Sources:
[Verifying as a freelancer (Upwork help article)](https://support.upwork.com/hc/en-us/articles/360001176427-How-to-verify-your-identity-as-a-freelancer),
[Government ID and address (Upwork help article)](https://support.upwork.com/hc/en-us/articles/211067788-How-to-verify-your-identity-with-a-government-ID-and-proof-of-address),
[Name mismatch with payout (Upwork help article)](https://support.upwork.com/hc/en-us/articles/211063768-What-to-do-if-your-Upwork-account-and-withdrawal-method-are-under-different-names).

## What changes

1. **Find and pick.** Katy asks for a search. Claude applies her filters for the agreed lane (D3:
   social and Canva template sets, one-page print, slide clean-up) and lists every match. She picks.
2. **Draft.** For each job she picked, at most three at a time, it writes the proposal, price and AI
   disclosure line.
3. **Light review.** Katy gets one message and answers yes, edit or no **per job**. A yes covers
   that one proposal and its Connects, and nothing else.
4. **Send.** Claude submits what she approved through Upwork's own confirm step. Client replies
   follow the same rule: draft, her yes, send.
5. **Make.** After a win, Claude prepares the files. Katy checks them before the client sees them.
6. **Count.** Claude logs price, fee, Connects, review minutes and profit, with no client content.

### Skills this would use

No installed skill covers Upwork. That is **the main gap**, and this change would add one:
`skills/upwork-design-desk/SKILL.md`.

| Skill (exact name)                                | Used for                       | Source            | Gap                                                                          |
| ------------------------------------------------- | ------------------------------ | ----------------- | ---------------------------------------------------------------------------- |
| `upwork-design-desk`                              | Steps 1 to 4 and 6             | New, in this repo | Doesn't exist yet                                                            |
| `small-business:proposal-builder`                 | Naming what a brief leaves out | Installed plugin  | Makes a DOCX or PDF quote, not an Upwork proposal; prices from past invoices |
| `brand-voice:brand-voice-enforcement`             | Making drafts sound like Katy  | Installed plugin  | Needs written voice guidelines; stops and asks without them                  |
| `canva:canva-bulk-create`                         | Template sets from a table     | Installed plugin  | Needs a Canva brand template with autofill fields                            |
| `canva:canva-edit-design`                         | Edits and refreshes            | Installed plugin  | Its written limits look older than the connected Canva tools; not run yet    |
| `canva:canva-brand-check`                         | Brand check before delivery    | Installed plugin  | Often a visual comparison only; needs the client's colors and fonts          |
| `adobe-for-creativity:adobe-design-from-template` | One-page print and social      | Installed plugin  | Needs an Adobe sign-in; not tested                                           |
| `design:design-critique`                          | Quality check before Katy's    | Installed plugin  | General feedback, not a print-ready check                                    |

The installed skills were checked by reading the opening part of their instructions. None has been
run for this. `small-business:lead-triage` was considered and left out: it scores HubSpot leads.
Canva's licence terms for client templates are covered in [design.md](design.md). Adobe's are
**still unchecked**.

## Decisions

**D1 is decided: A** (Katy, 2026-12-23: "I approve the Upwork proposal with my own profile bidding
first. Write the specs."). **D3 is decided: B**, with the specs approved (Katy, 2026-12-23: "I approve
the upwork specs, but for both 1 and 2 in terms of project types"). **D9 is decided: A**, with
the design approved (Katy, 2026-12-23: "yes I approve this design with d9 a"). **D4 is decided: A**,
with the tasks approved (Katy, 2026-12-23, answering a question that named D4 A: "I do approve the
tasks."). **D10 is decided: A** (Katy, 2026-12-23: "yes I want to pick
the jobs to start"), and can be revisited later. **D11 is decided: A** (Katy,
2026-12-23: "I approve and choose A"), and Katy added one temporary filter the same day: "I don't have a job success
score yet, so filter out the ones that require that temporarily". **D5 is decided: A** (Katy, 2026-12-23: "A is good", after
asking for the first version to be "even stronger"), then reworded the same day at her request to open with
"Full disclosure" ("yes use the new wording in every proposal"). **D6 is decided: A** (Katy, 2026-12-23: "A, wait"). **D7 is decided: A** (Katy, 2026-12-23: "yes this works", to the exact title and bio, which name neither BHD Labs nor a website).
**D8 is settled by Upwork's terms:** Katy starts every
search. The rest are asked **one at a time**. ★ marks the pick Claude recommended.

| Code    | Question                                                              | Options                                                                                                                                                                                                                                                                                                       | Asked when           |
| ------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- |
| **D1**  | Which account bids first?                                             | ★ **A.** Katy's own profile, kept out of search. BHD Labs waits for a first paid job. **B.** BHD Labs agency now, $19.99 a month                                                                                                                                                                              | Decided: A           |
| D2      | Add this to the Notion BHD Labs Database?                             | ★ **A.** Add a row as Ideation, not public, plus its experiment folder. **B.** Wait until the build is approved                                                                                                                                                                                               | Before the build     |
| D3      | Which jobs first?                                                     | ★ **A.** Fixed-price social and Canva template sets. **B.** Also one-page print and slide clean-up                                                                                                                                                                                                            | Decided: B           |
| D4      | When does it stop, and what is an hour worth?                         | ★ **A.** 60 Connects spent or 30 days, whichever is first, at $30 an hour. **B.** Katy's own numbers                                                                                                                                                                                                          | Decided: A           |
| **D5**  | What does the AI line say?                                            | ★ **A.** "Full disclosure: I use AI tools to help draft and produce my work, including this note. I direct every job and check every file myself, and nothing reaches you until I've approved it." **B.** The first version: "I use AI tools to help draft and produce work, and I review everything myself." | Decided: A           |
| **D6**  | Verify ID early?                                                      | ★ **A.** Wait until Upwork asks, with ID and a matching payout name ready. **B.** Spend 35 Connects now                                                                                                                                                                                                       | Decided: A           |
| **D7**  | Update the profile text?                                              | ★ **A.** Refresh it without naming BHD Labs; Katy sees the exact text first. **B.** Leave it. **C.** Ask Upwork Support first whether naming BHD Labs is allowed. The first pick named BHD Labs, but User Agreement 7.2 bars anything in a profile that leads to contact details                              | Decided: A           |
| **D8**  | Who starts each search?                                               | **Katy, every time.** The first pick (a weekday schedule after five searches) is dropped: Upwork's terms (4.1) don't clearly allow one                                                                                                                                                                        | Settled by the terms |
| **D9**  | How are client messages kept in Figma?                                | ★ **A.** A summary of each client turn plus a link to the exact words on Upwork; Katy's side in full. **B.** Clients' exact words too, cleared by day 30 unless Upwork consents in writing                                                                                                                    | Decided: A           |
| **D10** | Who picks the jobs, now that Upwork's terms bar Claude from choosing? | ★ **A.** Katy sets the filters, Claude lists every match, she picks, then Claude drafts. **B.** Pause the build and ask Upwork in writing whether Claude may pick jobs for her                                                                                                                                | Decided: A           |
| **D11** | What are Katy's filters?                                              | ★ **A.** Fixed price, $75 or more, title names a template set, flyer, one pager or slides, no AI ban, newest first. **B.** Katy's own values                                                                                                                                                                  | Decided: A           |

**Why D1 is A:** the agency costs money, can't use the free Connects and still links to Katy. Her
own profile already gives most of the privacy she asked for. The trade-off is that BHD Labs gets
no public presence on Upwork until later.

## Capabilities

### New Capabilities

- `upwork-approval-desk`: Lists jobs that match Katy's filters, drafts proposals and client messages
  for the ones she picks, shows them to Katy in one short review, and sends only what she approved.
- `upwork-job-ledger`: Records price, fee, Connects, review minutes and profit per job, and says
  when the stop line is reached. It holds no Upwork job text or client content.

### Modified Capabilities

None.

## Impact

- **Repo:** one new skill file, plus the experiment's docs once D2 is a yes. No app code,
  database or new keys are expected.
- **Outside the repo:** a private place for the ledger, chosen in the design step. Notion is the
  likely home. The repo is public, so earnings and client details never go in it.
- **UI and Figma:** no app screen. At Katy's ask (2026-12-23), a
  [Figma design file (opens in the browser)](https://www.figma.com/design/DXTcGRAWWfCrT0A9Ezdaku) has one page per step, as a record of every turn.
  See the design.
- **Before the first send:** someone reads the linked Upwork terms in full. A session can do it if
  `www.upwork.com` and `support.upwork.com` are allowed in the environment's network settings.

## Optional links

- [BHD Labs Database (Notion, opens in the browser, needs Katy's sign-in)](https://app.notion.com/p/399b908d7b378006a194fe7184b58474):
  the source of truth for experiment status. No Upwork row existed on 2026-12-23.
- Experiment directory: `experiments/upwork-design-desk/` (not created; waits for D2)
