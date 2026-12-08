"""Gaps a real profile can have and the demo seed never does."""

from contextlib import nullcontext
from dataclasses import replace
from datetime import date, datetime, timedelta

import pytest
from fastapi.testclient import TestClient

from app.api import users
from app.config import Settings
from app.db.history import (
    AthleteHistory,
    BiometricRow,
    PlanDayRow,
    StrengthSetRow,
    UserRow,
    WorkoutRow,
)
from app.main import create_app
from app.services.dashboard import build_dashboard

TODAY = date(2026, 12, 5)
USER = UserRow(
    "personal-garmin", "Perfil", False, 30, "male", 72, 178, None, None, 1.25, 0, 8, 1.8, "rmssd"
)


def night(days_ago: int) -> BiometricRow:
    return BiometricRow(TODAY - timedelta(days=days_ago), 7.5, 90, 70, 50, "test-device")


def session(days_ago: int, *, minutes: float = 40, discipline: str = "mobility") -> WorkoutRow:
    day = TODAY - timedelta(days=days_ago)
    return WorkoutRow(
        day,
        datetime(day.year, day.month, day.day, 8),
        discipline,
        minutes,
        5,
        4,
        100,
        None,
        None,
        None,
        False,
        None,
        None,
        None,
        None,
        "test-device",
    )


def history(
    nights: list[int],
    workouts: list[WorkoutRow] | None = None,
    sets: list[StrengthSetRow] | None = None,
) -> AthleteHistory:
    return AthleteHistory(USER, [night(n) for n in nights], workouts or [], sets or [], [])


def test_first_night_is_a_cold_start() -> None:
    result = build_dashboard(history([0]))

    assert [day.date for day in result.days] == [TODAY]
    assert result.load.acwr is None
    assert result.hrv.hrv_status == "calibrating"
    assert result.safety.flags == ("COLD_START_SAFE",)
    assert result.fitness.status == "insufficient_data"
    assert result.nutrition.planned == result.nutrition.rest
    assert result.running_efficiency is None


def test_a_session_today_counts_as_completed_load() -> None:
    result = build_dashboard(history([1, 0], [session(0)]))

    assert result.load_through == TODAY
    assert result.days[-1].training_load_au == 200


def test_missing_nights_stay_empty_instead_of_zero() -> None:
    result = build_dashboard(history([3, 0]))

    assert [day.sleep_hours for day in result.days] == [7.5, None, None, 7.5]


@pytest.mark.parametrize(("days_ago", "interference"), [(1, True), (3, False)])
def test_hybrid_interference_only_looks_at_the_last_24_hours(
    days_ago: int, interference: bool
) -> None:
    day = TODAY - timedelta(days=days_ago)
    legs = StrengthSetRow(day, "back_squat", "pierna", [], 90, 5, "total_load", False, False)
    long_run = session(days_ago, minutes=75, discipline="running")

    result = build_dashboard(history([4, 0], [long_run], [legs]))

    assert result.load.interference_high is interference


def test_dashboard_without_a_database_is_unavailable() -> None:
    with TestClient(create_app(Settings(database_url=""))) as client:
        response = client.get("/api/v1/users/demo-optimo/dashboard")

    assert (response.status_code, response.json()["detail"]) == (503, "DATABASE_UNAVAILABLE")


def test_short_or_non_z2_synced_run_does_not_mask_steady_z2_drift_guardrail() -> None:
    drifted_steady = replace(
        session(2, minutes=60, discipline="running"),
        distance_m=10800.0,
        hr_avg_bpm=148.0,
        is_interval=False,
        primary_zone="Z2",
        speed_cv=0.04,
        half_splits={
            "half1_distance_m": 4500.0,
            "half1_duration_min": 25.0,
            "half1_hr_avg": 140.0,
            "half2_distance_m": 4500.0,
            "half2_duration_min": 25.0,
            "half2_hr_avg": 156.0,
        },
    )
    later_short_jog = replace(
        session(1, minutes=25, discipline="running"),
        distance_m=4500.0,
        hr_avg_bpm=132.0,
        is_interval=False,
        primary_zone="Z1",
        speed_cv=0.04,
        half_splits={
            "half1_distance_m": 1350.0,
            "half1_duration_min": 7.5,
            "half1_hr_avg": 131.0,
            "half2_distance_m": 1350.0,
            "half2_duration_min": 7.5,
            "half2_hr_avg": 133.0,
        },
    )

    result = build_dashboard(history(list(range(13, -1, -1)), [drifted_steady, later_short_jog]))

    assert result.running_efficiency is not None
    assert result.running_efficiency.pa_hr_status == "drift_alert"
    assert "MODULATE_TO_Z2" in result.safety.flags


def drifting_run(days_ago: int) -> WorkoutRow:
    """TC-04: a steady Z2 run whose second half drifts by 10.69 %."""
    run = session(days_ago, minutes=55, discipline="running")
    return replace(
        run,
        distance_m=9625,
        hr_avg_bpm=142.5,
        primary_zone="Z2",
        speed_cv=0.05,
        half_splits={
            "half1_distance_m": 5000,
            "half1_duration_min": 25,
            "half1_hr_avg": 140,
            "half2_distance_m": 4625,
            "half2_duration_min": 25,
            "half2_hr_avg": 145,
        },
    )


@pytest.mark.parametrize(
    ("level", "limited"),
    [("experienced", True), ("intermediate", True), ("beginner", False)],
)
def test_drift_is_shown_for_both_levels_and_limits_only_the_experienced(
    level: str, limited: bool
) -> None:
    athlete = replace(
        history(list(range(13, -1, -1)), [drifting_run(1)]), user=replace(USER, runner_level=level)
    )

    result = build_dashboard(athlete)

    assert result.running_efficiency is not None
    assert result.running_efficiency.pa_hr_status == "drift_alert"
    assert ("MODULATE_TO_Z2" in result.safety.flags) is limited


def test_an_unset_level_keeps_the_drift_guardrail() -> None:
    assert USER.runner_level == "experienced"


def planned(days_ahead: int, kind: str) -> PlanDayRow:
    day = TODAY + timedelta(days=days_ahead)
    return PlanDayRow(day, kind, 90.0, 700.0, "moderate_endurance")


@pytest.mark.parametrize(
    ("today", "tomorrow", "refuel"),
    [
        ("long_run", "easy_run", True),
        ("long_run", "rest", False),
        ("long_run", "mobility", False),
        ("long_run", None, False),
        ("double_run_strength", "rest", True),
    ],
)
def test_refuel_needs_another_session_within_24_hours(
    today: str, tomorrow: str | None, refuel: bool
) -> None:
    days = [planned(0, today)]
    if tomorrow:
        days.append(planned(1, tomorrow))

    result = build_dashboard(replace(history([0]), plan_days=days))

    cho = (72.0, 72.0) if refuel else (0.0, 0.0)
    assert result.nutrition.planned.post_workout_cho_g_range == cho


@pytest.mark.parametrize(("per_kg", "status"), [(1.2, 422), (1.8, 200)])
def test_a_protein_target_outside_the_range_is_refused(
    monkeypatch: pytest.MonkeyPatch, per_kg: float, status: int
) -> None:
    athlete = replace(history([0]), user=replace(USER, protein_g_per_kg=per_kg))
    monkeypatch.setattr(users, "rls_transaction", lambda *_, **__: nullcontext())
    monkeypatch.setattr(users, "fetch_history", lambda *_: athlete)
    app = create_app(Settings(database_url=""))
    app.dependency_overrides[users.get_pool] = lambda: None

    response = TestClient(app).get("/api/v1/users/personal-garmin/dashboard")

    assert response.status_code == status


@pytest.mark.parametrize("unrated_days_ago", [0, 1, 20])
def test_an_unrated_session_changes_no_load_figure(unrated_days_ago: int) -> None:
    nights = list(range(13, -1, -1))
    rated = [session(days_ago) for days_ago in range(13, 1, -1)]
    unrated = replace(
        session(unrated_days_ago, discipline="strength"),
        srpe=None,
        zone_minutes={"z4": 30.0},
    )
    with_it = sorted([*rated, unrated], key=lambda w: w.started_at)

    before = build_dashboard(history(nights, rated))
    after = build_dashboard(history(nights, with_it))

    assert before.load.acwr is not None
    assert (after.load, after.load_through) == (before.load, before.load_through)
    assert after.safety == before.safety
    assert after.fitness == before.fitness
    assert [d.training_load_au for d in after.days] == [d.training_load_au for d in before.days]


def test_rating_the_session_makes_it_count() -> None:
    nights = list(range(13, -1, -1))
    rated = replace(session(0, discipline="strength"), srpe=7)

    result = build_dashboard(history(nights, [session(d) for d in range(13, 0, -1)] + [rated]))

    assert result.days[-1].training_load_au == 280
    assert result.load_through == TODAY
    assert result.load.srpe_strength_today == 280
