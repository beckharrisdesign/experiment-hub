#!/bin/bash
# List open session handoffs (openspec change session-handoffs).
#
# Usage: scripts/list-handoffs.sh [repo-dir]
#
# Prints the Open and Waiting on lines of each note in the MAIN checkout's
# .claude/handoffs/ modified in the last 14 days, under one header line, and
# nothing at all when there is nothing open. Called by the session-start hook.
#
# The main checkout is found through git's common dir, so a worktree session
# lists the same notes as the main checkout (design D1). CLAUDE_PROJECT_DIR is
# not used: it has already misled stop.sh about which tree a session is in.
# No network calls; start-up has to stay fast.

set -uo pipefail

dir="${1:-$(pwd)}"
common=$(git -C "$dir" rev-parse --path-format=absolute --git-common-dir 2>/dev/null) || exit 0
handoffs="$(dirname "$common")/.claude/handoffs"
[ -d "$handoffs" ] || exit 0

MAX_LINES=40
HEADER="Open handoffs — check each line against git, GitHub, the database or tasks.md before acting on it:"

# -maxdepth 1 keeps done/ out (D3); -mtime -14 is "modified in the last 14 days".
body=$(find "$handoffs" -maxdepth 1 -type f -name '*.md' -mtime -14 2>/dev/null | sort | while IFS= read -r note; do
  lines=$(awk '
    /^## / { keep = ($0 ~ /^## (Open|Waiting on)[[:space:]]*$/); if (keep) print; next }
    keep && NF { print }
  ' "$note")
  # A note whose Open and Waiting on sections are empty has nothing to list.
  if echo "$lines" | grep -qvE '^(## .*)?$'; then
    printf '%s\n%s\n' "$note" "$lines"
  fi
done)

[ -n "$body" ] || exit 0

# The cap counts the header, so the listing is at most MAX_LINES lines, plus
# one line saying how many were left out (D4).
room=$((MAX_LINES - 1))
echo "$HEADER"
total=$(printf '%s\n' "$body" | wc -l | tr -d ' ')
printf '%s\n' "$body" | head -n "$room"
if [ "$total" -gt "$room" ]; then
  echo "… $((total - room)) more line(s) not shown; read the notes in $handoffs"
fi
exit 0
