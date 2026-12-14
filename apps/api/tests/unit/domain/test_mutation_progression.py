"""Mutation-testing additions for progression: window edges, rounding, trend weeks, dataclasses."""

from dataclasses import FrozenInstanceError
from datetime import date, timedelta

import pytest

from app.domain.models import MuscleGroup, StrengthSetInput
from app.domain.progression import (
    DatedSet,
    GroupProgress,
    WeekBest,
    WeekVolume,
    strength_progress,
    weekly_running_volume,
)

AS_OF = date(2026, 3, 11)  # Wednesday


# Python 3.14.4 (CI) raises TypeError here, 3.14.6 FrozenInstanceError (slotted frozen dataclass).
FROZEN_ERRORS = (FrozenInstanceError, TypeError)


def dated(day: date, weight: float) -> DatedSet:
    item = StrengthSetInput(
        exercise_id="bench_press",
        primary_group=MuscleGroup.PECHO_HOMBRO,
        secondary_groups=(),
        weight_kg=weight,
        reps=1,
        load_convention="total_load",
        is_bilateral_pair=False,
        is_warmup=False,
    )
    return DatedSet(day, day.isoformat(), item)


def chest(sets: tuple[DatedSet, ...]) -> GroupProgress:
    return strength_progress(sets, AS_OF)[0]


def test_current_window_is_exactly_thirty_days_and_includes_today() -> None:
    """Kills progression #1 (31 days), #44 (older edge inclusive), #46/#48 (today dropped)."""
    result = chest(
        (
            dated(AS_OF - timedelta(days=30), 100.0),
            dated(AS_OF - timedelta(days=29), 110.0),
            dated(AS_OF, 120.0),
        )
    )
    assert result.sessions_30d == 2
    assert result.top_e1rm_kg == 120.0


def test_baseline_window_is_exactly_thirty_days_before_the_current_one() -> None:
    """Kills #44 (baseline older edge): day 60 back is out, day 59 back is in, day 30 back in."""
    only_old = chest((dated(AS_OF - timedelta(days=60), 200.0), dated(AS_OF, 110.0)))
    assert only_old.relative_progress_pct is None
    edges = chest(
        (
            dated(AS_OF - timedelta(days=60), 200.0),
            dated(AS_OF - timedelta(days=59), 100.0),
            dated(AS_OF - timedelta(days=30), 100.0),
            dated(AS_OF, 110.0),
        )
    )
    assert edges.relative_progress_pct == 10.0


def test_stimulus_window_is_the_last_seven_days() -> None:
    """Kills #2 (8 days) and #49 (window ending yesterday)."""
    result = chest(
        (
            dated(AS_OF - timedelta(days=7), 100.0),
            dated(AS_OF - timedelta(days=6), 100.0),
            dated(AS_OF, 100.0),
            dated(AS_OF, 100.0),
        )
    )
    assert result.fractional_sets_7d == 3.0


def test_trend_assigns_each_day_to_its_own_monday_to_sunday_week() -> None:
    """Kills #33 (week of 7 days), #35 (Monday dropped), #37 (Sunday dropped)."""
    result = chest(
        (
            dated(date(2026, 2, 23), 125.0),  # Monday, alone in its week
            dated(date(2026, 3, 8), 120.0),  # Sunday, alone in its week
            dated(date(2026, 3, 9), 130.0),
            dated(date(2026, 3, 11), 140.0),
        )
    )
    assert result.trend == (
        WeekBest(date(2026, 2, 23), 125.0),
        WeekBest(date(2026, 3, 2), 120.0),
        WeekBest(date(2026, 3, 9), 140.0),
    )


def test_running_volume_edges_and_rounding() -> None:
    """Kills #21 (Sunday dropped), #23 (missing metres count), #25 (km divisor), #27 (digits)."""
    monday = date(2026, 3, 2)
    sunday = date(2026, 3, 8)
    weeks = weekly_running_volume(
        ((monday, 5234.0), (sunday, 100000.0), (AS_OF, 1000.0)) + ((monday, None),) * 60,
        AS_OF,
    )
    assert weeks[-2] == WeekVolume(monday, 105.2, 62)


def test_week_and_group_records_are_frozen_and_slotted() -> None:
    """Kills #3-#10: frozen=True and slots=True on the four dataclasses."""
    records = (
        dated(AS_OF, 100.0),
        WeekVolume(AS_OF, 1.0, 1),
        WeekBest(AS_OF, 1.0),
        chest(()),
    )
    for record in records:
        with pytest.raises(FROZEN_ERRORS):
            record.__setattr__("extra", 1)
        assert not hasattr(record, "__dict__")
