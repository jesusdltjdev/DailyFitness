from datetime import date

from app.domain.history import (
    SessionRecord,
    WeekNight,
    compute_week_summary,
    pace_s_per_km,
    sessions_in_month,
)
from app.domain.models import MuscleGroup, StrengthSetInput
from app.domain.strength_progression import compute_session_volume

# 2026-03-11 is a Wednesday; its week runs from the 9th to the 15th. Invented values.
AS_OF = date(2026, 3, 11)


def test_week_summary_totals_only_the_current_week() -> None:
    week = compute_week_summary(
        sessions=(
            SessionRecord(date(2026, 3, 11), "running", 30, 5, 5000),
            SessionRecord(date(2026, 3, 9), "strength", 60, 7),
            SessionRecord(date(2026, 3, 9), "mobility", 20, 2),
            SessionRecord(date(2026, 3, 8), "running", 90, 8, 15000),
        ),
        nights=(
            WeekNight(date(2026, 3, 9), 7.0, 90.0),
            WeekNight(date(2026, 3, 10), 8.0, None),
            WeekNight(date(2026, 3, 8), 4.0, 50.0),
        ),
        as_of=AS_OF,
    )

    assert (week.start, week.end) == (date(2026, 3, 9), date(2026, 3, 15))
    assert (week.sessions, week.running_sessions, week.strength_sessions) == (3, 1, 1)
    assert week.other_sessions == 1
    assert week.running_distance_m == 5000
    assert week.training_load_au == 610
    assert week.active_dates == (date(2026, 3, 9), date(2026, 3, 11))
    assert (week.sleep_avg_hours, week.sleep_efficiency_avg_pct) == (7.5, 90.0)


def test_empty_week_leaves_missing_values_empty() -> None:
    week = compute_week_summary(sessions=(), nights=(), as_of=AS_OF)

    assert (week.sessions, week.training_load_au) == (0, 0.0)
    assert week.running_distance_m is None
    assert week.sleep_avg_hours is None


def test_pace_and_month_count() -> None:
    assert pace_s_per_km(duration_min=50, distance_m=10000) == 300.0
    dates = (date(2026, 3, 1), date(2026, 3, 11), date(2026, 2, 28))
    assert sessions_in_month(dates=dates, as_of=AS_OF) == 2


def test_session_volume_skips_warmups_and_doubles_paired_dumbbells() -> None:
    def item(**changes) -> StrengthSetInput:
        return StrengthSetInput(
            **{
                "exercise_id": "press",
                "primary_group": MuscleGroup("pecho_hombro"),
                "secondary_groups": (),
                "weight_kg": 20.0,
                "reps": 10,
                "load_convention": "total_load",
                "is_bilateral_pair": False,
                "is_warmup": False,
            }
            | changes
        )

    sets = (item(), item(load_convention="per_hand", is_bilateral_pair=True), item(is_warmup=True))

    assert compute_session_volume(sets) == (600.0, 2)


def test_an_unrated_session_is_counted_but_adds_no_load() -> None:
    sessions = (
        SessionRecord(date(2026, 3, 9), "strength", 60, 7),
        SessionRecord(date(2026, 3, 10), "strength", 45, None),
    )

    week = compute_week_summary(sessions=sessions, nights=(), as_of=AS_OF)

    assert (week.sessions, week.strength_sessions, week.training_load_au) == (2, 2, 420)
