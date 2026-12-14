#!/bin/sh
# Smoke checks of the public demo. POSIX sh + curl only, no secrets.
# Usage: API_URL=... WEB_URL=... sh tools/smoke-prod.sh
# Budget rule: exactly ONE POST to prescribe-demo per execution (it may spend the provider
# budget); it is never retried on a 200 and never looped. Neon scales to zero, so every GET
# retries with backoff for up to WARMUP_SECONDS.
# Exit: 0 all good; 1 a check failed ("FAIL step=<name> reason=<text>" on stderr).
API_URL=${API_URL:-https://dailyfitness-api.vercel.app}
WEB_URL=${WEB_URL:-https://dailyfitness-sigma.vercel.app}
WARMUP_SECONDS=${WARMUP_SECONDS:-60}
REQUEST_TIMEOUT=${REQUEST_TIMEOUT:-20}
DISCLAIMER='Generado por IA · Orientación deportiva, no consejo médico'

TMP=$(mktemp -d) || exit 1
trap 'rm -rf "$TMP"' EXIT INT TERM

fail() {
  echo "FAIL step=$1 reason=$2" >&2
  exit 1
}

# fetch <step> <method> <url> [curl args...]: fills $TMP/body, $TMP/headers; sets $CODE.
# Retries only while the answer is not 2xx (transport error, 5xx cold start) until the deadline.
fetch() {
  step=$1 method=$2 url=$3
  shift 3
  start=$(date +%s)
  delay=2
  while :; do
    CODE=$(curl --silent --show-error --max-time "$REQUEST_TIMEOUT" --request "$method" \
      --dump-header "$TMP/headers" --output "$TMP/body" --write-out '%{http_code}' \
      "$@" "$url" 2>/dev/null) || CODE=000
    case $CODE in 2??) return 0 ;; esac
    now=$(date +%s)
    if [ $((now - start + delay)) -gt "$WARMUP_SECONDS" ]; then
      fail "$step" "HTTP $CODE from $method $url"
    fi
    sleep "$delay"
    [ "$delay" -lt 16 ] && delay=$((delay * 2))
  done
}

header_has() { # header_has <step> <regex>
  tr -d '\r' <"$TMP/headers" | grep -Eiq "$2" || fail "$1" "missing header matching '$2'"
}

body_has() { # body_has <step> <fixed string>
  grep -Fq -- "$2" "$TMP/body" || fail "$1" "response lacks '$2'"
}

# 1. Web shell
fetch web GET "$WEB_URL/"
body_has web '<title>DailyFitness</title>'
header_has web-headers '^x-content-type-options: *nosniff'
header_has web-headers '^x-frame-options: *DENY'
header_has web-headers '^strict-transport-security:'
header_has web-headers '^content-security-policy:'
echo "OK  web"

# 2. API health (also wakes Neon)
fetch api-health GET "$API_URL/health"
body_has api-health '"ok"'
header_has api-headers '^x-content-type-options: *nosniff'
header_has api-headers '^x-frame-options: *DENY'
header_has api-headers '^strict-transport-security:'
header_has api-headers '^cache-control: *no-store'
echo "OK  api-health"

# 3. Demo profiles (cacheable read)
fetch api-users GET "$API_URL/api/v1/users"
for id in demo-optimo demo-fatiga demo-doble demo-inicio; do
  body_has api-users "\"user_id\":\"$id\""
done
header_has api-users-cache '^cache-control: *public'
echo "OK  api-users (4 demo profiles)"

# 4. Prescription: the only request that can spend provider budget. One call, no retry loop.
WARMUP_SECONDS=0 fetch prescribe-demo POST "$API_URL/api/v1/coach/prescribe-demo" \
  --header 'Content-Type: application/json' --data '{"user_id":"demo-optimo"}'
grep -Eq '"source_mode" *: *"(live_server|precalculated)"' "$TMP/body" \
  || fail prescribe-demo "source_mode is not live_server or precalculated"
grep -Eq "\"ai_disclaimer\" *: *\"$DISCLAIMER\"" "$TMP/body" \
  || fail prescribe-demo "ai_disclaimer differs from the Art. 50 notice"
header_has prescribe-demo-cache '^cache-control: *no-store'
echo "OK  prescribe-demo"

echo "All smoke checks passed"
