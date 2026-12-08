#!/bin/sh
# Shared throwaway Postgres for workers. Twin of worker-db.ps1.
# Usage: worker-db.sh up | create <name> | drop <name> | list | down
set -eu
# Git Bash on Windows: keep container paths such as /tmp as they are.
export MSYS_NO_PATHCONV=1
cd "$(dirname "$0")/../.."

command=${1:-}
name=${2:-}
container=dfshared-db-1

compose() {
  docker compose -p dfshared -f scripts/dev/worker-db.compose.yaml "$@"
}

case $command in
  up | create | drop | list) ;;
  down)
    compose down
    exit
    ;;
  *)
    echo "usage: worker-db.sh up | create <name> | drop <name> | list | down" >&2
    exit 2
    ;;
esac

# Second try covers two workers creating the container at the same moment.
compose up -d --no-recreate --wait >&2 || compose up -d --no-recreate --wait >&2

stage=/tmp/worker-db.$$.$(date +%s)
docker exec "$container" mkdir -p "$stage/local"
for path in migrations seed_base.sql seed_demo_prescriptions.sql \
  local/002_local_app_login.sh local/migrate.sh; do
  docker cp "apps/api/db/$path" "$container:$stage/$path" >/dev/null
done
docker cp scripts/dev/worker-db-container.sh "$container:$stage/worker-db-container.sh" >/dev/null
# The lock serialises template builds and copies between workers.
docker exec "$container" flock /tmp/worker-db.lock \
  sh "$stage/worker-db-container.sh" "$stage" "$command" "$name"
