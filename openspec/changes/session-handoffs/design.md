## Context

Sessions hand off today through their transcripts. On 2026-12-11, four handed-off items each took a transcript search to settle, and all four were already done or described wrongly (proposal, Why). The repo already has the pieces this needs:

- **The session-start hook** (`.claude/hooks/session-start.sh`) runs in every local session, and its output reaches the session's context.
- **Main-checkout state shared across worktrees:** `.env.local` already works this way (`scripts/link-worktree-env.sh`).
- **Always-applied rules** in `rules/`, indexed in `CLAUDE.md`.
- **Hook tests** in `tests/ci/` that run the hook's code against temp folders (`env-read-guard`, `push-merged-guard`).

## Goals / Non-Goals

**Goals:**

- One short note per stopping point, readable in seconds, where every line names something checkable.
- The next session sees the open lines without asking, in the main checkout or a worktree.
- Nothing printed when nothing is open, and no network calls at start-up.

**Non-Goals:**

- Making sessions write notes by force. The stop hook can't tell "open" from "done".
- Cloud sessions, Notion, or anything committed.
- Summarizing or restating `tasks.md`.

## User flow / IA

1. **Stopping.** Katy signs off, or a session stops with work open. Following the rule, the session writes `.claude/handoffs/<YYYY-MM-DD>-<topic>.md` in the main checkout. A session that already wrote a note for that topic today updates it rather than adding a second.
2. **Starting.** The session-start hook runs `scripts/list-handoffs.sh`, which prints each recent note's path and its Open and Waiting on lines under a single header line.
3. **Checking.** Before its first reply, the session checks each listed line against its source, and opens with a short list: still open, or already settled with the proof.
4. **Closing out.** When the last open line in a note is settled, the session moves the note to `.claude/handoffs/done/`.

The note format, which the rule carries as its template:

```
# <topic> — <YYYY-MM-DD>
## Done
- <what> — <commit / PR / migration>
## Open
- <task ID or PR> — <exact next step> (<who>)
## Waiting on
- <who or what> — since <date>
```

## Visual design / Figma

| Item               | Value |
| ------------------ | ----- |
| Primary file URL   | N/A — no UI. The change is a rule, a shell script and a hook line; nothing renders. |
| As-is frame(s)     | N/A — no UI |
| Proposed frame(s)  | N/A — no UI |
| Libraries / version| N/A — no UI |
| Code Connect       | N/A — no code surface |
| Breakpoints        | N/A — no UI |
| Status             | N/A — no UI |

## Decisions

- **D1. Notes live in the main checkout, found through git.** `scripts/list-handoffs.sh` finds the folder from `git rev-parse --path-format=absolute --git-common-dir`, whose parent is the main checkout from any worktree. It doesn't rely on `CLAUDE_PROJECT_DIR`, which pointing at the main checkout has already misled one hook (`stop.sh`). Writing sessions use the same path, and the rule spells it out.
- **D2. The listing is its own script, not inline hook code.** `scripts/list-handoffs.sh [repo-dir]` does the work, and the hook calls it before its remote-only exit. That keeps the hook short and lets the test run the script against temp repos, as `push-merged-guard` does with the hook. One more test checks that the hook calls the script.
- **D3. Recent means modified in the last 14 days.** `find -maxdepth 1 -name '*.md' -mtime -14`, so `done/` is never read and updating a note keeps it listed. There's no date parsing from file names, so a misnamed note still shows.
- **D4. Only Open and Waiting on are printed.** An awk pass prints the lines under those two headings until the next `## `. Done lines stay in the file for the checking step but don't spend context. Output is capped at 40 lines, with a closing line naming how many were left out.
- **D5. One header line carries the instruction.** The output starts `Open handoffs — check each line against git, GitHub, the database or tasks.md before acting on it:`. The hook can't check items itself without network calls, so it tells the session to. The rule says the same.
- **D6. No stop-hook enforcement.** Writing the note is the rule's job. A stop hook that demanded a note would fire on every turn of every session, the block-loop failure `stop.sh` already guards against.
- **D7. `.gitignore` adds `.claude/handoffs/`.** The test checks it with `git check-ignore`.

## Risks / Trade-offs

- **Sessions forget to write the note** → a rule-only habit can lapse. Mitigation: the rule is always-applied, and "signing off" is its explicit trigger, the phrase Katy already uses. If notes stop appearing, a stop-hook nudge on sign-off phrases is the next step, not part of this change.
- **A stale note reads as true** → the 14-day window and the check-before-acting requirement are the guard. The header (D5) puts that instruction in front of every listing.
- **Cloud sessions and the phone don't see notes** → accepted in the proposal. Notes are on Katy's machine only.
- **Machine cleanup deletes the folder** → notes are working state, and the repo still holds the real record. Nothing is lost that git, GitHub or `tasks.md` doesn't have.
