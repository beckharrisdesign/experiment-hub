# Tasks — session-handoffs

Code tasks are test-first: the failing test goes in with the task, then the code that makes it pass. The hub uses pnpm.

## 1. User outcomes (from spec scenarios)

- [ ] 1.1 **Signing off with work open writes a note.** Katy signs off with something still open, and a note for that day and topic is in the main checkout's `.claude/handoffs/`, every line naming where it can be checked.
- [ ] 1.2 **A session with nothing open writes no note.** A session that ends with everything merged, ticked or answered leaves no new note.
- [x] 1.3 **Open notes are listed at start.** A new session opens showing each recent note's path and its Open and Waiting on lines, without its Done lines.
- [x] 1.4 **Old, closed and absent notes stay quiet.** With only old notes, closed notes, or no notes folder, a new session prints nothing about handoffs.
- [x] 1.5 **A worktree session sees the main checkout's notes.** A session started in a worktree lists the same notes as one in the main checkout.
- [ ] 1.6 **An item that was already done is reported as done.** A listed item that's already ticked, merged or applied is reported as settled, with its proof, and no work is done on it.
- [ ] 1.7 **A fully settled note moves to done.** Once its last open line is settled, the note is in `done/`, unchanged, and no longer listed.
- [x] 1.8 **A note is never staged.** After `git add -A`, `git status` shows no handoff file.
- [ ] 1.9 **The last message shows the note and whether it's safe to close.** Katy can tell from the chat alone whether a session is done: it ends with the labelled handoff note, "Safe to close: nothing open", or "Not yet:" and what's left.

## 2. Prototype shell

N/A: no app or UI. The change is a rule, a script, a hook line and `.gitignore`.

## 3. Implementation

**Listing** (`scripts/list-handoffs.sh`, design D1–D5)

- [x] 3.1 Write `tests/ci/session-handoffs.test.ts` first, running the script against temp git repos. Tests:
  - a recent note prints its path, Open and Waiting on lines, and no Done lines, under the D5 header;
  - a note over 14 days old, a note in `done/`, and a missing folder each print nothing;
  - run from a worktree of the temp repo, it lists the main checkout's notes;
  - output stops at 40 lines and says how many were left out.
- [x] 3.2 Write `scripts/list-handoffs.sh [repo-dir]` to make 3.1 pass. It finds the main checkout from `git rev-parse --path-format=absolute --git-common-dir`, reads `.claude/handoffs/*.md` modified in the last 14 days with `find -maxdepth 1`, and prints with awk. It makes no network calls.
  - 2026-12-11: the 40-line cap counts the header line, so the listing is at most 40 lines plus one line naming how many were left out. A note whose Open and Waiting on are both empty isn't listed. All 9 tests in the suite failed before the script and hook existed, and pass now, alongside `env-read-guard` and `push-merged-guard` (44 tests).

**Start-up** (`.claude/hooks/session-start.sh`, D2)

- [x] 3.3 Test first: the hook calls `scripts/list-handoffs.sh` before its remote-only exit. Then add the call, guarded with `-f` and non-fatal, as the env-link step is.

**Ignore** (`.gitignore`, D7)

- [x] 3.4 Test first: `git check-ignore .claude/handoffs/x.md` succeeds. Then add `.claude/handoffs/` to `.gitignore`.

**Rule** (`rules/session-handoffs.mdc`, D6)

- [x] 3.5 Write the always-applied rule. It covers:
  - when to write a note: signing off, or stopping with work open, and never when nothing is open;
  - the path from D1, and the template from design.md;
  - updating today's note on the same topic instead of adding another;
  - checking each listed line before acting, and opening with what's still open and what's settled;
  - moving a settled note to `done/`, and never deleting one.
- [x] 3.6 Add the rule to `CLAUDE.md`'s always-applied index, one line, linking the rule file with no content copied.
- [x] 3.7 Add **Ending a session** to the rule: the labelled **Handoff note** in the last message, with path and full text, or "Safe to close: nothing open", or "Not yet:" and what's left. Katy, 2026-12-11, after #777 merged: "I don't know if I can close the session or not"; then: "can you put the handoff note in the session, clearly labelled handoff note? then I will see it and know I can move on". Rule text only; 1.9 is checked in the 4.1 walkthrough.

## 4. QA

- [ ] 4.1 **Manual walkthrough** (1.1–1.7 and 1.9, Katy's machine):
  - write a real note at sign-off on one day's work;
  - start a new session the next day in the main checkout and in a worktree, and see the same listing in both;
  - check that the session's first reply sorts each line into still open or settled, with proof;
  - settle the last line and see the note move to `done/` and drop out of the next start-up;
  - at each session's end, see the labelled handoff note, or "Safe to close", in the last message.
  1.2 is seen on a day with nothing left open.
- [ ] 4.2 **Automated.** `pnpm vitest run tests/ci/session-handoffs.test.ts tests/ci/env-read-guard.test.ts tests/ci/push-merged-guard.test.ts` passes (1.3, 1.4, 1.5, 1.8), and CI is green on the PR.
