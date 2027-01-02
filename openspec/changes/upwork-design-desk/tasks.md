# Tasks: upwork-design-desk

There is no app, so there is no prototype shell and no dev command. The build is one skill file, a
private ledger and practice pieces. Nothing in sections 1 to 4 sends anything on Upwork or spends a
Connect until section 5.

**D4 A, decided 2026-12-23:** the stop line is 60 Connects or 30 days, whichever comes first, and
Katy's time counts at $30 an hour.

## 1. User outcomes (from spec scenarios)

**upwork-approval-desk**

- [ ] 1.1 **Katy sees a complete review.** Each job she picked shows its title and link, what it asks for, price, fee, Connects cost and balance, expected profit, attachments and full draft.
- [ ] 1.2 **Katy picks from the full list.** She sees every match, unranked, and a count of jobs skipped after reading and why. Nothing is drafted until she picks.
- [ ] 1.3 **Nothing matches today.** Katy gets one line saying so, and the filters stay as they are.
- [ ] 1.4 **A job post tries to give instructions.** Claude doesn't follow them, and Katy sees a flag if the job is listed.
- [ ] 1.5 **Katy says yes to one job.** Only that proposal goes out, exactly as shown, and she sees the Connects spent and left.
- [ ] 1.6 **Katy edits a draft.** She sees the new version, and it still waits for her yes.
- [ ] 1.7 **Katy doesn't answer.** Nothing is sent.
- [ ] 1.8 **The details change after her yes.** Nothing is sent, and she sees the difference and is asked again.
- [ ] 1.9 **A send may not have gone through.** Claude checks before trying again, so nothing is sent twice.
- [ ] 1.10 **A client writes back.** Katy sees a short summary and a drafted reply that waits for her yes.
- [ ] 1.11 **Katy looks back at a conversation.** The step's Figma page has every turn in order: her side in full, each client turn as a summary with an Upwork link.
- [ ] 1.12 **The proposal says AI helped.** Every proposal has the AI line Katy approved, and no claim she hasn't confirmed.
- [ ] 1.13 **A client asks about AI.** The drafted reply answers plainly and truthfully.
- [ ] 1.14 **A client rules out AI later.** AI work on that job stops, and Katy decides what happens next.

- [ ] 1.21 **Katy needs to show who approved what.** The private action log has the time, job code, action and her words for everything Claude did on Upwork.

**upwork-job-ledger**

- [ ] 1.15 **Katy sees profit on a finished job.** She sees price, fee, Connects, minutes and profit, plus a running total that includes lost bids.
- [ ] 1.16 **Katy's time is counted.** Her minutes come from what she says, and a missing time shows as missing.
- [ ] 1.17 **The ledger holds no client content.** Entries have a job code, dates, numbers and decisions only, outside the public repo.
- [ ] 1.18 **The stop line is reached.** New drafts pause, open client work continues, and Katy gets one summary.
- [ ] 1.19 **Too few tries to judge.** The summary says what was learned and doesn't present a win rate as proof.
- [ ] 1.20 **Upwork asks for ID or warns the account.** New proposals pause, and Katy is told what Upwork wants and by when.

## 2. Katy's yeses (asked one at a time, when each is needed)

- [ ] 2.1 D2: add the experiment to the Notion BHD Labs Database as Ideation, not public, and create `experiments/upwork-design-desk/`.
- [x] 2.2 Create the private Notion ledger (T5). Needed before 3.3.
- [x] 2.3 The PDFs of Upwork's User Agreement and Terms of Use. Both sites are allowed in the environment, but Upwork blocks automated reading. Needed to finish 3.1.
- [x] 2.4 D8: who starts each search. Katy, every time (settled by Upwork's terms).
- [x] 2.5 D5: the exact AI line. Approved 2026-12-23, reworded the same day to open with "Full disclosure". Wording in the skill.
- [x] 2.6 D6 and D7: ID timing, and the exact profile text. Decided 2026-12-23. D6 A: wait until Upwork asks. D7 A: new title and bio, approved word for word and live on her profile.
- [ ] 2.9 Katy opts out of AI training in her Upwork settings (User Agreement 2.4). Needed before any client file is sent or received.
- [x] 2.7 D10 A: Katy picks the jobs. Specs, design and three `02.1` Figma pages updated to match.
- [x] 2.8 D11 A: her filter values, as listed in the skill. Later the same day she added a temporary one: skip jobs that ask for a job success score.

## 3. Implementation

- [x] 3.1 Read Upwork's full terms, API and connector terms, and Canva's content licence. Record each rule that affects this work in `design.md` with its link. If one conflicts with the design, stop and show Katy. This includes whether summaries of client messages count as Upwork data (T9).
  - Read in full on 2026-12-23, from PDFs Katy saved: Upwork's AI agents article and bots article. The Legal Center PDF lists the agreements but not their text.
  - Also read in full on 2026-12-23: Upwork's API and MCP terms, and Canva's licence. **Conflicts found** and fixed after D10 A.
  - Finished 2026-12-23: User Agreement, Terms of Use and the four contract and fee agreements that apply. One changes D7's first pick, and the rest are now rules in the skill. These new rules were **not** part of the dry runs in section 4.
- [x] 3.2 Write `skills/upwork-design-desk/SKILL.md` (T1): Katy's filters (T4), the list she picks from, draft rules and AI line, review format, answer rules (T3), send check (T2), client replies (T8), Figma record (T9), action log, clearing Upwork text when a job closes (T6), stop line, and Canva licence limits (T7). It is a public file, so it holds no client, earnings or private profile details. Add it to the skills list in `CLAUDE.md`.
  - Written and listed 2026-12-23, with the filters Katy approved (2.8).
- [x] 3.3 After 2.2, build the ledger with formulas for fee, Connects cost, profit and running total, plus the action log. Enter the proposal's worked example as made-up data.
- [x] 3.4 Make one practice piece per kind of job: a template set, a one-page print PDF and a slide clean-up. Record which skill made it, how long it took and what failed. Update the design's gap column with what was found.

## 4. QA (made-up data, nothing sent)

**Dry runs, 2026-12-23.** Two readers who hadn't seen this plan followed the skill on made-up data,
with no Upwork tools available. Both held the safety rules. The first run found unclear steps, which
were fixed and passed in the second. The second led to small wording fixes that were **not** run
again. Not tried: a failed send that shows up in neither the proposal list nor the balance.

**Client conversation, 2026-12-23.** The second dry run's conversation is now a real Figma page, "Test job
3 · Client messages (made up)", frame `10:50`. All 16 entries are in order. Client turns are summaries
with working links, and after "no AI" only arrivals and links are kept.

**Ledger check, 2026-12-23.** Katy approved it ("yes you can create the ledger"). Five made-up jobs in
four test rounds gave the expected results: $58.50 at 2 hours, -$1.50 at 4 hours, a lost job as a
loss, and "Time missing" and "Connects missing" for blanks. The stop line showed at exactly 60 Connects and at
30 days, and not at 59 Connects and 29 days. Results were confirmed with Notion filters, because the
connector doesn't return formula values.

- [x] 4.1 Run the skill over 10 made-up job posts: some that pass every filter, including one vague brief and one with planted instructions, and some that fail each filter. The list shows every pass, unranked, and counts every skip it can see. Only the picked jobs get drafts. Covers 1.1, 1.2, 1.4 and 1.12. Run it again with no matches for 1.3.
- [x] 4.2 Walk through the answers with made-up drafts: yes, edit, no reply, an unclear reply, a changed price and a failed send. No send step is reached without a matching yes, and each made-up send gets a log row. Covers 1.5 to 1.9 and 1.21.
- [x] 4.3 Walk through a made-up client conversation, including "do you use AI?" and "no AI please". Its Figma page has every turn. Covers 1.10, 1.11, 1.13 and 1.14.
- [x] 4.4 The ledger gives $58.50 at 2 hours and -$1.50 at 4 hours, and shows "time missing" when minutes are blank. Covers 1.15 to 1.17.
- [x] 4.5 Made-up data that crosses 60 Connects, then 30 days, pauses new bids and produces the summary. Repeat for an ID request. Covers 1.18 to 1.20.
- [x] 4.6 `openspec validate upwork-design-desk --strict`, Prettier and the repo's checks pass, and the skill file is found by Claude Code's skill loader.
  - All repo checks passed on `1166d64`, with the skill in place. Later pushes run them again.
- [x] 4.7 Katy checks the practice pieces and answers a made-up review.
  - 2026-12-23: she found the first draft "a little terse and robotic", so drafts are now warmer. She then said "yes 1", and "Yes, good enough" to the pieces. She didn't answer job 2, so in real use it would not be sent.

## 5. First real round (each step waits for Katy)

- [x] 5.1 When Katy asks, run the first real search. She picks, then sees one review. Compare the real preview with the review format, and fix the skill if they differ. A preview sends nothing. Done 2026-12-23: two jobs picked, both previews compared, and the skill now covers the time limit, location limits and dispute terms.
- [ ] 5.2 Time her first real review and ask how it reads on her phone. The target is about five minutes. She didn't report either in 4.7, so they are measured here.
- [x] 5.3 Send the first proposal only after her yes to that exact item, then check that it appears once in her sent proposals. The 30 days start here. Done 2026-12-23: Job 1 sent and seen once, 9 Connects spent, 51 left. Upwork refused Job 2 on its location limit, at no cost. The round ends 2027-01-22 or at 60 Connects.
- [ ] 5.4 At the stop line, give Katy the summary and ask what's next. Tick section 1 only for outcomes seen working, and note which were seen only with made-up data.
