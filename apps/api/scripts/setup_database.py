"""Prepares a hosted database (Neon) with the schema, the demo data and the runtime login.

Run from apps/api, after `neon env pull --file .env.local` at the repository root:

    uv run --env-file ../../.env.local python scripts/setup_database.py

Uses the direct owner connection (DATABASE_URL_UNPOOLED). Creates a password for the
least-privilege role dailyfitness_app and stores its pooled URL as APP_DATABASE_URL in
.env.local. The personal profile is never loaded into a hosted database. Prints no secrets.
"""

import os
import re
import secrets
import sys
from pathlib import Path
from urllib.parse import urlsplit, urlunsplit

from psycopg import Connection, sql

API_ROOT = Path(__file__).resolve().parents[1]
DB_DIR = API_ROOT / "db"
ENV_FILE = API_ROOT.parents[1] / ".env.local"
RUNTIME_ROLE = "dailyfitness_app"
RUNTIME_URL_KEY = "APP_DATABASE_URL"
# Only run on an empty database; every later migration is idempotent by rule.
FIRST_RUN_ONLY = ("001_", "002_", "003_")
PERSONAL_INSERT = re.compile(r"INSERT INTO users \([^;]*?'personal-garmin'[^;]*;")


def without_personal_profile(seed: str) -> str:
    cleaned, removed = PERSONAL_INSERT.subn("", seed)
    if removed != 1 or "'personal-garmin'" in cleaned:
        raise ValueError("The demo seed changed: cannot exclude the personal profile safely.")
    return cleaned


def pending_migrations(files: list[Path], *, schema_exists: bool) -> list[Path]:
    ordered = sorted(files)
    if not schema_exists:
        return ordered
    return [file for file in ordered if not file.name.startswith(FIRST_RUN_ONLY)]


def runtime_url(pooled_owner_url: str, password: str) -> str:
    parts = urlsplit(pooled_owner_url)
    host = parts.netloc.rpartition("@")[2]
    return urlunsplit(parts._replace(netloc=f"{RUNTIME_ROLE}:{password}@{host}"))


def store_env_value(path: Path, key: str, value: str) -> None:
    lines = path.read_text(encoding="utf-8").splitlines() if path.exists() else []
    kept = [line for line in lines if not line.startswith(f"{key}=")]
    path.write_text("\n".join([*kept, f"{key}={value}"]) + "\n", encoding="utf-8")


def apply_schema(conn: Connection) -> list[str]:
    exists = conn.execute("SELECT to_regclass('public.users') IS NOT NULL").fetchone()
    files = pending_migrations(
        list((DB_DIR / "migrations").glob("*.sql")), schema_exists=bool(exists and exists[0])
    )
    for file in files:
        conn.execute(file.read_text(encoding="utf-8"))
    return [file.name for file in files]


def apply_demo_data(conn: Connection) -> None:
    base = (DB_DIR / "seed_base.sql").read_text(encoding="utf-8")
    conn.execute(without_personal_profile(base))
    conn.execute((DB_DIR / "seed_demo_prescriptions.sql").read_text(encoding="utf-8"))


def create_runtime_login(conn: Connection, pooled_owner_url: str) -> str:
    password = secrets.token_urlsafe(32)
    statement = sql.SQL("ALTER ROLE {} LOGIN PASSWORD {}").format(
        sql.Identifier(RUNTIME_ROLE), sql.Literal(password)
    )
    conn.execute(statement)
    return runtime_url(pooled_owner_url, password)


def main() -> None:
    owner_url = os.environ.get("DATABASE_URL_UNPOOLED")
    pooled_url = os.environ.get("DATABASE_URL")
    if not owner_url or not pooled_url:
        sys.exit("DATABASE_URL and DATABASE_URL_UNPOOLED are required (neon env pull).")
    with Connection.connect(owner_url, autocommit=True) as conn:
        applied = apply_schema(conn)
        apply_demo_data(conn)
        # Keep an existing password: a deployed service may already be using it.
        if not os.environ.get(RUNTIME_URL_KEY):
            store_env_value(ENV_FILE, RUNTIME_URL_KEY, create_runtime_login(conn, pooled_url))
            print(f"Runtime login created; {RUNTIME_URL_KEY} stored in {ENV_FILE.name}.")
    print(f"Applied {len(applied)} migration(s) and the demo data (no personal profile).")


if __name__ == "__main__":
    main()
