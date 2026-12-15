#!/usr/bin/env sh
# Starts Postgres (Docker), the API and the web app with local defaults. Ctrl+C stops API and web.
# The database container keeps running; stop it with: docker compose down
set -eu
root=$(cd "$(dirname "$0")/../.." && pwd)
cd "$root"
DB_PORT=${DB_PORT:-5432}; API_PORT=${API_PORT:-8000}; WEB_PORT=${WEB_PORT:-5173}
export DB_PORT API_PORT WEB_PORT

if [ "${SKIP_DOCTOR:-0}" != "1" ]; then
  if [ -n "$(docker compose ps --status running -q db 2>/dev/null)" ]; then DOCTOR_SKIP_DB_PORT=1; export DOCTOR_SKIP_DB_PORT; fi
  sh scripts/dev/doctor.sh || { echo "Fix the problems above and rerun."; exit 1; }
fi

echo "Starting database..."
docker compose up -d --wait db
docker compose run --rm migrate

[ -d node_modules ] && [ -d apps/web/node_modules ] || pnpm install --frozen-lockfile
(cd apps/api && uv sync --frozen)

export APP_ENV=local
export DATABASE_URL="postgresql://dailyfitness_app:${DB_APP_PASSWORD:-local_app_only}@127.0.0.1:${DB_PORT}/dailyfitness"
export CORS_ALLOWED_ORIGINS="http://localhost:${WEB_PORT}"
export VITE_API_BASE_URL="http://localhost:${API_PORT}"

(cd apps/api && exec uv run uvicorn app.main:app --host 127.0.0.1 --port "$API_PORT") &
api_pid=$!
(cd apps/web && exec pnpm exec vite --host 127.0.0.1 --port "$WEB_PORT" --strictPort) &
web_pid=$!
trap 'kill $api_pid $web_pid 2>/dev/null || true' INT TERM EXIT

echo ""
echo "Web:  http://localhost:${WEB_PORT}"
echo "API:  http://localhost:${API_PORT}  (docs: http://localhost:${API_PORT}/docs)"
echo "Ctrl+C stops API and web."
wait
