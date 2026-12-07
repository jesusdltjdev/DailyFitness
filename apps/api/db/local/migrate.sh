#!/bin/sh
# Local compose only: brings an existing data volume up to date on every start.
# The image runs its init scripts only on an empty volume. Migrations from 004 on are
# idempotent by rule (tests/integration/test_rf14_migrations_and_snapshots.py), so every
# file from 004 on is re-applied in name order; then the demo seed and the generated demo
# snapshots (UPSERTs, owner role) are refreshed. Connection settings come from PG* variables.
set -eu
for file in /db/migrations/*.sql; do
  case "$(basename "$file")" in
    00[1-3]_*) continue ;;
  esac
  psql -v ON_ERROR_STOP=1 --quiet --file "$file"
done
psql -v ON_ERROR_STOP=1 --quiet --file /db/seed_base.sql
psql -v ON_ERROR_STOP=1 --quiet --file /db/seed_demo_prescriptions.sql
# Optional, gitignored: the real figures of the personal profile (the seed holds placeholders).
if [ -f /db/local/personal_profile.local.sql ]; then
  psql -v ON_ERROR_STOP=1 --quiet --file /db/local/personal_profile.local.sql
fi
echo "migrate: schema and demo snapshots up to date"
