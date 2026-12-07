#!/bin/sh
# Local compose only: lets the least-privilege runtime role log in.
set -eu
psql -v ON_ERROR_STOP=1 -v pwd="$APP_DB_PASSWORD" --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<'SQL'
ALTER ROLE dailyfitness_app LOGIN PASSWORD :'pwd';
SQL
