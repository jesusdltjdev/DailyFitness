"""RF-14 storage: re-applicable migrations and committed demo snapshots that fit the contract.

Needs DATABASE_OWNER_URL pointing at a migrated, disposable database.
"""

import os
from pathlib import Path

import psycopg
import pytest

from app.db.prescriptions import fetch_latest_prescription
from scripts.generate_demo_snapshots import DEMOS, OUTPUT, VARIANTS
from tests.integration.test_cu01_demo_metrics import SEED

OWNER_URL = os.environ.get("DATABASE_OWNER_URL")
pytestmark = pytest.mark.skipif(not OWNER_URL, reason="DATABASE_OWNER_URL not set")

MIGRATIONS = Path(__file__).resolve().parents[2] / "db" / "migrations"
# db/local/migrate.sh re-applies these on every compose start.
REAPPLIED = sorted(p for p in MIGRATIONS.glob("*.sql") if p.name[:3] not in {"001", "002", "003"})


@pytest.mark.parametrize("migration", REAPPLIED, ids=lambda p: p.name)
def test_migrations_from_004_can_run_twice(migration: Path) -> None:
    with psycopg.connect(OWNER_URL, autocommit=True) as conn:
        conn.execute(migration.read_text(encoding="utf-8"))


def test_committed_demo_snapshots_carry_the_structured_session() -> None:
    with psycopg.connect(OWNER_URL) as conn:
        conn.execute(SEED.read_text(encoding="utf-8"))
        conn.execute(
            OUTPUT.read_text(encoding="utf-8").replace("BEGIN;", "").replace("COMMIT;", "")
        )
        found = {
            (user_id, variant): fetch_latest_prescription(conn, user_id, variant)
            for user_id in DEMOS
            for variant in VARIANTS
        }
        conn.rollback()

    assert all(found.values()), [key for key, value in found.items() if value is None]
    for (user_id, variant), prescription in found.items():
        session = prescription.training_session
        assert session.session_date == prescription.prescription_date, user_id
        if variant == "total_rest":
            assert session.session_kind == "rest" and session.parts == []
