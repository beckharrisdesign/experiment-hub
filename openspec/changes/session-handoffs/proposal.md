## Human anchor

> Session handoff habit: propose a lightweight convention so each session ends by writing a short handoff that the next session reads first, so she doesn't need "recap yesterday" sessions.

Katy, 2026-12-11, in chat.

## Outcomes

- **Who:** Katy, and every Claude session that picks up work in this repo the next day.
- **Job:** Start a session where the last one stopped without a "recap yesterday" session, and without acting on a loose end that has already been done.
- **Done when:** A session that ends with open items leaves a short handoff note. The next session opens with those open items listed, checks each against the repo, GitHub or the database, and reports which are still open before doing anything.
- **Not doing:**
  - A handoff after every turn, or from a session with nothing left open.
  - Notes in Notion, or committed to git.
  - Replacing OpenSpec `tasks.md`. A handoff points at tasks; it doesn't restate them.
  - Cloud sessions. The notes live on Katy's machine.

## Why

The recap sessions exist because a session's state lives only in its transcript. On 2026-12-11 four handed-off items were checked:

- **Uncommitted test (Dec 9):** it had been committed on Dec 7 (`e558528c`).
- **"Deploy hook":** the deploy had worked. The real problem was a push guard, fixed in PR #776.
- **Migration 038:** applied on Dec 5, the day the question was asked.
- **The Dec 6 campaign checks:** done and merged that day (PR #742).

Each took a transcript search to settle. A handoff that names a commit, PR or task, and that the next session checks before acting, makes each of those a one-line answer.

## What changes

- **A handoff note.** At sign-off, or when it stops with work open, a session writes `.claude/handoffs/<YYYY-MM-DD>-<topic>.md` in the main checkout, 10 lines or fewer, in three parts:
  - **Done:** each line with a commit, PR or migration.
  - **Open:** each line with an OpenSpec task ID or PR, and the exact next step.
  - **Waiting on:** who or what, and from when.
  - Worktree sessions write to the main checkout's folder, as `.env.local` already works.
- **Read first.** The session-start hook lists the Open and Waiting on lines from notes under 14 days old, with each note's path. A session checks each line against its source before acting on it or reporting it, and says which are already done.
- **Close out.** When every line in a note is settled, the session moves it to `.claude/handoffs/done/`. Notes over 14 days old stop being listed, and are not deleted.
- **Where it lives:**
  - An always-applied rule, `rules/session-handoffs.mdc`, listed in `CLAUDE.md`'s index.
  - The listing in `.claude/hooks/session-start.sh`.
  - `.claude/handoffs/` added to `.gitignore`.
  - A hook test, written first, in `tests/ci/`, as `env-read-guard` and `push-merged-guard` do it.

## Capabilities

### New Capabilities

- `session-handoffs`: the note's format and location, the session-start listing, verify-before-acting, and close-out.

### Modified Capabilities

None.

## Impact

- **Files:**
  - `rules/session-handoffs.mdc` (new)
  - `CLAUDE.md` (one index line)
  - `.claude/hooks/session-start.sh`
  - `.gitignore`
  - `tests/ci/session-handoffs.test.ts` (new)
- **Sessions:** every local session start prints a few more lines when notes are open, and nothing when there are none. No network calls, so start-up stays fast on the 8GB machine.
- **Cloud and phone:** these sessions won't see notes. That is the cost of keeping notes out of git.
- **Figma:** no round. Nothing here changes a UI.

## Optional links

- Today's evidence: PR #776 (push guard), `e558528c` (the "uncommitted" test), PR #742 (the Dec 6 checks).
