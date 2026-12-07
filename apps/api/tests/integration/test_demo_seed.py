"""db/seed_base.sql applies cleanly and can be re-run. KPIs: test_cu01_demo_metrics.py."""

import os
from collections.abc import Iterator
from pathlib import Path

import psycopg
import pytest

from app.domain.models import MuscleGroup

OWNER_URL = os.environ.get("DATABASE_OWNER_URL")
if not OWNER_URL and os.environ.get("CI"):
    raise RuntimeError("DATABASE_OWNER_URL is required in CI")
pytestmark = pytest.mark.skipif(not OWNER_URL, reason="DATABASE_OWNER_URL not set")

SEED = Path(__file__).resolve().parents[2] / "db" / "seed_base.sql"
TABLES = ("daily_biometrics", "workouts", "strength_sets", "daily_nutrition_logs")


@pytest.fixture(scope="module")
def conn() -> Iterator[psycopg.Connection]:
    with psycopg.connect(OWNER_URL, autocommit=True) as connection:
        connection.execute(SEED.read_text(encoding="utf-8"))
        yield connection


def snapshot(conn: psycopg.Connection) -> list[tuple[int, str]]:
    return [
        conn.execute(
            f"SELECT count(*), md5(string_agg(t::text, '|' ORDER BY t::text)) FROM {table} t "
            "WHERE user_id LIKE 'demo-%'"
        ).fetchone()
        for table in TABLES
    ]


def test_reseeding_changes_no_rows(conn: psycopg.Connection) -> None:
    before = snapshot(conn)

    conn.execute(SEED.read_text(encoding="utf-8"))

    assert snapshot(conn) == before


@pytest.mark.parametrize("user_id", ["demo-optimo", "demo-fatiga", "demo-doble"])
def test_demo_strength_covers_every_muscle_group(conn: psycopg.Connection, user_id: str) -> None:
    rows = conn.execute(
        "SELECT DISTINCT primary_group::text FROM strength_sets WHERE user_id = %s", (user_id,)
    ).fetchall()

    assert {row[0] for row in rows} == {group.value for group in MuscleGroup}
