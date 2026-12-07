"""Builds db/seed_base.sql: 4 profiles and 14 days of synthetic history for the 3 demos.

Only raw inputs are seeded. ACWR, HRV status, calorie budget and Fitness Score are
recomputed from these rows by app/domain/ (see tests/integration/test_demo_seed.py).

Usage: uv run python scripts/build_demo_seed.py
"""

import json
import sys
from dataclasses import dataclass
from datetime import date, datetime, time, timedelta
from pathlib import Path
from uuid import NAMESPACE_URL, uuid5

API_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(API_ROOT))

from app.domain.models import NutritionProfileInput, Sex  # noqa: E402
from app.domain.nutrition_engine import compute_dynamic_nutrition  # noqa: E402

OUTPUT = API_ROOT / "db" / "seed_base.sql"
FIRST_DAY = date(2026, 11, 22)
DAYS = 14
# Monday to Friday of the current week: the elapsed days of the weekly calorie bank.
BANK_DAYS = (9, 10, 11, 12, 13)
WATCH = "Garmin Forerunner 265 (Demo)"
NUTRITION_SOURCE = "numeric_macro_import"
AGE, WEIGHT_KG, HEIGHT_CM, FFM_KG, NEAT = 30, 72.0, 178.0, 60.5, 1.40
PROTEIN_G_PER_KG = 1.8


@dataclass(frozen=True)
class Session:
    day: int
    kind: str
    minutes: float
    srpe: int
    rating: int = 4
    adherence_pct: float = 100.0


@dataclass(frozen=True)
class Scenario:
    user_id: str
    label: str
    hr_rest: int
    sleep_hours: tuple[float, ...]
    sleep_efficiency: tuple[int, ...]
    hrv_ms: tuple[int, ...]
    hr_rest_bpm: tuple[int, ...]
    sessions: tuple[Session, ...]
    # Intake minus (base + training) on each of BANK_DAYS.
    bank_offsets_kcal: tuple[float, ...]
    today_fueling: str
    today_kind: str  # planned_session_kind of D0
    today_planned: tuple[float, float]  # workout kcal, run minutes
    today_intake: tuple[float, float, float, float]  # kcal, protein, carbs, fat


@dataclass(frozen=True)
class RunTemplate:
    metres_per_min: float
    hr_avg: int
    hr_max: int
    primary_zone: str
    speed_cv: float
    is_interval: bool
    zone_share: tuple[float, float, float, float, float]
    kcal_per_min: float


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
    "easy_run": RunTemplate(200.0, 141, 152, "Z2", 0.04, False, (0.10, 0.76, 0.14, 0, 0), 10.0),
    "long_run": RunTemplate(195.0, 143, 156, "Z2", 0.05, False, (0.08, 0.72, 0.20, 0, 0), 10.5),
    "intervals": RunTemplate(230.0, 162, 181, "Z4", 0.18, True, (0.20, 0.20, 0.20, 0.30, 0.10), 12),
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
STRENGTH_KCAL_PER_MIN = 6.0
WEEKLY_PROGRESSION_KG = 2.5
WORKING_SETS = 3

# Shared first week of the hybrid athlete; scenarios diverge afterwards.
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
        hr_rest=49,
        sleep_hours=(7.8, 7.5, 7.9, 7.4, 7.7, 8.1, 7.6, 8.0, 7.5, 7.8, 7.6, 7.9, 7.7, 7.75),
        sleep_efficiency=(90, 89, 92, 88, 90, 93, 89, 92, 89, 91, 90, 92, 90, 91),
        hrv_ms=(70, 74, 69, 73, 72, 75, 71, 74, 70, 73, 71, 75, 72, 72),
        hr_rest_bpm=(49, 48, 50, 49, 49, 48, 50, 48, 50, 49, 49, 49, 49, 49),
        sessions=BASE_BLOCK
        + (
            Session(9, "push", 60, 7),
            Session(10, "intervals", 50, 8),
            Session(11, "legs", 60, 7),
            # No hard day right before today's quality run (RF-14 spacing). Same daily sRPE
            # load as a pull day then a long run, so the D0 metrics of the spec do not move.
            Session(12, "easy_run", 55, 6),
            Session(13, "pull", 80, 6),
        ),
        bank_offsets_kcal=(40.0, -30.0, 25.0, -50.0, 17.5),
        today_fueling="high_intensity_or_double",
        today_kind="quality_run",
        today_planned=(460.0, 50.0),
        today_intake=(2540.0, 130.0, 332.0, 77.0),
    ),
    Scenario(
        user_id="demo-fatiga",
        label="Fatiga / VHR Crítica",
        hr_rest=49,
        sleep_hours=(7.6, 7.4, 7.7, 7.2, 7.5, 7.8, 7.3, 7.1, 6.8, 6.2, 5.9, 5.4, 5.1, 4.33),
        sleep_efficiency=(89, 88, 90, 87, 89, 91, 88, 86, 83, 79, 76, 72, 69, 64),
        hrv_ms=(71, 73, 70, 72, 71, 74, 70, 68, 66, 62, 58, 53, 49, 44),
        hr_rest_bpm=(47, 47, 48, 47, 48, 47, 48, 49, 50, 51, 51, 52, 52, 59),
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
        bank_offsets_kcal=(60.0, -20.0, 45.0, -35.0, -7.5),
        today_fueling="rest",
        today_kind="rest",
        today_planned=(0.0, 0.0),
        today_intake=(1450.0, 81.0, 170.0, 50.0),
    ),
    Scenario(
        user_id="demo-doble",
        label="Día Doble Sesión",
        hr_rest=50,
        sleep_hours=(7.4, 7.1, 7.5, 7.0, 7.3, 7.7, 7.2, 7.6, 7.0, 7.4, 7.1, 7.5, 7.3, 7.25),
        sleep_efficiency=(87, 85, 88, 84, 86, 89, 85, 88, 84, 87, 85, 88, 86, 86),
        hrv_ms=(65, 68, 64, 67, 66, 69, 65, 68, 64, 67, 65, 68, 66, 66),
        hr_rest_bpm=(50, 49, 51, 50, 50, 49, 51, 49, 51, 50, 50, 50, 50, 50),
        sessions=BASE_BLOCK
        + (
            Session(9, "push", 65, 7),
            Session(10, "intervals", 60, 8),
            Session(11, "pull", 65, 6),
            Session(12, "easy_run", 45, 5),
            Session(13, "legs", 60, 6),
            Session(13, "long_run", 75, 6),
        ),
        bank_offsets_kcal=(-45.0, 35.0, -20.0, 50.0, -17.5),
        today_fueling="high_intensity_or_double",
        today_kind="double_run_strength",
        today_planned=(680.0, 45.0),
        today_intake=(2380.0, 112.0, 316.0, 74.0),
    ),
)


def day_date(day: int) -> date:
    return FIRST_DAY + timedelta(days=day - 1)


def training_kcal(session: Session) -> float:
    per_minute = RUNS[session.kind].kcal_per_min if session.kind in RUNS else STRENGTH_KCAL_PER_MIN
    return float(round(session.minutes * per_minute))


def base_kcal() -> float:
    plan = compute_dynamic_nutrition(
        NutritionProfileInput(
            age_years=AGE,
            sex=Sex.MALE,
            weight_kg=WEIGHT_KG,
            height_cm=HEIGHT_CM,
            neat_factor=NEAT,
            goal_delta_kcal=0.0,
            kcal_workout=0.0,
            weekly_bank_net_kcal=0.0,
            remaining_days_in_week=0,
            day_fueling_profile="rest",
            ffm_kg=FFM_KG,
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
        case dict():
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


def user_row(user_id: str, label: str, hr_rest: int) -> dict[str, object]:
    return {
        "user_id": user_id,
        "display_label": label,
        "is_demo": True,
        "is_personal": False,
        "age_years": AGE,
        "sex": "male",
        "weight_kg": WEIGHT_KG,
        "height_cm": HEIGHT_CM,
        "ffm_kg": FFM_KG,
        "hr_max": 190,
        "hr_rest": hr_rest,
        "neat_factor": NEAT,
        "goal_delta_kcal": 0,
        "target_sleep_hours": 8.0,
        "protein_g_per_kg": PROTEIN_G_PER_KG,
        "preferred_hrv_metric": "rmssd",
    }


def biometric_rows(scenario: Scenario) -> list[dict[str, object]]:
    return [
        {
            "user_id": scenario.user_id,
            "metric_date": day_date(day),
            "sleep_hours": scenario.sleep_hours[day - 1],
            "sleep_efficiency_pct": scenario.sleep_efficiency[day - 1],
            "hrv_ms": scenario.hrv_ms[day - 1],
            "hrv_metric_type": "rmssd",
            "hr_rest_bpm": scenario.hr_rest_bpm[day - 1],
            "source_device": WATCH,
            **display_metrics(scenario, day),
        }
        for day in range(1, DAYS + 1)
    ]


def display_metrics(scenario: Scenario, day: int) -> dict[str, object]:
    """Invented watch values that follow each night's duration, efficiency and training."""
    asleep = round(scenario.sleep_hours[day - 1] * 60)
    efficiency = scenario.sleep_efficiency[day - 1]
    strain = max(0, 90 - efficiency)
    deep, rem = round(asleep * efficiency / 450), round(asleep * efficiency / 400)
    awake = round(asleep * (100 - efficiency) / efficiency)
    end = datetime.combine(day_date(day), time(6, 45))
    steps = 6200 + 2600 * sum(s.day == day for s in scenario.sessions) + (day * 370) % 1400
    return {
        "sleep_score": min(95, max(30, efficiency - 5 - max(0, 480 - asleep) // 12)),
        "sleep_deep_min": deep,
        "sleep_light_min": asleep - deep - rem,
        "sleep_rem_min": rem,
        "sleep_awake_min": awake,
        "sleep_start_local": (end - timedelta(minutes=asleep + awake)).isoformat(),
        "sleep_end_local": end.isoformat(),
        "sleep_hr_avg_bpm": scenario.hr_rest + 3 + strain // 3,
        "sleep_respiration": round(13.8 + strain / 10, 1),
        "sleep_spo2_pct": 97 - strain // 10,
        "steps": steps,
        "step_goal": 10000,
        "steps_distance_m": round(steps * 0.74),
        "fitness_age": round(25.5 + strain / 20, 1),
    }


def half_splits(run: RunTemplate, minutes: float) -> dict[str, float]:
    half = minutes / 2
    return {
        "half1_distance_m": round(run.metres_per_min * 1.01 * half),
        "half1_duration_min": half,
        "half1_hr_avg": run.hr_avg - 1,
        "half2_distance_m": round(run.metres_per_min * 0.99 * half),
        "half2_duration_min": half,
        "half2_hr_avg": run.hr_avg + 1,
    }


def zone_minutes(run: RunTemplate, minutes: float) -> dict[str, float]:
    return {f"z{zone}": round(minutes * share, 1) for zone, share in enumerate(run.zone_share, 1)}


def external_id(scenario: Scenario, session: Session) -> str:
    return f"{scenario.user_id}-{session.kind}-d{session.day:02d}"


def workout_id(scenario: Scenario, session: Session) -> str:
    return str(uuid5(NAMESPACE_URL, external_id(scenario, session)))


def workout_row(scenario: Scenario, session: Session) -> dict[str, object]:
    run = RUNS.get(session.kind)
    # Strength goes first in the morning so a same-day run is spaced by several hours.
    hour = 18 if run else 7
    return {
        "id": workout_id(scenario, session),
        "user_id": scenario.user_id,
        "workout_date": day_date(session.day),
        "started_at": f"{day_date(session.day)}T{hour:02d}:30:00+01:00",
        "discipline": "running" if run else "strength",
        "duration_min": session.minutes,
        "srpe": session.srpe,
        "post_session_rating": session.rating,
        "session_adherence_pct": session.adherence_pct,
        "estimated_kcal": training_kcal(session),
        "distance_m": round(run.metres_per_min * session.minutes) if run else None,
        "hr_avg_bpm": run.hr_avg if run else None,
        "hr_max_bpm": run.hr_max if run else None,
        "is_interval": run.is_interval if run else False,
        "primary_zone": run.primary_zone if run else None,
        "speed_cv": run.speed_cv if run else None,
        "zone_minutes": zone_minutes(run, session.minutes) if run else None,
        "half_splits": half_splits(run, session.minutes) if run and not run.is_interval else None,
        "source_device": WATCH,
        "external_activity_id": external_id(scenario, session),
    }


def strength_set_rows(scenario: Scenario, session: Session) -> list[dict[str, object]]:
    progression = WEEKLY_PROGRESSION_KG if session.day > 7 else 0.0
    rows: list[dict[str, object]] = []
    for lift in STRENGTH[session.kind]:
        top_weight = lift.weight_kg + progression
        sets = [(top_weight * 0.5, True)] + [(top_weight, False)] * WORKING_SETS
        for weight, is_warmup in sets:
            rows.append(
                {
                    "workout_id": workout_id(scenario, session),
                    "user_id": scenario.user_id,
                    "set_order": len(rows) + 1,
                    "exercise_id": lift.exercise_id,
                    "primary_group": lift.primary_group,
                    "secondary_groups": lift.secondary_groups,
                    "weight_kg": weight,
                    "reps": lift.reps,
                    "load_convention": lift.load_convention,
                    "is_bilateral_pair": lift.is_bilateral_pair,
                    "is_warmup": is_warmup,
                }
            )
    return rows


def day_fueling(scenario: Scenario, sessions: list[Session]) -> str:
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


def macros_for(kcal: float) -> tuple[float, float, float, float]:
    protein, fat = 132.0, 78.0
    return kcal, protein, round((kcal - 4 * protein - 9 * fat) / 4, 1), fat


def nutrition_rows(scenario: Scenario) -> list[dict[str, object]]:
    base = base_kcal()
    offsets = dict(zip(BANK_DAYS, scenario.bank_offsets_kcal, strict=True))
    rows = []
    for day in range(1, DAYS + 1):
        sessions = [session for session in scenario.sessions if session.day == day]
        if day == DAYS:
            fueling, intake = scenario.today_fueling, scenario.today_intake
            kind = scenario.today_kind
            planned_kcal, planned_run = scenario.today_planned
        else:
            spent = sum(training_kcal(session) for session in sessions)
            fueling = day_fueling(scenario, sessions)
            kind = day_session_kind(sessions)
            intake = macros_for(base + spent + offsets.get(day, 0.0))
            planned_kcal = spent
            planned_run = sum((s.minutes for s in sessions if s.kind in RUNS), 0.0)
        kcal, protein, carbs, fat = intake
        rows.append(
            {
                "user_id": scenario.user_id,
                "log_date": day_date(day),
                "intake_kcal": kcal,
                "protein_g": protein,
                "carbs_g": carbs,
                "fat_g": fat,
                "fiber_g": 30 + day % 5,
                "sodium_mg": 2300 + 50 * (day % 4),
                "water_ml": 2500 + 100 * (day % 6),
                "micronutrients": {"potassium_mg": 3400, "magnesium_mg": 400},
                "planned_day_fueling_profile": fueling,
                "planned_workout_kcal": planned_kcal,
                "planned_run_duration_min": planned_run,
                "planned_session_kind": kind,
                "source_device": NUTRITION_SOURCE,
            }
        )
    return rows


def _in_list(values: list[object]) -> str:
    return ", ".join(literal(value) for value in values)


def stale_rows_sql(scenario: Scenario) -> str:
    """Removes this demo's history that the seed no longer contains, so a re-run matches a
    fresh seed. Scoped to one demo user id; the sets of a removed workout go by cascade."""
    if not scenario.user_id.startswith("demo-"):
        raise ValueError(f"not a demo profile: {scenario.user_id}")
    user = literal(scenario.user_id)
    workouts = [external_id(scenario, session) for session in scenario.sessions]
    sets = [
        f"({literal(row['workout_id'])}, {row['set_order']})"
        for session in scenario.sessions
        if session.kind in STRENGTH
        for row in strength_set_rows(scenario, session)
    ]
    days = [day_date(day) for day in range(1, DAYS + 1)]
    return (
        f"DELETE FROM workouts WHERE user_id = {user}\n"
        f"    AND (external_activity_id IS NULL"
        f" OR external_activity_id NOT IN ({_in_list(workouts)}));\n"
        f"DELETE FROM strength_sets WHERE user_id = {user}\n"
        f"    AND (workout_id, set_order) NOT IN ({', '.join(sets)});\n"
        f"DELETE FROM daily_biometrics WHERE user_id = {user}\n"
        f"    AND metric_date NOT IN ({_in_list(days)});\n"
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
    sessions = [(scenario, session) for scenario in SCENARIOS for session in scenario.sessions]
    statements = [
        upsert(
            "users",
            [user_row(s.user_id, s.label, s.hr_rest) for s in SCENARIOS],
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
    ]
    header = (
        "-- GENERATED by scripts/build_demo_seed.py. Do not edit by hand.\n"
        "-- Idempotent demo seed, run as dailyfitness_owner after db/migrations/*.sql.\n"
    )
    return header + "BEGIN;\n\n" + "\n".join(statements) + "\nCOMMIT;\n"


if __name__ == "__main__":
    OUTPUT.write_text(build_sql(), encoding="utf-8", newline="\n")
    print(f"Wrote {OUTPUT}")
