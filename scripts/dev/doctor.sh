#!/usr/bin/env sh
# Checks the local toolchain and prints the exact fix for every failure.
# Usage: scripts/dev/doctor.sh   (ports can be changed with DB_PORT, API_PORT, WEB_PORT)
failures=0
ok() { printf '  OK   %s\n' "$1"; }
fail() { printf '  FAIL %s\n       fix: %s\n' "$1" "$2"; failures=$((failures + 1)); }

echo "DailyFitness doctor"

if command -v uv >/dev/null 2>&1; then
  ok "uv $(uv --version | cut -d' ' -f2)"
  if uv python find 3.14 >/dev/null 2>&1; then ok "Python 3.14 (via uv)"; else
    fail "Python 3.14 not found" "uv python install 3.14"; fi
else
  fail "uv not found" "install it from https://docs.astral.sh/uv/getting-started/installation/ (curl -LsSf https://astral.sh/uv/install.sh | sh)"
fi

if command -v node >/dev/null 2>&1; then
  node_major=$(node --version | sed 's/^v//' | cut -d. -f1)
  if [ "$node_major" -ge 22 ]; then ok "Node $(node --version)"; else
    fail "Node $(node --version) is older than 22" "install Node 22 or newer (https://nodejs.org or: nvm install 22)"; fi
else
  fail "Node not found" "install Node 22 or newer (https://nodejs.org or: nvm install 22)"
fi

if command -v pnpm >/dev/null 2>&1; then ok "pnpm $(pnpm --version)"; else
  fail "pnpm not found" "corepack enable && corepack prepare pnpm@10.34.9 --activate"; fi

if command -v docker >/dev/null 2>&1; then
  if docker info >/dev/null 2>&1; then ok "Docker running"; else
    fail "Docker is installed but not running" "start Docker Desktop (or: sudo systemctl start docker) and rerun"; fi
else
  fail "Docker not found" "install Docker Desktop or Docker Engine: https://docs.docker.com/get-docker/"
fi

port_busy() {
  if command -v nc >/dev/null 2>&1; then nc -z 127.0.0.1 "$1" >/dev/null 2>&1
  else (exec 3<>"/dev/tcp/127.0.0.1/$1") >/dev/null 2>&1; fi
}
if [ "${DOCTOR_SKIP_DB_PORT:-0}" = "1" ]; then db_entry=""; else db_entry="DB_PORT:${DB_PORT:-5432}"; fi
for entry in $db_entry "API_PORT:${API_PORT:-8000}" "WEB_PORT:${WEB_PORT:-5173}"; do
  name=${entry%%:*}; port=${entry##*:}
  if port_busy "$port"; then
    fail "port $port is in use ($name)" "stop the process using it, or pick another port: $name=<free port> scripts/dev/up.sh"
  else ok "port $port free ($name)"; fi
done

if [ "$failures" -eq 0 ]; then echo "All good. Run scripts/dev/up.sh"; else
  echo "$failures problem(s) found."; exit 1; fi
