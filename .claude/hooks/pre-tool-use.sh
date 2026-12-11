#!/bin/bash
# PreToolUse hook — safety guard
#
# Fires before every tool call. Use this to block dangerous operations,
# enforce conventions, or require confirmation before destructive actions.
#
# Input: JSON on stdin with keys: tool_name, tool_input
# Exit 0 = allow | Exit 2 = block (Claude sees the reason via stderr)
#
# Common extensions:
#   - Block `rm -rf` on src/app directories
#   - Block `git push --force` to main/master
#   - Block `--no-verify` on commits
#   - Require confirmation before dropping databases

set -euo pipefail

input=$(cat)
tool=$(echo "$input" | jq -r '.tool_name // ""')
command=$(echo "$input" | jq -r '.tool_input.command // ""')

if [ "$tool" = "Bash" ] || [ "$tool" = "Shell" ]; then
  # Block force push to main or master
  if echo "$command" | grep -qE 'git push.*(--force|-f).*(main|master)'; then
    echo "Blocked: force push to main/master is not allowed." >&2
    exit 2
  fi

  # Block --no-verify on commits
  if echo "$command" | grep -qE 'git commit.*--no-verify'; then
    echo "Blocked: --no-verify bypasses hooks. Fix the underlying issue instead." >&2
    exit 2
  fi

  # Block recursive force-delete of source directories
  if echo "$command" | grep -qE 'rm -rf.*(src|app|experiments|lib|agents)'; then
    echo "Blocked: rm -rf on source directories requires manual confirmation." >&2
    exit 2
  fi

  # Block bulk reads of env files.
  #
  # On 2026-08-14 a `sed` range ran past its intended block and printed three
  # live credentials into a session transcript. Secret scanning and push
  # protection were both enabled and neither applied — the leak never went near
  # git. This closes that route.
  #
  # Deliberately narrow. It blocks commands that EMIT file contents and leaves
  # name-only inspection working, because a guard that blocks all env access
  # just pushes the same work outside the harness, where nothing watches it.
  # .env.example is exempt: it is the values-free registry, and reading it is
  # how you avoid hunting for a credential you already have.
  # Quoted sections are stripped before looking for a filename. Without this,
  # `grep -nE "\.env" some-workflow.yml` is blocked for merely MENTIONING .env
  # in its search pattern — a false positive that makes searching the codebase
  # for env references impossible.
  # Heredoc bodies are DATA, not commands — a commit message or doc that
  # merely describes reading an env file must not be blocked. Scanning stops at
  # the first `<<`. (Anything genuinely reading a file names it before the
  # heredoc, so `cat .env.local <<EOF` is still caught.)
  scan_target=${command%%<<*}
  unquoted=$(echo "$scan_target" | sed -e "s/'[^']*'//g" -e 's/"[^"]*"//g')
  # Name-only idioms are allowed outright, wherever they appear in a pipeline.
  if ! echo "$command" | grep -qE 'cut -d= -f1|grep -c |test -f |\[ -f '; then
    # Judge each pipeline segment on its own. Scanning the whole command means
    # `op run --env-file=.env.local -- node … | tail -8` is blocked because
    # `tail` appears SOMEWHERE — even though it is reading the pipeline, not the
    # env file. A segment is only dangerous when it names an env file AND runs a
    # tool that emits file contents.
    DUMPERS='(^|[[:space:]])(cat|bat|less|more|head|tail|sed|awk|nl|tac|strings|xxd|od|pbcopy|grep|egrep|rg|ag)([[:space:]]|$)'
    while IFS= read -r segment; do
      [ -z "$segment" ] && continue
      seg_env=$(echo "$segment" \
        | grep -oE "[^[:space:]]*\.env[a-zA-Z0-9_.-]*" \
        | grep -v '\.env\.example' || true)
      [ -z "$seg_env" ] && continue
      if echo "$segment" | grep -qE "$DUMPERS"; then
        echo "Blocked: that would print the contents of an env file." >&2
        echo "Secrets are op:// references resolved by 1Password, not values on disk." >&2
        echo "To list variable NAMES: grep -E '^[A-Z_]+=' <file> | cut -d= -f1" >&2
        echo "To read the registry:   cat .env.example" >&2
        echo "To use a value:         op read 'op://BHD Labs/<item>/<field>'" >&2
        exit 2
      fi
    done <<< "$(echo "$unquoted" | sed -e 's/||/\n/g' -e 's/&&/\n/g' -e 's/[|;]/\n/g')"
  fi

  # Block pushing to a branch whose PR is already merged (prevents orphaned commits).
  # Matches both `git push` and the RTK-rewritten `rtk git push`. Push-only to keep
  # the gh network call off the more frequent `git commit` path.
  #
  # The branch is judged where the push runs, not where this hook runs: a push
  # from a worktree (`cd <wt> && git push`, `git -C <wt> push`, or a session
  # whose cwd is the worktree) was once blocked for the main checkout's merged
  # branch. An explicit refspec (`git push origin <branch>`) names the branch.
  if echo "$command" | grep -qE 'git( -C [^ ]+)? push( |$)'; then
    push_dir=$(echo "$input" | jq -r '.cwd // ""')
    [ -d "$push_dir" ] || push_dir=$(pwd)
    # Last `cd <dir>` before the push, then `git -C <dir>`, each overriding.
    pre_push=${command%%git push*}
    pre_push=${pre_push%%git -C*}
    cd_dir=$(echo "$pre_push" | grep -oE '(^|[;&|][[:space:]]*)cd [^;&|]+' | tail -1 \
      | sed -E 's/^[;&|[:space:]]*cd //; s/[[:space:]]+$//' || true)
    c_dir=$(echo "$command" | grep -oE 'git -C [^ ]+ push' | head -1 \
      | sed -E 's/^git -C //; s/ push$//' || true)
    for d in "$cd_dir" "$c_dir"; do
      [ -z "$d" ] && continue
      d=${d%\"}; d=${d#\"}; d=${d%\'}; d=${d#\'}
      d=${d/#\~/$HOME}
      case "$d" in /*) ;; *) d="$push_dir/$d" ;; esac
      [ -d "$d" ] && push_dir=$d
    done
    branch=$(git -C "$push_dir" rev-parse --abbrev-ref HEAD 2>/dev/null || echo "")
    # Explicit refspec: second positional after `push`, source side of src:dst.
    push_args=$(echo "$command" | sed -E 's/.*git( -C [^ ]+)? push//; s/[;&|].*//')
    positional=()
    for a in $push_args; do
      case "$a" in -*) ;; *) positional+=("$a") ;; esac
    done
    if [ "${#positional[@]}" -ge 2 ]; then
      src=${positional[1]%%:*}
      src=${src#+}
      src=${src#refs/heads/}
      if [ -n "$src" ] && [ "$src" != "HEAD" ]; then branch=$src; fi
    fi
    if [ -n "$branch" ] && [ "$branch" != "main" ] && [ "$branch" != "master" ]; then
      pr_state=$(gh pr view "$branch" --json state -q .state 2>/dev/null || echo "")
      if [ "$pr_state" = "MERGED" ]; then
        echo "Blocked: branch '$branch' already has a MERGED PR — new commits here will be orphaned. Start fresh: git checkout main && git pull && git checkout -b <new-branch>" >&2
        exit 2
      fi
    fi
  fi
fi

exit 0
