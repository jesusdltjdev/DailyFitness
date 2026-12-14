#!/usr/bin/env bash
# Fails when the repository could publish personal data or secrets (public repo + public demo).
# Checks tracked files only, so it runs the same locally and in CI: bash tools/privacy-guard.sh
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

status=0
fail() {
  echo "privacy-guard: $1" >&2
  status=1
}

# 1. Files that must never be tracked: health exports, dumps, keys, env files, Garmin sessions.
forbidden_paths='\.(fit|gpx|tcx|dump|pgdump|backup|bak|sqlite3?|db|pem|key|p12|p8|jks|keystore)$'
forbidden_paths+='|(^|/)\.env($|\.)|(^|/)\.ai-bus($|/)|(^|/)\.claude/settings\.local\.json$'
forbidden_paths+='|(^|/)(\.garth|\.garminconnect|garmin_tokens[^/]*)/|oauth[12]?_token[^/]*\.json$'
forbidden_paths+='|\.sql\.gz$|(^|/)(export|export_cda)\.xml$'
while IFS= read -r path; do
  case "$path" in
  .env.example) ;;
  *) fail "tracked file not allowed: $path" ;;
  esac
done < <(git ls-files | grep -E "$forbidden_paths" || true)

# SQL is allowed only as migrations and seeds of the API.
while IFS= read -r path; do
  fail "SQL outside apps/api/db/ (a dump?): $path"
done < <(git ls-files '*.sql' | grep -v '^apps/api/db/' || true)

# 2. Credential formats. Test doubles use invented values that do not match these shapes.
secret_patterns=(
  'AKIA[0-9A-Z]{16}'
  'AIza[0-9A-Za-z_-]{35}'
  'sk-(ant-|proj-)?[A-Za-z0-9_-]{32,}'
  'gh[pousr]_[A-Za-z0-9]{36}'
  'github_pat_[A-Za-z0-9_]{40,}'
  'gsk_[A-Za-z0-9]{40,}'
  'vercel_[A-Za-z0-9]{24,}'
  '-----BEGIN [A-Z ]*PRIVATE KEY-----'
  '[sp]k-lf-[0-9a-f]{8}-[0-9a-f]{4}'
  'eyJ[A-Za-z0-9_-]{15,}\.eyJ[A-Za-z0-9_-]{15,}\.'
  'postgres(ql)?://[^:@/[:space:]]+:[^@/[:space:]]+@[^/[:space:]]*neon\.tech'
  'userToken=[A-Za-z0-9_-]{16,}'
)
for pattern in "${secret_patterns[@]}"; do
  while IFS= read -r path; do
    fail "credential-like value ($pattern) in $path"
  done < <(git grep -I -l -E -e "$pattern" -- . ':!pnpm-lock.yaml' ':!apps/api/uv.lock' || true)
done

# 3. Build and deploy uploads are allowlists: whatever is not listed (.env, .ai-bus, dumps,
#    local data) never leaves the machine.
for ignore_file in .dockerignore apps/api/.dockerignore apps/api/.vercelignore apps/web/.vercelignore; do
  if [[ ! -f "$ignore_file" ]]; then
    fail "missing $ignore_file"
  elif [[ "$(grep -v -E '^\s*(#|$)' "$ignore_file" | head -n 1)" != "*" ]]; then
    fail "$ignore_file must start with '*' and list only what the build needs"
  fi
done

if [[ $status -eq 0 ]]; then
  echo "privacy-guard: ok"
fi
exit $status
