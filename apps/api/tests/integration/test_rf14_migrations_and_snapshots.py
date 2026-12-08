"""RF-14 storage: re-applicable migrations and committed demo snapshots that fit the contract.

Needs DATABASE_OWNER_URL pointing at a migrated, disposable database.
"""

import os
from pathlib import Path

import psycopg
import pytest

from app.agent.contracts import DailyPrescription, TrainingPlan
from app.db.prescriptions import fetch_latest_prescription
from app.db.training_plans import fetch_latest_training_plan
from app.domain.plan_rules import INTENSITY_KINDS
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


def assert_today_matches_calendar(plan: TrainingPlan, today: DailyPrescription) -> None:
    """The calendar day and the Coach session tell the same story: kind and run minutes."""
    day = next(d for w in plan.weeks for d in w.days if d.plan_date == today.prescription_date)
    session = today.training_session
    run_seconds = sum(
        segment.repeat_count * sum(step.duration_s or 0 for step in segment.steps)
        for segment in session.run_segments
    )
    assert (session.session_kind, run_seconds) == (day.session_kind, day.run_duration_min * 60)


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
        plans = {user_id: fetch_latest_training_plan(conn, user_id) for user_id in DEMOS}
        conn.rollback()

    assert all(found.values()), [key for key, value in found.items() if value is None]
    for user_id in DEMOS:
        assert_today_matches_calendar(plans[user_id], found[user_id, "planned_workout"])
    for (user_id, variant), prescription in found.items():
        session = prescription.training_session
        assert session.session_date == prescription.prescription_date, user_id
        if variant == "total_rest":
            assert session.session_kind == "rest" and session.parts == []
            if found[user_id, "planned_workout"].training_session.session_kind != "rest":
                assert "elegido descansar" in prescription.coach_rationale, user_id
                assert "programad" not in prescription.coach_rationale, user_id
    assert not plans["demo-optimo"].from_fallback
    for user_id, plan in plans.items():
        deload = [day.session_kind for day in plan.weeks[-1].days]
        assert sum(kind in INTENSITY_KINDS for kind in deload) <= 1, user_id
    assert found["demo-doble", "planned_workout"].decision_status == "maintain_plan"
    assert found["demo-fatiga", "planned_workout"].decision_status == "rest"


PLANT_STALE_SNAPSHOTS = """
INSERT INTO training_plans (user_id, start_date, source_mode, template_keys, ai_disclaimer,
    llm_provider, llm_model, from_fallback, weeks, citations)
SELECT user_id, start_date + 7, source_mode, template_keys, ai_disclaimer, llm_provider,
    llm_model, from_fallback, weeks, citations
FROM training_plans WHERE user_id = 'demo-optimo';

UPDATE daily_prescriptions SET prescription_date = prescription_date + 1
WHERE user_id = 'demo-doble' AND plan_variant = 'planned_workout';
"""


def stored_snapshots(conn: psycopg.Connection) -> list[tuple[str, ...]]:
    return conn.execute(
        "SELECT 'plan', user_id, start_date::text, source_mode::text FROM training_plans"
        " WHERE user_id LIKE 'demo-%'"
        " UNION ALL SELECT plan_variant::text, user_id, prescription_date::text,"
        " source_mode::text FROM daily_prescriptions WHERE user_id LIKE 'demo-%'"
        " ORDER BY 1, 2, 3, 4"
    ).fetchall()


def test_reseeding_the_snapshots_leaves_no_stale_rows() -> None:
    snapshots = OUTPUT.read_text(encoding="utf-8").replace("BEGIN;", "").replace("COMMIT;", "")
    with psycopg.connect(OWNER_URL) as conn:
        conn.execute(SEED.read_text(encoding="utf-8"))
        conn.execute(snapshots)
        clean = stored_snapshots(conn)
        conn.execute(PLANT_STALE_SNAPSHOTS)
        assert stored_snapshots(conn) != clean

        conn.execute(snapshots)

        assert stored_snapshots(conn) == clean
        conn.rollback()

    assert len(clean) == len(DEMOS) * (1 + len(VARIANTS))


@pytest.mark.parametrize(
    ("stored", "goal_delta", "expected"),
    [(2.6, 0, 2.2), (2.6, -300, 2.4), (2.4, -300, 2.4), (1.2, 0, 1.6), (1.8, 0, 1.8)],
)
def test_migration_009_clamps_stored_protein_then_enforces_the_range(
    stored: float, goal_delta: int, expected: float
) -> None:
    script = (MIGRATIONS / "009_protein_range.sql").read_text(encoding="utf-8")
    with psycopg.connect(OWNER_URL) as conn:
        # An invented athlete stored under the old 1.2-2.6 check; everything is rolled back.
        conn.execute("ALTER TABLE users DROP CONSTRAINT IF EXISTS chk_users_protein_range")
        conn.execute(
            "INSERT INTO users (user_id, display_label, is_personal, age_years, sex, weight_kg,"
            " height_cm, goal_delta_kcal, protein_g_per_kg)"
            " VALUES ('migration-test', 'Prueba', true, 30, 'male', 70, 175, %s, %s)",
            (goal_delta, stored),
        )
        conn.execute(script.replace("BEGIN;", "").replace("COMMIT;", ""))
        found = conn.execute(
            "SELECT protein_g_per_kg::float8 FROM users WHERE user_id = 'migration-test'"
        ).fetchone()
        assert found == (expected,)
        with pytest.raises(psycopg.errors.CheckViolation):
            conn.execute("UPDATE users SET protein_g_per_kg = 1.2 WHERE user_id = 'migration-test'")
        conn.rollback()
