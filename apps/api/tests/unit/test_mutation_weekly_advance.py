"""Mutation-testing additions for weekly_advance: thresholds, reasons, rolling week, messages."""

from dataclasses import FrozenInstanceError, replace
from datetime import date, timedelta

import pytest

from app.domain import weekly_advance
from app.domain.weekly_advance import (
    AdvancedPlan,
    AdvanceInput,
    FinishedWeek,
    NextWeek,
    WeekOutline,
    advance_plan,
)

NEXT = date(2026, 12, 21)
HISTORY = (300.0,) * 12


def outline(*weeks: tuple[str, float]) -> tuple[WeekOutline, ...]:
    return tuple(
        WeekOutline(NEXT + timedelta(weeks=i), kind, factor)  # type: ignore[arg-type]
        for i, (kind, factor) in enumerate(weeks)
    )


BLOCK = outline(("build", 1.05), ("build", 1.1), ("deload", 0.7), ("build", 1.0))


def plan(**changes: object) -> AdvanceInput:
    base = AdvanceInput(
        goal="general_fitness",
        race_date=None,
        level="experienced",
        acwr_status="optimal",
        finished=FinishedWeek("build", 1.0, 4, 4, 1),
        outline=BLOCK,
        weekly_load_au=HISTORY,
    )
    return replace(base, **changes)


def test_value_objects_are_immutable_and_slotted() -> None:
    week = WeekOutline(NEXT, "build", 1.0)
    finished = FinishedWeek("build", 1.0, 4, 4, 1)
    next_week = NextWeek(NEXT, "build", 1.0, False, ())
    values = [
        (week, "volume_factor"),
        (finished, "sessions_done"),
        (plan(), "goal"),
        (next_week, "kind"),
        (AdvancedPlan(next_week, (), 0), "history_weeks_used"),
    ]
    for value, attribute in values:
        with pytest.raises(FrozenInstanceError):
            setattr(value, attribute, None)
        assert not hasattr(value, "__dict__")


def test_exports_are_the_public_names() -> None:
    assert weekly_advance.__all__ == ["WEEK_DAYS", "advance_plan"]


def test_any_positive_weekly_load_counts_as_a_history_week() -> None:
    assert advance_plan(plan(weekly_load_au=(0.0, 0.5, 300.0))).history_weeks_used == 2


def test_exactly_four_history_weeks_are_enough_for_a_raised_factor() -> None:
    finished = FinishedWeek("build", 1.05, 4, 4, 2)
    weeks = outline(("build", 1.1), ("deload", 0.7))
    result = advance_plan(
        plan(finished=finished, outline=weeks, weekly_load_au=(0.0,) * 8 + (250.0,) * 4)
    )
    assert result.history_weeks_used == 4
    assert result.next_week.volume_factor == 1.1
    assert "short_history" not in result.next_week.reasons


def test_short_history_at_the_base_factor_adds_no_reason() -> None:
    result = advance_plan(
        plan(outline=outline(("build", 1.0), ("deload", 0.7)), weekly_load_au=(250.0,) * 3)
    )
    assert result.next_week.volume_factor == 1.0
    assert "short_history" not in result.next_week.reasons


@pytest.mark.parametrize(
    ("changes", "message"),
    [
        ({"outline": ()}, r"^the outline needs at least the next week$"),
        (
            {"finished": FinishedWeek("build", 1.0, -1, 0, 1)},
            r"^session and week counts cannot be negative$",
        ),
        (
            {"finished": FinishedWeek("build", 1.0, 4, -1, 1)},
            r"^session and week counts cannot be negative$",
        ),
        (
            {"finished": FinishedWeek("build", 1.0, 4, 4, -1)},
            r"^session and week counts cannot be negative$",
        ),
        (
            {"race_date": NEXT - timedelta(days=1)},
            r"^the race is already past: there is no week to advance$",
        ),
    ],
)
def test_invalid_input_has_a_specific_message(changes: dict, message: str) -> None:
    with pytest.raises(ValueError, match=message):
        advance_plan(plan(**changes))


def test_race_on_the_first_day_of_the_next_week_is_still_valid() -> None:
    advance_plan(plan(goal="10k", race_date=NEXT, outline=outline(("taper", 0.5))))


def test_unfulfilled_week_at_equal_factor_adds_no_reason() -> None:
    finished = FinishedWeek("build", 1.05, 4, 0, 1)
    result = advance_plan(
        plan(finished=finished, outline=outline(("build", 1.05), ("deload", 0.7)))
    )
    assert result.next_week.volume_factor == 1.05
    assert "unfulfilled_week" not in result.next_week.reasons


@pytest.mark.parametrize(
    ("done", "planned", "unfulfilled"),
    [(1, 4, True), (2, 4, False), (3, 4, False), (0, 0, False), (0, 4, True)],
)
def test_unfulfilled_means_under_half_of_the_planned_sessions(
    done: int, planned: int, unfulfilled: bool
) -> None:
    finished = FinishedWeek("build", 1.0, planned, done, 1)
    result = advance_plan(plan(finished=finished))
    assert ("unfulfilled_week" in result.next_week.reasons) is unfulfilled
    assert result.next_week.volume_factor == (1.0 if unfulfilled else 1.05)


def test_next_factor_is_rounded_to_two_decimals() -> None:
    finished = FinishedWeek("build", 0.93, 4, 4, 1)
    result = advance_plan(plan(finished=finished, outline=outline(("build", 1.1), ("deload", 0.7))))
    assert result.next_week.volume_factor == 1.02  # 0.93 * 1.1 = 1.023


def test_caution_acwr_names_its_reason_only_when_it_lowers_the_week() -> None:
    lowered = advance_plan(
        plan(acwr_status="caution", finished=FinishedWeek("build", 1.0, 4, 4, 0))
    )
    assert lowered.next_week.volume_factor == 0.9
    assert "acwr_caution" in lowered.next_week.reasons
    assert "acwr_spike" not in lowered.next_week.reasons
    # caution at position 1 gives 1.0, equal to the outline factor: nothing was lowered.
    equal = advance_plan(
        plan(acwr_status="caution", outline=outline(("build", 1.0), ("deload", 0.7)))
    )
    assert not {"acwr_caution", "acwr_spike"} & set(equal.next_week.reasons)


def test_an_optimal_acwr_never_names_an_acwr_reason() -> None:
    finished = FinishedWeek("build", 1.1, 4, 4, 0)
    result = advance_plan(plan(finished=finished, outline=outline(("build", 1.1), ("deload", 0.7))))
    assert result.next_week.volume_factor == 1.0
    assert not {"acwr_caution", "acwr_spike"} & set(result.next_week.reasons)


def test_growth_exactly_ten_percent_is_not_capped() -> None:
    finished = FinishedWeek("build", 0.5, 4, 4, 0)
    result = advance_plan(
        plan(finished=finished, outline=outline(("build", 0.55), ("deload", 0.7)))
    )
    assert result.next_week.volume_factor == 0.55
    assert "growth_cap" not in result.next_week.reasons


@pytest.mark.parametrize(
    ("kinds", "kind", "factor"),
    [
        (("deload", "build", "build", "build"), "deload", 0.7),
        (("build", "build", "deload", "build"), "build", 1.05),
        (("build", "build", "build", "deload"), "build", 1.0),
        (("build", "deload", "build", "build"), "build", 1.1),
    ],
)
def test_without_a_race_the_rolling_week_follows_the_load_streak(
    kinds: tuple[str, ...], kind: str, factor: float
) -> None:
    weeks = outline(*[(k, 1.0) for k in kinds])
    appended = advance_plan(plan(outline=weeks)).outline[-1]
    assert (appended.kind, appended.volume_factor) == (kind, factor)
    assert appended.start == NEXT + timedelta(weeks=4)
