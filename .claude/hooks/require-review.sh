#!/usr/bin/env bash
# PreToolUse(Bash) hook: block `git commit` until the staged changes have had a code review.
# After reviewing, Claude records the reviewed diff with:
#   git diff --cached | shasum -a 256 | cut -d' ' -f1 > "$(git rev-parse --git-path claude-review-ok)"
# Any change to the staged diff after that invalidates the record.
set -euo pipefail

input=$(cat)
cmd=$(jq -r '.tool_input.command // ""' <<<"$input")
dir=$(jq -r '.cwd // "."' <<<"$input")

# Only commits; everything else passes untouched.
grep -Eq '(^|[;&|[:space:]])git([[:space:]]+-C[[:space:]]+[^[:space:]]+)?[[:space:]]+commit([[:space:]]|$)' <<<"$cmd" || exit 0
cd "$dir"

deny() {
  jq -n --arg r "$1" '{hookSpecificOutput: {hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: $r}}'
  exit 0
}

# `commit -a` stages at commit time, so the reviewed diff can't be known in advance.
if grep -Eq 'commit([[:space:]]+[^[:space:]]+)*[[:space:]]+(-[a-zA-Z]*a[a-zA-Z]*|--all)([[:space:]]|$)' <<<"$cmd"; then
  deny "Stage changes with git add first, review them, then commit without -a/--all."
fi

staged=$(git diff --cached)
[ -z "$staged" ] && exit 0 # nothing staged: a message-only amend or a no-op

marker=$(git rev-parse --git-path claude-review-ok)
want=$(printf '%s\n' "$staged" | shasum -a 256 | cut -d' ' -f1)
have=$(cat "$marker" 2>/dev/null || true)
[ "$want" = "$have" ] && exit 0

deny "Code review required before committing (see CLAUDE.md). Review the staged diff thoroughly (git diff --cached): correctness, security, data loss, accessibility, tests. Fix or report every finding, re-stage, then record the reviewed diff with: git diff --cached | shasum -a 256 | cut -d' ' -f1 > \"\$(git rev-parse --git-path claude-review-ok)\" and commit again."
