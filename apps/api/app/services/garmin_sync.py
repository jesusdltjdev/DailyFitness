"""RF-03: reads a closed window from Garmin, then stores it in one RLS transaction."""

from dataclasses import dataclass, replace
from datetime import date, timedelta

from psycopg_pool import ConnectionPool

from app.db.garmin import (
    BiometricRecord,
    WorkoutRecord,
    fetch_hrv_metric,
    update_hr_max,
    upsert_biometrics,
    upsert_workouts,
)
from app.db.session import rls_transaction
from app.domain.interval_detection import detect_intervals
from app.domain.run_detail import (
    build_run_detail,
    compute_half_splits,
    compute_intervals,
)
from app.domain.running_efficiency import compute_speed_cv
from app.garmin import mapping
from app.garmin.client import GarminClient
from app.garmin.fit import read_run
from app.garmin.payloads import Activity
from app.garmin.strength_sets import read_strength_sets
from app.schemas.garmin import GarminSyncResult, SkippedWorkouts
from app.services.athlete_levels import refresh_levels

PERSONAL_USER_ID = "personal-garmin"


@dataclass(frozen=True)
class GarminSnapshot:
    start: date
    end: date
    biometrics: list[BiometricRecord]
    workouts: list[WorkoutRecord]
    skipped: SkippedWorkouts
    hr_max: int | None


def _biometrics(client: GarminClient, start: date, end: date) -> list[BiometricRecord]:
    """One record per day with sleep, HRV or resting HR.

    Display-only values never create a day: the engine counts rows as history.
    """
    summaries = client.hrv_summaries(start, end).hrvSummaries or []
    hrv = {s.calendarDate: s.lastNightAvg for s in summaries}
    daily = {s.calendarDate: s for s in client.daily_summaries(start, end).data or []}
    records = []
    for offset in range((end - start).days + 1):
        day = start + timedelta(days=offset)
        sleep = client.daily_sleep(day)
        summary = daily.get(day)
        heart = summary.heartRate if summary else None
        movement = summary.movement if summary else None
        record = BiometricRecord(
            metric_date=day,
            sleep_hours=mapping.sleep_hours(sleep.sleepTimeSeconds),
            hrv_ms=mapping.within(hrv.get(day), 1, 9999),
            hr_rest_bpm=mapping.within(heart.restingValue if heart else None, 30, 110),
            source_device=mapping.SOURCE_FALLBACK,
            **mapping.sleep_details(sleep),
            **mapping.step_details(movement.steps if movement else None),
        )
        if (record.sleep_hours, record.hrv_ms, record.hr_rest_bpm) != (None, None, None):
            age = mapping.within(client.fitness_age(day).fitnessAge, 10, 100)
            records.append(replace(record, fitness_age=age))
    return records


def _workout(
    client: GarminClient, activity: Activity, kind: str, skipped: SkippedWorkouts
) -> WorkoutRecord | None:
    """None when the session cannot be stored; the reason is counted in `skipped`."""
    running = kind == "running"
    if not mapping.is_storable(activity) or (running and not mapping.has_running_fields(activity)):
        skipped.incomplete_data += 1
        return None
    detail = client.activity_detail(activity.activityId)
    rpe = mapping.session_rpe(detail.summaryDTO.directWorkoutRpe)
    # A gym session without RPE is stored unrated; other sessions need one.
    if rpe is None and kind != "strength":
        skipped.without_rpe += 1
        return None
    speed_cv = detail_of_run = halves = None
    intervals = False
    if running:
        recorded = read_run(client.activity_file(activity.activityId))
        speed_cv = compute_speed_cv(recorded.speeds)
        if speed_cv is None:
            skipped.running_without_speed_cv += 1
            return None
        sets_of_reps = compute_intervals(recorded.laps)
        detail_of_run = build_run_detail(recorded.samples, recorded.totals, sets_of_reps)
        halves = compute_half_splits(recorded.samples)
        intervals = detect_intervals(recorded.laps, recorded.samples)
    record = mapping.workout(activity, kind, rpe, speed_cv, detail_of_run, halves, intervals)
    if kind == "strength":
        sets = read_strength_sets(client.activity_file(activity.activityId))
        record = replace(record, strength_sets=sets)
    return record


def _workouts(
    client: GarminClient, start: date, end: date
) -> tuple[list[WorkoutRecord], SkippedWorkouts]:
    records: list[WorkoutRecord] = []
    skipped = SkippedWorkouts()
    for activity in client.activities(start, end):
        kind = mapping.discipline(activity)
        if kind is None:
            skipped.unsupported_type += 1
        elif record := _workout(client, activity, kind, skipped):
            records.append(record)
    return records, skipped


def fetch_snapshot(client: GarminClient, days: int, today: date) -> GarminSnapshot:
    start = today - timedelta(days=days - 1)
    biometrics = _biometrics(client, start, today)
    workouts, skipped = _workouts(client, start, today)
    hr_max = mapping.configured_hr_max(client.heart_rate_zones())
    return GarminSnapshot(start, today, biometrics, workouts, skipped, hr_max)


def store_snapshot(pool: ConnectionPool, snapshot: GarminSnapshot) -> GarminSyncResult | None:
    """Returns None when the personal profile row does not exist."""
    with rls_transaction(pool, user_id=PERSONAL_USER_ID, enable_personal_profile=True) as conn:
        metric = fetch_hrv_metric(conn, PERSONAL_USER_ID)
        if metric is None:
            return None
        # Garmin HRV is RMSSD: it must never enter an SDNN series.
        biometrics = (
            snapshot.biometrics
            if metric == "rmssd"
            else [replace(r, hrv_ms=None) for r in snapshot.biometrics]
        )
        upsert_biometrics(conn, PERSONAL_USER_ID, metric, biometrics)
        upsert_workouts(conn, PERSONAL_USER_ID, snapshot.workouts)
        hr_max_updated = snapshot.hr_max is not None and update_hr_max(
            conn, PERSONAL_USER_ID, snapshot.hr_max
        )
        # New data can change a level at once (announced in Perfil, undoable).
        refresh_levels(conn, PERSONAL_USER_ID)
    total_days = (snapshot.end - snapshot.start).days + 1
    return GarminSyncResult(
        from_date=snapshot.start,
        to_date=snapshot.end,
        biometric_days_upserted=len(biometrics),
        biometric_days_without_data=total_days - len(biometrics),
        workouts_upserted=len(snapshot.workouts),
        workouts_skipped=snapshot.skipped,
        hr_max_updated=hr_max_updated,
    )
