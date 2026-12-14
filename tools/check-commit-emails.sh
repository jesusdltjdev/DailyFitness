#!/usr/bin/env bash
# Fails when the last commit's author email is not a GitHub noreply address (public repo).
# Usage: bash tools/check-commit-emails.sh   (CI: privacy job, push to main only)
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

email="$(git log -1 --format=%ae)"
case "$email" in
*users.noreply.github.com) echo "check-commit-emails: ok" ;;
*)
  echo "check-commit-emails: the last commit author email is not a GitHub noreply address." >&2
  echo "Turn on GitHub Settings > Emails > Keep my email addresses private, then merge with: gh pr merge <n> --auto --squash --delete-branch (do not pass --author-email: it breaks auto-merge)." >&2
  exit 1
  ;;
esac
