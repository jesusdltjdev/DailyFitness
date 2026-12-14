"""Builds db/seed_base.sql: 5 profiles and 14 days of synthetic history for the 4 demos, plus
4 past weeks of planned, done and missed sessions before them (weekly plan history, CU-08).

Every figure is invented: drawn from the ranges below with a fixed seed, so the file is
reproducible. Only raw inputs are seeded. ACWR, HRV status, calorie budget and Fitness Score
are recomputed from these rows by app/domain/ (see tests/integration/test_demo_seed.py).

Usage: uv run python scripts/build_demo_seed.py
"""

import json
import sys
from dataclasses import asdict, dataclass, replace
from datetime import date, datetime, time, timedelta
from functools import cache
from pathlib import Path
from random import Random
from statistics import fmean
from uuid import NAMESPACE_URL, uuid5

API_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(API_ROOT))

from app.domain.models import NutritionProfileInput, Sex  # noqa: E402
from app.domain.nutrition_engine import compute_dynamic_nutrition  # noqa: E402
from app.domain.run_detail import (  # noqa: E402
    build_run_detail,
    compute_half_splits,
    compute_intervals,
)
from app.services.exercise_catalog import CATALOG  # noqa: E402
from scripts.demo_run_recording import RunShape, laps_of, record_run, totals_of  # noqa: E402

OUTPUT = API_ROOT / "db" / "seed_base.sql"
SEED_KEY = "dailyfitness-demo-athletes-1"
FIRST_DAY = date(2026, 11, 22)
DAYS = 14
# Monday to Friday of the current week: the elapsed days of the weekly calorie bank.
BANK_DAYS = (9, 10, 11, 12, 13)
WATCH = "Garmin Forerunner 265 (Demo)"
# The 4 Monday-Sunday weeks before the 14 days (2026-10-26 to 2026-11-22). They hold sessions
# and planned days only, no nights: the HRV baseline and the night metrics keep their 14 days.
PAST_WEEKS = 4
# Day 1 is a Sunday: the first past week starts on the Monday 3 weeks before day -5.
PAST_FIRST_DAY = -5 - 7 * (PAST_WEEKS - 1)
# Volume of each past week against the athlete's usual week: 3 load weeks and a lighter one.
PAST_WEEK_FACTORS = (0.9, 0.95, 1.0, 0.8)
NUTRITION_SOURCE = "numeric_macro_import"


@dataclass(frozen=True)
class Session:
    day: int
    kind: str
    minutes: float
    srpe: int
    rating: int = 4
    adherence_pct: float = 100.0


@dataclass(frozen=True)
class Build:
    """Ranges the invented athlete is drawn from, and their typical night."""

    sex: Sex
    age_years: tuple[int, int]
    height_cm: tuple[int, int]
    weight_kg: tuple[float, float]
    body_fat: tuple[float, float]
    hr_rest: tuple[int, int]
    hrv_ms: tuple[int, int]
    easy_m_per_min: tuple[int, int]
    # Share of the reference strength loads in STRENGTH.
    upper_load: float
    lower_load: float
    sleep_hours: float
    sleep_efficiency: int
    wake: time
    step_goal: int


@dataclass(frozen=True)
class Athlete:
    age_years: int
    sex: Sex
    weight_kg: float
    height_cm: float
    ffm_kg: float
    hr_max: int
    hr_rest: int
    hrv_ms: int
    easy_m_per_min: int
    neat_factor: float
    protein_g_per_kg: float


STEADY = (0.0,) * DAYS
LEVEL = (1.0,) * DAYS


@dataclass(frozen=True)
class Goal:
    """The training goal of the profile (migration 016); a race date is optional."""

    training_goal: str
    race_date: date | None
    weekdays: tuple[str, ...]
    long_run_day: str
    gym: bool


@dataclass(frozen=True)
class Scenario:
    user_id: str
    label: str
    goal: Goal
    build: Build
    sessions: tuple[Session, ...]
    today_sleep_hours: tuple[float, float]
    today_fueling: str
    today_kind: str  # planned_session_kind of D0
    today_minutes: tuple[int, int]  # planned run and strength minutes
    today_intake_share: tuple[float, float]  # of today's kcal and protein targets
    # Night-by-night drift from the athlete's usual sleep (h), HRV (ratio) and resting HR (bpm).
    sleep_trend: tuple[float, ...] = STEADY
    hrv_trend: tuple[float, ...] = LEVEL
    hr_rest_trend: tuple[float, ...] = STEADY
    # Fixed running and strength levels: Demo profiles are never evaluated automatically.
    levels: tuple[str, str] = ("experienced", "experienced")
    # The usual week before the 14 days: Session.day is the weekday (0 = Monday).
    past_week: tuple[Session, ...] = ()
    # Scales the past weeks so the load metrics of today stay those of the scenario.
    past_scale: float = 1.0
    # Planned past sessions that were not done: (week 0-3, weekday).
    missed: tuple[tuple[int, int], ...] = ()


@dataclass(frozen=True)
class RunTemplate:
    pace_factor: float  # speed relative to the athlete's easy pace
    hr_avg_reserve: float  # share of the heart rate reserve (Karvonen)
    hr_max_reserve: float
    primary_zone: str
    speed_cv: float
    is_interval: bool
    zone_share: tuple[float, float, float, float, float]


@dataclass(frozen=True)
class Run:
    distance_m: int
    hr_avg: int
    hr_max: int
    speed_cv: float
    half_speed_gap: float
    zone_share: tuple[float, ...]


@dataclass(frozen=True)
class Lift:
    exercise_id: str
    primary_group: str
    secondary_groups: tuple[str, ...]
    weight_kg: float
    reps: int
    load_convention: str = "total_load"
    is_bilateral_pair: bool = False


RUNS = {
    "easy_run": RunTemplate(1.0, 0.65, 0.73, "Z2", 0.04, False, (0.10, 0.76, 0.14, 0, 0)),
    "long_run": RunTemplate(0.975, 0.665, 0.76, "Z2", 0.05, False, (0.08, 0.72, 0.20, 0, 0)),
    "intervals": RunTemplate(1.15, 0.80, 0.93, "Z4", 0.18, True, (0.20, 0.20, 0.20, 0.30, 0.10)),
}

STRENGTH = {
    "push": (
        Lift("bench_press", "pecho_hombro", ("brazos_core",), 70.0, 6),
        Lift("overhead_press", "pecho_hombro", ("brazos_core",), 42.5, 8),
        Lift("triceps_pushdown", "brazos_core", (), 30.0, 12),
    ),
    "pull": (
        Lift("barbell_row", "espalda", ("brazos_core",), 65.0, 8),
        Lift("lat_pulldown", "espalda", ("brazos_core",), 57.5, 10),
        Lift("dumbbell_curl", "brazos_core", (), 12.5, 10, "per_hand", True),
    ),
    "legs": (
        Lift("back_squat", "pierna", ("brazos_core",), 95.0, 5),
        Lift("romanian_deadlift", "pierna", ("espalda",), 80.0, 8),
        Lift("walking_lunge", "pierna", (), 18.0, 10, "per_hand", True),
    ),
}
KCAL_PER_KG_KM = 0.92
STRENGTH_KCAL_PER_KG_MIN = 0.082
# Weekly load increase and plate step: barbells and stacks, then dumbbells.
BAR_STEP_KG = 2.5
DUMBBELL_STEP_KG = 1.0
WORKING_SETS = 3

# Shared weekly shape of a hybrid athlete; durations vary per athlete and scenarios diverge.
BASE_BLOCK = (
    Session(1, "long_run", 75, 6),
    Session(2, "push", 55, 7),
    Session(3, "intervals", 45, 8),
    Session(4, "legs", 55, 7),
    Session(5, "easy_run", 50, 5),
    Session(6, "pull", 50, 6),
    Session(7, "long_run", 80, 6),
)

SCENARIOS = (
    Scenario(
        user_id="demo-optimo",
        label="Atleta Óptimo",
        # hybrid_optimal: a 10K in spring (a Sunday), long run on Sunday.
        goal=Goal(
            "10k",
            date(2027, 4, 18),
            ("monday", "tuesday", "wednesday", "thursday", "friday", "sunday"),
            "sunday",
            True,
        ),
        build=Build(
            sex=Sex.FEMALE,
            age_years=(33, 39),
            height_cm=(163, 170),
            weight_kg=(56.0, 62.0),
            body_fat=(0.19, 0.23),
            hr_rest=(53, 56),
            hrv_ms=(60, 68),
            easy_m_per_min=(176, 188),
            upper_load=0.5,
            lower_load=0.7,
            sleep_hours=7.7,
            sleep_efficiency=91,
            wake=time(6, 35),
            step_goal=9000,
        ),
        sessions=BASE_BLOCK
        + (
            Session(9, "push", 60, 7),
            Session(10, "intervals", 50, 8),
            Session(11, "legs", 60, 7),
            # No hard day right before today's quality run (RF-14 spacing). Same daily sRPE
            # load as a pull day then a long run.
            Session(12, "easy_run", 55, 6),
            Session(13, "pull", 80, 6),
        ),
        today_sleep_hours=(7.6, 7.9),
        today_fueling="high_intensity_or_double",
        today_kind="quality_run",
        today_minutes=(50, 0),
        today_intake_share=(0.90, 1.0),
        # Monday to Sunday, long run on Sunday; one easy run missed in the second week.
        past_week=(
            Session(0, "push", 55, 7),
            Session(1, "intervals", 45, 8),
            Session(2, "legs", 55, 7),
            Session(3, "easy_run", 45, 5),
            Session(4, "pull", 50, 6),
            Session(6, "long_run", 70, 6),
        ),
        missed=((1, 3),),
        past_scale=1.33,
    ),
    Scenario(
        user_id="demo-fatiga",
        label="Fatiga / VHR Crítica",
        # fatigue_veto: a half marathon (a Sunday) while the safety veto holds today.
        goal=Goal(
            "half",
            date(2027, 3, 21),
            ("tuesday", "wednesday", "thursday", "saturday", "sunday"),
            "sunday",
            True,
        ),
        build=Build(
            sex=Sex.MALE,
            age_years=(39, 45),
            height_cm=(181, 186),
            weight_kg=(79.0, 85.0),
            body_fat=(0.13, 0.17),
            hr_rest=(53, 56),
            hrv_ms=(48, 56),
            easy_m_per_min=(192, 205),
            upper_load=1.08,
            lower_load=1.15,
            sleep_hours=7.4,
            sleep_efficiency=88,
            wake=time(7, 5),
            step_goal=10000,
        ),
        sessions=BASE_BLOCK
        + (
            Session(8, "easy_run", 45, 6),
            Session(9, "push", 50, 7),
            Session(10, "intervals", 70, 8, 3),
            Session(11, "legs", 60, 8, 3),
            Session(11, "easy_run", 40, 8, 3),
            Session(12, "push", 55, 9, 2),
            Session(12, "intervals", 55, 9, 2),
            Session(13, "long_run", 140, 9, 2, 70.0),
        ),
        today_sleep_hours=(4.2, 4.7),
        today_fueling="rest",
        today_kind="rest",
        today_minutes=(0, 0),
        today_intake_share=(0.62, 0.62),
        # Long, steady usual weeks; the spike of today comes from the hard days in a row of
        # the last week (D10-D13). One gym day missed in the third week.
        past_week=(
            Session(1, "intervals", 50, 7),
            Session(2, "legs", 50, 7),
            Session(3, "easy_run", 45, 5),
            Session(5, "push", 45, 6),
            Session(6, "long_run", 80, 6),
        ),
        missed=((2, 5),),
        past_scale=1.75,
        sleep_trend=(0, 0, 0, 0, 0, 0, 0, -0.3, -0.6, -1.2, -1.5, -2.0, -2.3, 0),
        hrv_trend=(1, 1, 1, 1, 1, 1, 1, 0.97, 0.93, 0.87, 0.82, 0.75, 0.69, 0.62),
        hr_rest_trend=(-1, -1, 0, -1, 0, -1, 0, 0, 1, 2, 2, 3, 3, 10),
    ),
    Scenario(
        user_id="demo-doble",
        label="Día Doble Sesión",
        # moderate_change: Hyrox (a Sunday), long run on Saturday.
        goal=Goal(
            "hyrox",
            date(2027, 5, 9),
            ("monday", "tuesday", "thursday", "friday", "saturday", "sunday"),
            "saturday",
            True,
        ),
        # A younger athlete combining both disciplines: intermediate in each. Her safety
        # decision does not change (only a beginner runner drops the drift guardrail).
        levels=("intermediate", "intermediate"),
        build=Build(
            sex=Sex.FEMALE,
            age_years=(24, 28),
            height_cm=(170, 175),
            weight_kg=(63.0, 68.0),
            body_fat=(0.20, 0.24),
            hr_rest=(57, 61),
            hrv_ms=(76, 86),
            easy_m_per_min=(164, 175),
            upper_load=0.58,
            lower_load=0.85,
            sleep_hours=7.25,
            sleep_efficiency=86,
            wake=time(6, 55),
            step_goal=8000,
        ),
        sessions=BASE_BLOCK
        + (
            Session(9, "push", 65, 7),
            Session(10, "intervals", 60, 8),
            Session(11, "pull", 65, 6),
            Session(12, "easy_run", 45, 5),
            Session(13, "legs", 60, 6),
            Session(13, "long_run", 75, 6),
        ),
        today_sleep_hours=(7.1, 7.4),
        today_fueling="high_intensity_or_double",
        today_kind="double_run_strength",
        today_minutes=(45, 50),
        today_intake_share=(0.79, 0.87),
        # Long run on Saturday; one easy run missed in the first week.
        past_week=(
            Session(0, "push", 55, 7),
            Session(1, "intervals", 45, 8),
            Session(3, "legs", 55, 7),
            Session(4, "easy_run", 40, 5),
            Session(5, "long_run", 65, 6),
            Session(6, "pull", 50, 6),
        ),
        missed=((0, 4),),
        past_scale=1.35,
    ),
    Scenario(
        user_id="demo-inicio",
        label="Inicio 5K",
        # missed_session: a beginner 5K with no race date; the missed session is computed
        # in the request (CU-10, decision B7), so the history only holds what was done.
        goal=Goal("5k", None, ("tuesday", "thursday", "saturday", "sunday"), "saturday", True),
        levels=("beginner", "beginner"),
        build=Build(
            sex=Sex.MALE,
            age_years=(29, 34),
            height_cm=(172, 178),
            weight_kg=(74.0, 80.0),
            body_fat=(0.22, 0.27),
            hr_rest=(62, 67),
            hrv_ms=(55, 68),
            easy_m_per_min=(122, 136),
            upper_load=0.35,
            lower_load=0.45,
            sleep_hours=7.3,
            sleep_efficiency=87,
            wake=time(7, 10),
            step_goal=8000,
        ),
        sessions=(
            Session(3, "easy_run", 30, 4),
            Session(5, "push", 40, 5),
            Session(7, "easy_run", 30, 4),
            Session(8, "legs", 40, 5),
            Session(10, "easy_run", 32, 4),
            Session(12, "pull", 40, 5),
        ),
        today_sleep_hours=(7.0, 7.4),
        today_fueling="strength_or_easy_run",
        today_kind="easy_run",
        today_minutes=(30, 0),
        today_intake_share=(0.88, 0.95),
        # The beginner misses most: half of the second week and one run of the fourth.
        past_week=(
            Session(1, "easy_run", 25, 4),
            Session(3, "push", 35, 5),
            Session(5, "easy_run", 28, 4),
            Session(6, "legs", 35, 5),
        ),
        missed=((1, 3), (1, 5), (3, 1)),
        past_scale=0.92,
    ),
)


def draw(*key: object) -> Random:
    """A generator of its own per figure group, so editing one does not move the others."""
    return Random("/".join(map(str, (SEED_KEY, *key))))


@cache
def athlete(scenario: Scenario) -> Athlete:
    build, rng = scenario.build, draw(scenario.user_id, "profile")
    age = rng.randint(*build.age_years)
    weight = round(rng.uniform(*build.weight_kg), 1)
    return Athlete(
        age_years=age,
        sex=build.sex,
        weight_kg=weight,
        height_cm=float(rng.randint(*build.height_cm)),
        ffm_kg=round(weight * (1 - rng.uniform(*build.body_fat)), 1),
        # Tanaka estimate (208 - 0.7 x age) with individual scatter.
        hr_max=round(208 - 0.7 * age) + rng.randint(-4, 4),
        hr_rest=rng.randint(*build.hr_rest),
        hrv_ms=rng.randint(*build.hrv_ms),
        easy_m_per_min=rng.randint(*build.easy_m_per_min),
        neat_factor=rng.choice((1.35, 1.4, 1.45)),
        protein_g_per_kg=rng.choice((1.7, 1.8, 1.9)),
    )


@cache
def planned_past_sessions(scenario: Scenario) -> tuple[Session, ...]:
    """Every session planned in the past weeks, the missed ones included. The Sunday of the
    last past week is day 1 of the 14 days, which the scenario already holds."""
    return tuple(
        replace(
            session,
            day=day,
            minutes=float(round(session.minutes * factor * scenario.past_scale)),
        )
        for week, factor in enumerate(PAST_WEEK_FACTORS)
        for session in scenario.past_week
        if (day := PAST_FIRST_DAY + 7 * week + session.day) < 1
    )


def is_missed(scenario: Scenario, session: Session) -> bool:
    week, weekday = divmod(session.day - PAST_FIRST_DAY, 7)
    return (week, weekday) in scenario.missed


@cache
def history_sessions(scenario: Scenario) -> tuple[Session, ...]:
    """The sessions done, with durations that are not clockwork."""
    done = [s for s in planned_past_sessions(scenario) if not is_missed(scenario, s)]
    return tuple(
        replace(s, minutes=s.minutes + draw(scenario.user_id, s.day, s.kind).randint(-3, 3))
        for s in (*done, *scenario.sessions)
    )


def day_date(day: int) -> date:
    return FIRST_DAY + timedelta(days=day - 1)


def run_of(scenario: Scenario, session: Session) -> Run:
    template, body = RUNS[session.kind], athlete(scenario)
    rng = draw(external_id(scenario, session), "run")
    # A badly absorbed session is slower at a higher heart rate.
    tired = session.rating <= 3
    speed = body.easy_m_per_min * template.pace_factor * rng.uniform(0.97, 1.03)
    reserve = body.hr_max - body.hr_rest
    extra_beats = (3 if tired else 0) + rng.randint(-2, 2)
    shift = 0.0 if template.is_interval else round(rng.uniform(-0.05, 0.05), 2)
    z1, z2, z3, z4, z5 = template.zone_share
    return Run(
        distance_m=round(speed * (0.97 if tired else 1.0) * session.minutes),
        hr_avg=round(body.hr_rest + reserve * template.hr_avg_reserve) + extra_beats,
        hr_max=min(
            body.hr_max,
            round(body.hr_rest + reserve * template.hr_max_reserve) + extra_beats,
        ),
        speed_cv=round(template.speed_cv * rng.uniform(0.85, 1.15), 3),
        half_speed_gap=rng.uniform(0.004, 0.012),
        zone_share=(z1, z2 - shift, z3 + shift, z4, z5),
    )


def training_kcal(scenario: Scenario, session: Session) -> float:
    weight = athlete(scenario).weight_kg
    if session.kind in RUNS:
        distance_km = run_of(scenario, session).distance_m / 1000
        return float(round(distance_km * weight * KCAL_PER_KG_KM))
    return float(round(session.minutes * weight * STRENGTH_KCAL_PER_KG_MIN))


def base_kcal(scenario: Scenario) -> float:
    body = athlete(scenario)
    plan = compute_dynamic_nutrition(
        NutritionProfileInput(
            age_years=body.age_years,
            sex=body.sex,
            weight_kg=body.weight_kg,
            height_cm=body.height_cm,
            neat_factor=body.neat_factor,
            goal_delta_kcal=0.0,
            kcal_workout=0.0,
            weekly_bank_net_kcal=0.0,
            remaining_days_in_week=0,
            day_fueling_profile="rest",
            ffm_kg=body.ffm_kg,
        )
    )
    return plan.kcal_base_goal


def literal(value: object) -> str:
    match value:
        case None:
            return "NULL"
        case bool():
            return "true" if value else "false"
        case int() | float():
            return str(value)
        case tuple():
            return literal("{" + ",".join(value) + "}")
        case dict() | list():
            return literal(json.dumps(value, separators=(", ", ": "))) + "::jsonb"
        case _:
            return "'" + str(value).replace("'", "''") + "'"


def upsert(table: str, rows: list[dict[str, object]], conflict: str, keys: tuple[str, ...]) -> str:
    columns = tuple(rows[0])
    values = ",\n".join(
        "    (" + ", ".join(literal(row[column]) for column in columns) + ")" for row in rows
    )
    updates = ",\n".join(f"    {c} = EXCLUDED.{c}" for c in columns if c not in keys)
    return (
        f"INSERT INTO {table} (\n    {', '.join(columns)}\n) VALUES\n{values}\n"
        f"ON CONFLICT {conflict} DO UPDATE SET\n{updates};\n"
    )


def only_if_table_exists(table: str, statement: str) -> str:
    """Skips a statement while its table does not exist yet.

    The compose image runs this seed at init time after migrations 001-008 only; the
    migrate service re-runs it after every migration, so the rows still arrive there.
    """
    return (
        f"DO $seed$\nBEGIN\n  IF to_regclass('public.{table}') IS NOT NULL THEN\n"
        f"{statement}  END IF;\nEND\n$seed$;\n"
    )


def user_row(scenario: Scenario) -> dict[str, object]:
    body = athlete(scenario)
    return {
        "user_id": scenario.user_id,
        "display_label": scenario.label,
        "is_demo": True,
        "is_personal": False,
        "age_years": body.age_years,
        "sex": body.sex.value,
        "weight_kg": body.weight_kg,
        "height_cm": body.height_cm,
        "ffm_kg": body.ffm_kg,
        "hr_max": body.hr_max,
        "hr_rest": body.hr_rest,
        "neat_factor": body.neat_factor,
        "goal_delta_kcal": 0,
        "target_sleep_hours": 8.0,
        "protein_g_per_kg": body.protein_g_per_kg,
        "preferred_hrv_metric": "rmssd",
        "runner_level": scenario.levels[0],
        "strength_level": scenario.levels[1],
        "training_goal": scenario.goal.training_goal,
        "race_date": scenario.goal.race_date,
        "training_weekdays": scenario.goal.weekdays,
        "long_run_day": scenario.goal.long_run_day,
        "gym_enabled": scenario.goal.gym,
    }


def hrv_scatter(scenario: Scenario) -> tuple[float, ...]:
    """Night-to-night scatter that averages out each week, so only the trend moves the 7-day
    mean. Today has none: its reading decides the scenario."""
    rng = draw(scenario.user_id, "hrv")
    weeks = [[rng.gauss(0, 0.045) for _ in range(nights)] for nights in (7, 6)]
    return tuple(value - fmean(week) for week in weeks for value in week) + (0.0,)


def biometric_rows(scenario: Scenario) -> list[dict[str, object]]:
    return [night_row(scenario, day) for day in range(1, DAYS + 1)]


def night_row(scenario: Scenario, day: int) -> dict[str, object]:
    build, body = scenario.build, athlete(scenario)
    rng = draw(scenario.user_id, "night", day)
    today, index = day == DAYS, day - 1
    if today:
        hours = round(rng.uniform(*scenario.today_sleep_hours), 2)
    else:
        hours = round(build.sleep_hours + scenario.sleep_trend[index] + rng.gauss(0, 0.25), 2)
    efficiency = round(build.sleep_efficiency + (hours - build.sleep_hours) * 7 + rng.gauss(0, 1))
    efficiency = min(95, max(60, efficiency))
    # Today's resting HR carries no noise: it decides the scenario.
    hr_noise = 0 if today else rng.choice((-1, 0, 0, 0, 1))
    hr_rest = round(body.hr_rest + scenario.hr_rest_trend[index] + hr_noise)
    return {
        "user_id": scenario.user_id,
        "metric_date": day_date(day),
        "sleep_hours": hours,
        "sleep_efficiency_pct": efficiency,
        "hrv_ms": round(body.hrv_ms * (scenario.hrv_trend[index] + hrv_scatter(scenario)[index])),
        "hrv_metric_type": "rmssd",
        "hr_rest_bpm": hr_rest,
        "source_device": WATCH,
        **display_metrics(scenario, day, hours, efficiency, hr_rest),
    }


def display_metrics(
    scenario: Scenario, day: int, hours: float, efficiency: int, hr_rest: int
) -> dict[str, object]:
    """Invented watch values that follow each night's duration, efficiency and training."""
    build, body = scenario.build, athlete(scenario)
    rng = draw(scenario.user_id, "watch", day)
    asleep = round(hours * 60)
    strain = max(0, 90 - efficiency)
    deep = round(asleep * efficiency / 450 * rng.uniform(0.9, 1.1))
    rem = round(asleep * efficiency / 400 * rng.uniform(0.9, 1.1))
    awake = round(asleep * (100 - efficiency) / efficiency)
    end = datetime.combine(day_date(day), build.wake) + timedelta(minutes=rng.randint(-20, 25))
    trained = sum(s.day == day for s in scenario.sessions)
    steps = build.step_goal - 3800 + 2600 * trained + rng.randint(-900, 1500)
    return {
        "sleep_score": min(95, max(30, efficiency - 5 - max(0, 480 - asleep) // 12)),
        "sleep_deep_min": deep,
        "sleep_light_min": asleep - deep - rem,
        "sleep_rem_min": rem,
        "sleep_awake_min": awake,
        "sleep_start_local": (end - timedelta(minutes=asleep + awake)).isoformat(),
        "sleep_end_local": end.isoformat(),
        "sleep_hr_avg_bpm": hr_rest + rng.randint(2, 4),
        "sleep_respiration": round(13.4 + strain / 10 + rng.uniform(0, 0.8), 1),
        "sleep_spo2_pct": 97 - strain // 10 - rng.choice((0, 0, 1)),
        "steps": steps,
        "step_goal": build.step_goal,
        "steps_distance_m": round(steps * body.height_cm * 0.00415),
        "fitness_age": round(body.age_years - 4.5 + strain / 20, 1),
    }


def zone_minutes(run: Run, minutes: float) -> dict[str, float]:
    return {f"z{zone}": round(minutes * share, 1) for zone, share in enumerate(run.zone_share, 1)}


def external_id(scenario: Scenario, session: Session) -> str:
    day = f"d{session.day:02d}" if session.day > 0 else f"p{-session.day:02d}"
    return f"{scenario.user_id}-{session.kind}-{day}"


def workout_id(scenario: Scenario, session: Session) -> str:
    return str(uuid5(NAMESPACE_URL, external_id(scenario, session)))


def recording_columns(scenario: Scenario, session: Session) -> dict[str, object]:
    """run_detail and half_splits, derived from the samples as the Garmin sync does."""
    if session.kind not in RUNS:
        return {"run_detail": None, "half_splits": None}
    run = run_of(scenario, session)
    shape = RunShape(
        duration_min=session.minutes,
        distance_m=run.distance_m,
        hr_avg=run.hr_avg,
        hr_max=run.hr_max,
        speed_cv=run.speed_cv,
        half_speed_gap=run.half_speed_gap,
        is_interval=RUNS[session.kind].is_interval,
    )
    rng = draw(external_id(scenario, session), "recording")
    samples = record_run(shape, athlete(scenario).weight_kg, rng)
    return {
        "run_detail": asdict(
            build_run_detail(samples, totals_of(samples), compute_intervals(laps_of(shape)))
        ),
        "half_splits": asdict(compute_half_splits(samples)),
    }


def workout_row(scenario: Scenario, session: Session) -> dict[str, object]:
    template = RUNS.get(session.kind)
    run = run_of(scenario, session) if template else None
    # Strength goes first in the morning so a same-day run is spaced by several hours.
    hour = 18 if run else 7
    minute = draw(external_id(scenario, session), "start").randrange(0, 60, 5)
    return {
        "id": workout_id(scenario, session),
        "user_id": scenario.user_id,
        "workout_date": day_date(session.day),
        "started_at": f"{day_date(session.day)}T{hour:02d}:{minute:02d}:00+01:00",
        "discipline": "running" if run else "strength",
        "duration_min": session.minutes,
        "srpe": session.srpe,
        "post_session_rating": session.rating,
        "session_adherence_pct": session.adherence_pct,
        "estimated_kcal": training_kcal(scenario, session),
        "distance_m": run.distance_m if run else None,
        "hr_avg_bpm": run.hr_avg if run else None,
        "hr_max_bpm": run.hr_max if run else None,
        "is_interval": template.is_interval if template else False,
        "primary_zone": template.primary_zone if template else None,
        "speed_cv": run.speed_cv if run else None,
        "zone_minutes": zone_minutes(run, session.minutes) if run else None,
        **recording_columns(scenario, session),
        "source_device": WATCH,
        "external_activity_id": external_id(scenario, session),
    }


def to_step(weight_kg: float, step_kg: float) -> float:
    return round(weight_kg / step_kg) * step_kg


def working_weight(scenario: Scenario, lift: Lift, day: int) -> float:
    build = scenario.build
    share = build.lower_load if lift.primary_group == "pierna" else build.upper_load
    step = DUMBBELL_STEP_KG if lift.load_convention == "per_hand" else BAR_STEP_KG
    own = draw(scenario.user_id, lift.exercise_id).uniform(0.94, 1.06)
    # One step up after the first week, one step down in the past weeks.
    return to_step(lift.weight_kg * share * own, step) + step * ((day > 7) - (day < 1))


def strength_set_rows(scenario: Scenario, session: Session) -> list[dict[str, object]]:
    rng = draw(external_id(scenario, session), "sets")
    rows: list[dict[str, object]] = []
    for lift in STRENGTH[session.kind]:
        top_weight = working_weight(scenario, lift, session.day)
        # The last working set sometimes falls one rep short.
        last_reps = lift.reps - rng.choice((0, 0, 1))
        sets = [(to_step(top_weight * 0.5, 0.5), lift.reps, True)]
        sets += [(top_weight, lift.reps, False)] * (WORKING_SETS - 1)
        sets.append((top_weight, last_reps, False))
        for weight, reps, is_warmup in sets:
            rows.append(
                {
                    "workout_id": workout_id(scenario, session),
                    "user_id": scenario.user_id,
                    "set_order": len(rows) + 1,
                    "exercise_id": lift.exercise_id,
                    "primary_group": lift.primary_group,
                    "secondary_groups": lift.secondary_groups,
                    "weight_kg": weight,
                    "reps": reps,
                    "load_convention": lift.load_convention,
                    "is_bilateral_pair": lift.is_bilateral_pair,
                    "is_warmup": is_warmup,
                }
            )
    return rows


def day_fueling(sessions: list[Session]) -> str:
    kinds = {session.kind for session in sessions}
    if not kinds:
        return "rest"
    if len(sessions) > 1 or "intervals" in kinds:
        return "high_intensity_or_double"
    return "moderate_endurance" if "long_run" in kinds else "strength_or_easy_run"


SESSION_KINDS = {"easy_run": "easy_run", "long_run": "long_run", "intervals": "interval_run"}


def day_session_kind(sessions: list[Session]) -> str:
    runs = [s for s in sessions if s.kind in RUNS]
    if not sessions:
        return "rest"
    if not runs:
        return "strength"
    if len(runs) < len(sessions):
        return "double_run_strength"
    return SESSION_KINDS[runs[0].kind]


def macros_for(kcal: float, protein: float, fat: float) -> tuple[float, float, float, float]:
    protein, fat = round(protein, 1), round(fat, 1)
    return round(kcal, 1), protein, round((kcal - 4 * protein - 9 * fat) / 4, 1), fat


def planned_today(scenario: Scenario) -> tuple[float, float]:
    """Workout kcal and run minutes of today's planned session."""
    body = athlete(scenario)
    run_min, strength_min = scenario.today_minutes
    run_kcal = run_min * body.easy_m_per_min / 1000 * body.weight_kg * KCAL_PER_KG_KM
    strength_kcal = strength_min * body.weight_kg * STRENGTH_KCAL_PER_KG_MIN
    return float(round(run_kcal + strength_kcal, -1)), float(run_min)


def today_intake(scenario: Scenario) -> tuple[float, float, float, float]:
    body = athlete(scenario)
    kcal_share, protein_share = scenario.today_intake_share
    target_kcal = base_kcal(scenario) + planned_today(scenario)[0]
    return macros_for(
        round(target_kcal * kcal_share, -1),
        body.protein_g_per_kg * body.weight_kg * protein_share,
        body.weight_kg * kcal_share,
    )


def logged_intake(scenario: Scenario, day: int, spent: float) -> tuple[float, ...]:
    body = athlete(scenario)
    rng = draw(scenario.user_id, "food", day)
    # Bank days stay close to target so today's budget remains easy to read.
    swing = 60 if day in BANK_DAYS else 180
    return macros_for(
        base_kcal(scenario) + spent + rng.uniform(-swing, swing),
        body.protein_g_per_kg * body.weight_kg * rng.uniform(0.9, 1.08),
        body.weight_kg * rng.uniform(0.95, 1.2),
    )


def nutrition_row(scenario: Scenario, day: int) -> dict[str, object]:
    sessions = [session for session in history_sessions(scenario) if session.day == day]
    # Past days planned more than was done when a session was missed.
    planned = [s for s in planned_past_sessions(scenario) if s.day == day] if day < 1 else sessions
    if day == DAYS:
        fueling, kind = scenario.today_fueling, scenario.today_kind
        planned_kcal, planned_run = planned_today(scenario)
        intake = today_intake(scenario)
    else:
        planned_kcal = sum(training_kcal(scenario, session) for session in planned)
        planned_run = sum((s.minutes for s in planned if s.kind in RUNS), 0.0)
        fueling = day_fueling(planned)
        kind = day_session_kind(planned)
        spent = sum(training_kcal(scenario, session) for session in sessions)
        intake = logged_intake(scenario, day, spent)
    kcal, protein, carbs, fat = intake
    rng = draw(scenario.user_id, "intake-detail", day)
    weight = athlete(scenario).weight_kg
    return {
        "user_id": scenario.user_id,
        "log_date": day_date(day),
        "intake_kcal": kcal,
        "protein_g": protein,
        "carbs_g": carbs,
        "fat_g": fat,
        "fiber_g": rng.randint(24, 38),
        "sodium_mg": rng.randrange(1900, 2900, 50),
        "water_ml": round(weight * 35 + rng.randint(-350, 450), -1),
        "micronutrients": {
            "potassium_mg": rng.randrange(3000, 4100, 50),
            "magnesium_mg": rng.randrange(330, 460, 10),
        },
        "planned_day_fueling_profile": fueling,
        "planned_workout_kcal": planned_kcal,
        "planned_run_duration_min": planned_run,
        "planned_session_kind": kind,
        "source_device": NUTRITION_SOURCE,
    }


def nutrition_rows(scenario: Scenario) -> list[dict[str, object]]:
    first = PAST_FIRST_DAY if scenario.past_week else 1
    return [nutrition_row(scenario, day) for day in range(first, DAYS + 1)]


# Example routines of every demo, invented: (name, is a fixed name, exercises). Each exercise
# is (id, reference kg, reps per set); loads follow the athlete's share of the reference.
ROUTINES: tuple[tuple[str, bool, tuple[tuple[str, float, tuple[int, ...]], ...]], ...] = (
    (
        "Cuerpo completo",
        True,
        (
            ("back_squat", 80.0, (8, 8, 8)),
            ("bench_press", 60.0, (8, 8, 8)),
            ("barbell_row", 55.0, (10, 10, 10)),
        ),
    ),
    (
        "Pierna y glúteo · A",
        False,
        (
            ("leg_press", 120.0, (10, 10, 10)),
            ("romanian_deadlift", 70.0, (10, 8, 8)),
            ("walking_lunge", 15.0, (12, 12)),
        ),
    ),
)
ROUTINE_RPE, ROUTINE_REST_S = 7, 120


def routine_sets(
    scenario: Scenario, exercise_id: str, reference_kg: float, set_reps: tuple[int, ...]
) -> list[dict[str, object]]:
    build = scenario.build
    lower = CATALOG[exercise_id].primary_group == "pierna"
    weight = to_step(reference_kg * (build.lower_load if lower else build.upper_load), 2.5)
    return [
        {"weight_kg": weight, "reps": reps, "target_rpe": ROUTINE_RPE, "rest_s": ROUTINE_REST_S}
        for reps in set_reps
    ]


def routine_rows(scenario: Scenario) -> list[dict[str, object]]:
    return [
        {
            "id": str(uuid5(NAMESPACE_URL, f"{scenario.user_id}/routine/{position}")),
            "user_id": scenario.user_id,
            "position": position,
            "name": name,
            "is_fixed_name": is_fixed,
            "exercises": [
                {"exercise_id": lift, "sets": routine_sets(scenario, lift, kg, reps)}
                for lift, kg, reps in exercises
            ],
        }
        for position, (name, is_fixed, exercises) in enumerate(ROUTINES, start=1)
    ]


def _in_list(values: list[object]) -> str:
    return ", ".join(literal(value) for value in values)


def stale_rows_sql(scenario: Scenario) -> str:
    """Removes this demo's history that the seed no longer contains, so a re-run matches a
    fresh seed. Scoped to one demo user id; the sets of a removed workout go by cascade."""
    if not scenario.user_id.startswith("demo-"):
        raise ValueError(f"not a demo profile: {scenario.user_id}")
    user = literal(scenario.user_id)
    workouts = [external_id(scenario, session) for session in history_sessions(scenario)]
    sets = [
        f"({literal(row['workout_id'])}, {row['set_order']})"
        for session in history_sessions(scenario)
        if session.kind in STRENGTH
        for row in strength_set_rows(scenario, session)
    ]
    nights = [day_date(day) for day in range(1, DAYS + 1)]
    days = [row["log_date"] for row in nutrition_rows(scenario)]
    return (
        f"DELETE FROM workouts WHERE user_id = {user}\n"
        f"    AND (external_activity_id IS NULL"
        f" OR external_activity_id NOT IN ({_in_list(workouts)}));\n"
        f"DELETE FROM strength_sets WHERE user_id = {user}\n"
        f"    AND (workout_id, set_order) NOT IN ({', '.join(sets)});\n"
        f"DELETE FROM daily_biometrics WHERE user_id = {user}\n"
        f"    AND metric_date NOT IN ({_in_list(nights)});\n"
        f"DELETE FROM daily_nutrition_logs WHERE user_id = {user}\n"
        f"    AND log_date NOT IN ({_in_list(days)});\n"
    )


def personal_user_sql() -> str:
    # Invented placeholder: this repository is public. Real values go in the gitignored
    # db/local/personal_profile.local.sql (applied by db/local/migrate.sh).
    # Never overwrite the real local profile once it exists.
    return (
        "INSERT INTO users (\n"
        "    user_id, display_label, is_demo, is_personal, age_years, sex, weight_kg, height_cm,\n"
        "    hr_max, hr_rest\n"
        ") VALUES\n"
        "    ('personal-garmin', 'Perfil Personal', false, true,\n"
        "     40, 'female', 60.0, 165.0, 180, 60)\n"
        "ON CONFLICT (user_id) DO NOTHING;\n"
    )


def build_sql() -> str:
    sessions = [(s, session) for s in SCENARIOS for session in history_sessions(s)]
    statements = [
        upsert(
            "users",
            [user_row(s) for s in SCENARIOS],
            "(user_id)",
            ("user_id", "is_demo", "is_personal"),
        ),
        personal_user_sql(),
        *(stale_rows_sql(s) for s in SCENARIOS),
        upsert(
            "daily_biometrics",
            [row for s in SCENARIOS for row in biometric_rows(s)],
            "(user_id, metric_date)",
            ("user_id", "metric_date"),
        ),
        upsert(
            "workouts",
            [workout_row(scenario, session) for scenario, session in sessions],
            "(user_id, external_activity_id) WHERE external_activity_id IS NOT NULL",
            ("id", "user_id", "external_activity_id"),
        ),
        upsert(
            "strength_sets",
            [
                row
                for scenario, session in sessions
                if session.kind in STRENGTH
                for row in strength_set_rows(scenario, session)
            ],
            "(workout_id, set_order)",
            ("workout_id", "user_id", "set_order"),
        ),
        upsert(
            "daily_nutrition_logs",
            [row for s in SCENARIOS for row in nutrition_rows(s)],
            "(user_id, log_date)",
            ("user_id", "log_date"),
        ),
        only_if_table_exists(
            "gym_routines",
            upsert(
                "gym_routines",
                [row for s in SCENARIOS for row in routine_rows(s)],
                "(id)",
                ("id", "user_id"),
            ),
        ),
    ]
    header = (
        "-- GENERATED by scripts/build_demo_seed.py. Do not edit by hand.\n"
        "-- Idempotent demo seed, run as dailyfitness_owner after db/migrations/*.sql.\n"
    )
    return header + "BEGIN;\n\n" + "\n".join(statements) + "\nCOMMIT;\n"


if __name__ == "__main__":
    OUTPUT.write_text(build_sql(), encoding="utf-8", newline="\n")
    print(f"Wrote {OUTPUT}")
