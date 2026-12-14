"""Typed reads of one athlete's recent history. RLS decides what is visible."""

from dataclasses import dataclass, field
from datetime import date, datetime

from psycopg import Connection
from psycopg.rows import class_row

from app.domain.models import AthleteLevel

# The HRV baseline looks back 28 days before today (math engine section 2.4).
LOOKBACK_DAYS = 28
# The level rules read up to 156 weeks of sessions (app/domain/athlete_level.py).
LEVEL_LOOKBACK_DAYS = 156 * 7 - 1
# The weekly plan history (CU-08) reads the planned days of the last 12 finished weeks and the
# current one.
PLAN_HISTORY_DAYS = 13 * 7


@dataclass(frozen=True, slots=True)
class UserRow:
    user_id: str
    display_label: str
    is_demo: bool
    age_years: int
    sex: str
    weight_kg: float
    height_cm: float
    ffm_kg: float | None
    hr_max: int | None
    neat_factor: float
    goal_delta_kcal: int
    target_sleep_hours: float
    protein_g_per_kg: float
    preferred_hrv_metric: str
    runner_level: AthleteLevel = "experienced"
    strength_level: AthleteLevel = "experienced"
    hr_rest: int | None = None


@dataclass(frozen=True, slots=True)
class BiometricRow:
    metric_date: date
    sleep_hours: float | None
    sleep_efficiency_pct: float | None
    hrv_ms: float | None
    hr_rest_bpm: float | None
    source_device: str


@dataclass(frozen=True, slots=True)
class WorkoutRow:
    workout_date: date
    started_at: datetime
    discipline: str
    duration_min: float
    # None for a watch gym session not rated yet.
    srpe: int | None
    post_session_rating: int | None
    session_adherence_pct: float
    estimated_kcal: float | None
    distance_m: float | None
    hr_avg_bpm: float | None
    is_interval: bool
    primary_zone: str | None
    speed_cv: float | None
    zone_minutes: dict[str, float] | None
    half_splits: dict[str, float] | None
    source_device: str


@dataclass(frozen=True, slots=True)
class StrengthSetRow:
    workout_date: date
    exercise_id: str
    primary_group: str
    secondary_groups: list[str]
    weight_kg: float
    reps: int
    load_convention: str
    is_bilateral_pair: bool
    is_warmup: bool


@dataclass(frozen=True, slots=True)
class NutritionRow:
    log_date: date
    intake_kcal: float
    protein_g: float
    carbs_g: float
    fat_g: float
    planned_day_fueling_profile: str
    planned_workout_kcal: float
    planned_run_duration_min: float
    planned_session_kind: str


@dataclass(frozen=True, slots=True)
class PlanDayRow:
    """One day of the latest 4-week plan (RF-14): the source of the planned session."""

    plan_date: date
    session_kind: str
    run_duration_min: float
    planned_workout_kcal: float
    fueling_profile: str


@dataclass(frozen=True, slots=True)
class PlannedKindRow:
    """The session kind planned for one day, over the weekly plan history window."""

    log_date: date
    planned_session_kind: str


@dataclass(frozen=True, slots=True)
class ActivityRow:
    """Date, discipline, length and sRPE of one session over the 156-week level window."""

    workout_date: date
    discipline: str
    duration_min: float
    # None while the session is unrated.
    srpe: int | None = None


@dataclass(frozen=True, slots=True)
class AthleteHistory:
    """Rows are chronological and cover the lookback window ending on the latest night.
    `plan_days` also holds the following day; `activity` covers the 156-week window of the
    level rules and `planned_kinds` the weekly plan history."""

    user: UserRow
    biometrics: list[BiometricRow]
    workouts: list[WorkoutRow]
    strength_sets: list[StrengthSetRow]
    nutrition: list[NutritionRow]
    plan_days: list[PlanDayRow] = field(default_factory=list)
    activity: list[ActivityRow] = field(default_factory=list)
    planned_kinds: list[PlannedKindRow] = field(default_factory=list)


USER_COLUMNS = """
    user_id, display_label, is_demo, age_years, sex::text, weight_kg::float8,
    height_cm::float8, ffm_kg::float8, hr_max, neat_factor::float8, goal_delta_kcal,
    target_sleep_hours::float8, protein_g_per_kg::float8, preferred_hrv_metric::text,
    COALESCE(runner_level, 'experienced') AS runner_level,
    COALESCE(strength_level, 'experienced') AS strength_level, hr_rest
"""


def _window(column: str, days_ahead: int = 0, days: int = LOOKBACK_DAYS) -> str:
    latest = "(SELECT max(metric_date) FROM daily_biometrics WHERE user_id = %(user_id)s)"
    return f"{column} BETWEEN {latest} - {days} AND {latest} + {days_ahead}"


BIOMETRICS = f"""
SELECT metric_date, sleep_hours::float8, sleep_efficiency_pct::float8, hrv_ms::float8,
       hr_rest_bpm::float8, source_device
FROM daily_biometrics
WHERE user_id = %(user_id)s AND {_window("metric_date")}
ORDER BY metric_date
"""

WORKOUTS = f"""
SELECT workout_date, started_at, discipline::text, duration_min::float8, srpe,
       post_session_rating, session_adherence_pct::float8, estimated_kcal::float8,
       distance_m::float8, hr_avg_bpm::float8, is_interval, primary_zone::text,
       speed_cv::float8, zone_minutes, half_splits, source_device
FROM workouts
WHERE user_id = %(user_id)s AND {_window("workout_date")}
ORDER BY started_at
"""

STRENGTH_SETS = f"""
SELECT w.workout_date, s.exercise_id, s.primary_group::text,
       s.secondary_groups::text[] AS secondary_groups, s.weight_kg::float8, s.reps,
       s.load_convention::text, s.is_bilateral_pair, s.is_warmup
FROM strength_sets s
JOIN workouts w ON w.id = s.workout_id
WHERE s.user_id = %(user_id)s AND {_window("w.workout_date")}
ORDER BY w.started_at, s.set_order
"""

NUTRITION = f"""
SELECT log_date, intake_kcal::float8, protein_g::float8, carbs_g::float8, fat_g::float8,
       planned_day_fueling_profile::text, planned_workout_kcal::float8,
       planned_run_duration_min::float8, planned_session_kind::text
FROM daily_nutrition_logs
WHERE user_id = %(user_id)s AND {_window("log_date")}
ORDER BY log_date
"""


ACTIVITY = f"""
SELECT workout_date, discipline::text, duration_min::float8, srpe
FROM workouts
WHERE user_id = %(user_id)s AND {_window("workout_date", days=LEVEL_LOOKBACK_DAYS)}
ORDER BY workout_date
"""

PLANNED_KINDS = f"""
SELECT log_date, planned_session_kind::text
FROM daily_nutrition_logs
WHERE user_id = %(user_id)s AND {_window("log_date", days=PLAN_HISTORY_DAYS)}
ORDER BY log_date
"""


# Days of the latest plan that started on or before the latest night (a live plan wins).
PLAN_DAYS = f"""
SELECT (d->>'plan_date')::date AS plan_date, d->>'session_kind' AS session_kind,
       (d->>'run_duration_min')::float8 AS run_duration_min,
       (d->>'planned_workout_kcal')::float8 AS planned_workout_kcal,
       d->>'fueling_profile' AS fueling_profile
FROM (
    SELECT weeks FROM training_plans
    WHERE user_id = %(user_id)s
      AND start_date <= (SELECT max(metric_date) FROM daily_biometrics WHERE user_id = %(user_id)s)
    ORDER BY start_date DESC, source_mode = 'live_byok' DESC
    LIMIT 1
) AS plan
CROSS JOIN LATERAL jsonb_array_elements(plan.weeks) AS w
CROSS JOIN LATERAL jsonb_array_elements(w->'days') AS d
WHERE {_window("(d->>'plan_date')::date", days_ahead=1)}
ORDER BY plan_date
"""


def fetch_users(conn: Connection) -> list[UserRow]:
    with conn.cursor(row_factory=class_row(UserRow)) as cursor:
        return cursor.execute(f"SELECT {USER_COLUMNS} FROM users ORDER BY user_id").fetchall()


def fetch_history(conn: Connection, user_id: str) -> AthleteHistory | None:
    """Returns None when the profile does not exist or RLS hides it."""
    queries = (
        (UserRow, f"SELECT {USER_COLUMNS} FROM users WHERE user_id = %(user_id)s"),
        (BiometricRow, BIOMETRICS),
        (WorkoutRow, WORKOUTS),
        (StrengthSetRow, STRENGTH_SETS),
        (NutritionRow, NUTRITION),
        (PlanDayRow, PLAN_DAYS),
        (ActivityRow, ACTIVITY),
        (PlannedKindRow, PLANNED_KINDS),
    )
    # One round trip for the eight reads (RNF-01).
    with conn.pipeline():
        cursors = [
            conn.cursor(row_factory=class_row(row)).execute(query, {"user_id": user_id})
            for row, query in queries
        ]
    users, biometrics, workouts, strength_sets, nutrition, plan_days, activity, planned = (
        c.fetchall() for c in cursors
    )
    if not users:
        return None
    return AthleteHistory(
        users[0], biometrics, workouts, strength_sets, nutrition, plan_days, activity, planned
    )
