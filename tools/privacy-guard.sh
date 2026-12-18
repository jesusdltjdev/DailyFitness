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
forbidden_paths='\.(fit|fitlog|gpx|tcx|dump|pgdump|backup|bak|sqlite3?|db|pem|key|p12|p8|jks|keystore)$'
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
  'napi_[A-Za-z0-9]{40,}'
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

# 2b. Personal-data shapes in tracked text. Each rule is "label~~ERE~~allowlisted path regex".
#     Allowlist reasons (keep in sync with the tests):
#       - emails: only reserved example domains (RFC 2606/6761), the Spanish `ejemplo.com` used by
#         the demo fixtures, GitHub noreply and the Claude co-author trailer address.
#       - coordinates: the demo run recording uses a public landmark (Parque del Retiro), and the
#         Penpot snapshots hold SVG path data, not locations.
#       - everything else has no allowlist: a match is always a real finding.
personal_rules=(
  'real-looking email~~[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}~~'
  'latitude/longitude pair~~(^|[^0-9.])-?[0-9]{1,2}\.[0-9]{4,}[ ]*,[ ]*-?[0-9]{1,3}\.[0-9]{4,}([^0-9]|$)~~^(apps/api/scripts/demo_run_recording\.py$|docs/design/backups/)'
  'IBAN-like number~~(^|[^A-Za-z0-9])[A-Z]{2}[0-9]{2}( ?[0-9A-Z]{4}){3,7}( ?[0-9A-Z]{1,3})?([^A-Za-z0-9]|$)~~'
  'phone number~~(^|[^0-9A-Za-z])(\+[0-9]{1,3}[ .-]?[0-9]{2,4}([ .-][0-9]{2,4}){2,3}|[67][0-9]{2}[ .-][0-9]{3}[ .-][0-9]{3})([^0-9]|$)~~^(docs/design/backups/|assets/icons/)'
  'Garmin Connect URL with an id~~connect\.garmin\.com/[^[:space:]]*(/[0-9]{5,}|/[0-9a-f]{8}-[0-9a-f]{4}-)~~'
  'Garmin profile JSON key~~"(userProfilePk|userProfileId|userProfileNumber|displayName|ownerDisplayName|garminGUID)"[ ]*:~~'
)
allowed_email='@(([A-Za-z0-9-]+\.)*(example\.(com|org|net)|ejemplo\.com|[A-Za-z0-9-]+\.example|[A-Za-z0-9-]+\.test|localhost|users\.noreply\.github\.com|noreply\.github\.com|anthropic\.com)|[A-Za-z0-9.-]+\.invalid)$'
guard_self=(':!pnpm-lock.yaml' ':!apps/api/uv.lock' ':!tools/privacy-guard.sh' ':!apps/api/tests/unit/test_privacy_guard.py')
for rule in "${personal_rules[@]}"; do
  label="${rule%%~~*}"
  rest="${rule#*~~}"
  pattern="${rest%~~*}"
  allow_path="${rest##*~~}"
  hits=$(git grep -I -o -E -e "$pattern" -- . "${guard_self[@]}" || { [[ $? -eq 1 ]] && true; }) || {
    echo "privacy-guard: git grep failed for rule '$label'" >&2
    exit 2
  }
  while IFS= read -r hit; do
    [[ -z "$hit" ]] && continue
    path="${hit%%:*}"
    value="${hit#*:}"
    if [[ -n "$allow_path" && "$path" =~ $allow_path ]]; then continue; fi
    if [[ "$label" == "real-looking email" && "$value" =~ $allowed_email ]]; then continue; fi
    fail "$label in $path"
  done <<<"$hits"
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
