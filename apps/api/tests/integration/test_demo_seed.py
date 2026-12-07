"""Applies db/seed_base.sql twice and recomputes the documented demo KPIs with app/domain/.

Targets come from docs/core/02-REQUIREMENTS_AND_USE_CASES.md section 4. The seed stores
only raw inputs. Day D0 is the day being prescribed: it has biometrics and a nutrition
log but no session yet, and the weekly bank counts Monday to Friday with Sunday left.
"""

import os
from collections.abc import Iterator
from dataclasses import dataclass
from datetime import date, timedelta
from pathlib import Path
from typing import Any

import psycopg
import pytest
from psycopg.rows import dict_row

from app.domain.fitness_score import compute_fitness_score
from app.domain.hrv_recovery import compute_hrv_recovery
from app.domain.models import (
    HRVMetricType,
    HRVRecoveryResult,
    HybridLoadResult,
    MuscleGroup,
    NutritionPlanResult,
    NutritionProfileInput,
    RunningEfficiencyInput,
    SafetyFlag,
    Sex,
    StrengthSetInput,
)
from app.domain.nutrition_engine import compute_dynamic_nutrition
from app.domain.running_efficiency import compute_running_efficiency
from app.domain.safety_guardrails import evaluate_safety_guardrails
from app.domain.strength_progression import compute_strength_progression
from app.domain.training_load import compute_hybrid_load

OWNER_URL = os.environ.get("DATABASE_OWNER_URL")
if not OWNER_URL and os.environ.get("CI"):
    raise RuntimeError("DATABASE_OWNER_URL is required in CI")
pytestmark = pytest.mark.skipif(not OWNER_URL, reason="DATABASE_OWNER_URL not set")

SEED = Path(__file__).resolve().parents[2] / "db" / "seed_base.sql"
TODAY = date(2026, 12, 5)
FIRST_DAY = TODAY - timedelta(days=13)
WEEK_START = TODAY - timedelta(days=TODAY.weekday())
DEMOS = ("demo-optimo", "demo-fatiga", "demo-doble")
TABLES = ("daily_biometrics", "workouts", "strength_sets", "daily_nutrition_logs")

type Row = dict[str, Any]


@dataclass(frozen=True)
class History:
    user: Row
    biometrics: list[Row]
    workouts: list[Row]
    sets: list[Row]
    nutrition: list[Row]


@pytest.fixture(scope="module")
def conn() -> Iterator[psycopg.Connection]:
    with psycopg.connect(OWNER_URL, autocommit=True, row_factory=dict_row) as connection:
        script = SEED.read_text(encoding="utf-8")
        connection.execute(script)
        connection.execute(script)
        yield connection


def load(conn: psycopg.Connection, user_id: str) -> History:
    def rows(query: str) -> list[Row]:
        return conn.execute(query, (user_id,)).fetchall()

    window = f"BETWEEN '{FIRST_DAY}' AND '{TODAY}'"
    return History(
        user=rows("SELECT * FROM users WHERE user_id = %s")[0],
        biometrics=rows(
            f"SELECT * FROM daily_biometrics WHERE user_id = %s AND metric_date {window} "
            "ORDER BY metric_date"
        ),
        workouts=rows(
            f"SELECT * FROM workouts WHERE user_id = %s AND workout_date {window} "
            "ORDER BY started_at"
        ),
        sets=rows(
            "SELECT s.*, w.workout_date, s.secondary_groups::text[] AS secondary "
            "FROM strength_sets s JOIN workouts w ON w.id = s.workout_id "
            f"WHERE s.user_id = %s AND w.workout_date {window} "
            "ORDER BY w.started_at, s.set_order"
        ),
        nutrition=rows(
            f"SELECT * FROM daily_nutrition_logs WHERE user_id = %s AND log_date {window} "
            "ORDER BY log_date"
        ),
    )


def number(value: Any) -> float | None:
    return None if value is None else float(value)


def last_session_day(history: History) -> list[Row]:
    last = history.workouts[-1]["workout_date"]
    return [w for w in history.workouts if w["workout_date"] == last]


def hrv_of(history: History) -> HRVRecoveryResult:
    previous = [float(b["hr_rest_bpm"]) for b in history.biometrics[:-1]]
    return compute_hrv_recovery(
        hrv_metric_type=HRVMetricType.RMSSD,
        series_metric_types=tuple(HRVMetricType(b["hrv_metric_type"]) for b in history.biometrics),
        hrv_ms_history=tuple(number(b["hrv_ms"]) for b in history.biometrics),
        hr_rest_today=number(history.biometrics[-1]["hr_rest_bpm"]),
        hr_rest_baseline=sum(previous) / len(previous),
        sleep_hours_last_7d=tuple(number(b["sleep_hours"]) for b in history.biometrics[-7:]),
    )


def load_of(history: History) -> HybridLoadResult:
    # Completed days only (D-13..D-1): a zero for the unplayed D0 would deflate ACWR.
    days = [FIRST_DAY + timedelta(days=offset) for offset in range(13)]

    def daily_load(day: date, discipline: str | None = None) -> float:
        return sum(
            float(w["duration_min"]) * w["srpe"]
            for w in history.workouts
            if w["workout_date"] == day and discipline in (None, w["discipline"])
        )

    recent = last_session_day(history)
    recent_ids = {w["id"] for w in recent}
    return compute_hybrid_load(
        daily_systemic_loads=tuple(daily_load(day) for day in days),
        today_zone_minutes={},
        today_running_srpe=daily_load(days[-1], "running"),
        today_strength_srpe=daily_load(days[-1], "strength"),
        strength_loads_last_7d=tuple(daily_load(day, "strength") for day in days[-7:]),
        has_leg_strength_24h=any(
            s["workout_id"] in recent_ids and s["primary_group"] == "pierna" for s in history.sets
        ),
        has_high_or_long_run_24h=any(
            w["discipline"] == "running"
            and (w["duration_min"] > 60 or w["zone_minutes"]["z4"] + w["zone_minutes"]["z5"] > 0)
            for w in recent
        ),
    )


def nutrition_of(
    history: History, *, kcal_workout: float, fueling: str | None = None
) -> NutritionPlanResult:
    user = history.user
    profile: dict[str, Any] = {
        "age_years": user["age_years"],
        "sex": Sex(user["sex"]),
        "weight_kg": float(user["weight_kg"]),
        "height_cm": float(user["height_cm"]),
        "ffm_kg": number(user["ffm_kg"]),
        "neat_factor": float(user["neat_factor"]),
        "goal_delta_kcal": float(user["goal_delta_kcal"]),
        "protein_g_per_kg": float(user["protein_g_per_kg"]),
    }
    base = compute_dynamic_nutrition(
        NutritionProfileInput(
            **profile,
            kcal_workout=0.0,
            weekly_bank_net_kcal=0.0,
            remaining_days_in_week=0,
            day_fueling_profile="rest",
        )
    ).kcal_base_goal
    bank = sum(
        base
        + sum(
            float(w["estimated_kcal"])
            for w in history.workouts
            if w["workout_date"] == log["log_date"]
        )
        - float(log["intake_kcal"])
        for log in history.nutrition
        if WEEK_START <= log["log_date"] < TODAY
    )
    return compute_dynamic_nutrition(
        NutritionProfileInput(
            **profile,
            kcal_workout=kcal_workout,
            weekly_bank_net_kcal=bank,
            remaining_days_in_week=6 - TODAY.weekday(),
            day_fueling_profile=fueling or history.nutrition[-1]["planned_day_fueling_profile"],
        )
    )


@pytest.mark.parametrize("user_id", DEMOS)
def test_demo_history_covers_14_days(conn: psycopg.Connection, user_id: str) -> None:
    history = load(conn, user_id)

    assert len(history.biometrics) == len(history.nutrition) == 14
    assert {s["primary_group"] for s in history.sets} == {group.value for group in MuscleGroup}
    assert not any(w["workout_date"] == TODAY for w in history.workouts)


def test_reseeding_changes_no_rows(conn: psycopg.Connection) -> None:
    def snapshot() -> list[Row]:
        return [
            conn.execute(
                f"SELECT count(*), md5(string_agg(t::text, '|' ORDER BY t::text)) FROM {table} t "
                "WHERE user_id LIKE 'demo-%'"
            ).fetchone()
            for table in TABLES
        ]

    before = snapshot()
    conn.execute(SEED.read_text(encoding="utf-8"))

    assert snapshot() == before


@pytest.mark.parametrize(
    ("user_id", "sleep", "hrv_ms", "rhr", "rhr_delta", "rpe", "rating", "acwr", "score"),
    [
        ("demo-optimo", 7.75, 72, 49, 0.0, 6, 4, 1.05, 88),
        ("demo-fatiga", 4.33, 44, 59, 10.0, 9, 2, 1.56, 46),
        ("demo-doble", 7.25, 66, 50, 0.0, 6, 4, 1.18, 81),
    ],
)
def test_day14_kpis_match_the_requirements(
    conn: psycopg.Connection,
    user_id: str,
    sleep: float,
    hrv_ms: int,
    rhr: int,
    rhr_delta: float,
    rpe: int,
    rating: int,
    acwr: float,
    score: int,
) -> None:
    history = load(conn, user_id)
    today, last = history.biometrics[-1], history.workouts[-1]
    hrv, training = hrv_of(history), load_of(history)
    planned_kcal = {"demo-optimo": 460.0, "demo-fatiga": 0.0, "demo-doble": 680.0}[user_id]
    target = nutrition_of(history, kcal_workout=planned_kcal)
    intake = history.nutrition[-1]

    fitness = compute_fitness_score(
        sleep_hours=float(today["sleep_hours"]),
        target_sleep_hours=float(history.user["target_sleep_hours"]),
        hrv_z_score_today=hrv.z_score_today,
        actual_kcal=float(intake["intake_kcal"]),
        target_kcal=target.kcal_today,
        actual_protein_g=float(intake["protein_g"]),
        target_protein_g=target.protein_g,
        acwr=training.acwr,
        session_adherence_pct=float(last["session_adherence_pct"]),
    )

    assert (float(today["sleep_hours"]), today["hrv_ms"], today["hr_rest_bpm"]) == (
        sleep,
        hrv_ms,
        rhr,
    )
    assert (last["srpe"], last["post_session_rating"]) == (rpe, rating)
    assert hrv.rhr_delta_bpm == rhr_delta
    assert training.acwr == acwr
    assert round(fitness.fitness_score) == score


@pytest.mark.parametrize(
    ("user_id", "hrv_status", "flags"),
    [
        ("demo-optimo", "optimal", ()),
        ("demo-fatiga", "suppressed_critical", (SafetyFlag.VETO_Z4_Z5, SafetyFlag.OVERLOAD_SPIKE)),
        ("demo-doble", "optimal", (SafetyFlag.HYBRID_SPACING,)),
    ],
)
def test_day14_guardrails(
    conn: psycopg.Connection, user_id: str, hrv_status: str, flags: tuple[SafetyFlag, ...]
) -> None:
    history = load(conn, user_id)
    hrv = hrv_of(history)
    steady = [w for w in history.workouts if w["half_splits"] is not None][-1]
    efficiency = compute_running_efficiency(
        RunningEfficiencyInput(
            duration_min=float(steady["duration_min"]),
            distance_m=float(steady["distance_m"]),
            hr_avg=float(steady["hr_avg_bpm"]),
            is_interval=steady["is_interval"],
            primary_zone=steady["primary_zone"],
            speed_cv=float(steady["speed_cv"]),
            **steady["half_splits"],
        )
    )
    sleeps = [float(b["sleep_hours"]) for b in history.biometrics[-3:]]

    decision = evaluate_safety_guardrails(
        history_days=len(history.biometrics),
        hrv=hrv,
        load=load_of(history),
        running_eff=efficiency,
        nutrition=nutrition_of(history, kcal_workout=0.0, fueling="rest"),
        sleep_hours_today=sleeps[-1],
        sleep_3d_avg=sum(sleeps) / len(sleeps),
        last_session_rpe=history.workouts[-1]["srpe"],
        post_session_rating=history.workouts[-1]["post_session_rating"],
    )

    assert hrv.hrv_status == hrv_status
    assert decision.flags == flags


@pytest.mark.parametrize(
    ("user_id", "kcal_workout", "planned_kcal", "rest_kcal"),
    [
        ("demo-optimo", 460.0, 2820.0, 2360.0),
        ("demo-fatiga", 0.0, 2320.0, 2320.0),
        ("demo-doble", 680.0, 3040.0, 2360.0),
    ],
)
def test_day14_calorie_budgets(
    conn: psycopg.Connection,
    user_id: str,
    kcal_workout: float,
    planned_kcal: float,
    rest_kcal: float,
) -> None:
    history = load(conn, user_id)

    assert nutrition_of(history, kcal_workout=kcal_workout).kcal_today == planned_kcal
    assert nutrition_of(history, kcal_workout=0.0, fueling="rest").kcal_today == rest_kcal


@pytest.mark.parametrize("user_id", DEMOS)
def test_strength_progresses_week_over_week(conn: psycopg.Connection, user_id: str) -> None:
    history = load(conn, user_id)
    second_week = FIRST_DAY + timedelta(days=7)

    def sets(*, current: bool) -> tuple[StrengthSetInput, ...]:
        return tuple(
            StrengthSetInput(
                exercise_id=s["exercise_id"],
                primary_group=MuscleGroup(s["primary_group"]),
                secondary_groups=tuple(MuscleGroup(group) for group in s["secondary"]),
                weight_kg=float(s["weight_kg"]),
                reps=s["reps"],
                load_convention=s["load_convention"],
                is_bilateral_pair=s["is_bilateral_pair"],
                is_warmup=s["is_warmup"],
            )
            for s in history.sets
            if (s["workout_date"] >= second_week) is current
        )

    progress = compute_strength_progression(
        baseline_sets=sets(current=False), current_sets=sets(current=True)
    )

    compared = [group for group in progress.values() if group.compared_exercises]
    assert compared
    assert all(group.relative_progress_pct > 0 for group in compared)
