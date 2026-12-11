# session-handoffs

## Outcomes

See [proposal.md](../../proposal.md) Outcomes. In short: a session picks up where the last one stopped, without a recap session and without redoing finished work.

- **Who:** Katy, and every Claude session that picks up work in this repo the next day.
- **Job:** Start a session where the last one stopped without a "recap yesterday" session, and without acting on a loose end that has already been done.
- **Done when:** A session that ends with open items leaves a short handoff note. The next session opens with those open items listed, checks each against the repo, GitHub or the database, and reports which are still open before doing anything.
- **Not doing:** A handoff after every turn, or from a session with nothing left open. Notes in Notion or git. Replacing OpenSpec `tasks.md`. Cloud sessions.

## ADDED Requirements

### Requirement: A session that stops with work open leaves a handoff note

When a session signs off or stops with something left open, it writes a short note that names where each item can be checked.

**Fails until:** `rules/session-handoffs.mdc` exists, is always-applied, and is listed in `CLAUDE.md`'s index.

The session SHALL write `.claude/handoffs/<YYYY-MM-DD>-<topic>.md` in the main checkout, 10 lines or fewer, under the headings Done, Open and Waiting on, with every Done and Open line naming a commit, PR, migration or OpenSpec task ID.

#### Scenario: Signing off with work open writes a note

- **WHEN** Katy signs off, or a session stops, with at least one item still open
- **THEN** a note for that day and topic is in the main checkout's `.claude/handoffs/`, every Done line names a commit, PR or migration, and every Open line names a task ID or PR and the next step

#### Scenario: A session with nothing open writes no note

- **WHEN** a session ends with everything it touched merged, ticked or answered
- **THEN** no new note is written

#### Scenario: The last message shows the note and whether it's safe to close

- **WHEN** a session stops, whether or not it wrote a note
- **THEN** its last message ends with a **Handoff note** heading, the note's path and its full text, or with "Safe to close: nothing open", or with "Not yet:" and what's left, so Katy can tell from the chat alone whether to close it

### Requirement: The next session opens with the open items listed

A new session's first output lists what earlier sessions left open, so no one has to ask for a recap.

**Fails until:** the session-start hook, run against a `.claude/handoffs/` holding one open note, prints nothing about it.

The session-start hook SHALL print the Open and Waiting on lines, and the path, of each note in `.claude/handoffs/` modified in the last 14 days, and print nothing when there are none.

#### Scenario: Open notes are listed at start

- **WHEN** a session starts and `.claude/handoffs/` holds a note from the last 14 days
- **THEN** the hook output shows that note's path and its Open and Waiting on lines, and not its Done lines

#### Scenario: Old, closed and absent notes stay quiet

- **WHEN** a session starts and the only notes are over 14 days old or in `.claude/handoffs/done/`, or the folder doesn't exist
- **THEN** the hook prints nothing about handoffs

#### Scenario: A worktree session sees the main checkout's notes

- **WHEN** a session starts in a worktree of this repo
- **THEN** the hook lists the notes from the main checkout's `.claude/handoffs/`, the same as a session in the main checkout

### Requirement: Each listed item is checked before it is acted on

A handoff line is a lead, not a fact, so the session confirms it against live state first.

The session SHALL check each listed Open and Waiting on line against its source (git, GitHub, the database or `tasks.md`) before acting on it or reporting it, and say which are already settled.

#### Scenario: An item that was already done is reported as done

- **WHEN** a listed Open line names a task or PR that live state shows is already ticked, merged or applied
- **THEN** the session reports it as settled, with the commit, PR or query that shows it, and does no work on it

### Requirement: Settled notes are closed out, not deleted

Once nothing in a note is open, it stops being listed but stays on disk.

The session SHALL move a note whose Open and Waiting on lines are all settled into `.claude/handoffs/done/`, and SHALL NOT delete notes.

#### Scenario: A fully settled note moves to done

- **WHEN** a session settles the last open line in a note
- **THEN** the note is in `.claude/handoffs/done/`, the next session start doesn't list it, and its contents are unchanged

### Requirement: Notes stay out of git

Handoff notes are working notes on Katy's machine, never part of a commit or PR.

**Fails until:** `git check-ignore .claude/handoffs/x.md` exits non-zero.

The repo's `.gitignore` SHALL ignore `.claude/handoffs/`.

#### Scenario: A note is never staged

- **WHEN** a note exists in `.claude/handoffs/` and a session runs `git add -A`
- **THEN** `git status` shows no handoff file
