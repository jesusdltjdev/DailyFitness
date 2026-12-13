"""db/seed_base.sql applies cleanly and can be re-run. KPIs: test_cu01_demo_metrics.py."""

import os
from collections.abc import Iterator
from datetime import date
from pathlib import Path

import psycopg
import pytest

from app.db.session import bind_rls_context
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


DEMOS = ["demo-optimo", "demo-fatiga", "demo-doble", "demo-inicio"]
GOALS = {
    "demo-optimo": ("10k", date(2027, 4, 18), "sunday", True),
    "demo-fatiga": ("half", date(2027, 3, 21), "sunday", True),
    "demo-doble": ("hyrox", date(2027, 5, 9), "saturday", True),
    "demo-inicio": ("5k", None, "saturday", True),
}
GOAL_COLUMNS = "training_goal, race_date, long_run_day, gym_enabled"


def test_the_four_scenario_profiles_are_demo_rows(conn: psycopg.Connection) -> None:
    rows = conn.execute(
        "SELECT user_id, is_demo, is_personal FROM users WHERE user_id LIKE 'demo-%' ORDER BY 1"
    ).fetchall()

    assert rows == [(user_id, True, False) for user_id in sorted(DEMOS)]


@pytest.mark.parametrize("user_id", DEMOS)
def test_each_demo_profile_has_the_goal_of_its_scenario(
    conn: psycopg.Connection, user_id: str
) -> None:
    [row] = conn.execute(
        f"SELECT {GOAL_COLUMNS}, training_weekdays FROM users WHERE user_id = %s", (user_id,)
    ).fetchall()

    *goal, weekdays = row
    assert tuple(goal) == GOALS[user_id]
    assert goal[2] in weekdays


def test_only_the_beginner_5k_has_no_race_date_and_is_a_beginner(conn: psycopg.Connection) -> None:
    rows = conn.execute(
        "SELECT user_id, runner_level FROM users WHERE user_id LIKE 'demo-%' AND race_date IS NULL"
    ).fetchall()

    assert rows == [("demo-inicio", "beginner")]


@pytest.mark.parametrize("user_id", DEMOS)
def test_the_database_refuses_to_change_a_demo_goal(conn: psycopg.Connection, user_id: str) -> None:
    before = conn.execute(f"SELECT {GOAL_COLUMNS} FROM users WHERE user_id = %s", (user_id,))
    expected = before.fetchall()
    with psycopg.connect(OWNER_URL) as app:
        app.execute("SET ROLE dailyfitness_app")
        bind_rls_context(app, user_id=user_id, enable_personal_profile=True)
        try:
            changed = app.execute(
                "UPDATE users SET training_goal = 'marathon' WHERE user_id = %s", (user_id,)
            ).rowcount
        except psycopg.errors.Error:
            changed = 0

    assert changed == 0
    assert (
        conn.execute(f"SELECT {GOAL_COLUMNS} FROM users WHERE user_id = %s", (user_id,)).fetchall()
        == expected
    )


@pytest.mark.parametrize("user_id", DEMOS)
def test_demo_strength_covers_every_muscle_group(conn: psycopg.Connection, user_id: str) -> None:
    rows = conn.execute(
        "SELECT DISTINCT primary_group::text FROM strength_sets WHERE user_id = %s", (user_id,)
    ).fetchall()

    assert {row[0] for row in rows} == {group.value for group in MuscleGroup}


def test_reseeding_restores_runs_seeded_without_a_recording(conn: psycopg.Connection) -> None:
    clean = snapshot(conn)
    conn.execute(
        "UPDATE workouts SET run_detail = NULL, half_splits = NULL"
        " WHERE user_id LIKE 'demo-%' AND discipline = 'running'"
    )

    conn.execute(SEED.read_text(encoding="utf-8"))

    assert snapshot(conn) == clean


STALE_WORKOUT = "demo-optimo-pull-d12"
PERSONAL_WORKOUT = "seed-test-personal-lift"


def plant_stale_history(conn: psycopg.Connection) -> None:
    """Rows of an older seed: a replaced workout with its sets, an extra set on a kept
    workout and days outside the seeded window."""
    conn.execute(
        "INSERT INTO workouts (user_id, workout_date, started_at, discipline, duration_min,"
        " srpe, source_device, external_activity_id) VALUES"
        " ('demo-optimo', '2026-12-03', '2026-12-03T07:30:00+01:00', 'strength', 50, 6,"
        " 'seed-test', %s),"
        " ('personal-garmin', '2026-12-03', '2026-12-03T07:30:00+01:00', 'strength', 30, 4,"
        " 'seed-test', %s)",
        (STALE_WORKOUT, PERSONAL_WORKOUT),
    )
    conn.execute(
        "INSERT INTO strength_sets (workout_id, user_id, set_order, exercise_id, primary_group,"
        " weight_kg, reps) SELECT id, user_id, 1, 'barbell_row', 'espalda', 60, 8 FROM workouts"
        " WHERE external_activity_id = %s",
        (STALE_WORKOUT,),
    )
    conn.execute(
        "INSERT INTO strength_sets (workout_id, user_id, set_order, exercise_id, primary_group,"
        " weight_kg, reps) SELECT workout_id, user_id, 99, 'barbell_row', 'espalda', 60, 8"
        " FROM strength_sets WHERE user_id = 'demo-optimo' LIMIT 1"
    )
    conn.execute(
        "INSERT INTO daily_biometrics (user_id, metric_date, sleep_hours, hrv_ms, hrv_metric_type,"
        " hr_rest_bpm, source_device) VALUES ('demo-optimo', '2026-11-01', 7.5, 70, 'rmssd', 49,"
        " 'seed-test')"
    )
    conn.execute(
        "INSERT INTO daily_nutrition_logs (user_id, log_date, intake_kcal, protein_g, carbs_g,"
        " fat_g) VALUES ('demo-optimo', '2026-11-01', 2500, 130, 300, 80)"
    )


def test_reseeding_removes_demo_history_the_seed_no_longer_has(conn: psycopg.Connection) -> None:
    clean = snapshot(conn)
    plant_stale_history(conn)
    try:
        assert snapshot(conn) != clean

        conn.execute(SEED.read_text(encoding="utf-8"))

        assert snapshot(conn) == clean
        personal = conn.execute(
            "SELECT count(*) FROM workouts WHERE external_activity_id = %s", (PERSONAL_WORKOUT,)
        ).fetchone()
        assert personal == (1,)
    finally:
        conn.execute("DELETE FROM workouts WHERE external_activity_id = %s", (PERSONAL_WORKOUT,))
