"""Garmin payloads to storable values. A missing or out-of-range value stays None."""

from datetime import UTC, datetime

from app.db.garmin import WorkoutRecord
from app.domain.run_detail import HalfSplits, RunDetail
from app.garmin.payloads import Activity, DailySleep, HeartRateZones, Steps

# The health endpoints and the activity list name no device model.
SOURCE_FALLBACK = "Garmin Personal API"
STRENGTH_TYPES = frozenset({"strength_training"})
MOBILITY_TYPES = frozenset({"yoga", "pilates", "mobility"})
CARDIO_TYPES = frozenset(
    {
        "cycling",
        "indoor_cycling",
        "road_biking",
        "mountain_biking",
        "lap_swimming",
        "open_water_swimming",
        "indoor_rowing",
        "elliptical",
        "indoor_cardio",
        "stair_climbing",
        "walking",
        "hiking",
    }
)


def within(value: float | None, low: float, high: float) -> float | None:
    return value if value is not None and low <= value <= high else None


def sleep_hours(seconds: float | None) -> float | None:
    # Zero means the night was not recorded.
    recorded = within(seconds, 1, 24 * 3600)
    return None if recorded is None else round(recorded / 3600, 2)


def whole(value: float | None, low: float, high: float) -> int | None:
    checked = within(value, low, high)
    return None if checked is None else round(checked)


def _minutes(seconds: float | None) -> int | None:
    checked = within(seconds, 0, 24 * 3600)
    return None if checked is None else round(checked / 60)


def _wall_clock(moment: datetime | None) -> datetime | None:
    return None if moment is None else moment.replace(tzinfo=None)


def sleep_details(sleep: DailySleep) -> dict[str, object]:
    """Empty when the night itself was not recorded."""
    if sleep_hours(sleep.sleepTimeSeconds) is None:
        return {}
    overall = sleep.sleepScores.overall if sleep.sleepScores else None
    return {
        "sleep_score": whole(overall.value if overall else None, 0, 100),
        "sleep_deep_min": _minutes(sleep.deepSleepSeconds),
        "sleep_light_min": _minutes(sleep.lightSleepSeconds),
        "sleep_rem_min": _minutes(sleep.remSleepSeconds),
        "sleep_awake_min": _minutes(sleep.awakeSleepSeconds),
        "sleep_start_local": _wall_clock(sleep.sleepStartTimestampLocal),
        "sleep_end_local": _wall_clock(sleep.sleepEndTimestampLocal),
        "sleep_hr_avg_bpm": within(sleep.avgHeartRate, 25, 150),
        "sleep_respiration": within(sleep.averageRespirationValue, 4, 60),
        "sleep_spo2_pct": within(sleep.averageSpO2Value, 50, 100),
    }


def step_details(steps: Steps | None) -> dict[str, object]:
    if steps is None:
        return {}
    return {
        "steps": whole(steps.value, 0, 200_000),
        "step_goal": whole(steps.goal, 1, 200_000),
        "steps_distance_m": within(steps.distanceInMeters, 0, 300_000),
    }


def discipline(activity: Activity) -> str | None:
    key = (activity.activityType.typeKey if activity.activityType else None) or ""
    if key.endswith(("running", "_run")):
        return "running"
    if key in STRENGTH_TYPES:
        return "strength"
    if key in MOBILITY_TYPES:
        return "mobility"
    return "other_cardio" if key in CARDIO_TYPES else None


def session_rpe(direct_workout_rpe: int | None) -> int | None:
    """Garmin records the 1-10 effort in tens (10..100). Anything else is not trusted."""
    if direct_workout_rpe not in range(10, 101, 10):
        return None
    return direct_workout_rpe // 10


def zone_minutes(activity: Activity) -> dict[str, float] | None:
    seconds = [getattr(activity, f"hrTimeInZone_{zone}") for zone in range(1, 6)]
    if any(within(value, 0, 600 * 60) is None for value in seconds):
        return None
    return {f"z{zone}": round(value / 60, 2) for zone, value in enumerate(seconds, start=1)}


def primary_zone(minutes: dict[str, float] | None) -> str | None:
    if not minutes or not any(minutes.values()):
        return None
    return max(minutes, key=minutes.__getitem__).upper()


def is_storable(activity: Activity) -> bool:
    return (
        activity.startTimeLocal is not None
        and activity.startTimeGMT is not None
        and within(activity.duration, 1, 600 * 60) is not None
    )


def has_running_fields(activity: Activity) -> bool:
    """What the schema requires of a run, besides speed_cv."""
    record = workout(activity, "running", rpe=1)
    return None not in (record.distance_m, record.hr_avg_bpm, record.primary_zone)


def workout(
    activity: Activity,
    kind: str,
    rpe: int | None,
    speed_cv: float | None = None,
    run_detail: RunDetail | None = None,
    half_splits: HalfSplits | None = None,
    is_interval: bool = False,
) -> WorkoutRecord:
    """`activity` must be storable (see `is_storable`)."""
    minutes = zone_minutes(activity)
    manufacturer = (activity.manufacturer or "").strip()
    return WorkoutRecord(
        external_activity_id=f"garmin:{activity.activityId}",
        workout_date=activity.startTimeLocal.date(),
        started_at=activity.startTimeGMT.replace(tzinfo=UTC),
        discipline=kind,
        duration_min=round(activity.duration / 60, 2),
        srpe=rpe,
        estimated_kcal=within(activity.calories, 0, 99_999),
        distance_m=within(activity.distance, 0.01, 999_999),
        hr_avg_bpm=within(activity.averageHR, 40, 230),
        hr_max_bpm=within(activity.maxHR, 50, 240),
        primary_zone=primary_zone(minutes),
        zone_minutes=minutes,
        speed_cv=speed_cv,
        is_interval=is_interval,
        run_detail=run_detail,
        half_splits=half_splits,
        source_device=manufacturer[:80] if len(manufacturer) >= 2 else SOURCE_FALLBACK,
    )


def configured_hr_max(zones: list[HeartRateZones]) -> int | None:
    value = next((z.maxHeartRateUsed for z in zones if z.sport == "DEFAULT"), None)
    return None if within(value, 120, 230) is None else value
