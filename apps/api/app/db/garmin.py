"""UPSERTs of the synced Garmin data. RLS limits them to the personal profile.

A value Garmin no longer reports never erases a stored one.
"""

from dataclasses import asdict, dataclass
from datetime import date, datetime

from psycopg import Connection
from psycopg.types.json import Jsonb

from app.db.strength import insert_sets
from app.domain.run_detail import HalfSplits, RunDetail
from app.schemas.strength import LoggedSet


@dataclass(frozen=True, slots=True)
class BiometricRecord:
    metric_date: date
    sleep_hours: float | None
    hrv_ms: float | None
    hr_rest_bpm: float | None
    source_device: str
    # Display only (Salud screens).
    sleep_score: int | None = None
    sleep_deep_min: int | None = None
    sleep_light_min: int | None = None
    sleep_rem_min: int | None = None
    sleep_awake_min: int | None = None
    sleep_start_local: datetime | None = None
    sleep_end_local: datetime | None = None
    sleep_hr_avg_bpm: float | None = None
    sleep_respiration: float | None = None
    sleep_spo2_pct: float | None = None
    steps: int | None = None
    step_goal: int | None = None
    steps_distance_m: float | None = None
    fitness_age: float | None = None


@dataclass(frozen=True, slots=True)
class WorkoutRecord:
    external_activity_id: str
    workout_date: date
    started_at: datetime
    discipline: str
    duration_min: float
    # None only for a gym session: stored unrated, to be rated in the app.
    srpe: int | None
    estimated_kcal: float | None
    distance_m: float | None
    hr_avg_bpm: float | None
    hr_max_bpm: float | None
    primary_zone: str | None
    zone_minutes: dict[str, float] | None
    speed_cv: float | None
    source_device: str
    run_detail: RunDetail | None = None
    strength_sets: tuple[LoggedSet, ...] = ()
    half_splits: HalfSplits | None = None
    is_interval: bool = False


DISPLAY_COLUMNS = (
    "sleep_score",
    "sleep_deep_min",
    "sleep_light_min",
    "sleep_rem_min",
    "sleep_awake_min",
    "sleep_start_local",
    "sleep_end_local",
    "sleep_hr_avg_bpm",
    "sleep_respiration",
    "sleep_spo2_pct",
    "steps",
    "step_goal",
    "steps_distance_m",
    "fitness_age",
)

UPSERT_BIOMETRICS = f"""
INSERT INTO daily_biometrics AS b
    (user_id, metric_date, sleep_hours, hrv_ms, hrv_metric_type, hr_rest_bpm, source_device,
     {", ".join(DISPLAY_COLUMNS)})
VALUES (%(user_id)s, %(metric_date)s, %(sleep_hours)s, %(hrv_ms)s, %(hrv_metric_type)s,
        %(hr_rest_bpm)s, %(source_device)s,
        {", ".join(f"%({c})s" for c in DISPLAY_COLUMNS)})
ON CONFLICT (user_id, metric_date) DO UPDATE SET
    sleep_hours = coalesce(EXCLUDED.sleep_hours, b.sleep_hours),
    hrv_ms = coalesce(EXCLUDED.hrv_ms, b.hrv_ms),
    hr_rest_bpm = coalesce(EXCLUDED.hr_rest_bpm, b.hr_rest_bpm),
    {", ".join(f"{c} = coalesce(EXCLUDED.{c}, b.{c})" for c in DISPLAY_COLUMNS)},
    source_device = EXCLUDED.source_device
"""

UPSERT_WORKOUT = """
INSERT INTO workouts AS w
    (user_id, external_activity_id, workout_date, started_at, discipline, duration_min, srpe,
     estimated_kcal, distance_m, hr_avg_bpm, hr_max_bpm, primary_zone, zone_minutes,
     speed_cv, source_device, run_detail,
     half_splits, is_interval, auto_is_interval)
VALUES (%(user_id)s, %(external_activity_id)s, %(workout_date)s, %(started_at)s,
        %(discipline)s, %(duration_min)s, %(srpe)s, %(estimated_kcal)s, %(distance_m)s,
        %(hr_avg_bpm)s, %(hr_max_bpm)s, %(primary_zone)s, %(zone_minutes)s,
        %(speed_cv)s, %(source_device)s, %(run_detail)s,
        %(half_splits)s, %(is_interval)s, %(is_interval)s)
ON CONFLICT (user_id, external_activity_id) WHERE external_activity_id IS NOT NULL
DO UPDATE SET
    workout_date = EXCLUDED.workout_date,
    started_at = EXCLUDED.started_at,
    discipline = EXCLUDED.discipline,
    duration_min = EXCLUDED.duration_min,
    srpe = CASE WHEN w.srpe_rated_in_app THEN w.srpe ELSE coalesce(EXCLUDED.srpe, w.srpe) END,
    estimated_kcal = coalesce(EXCLUDED.estimated_kcal, w.estimated_kcal),
    distance_m = coalesce(EXCLUDED.distance_m, w.distance_m),
    hr_avg_bpm = coalesce(EXCLUDED.hr_avg_bpm, w.hr_avg_bpm),
    hr_max_bpm = coalesce(EXCLUDED.hr_max_bpm, w.hr_max_bpm),
    primary_zone = coalesce(EXCLUDED.primary_zone, w.primary_zone),
    zone_minutes = coalesce(EXCLUDED.zone_minutes, w.zone_minutes),
    speed_cv = coalesce(EXCLUDED.speed_cv, w.speed_cv),
    run_detail = coalesce(EXCLUDED.run_detail, w.run_detail),
    half_splits = coalesce(EXCLUDED.half_splits, w.half_splits),
    is_interval = CASE WHEN w.interval_origin = 'manual' THEN w.is_interval
                       ELSE EXCLUDED.is_interval END,
    auto_is_interval = EXCLUDED.auto_is_interval,
    source_device = EXCLUDED.source_device
"""

# Watch-only values complete a session logged in the app; the app values stay.
MERGE_INTO_APP_SESSION = """
UPDATE workouts SET
    estimated_kcal = coalesce(%(estimated_kcal)s, estimated_kcal),
    distance_m = coalesce(%(distance_m)s, distance_m),
    hr_avg_bpm = coalesce(%(hr_avg_bpm)s, hr_avg_bpm),
    hr_max_bpm = coalesce(%(hr_max_bpm)s, hr_max_bpm),
    primary_zone = coalesce(%(primary_zone)s, primary_zone),
    zone_minutes = coalesce(%(zone_minutes)s, zone_minutes)
WHERE id = (
    SELECT id FROM workouts
    WHERE user_id = %(user_id)s AND discipline = 'strength'
      AND external_activity_id LIKE 'app:%%'
      AND started_at < %(started_at)s + %(duration_min)s * interval '1 minute'
      AND started_at + duration_min * interval '1 minute' > %(started_at)s
    ORDER BY abs(extract(epoch FROM started_at - %(started_at)s))
    LIMIT 1
)
"""

# Skipped for a value typed in Perfil, and when it would break hr_max - hr_rest >= 40.
UPDATE_HR_MAX = """
UPDATE users SET hr_max = %(hr_max)s, updated_at = now()
WHERE user_id = %(user_id)s AND NOT hr_max_manual
  AND (hr_rest IS NULL OR %(hr_max)s - hr_rest >= 40)
"""


def fetch_hrv_metric(conn: Connection, user_id: str) -> str | None:
    """Returns None when the profile does not exist or RLS hides it."""
    row = conn.execute(
        "SELECT preferred_hrv_metric::text FROM users WHERE user_id = %s", (user_id,)
    ).fetchone()
    return row[0] if row else None


def upsert_biometrics(
    conn: Connection, user_id: str, hrv_metric_type: str, records: list[BiometricRecord]
) -> None:
    owner = {"user_id": user_id, "hrv_metric_type": hrv_metric_type}
    with conn.cursor() as cursor:
        cursor.executemany(UPSERT_BIOMETRICS, [asdict(r) | owner for r in records])


def upsert_workouts(conn: Connection, user_id: str, records: list[WorkoutRecord]) -> None:
    with conn.cursor() as cursor:
        for record in records:
            zones = Jsonb(record.zone_minutes) if record.zone_minutes else None
            detail = Jsonb(asdict(record.run_detail)) if record.run_detail else None
            halves = Jsonb(asdict(record.half_splits)) if record.half_splits else None
            row = asdict(record) | {
                "user_id": user_id,
                "zone_minutes": zones,
                "run_detail": detail,
                "half_splits": halves,
            }
            if (
                record.discipline == "strength"
                and cursor.execute(MERGE_INTO_APP_SESSION, row).rowcount
            ):
                continue
            cursor.execute(UPSERT_WORKOUT, row)
            if record.strength_sets:
                _add_watch_sets(conn, user_id, record)


def _add_watch_sets(conn: Connection, user_id: str, record: WorkoutRecord) -> None:
    """Only to a session that has none, so a repeated sync changes nothing."""
    row = conn.execute(
        """
        SELECT id FROM workouts w
        WHERE user_id = %s AND external_activity_id = %s
          AND NOT EXISTS (SELECT 1 FROM strength_sets s WHERE s.workout_id = w.id)
        """,
        (user_id, record.external_activity_id),
    ).fetchone()
    if row:
        insert_sets(conn, row[0], user_id, record.strength_sets)


def update_hr_max(conn: Connection, user_id: str, hr_max: int) -> bool:
    return conn.execute(UPDATE_HR_MAX, {"user_id": user_id, "hr_max": hr_max}).rowcount == 1
