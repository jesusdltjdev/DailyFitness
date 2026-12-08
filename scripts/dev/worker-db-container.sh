#!/bin/sh
# Runs inside the shared container, under flock (see worker-db.sh / worker-db.ps1).
# $1 is a staged copy of the caller's apps/api/db plus this script; it is removed on exit.
set -eu
stage=$1
command=$2
name=${3:-}
trap 'rm -rf "$stage"' EXIT
export PGUSER=dailyfitness_owner PGOPTIONS="-c client_min_messages=warning"

fail() {
  echo "worker-db: $1" >&2
  exit 1
}

sql() {
  psql -X -v ON_ERROR_STOP=1 -q -At -d postgres -c "$1"
}

require_name() {
  case $name in
    '' | *[!a-z0-9_]* | template | template_build)
      fail "name must use only a-z, 0-9 and _ (and not be 'template'): '$name'"
      ;;
  esac
}

# Rebuilds df_template only when the staged files differ from the ones it was built from.
# Order matches compose.yaml: 001-003, local app login, then db/local/migrate.sh.
ensure_template() {
  hash=$(cd "$stage" && find . -type f | LC_ALL=C sort | xargs sha256sum | sha256sum | cut -d' ' -f1)
  built=$(sql "SELECT shobj_description(oid, 'pg_database') FROM pg_database WHERE datname = 'df_template'")
  if [ "$hash" = "$built" ]; then
    echo "worker-db: df_template is up to date" >&2
    return
  fi
  echo "worker-db: building df_template" >&2
  rm -rf /db
  cp -R "$stage" /db
  sql "DROP DATABASE IF EXISTS df_template_build WITH (FORCE)"
  sql "CREATE DATABASE df_template_build"
  for file in /db/migrations/00[1-3]_*.sql; do
    psql -X -v ON_ERROR_STOP=1 -q -d df_template_build -f "$file" >&2
  done
  APP_DB_PASSWORD=local_app_only POSTGRES_USER=$PGUSER POSTGRES_DB=df_template_build \
    sh /db/local/002_local_app_login.sh >&2
  PGDATABASE=df_template_build sh /db/local/migrate.sh >&2
  sql "DROP DATABASE IF EXISTS df_template WITH (FORCE)"
  sql "ALTER DATABASE df_template_build RENAME TO df_template"
  sql "COMMENT ON DATABASE df_template IS '$hash'"
}

case $command in
  up)
    ensure_template
    ;;
  create)
    require_name
    ensure_template
    [ -z "$(sql "SELECT 1 FROM pg_database WHERE datname = 'df_$name'")" ] ||
      fail "df_$name already exists; drop it first"
    sql "CREATE DATABASE df_$name TEMPLATE df_template"
    echo "DATABASE_URL=postgresql://dailyfitness_app:local_app_only@127.0.0.1:15600/df_$name"
    echo "DATABASE_OWNER_URL=postgresql://dailyfitness_owner:local_owner_only@127.0.0.1:15600/df_$name"
    ;;
  drop)
    require_name
    sql "DROP DATABASE IF EXISTS df_$name WITH (FORCE)"
    ;;
  list)
    sql "SELECT datname FROM pg_database WHERE datname LIKE 'df\_%' AND datname <> 'df_template' ORDER BY 1"
    ;;
  *)
    fail "unknown command: $command"
    ;;
esac
