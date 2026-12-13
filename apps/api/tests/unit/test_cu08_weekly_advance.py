"""CU-08 weekly advance: acceptance table (docs/core/02, CU-08)."""

from dataclasses import replace
from datetime import date, timedelta

import pytest

from app.domain.weekly_advance import (
    AdvanceInput,
    FinishedWeek,
    WeekOutline,
    advance_plan,
)

NEXT = date(2026, 12, 21)
HISTORY = (300.0,) * 12


def _outline(*weeks: tuple[str, float]) -> tuple[WeekOutline, ...]:
    return tuple(
        WeekOutline(NEXT + timedelta(weeks=i), kind, factor)  # type: ignore[arg-type]
        for i, (kind, factor) in enumerate(weeks)
    )


def _plan(**changes: object) -> AdvanceInput:
    base = AdvanceInput(
        goal="general_fitness",
        race_date=None,
        level="experienced",
        acwr_status="optimal",
        finished=FinishedWeek("build", 1.0, 4, 4, 1),
        outline=_outline(("build", 1.05), ("build", 1.1), ("deload", 0.7), ("build", 1.0)),
        weekly_load_au=HISTORY,
    )
    return replace(base, **changes)


def test_normal_week_details_next_and_slides_outline() -> None:
    result = advance_plan(_plan())
    assert (result.next_week.start, result.next_week.kind) == (NEXT, "build")
    assert result.next_week.volume_factor == 1.05
    assert result.next_week.reasons == ()
    assert [w.start for w in result.outline] == [NEXT + timedelta(weeks=i) for i in (1, 2, 3, 4)]
    assert [w.kind for w in result.outline] == ["build", "deload", "build", "build"]


def test_deload_after_three_load_weeks() -> None:
    finished = FinishedWeek("build", 1.1, 4, 4, 3)
    result = advance_plan(_plan(finished=finished))
    assert result.next_week.kind == "deload"
    assert result.next_week.volume_factor == 0.7
    assert "deload_after_load_weeks" in result.next_week.reasons
    assert result.next_week.keep_intensity


def test_taper_two_weeks_out_cuts_volume_keeps_intensity() -> None:
    race = NEXT + timedelta(weeks=1, days=5)
    outline = _outline(("taper", 0.75), ("taper", 0.5))
    finished = FinishedWeek("build", 1.1, 4, 4, 2)
    result = advance_plan(
        _plan(goal="marathon", race_date=race, outline=outline, finished=finished)
    )
    assert result.next_week.kind == "taper"
    assert result.next_week.volume_factor == 0.75 < finished.volume_factor
    assert result.next_week.keep_intensity
    assert [w.kind for w in result.outline] == ["taper"]


@pytest.mark.parametrize(("streak", "expected"), [(0, 0.8), (1, 0.9), (2, 1.0)])
def test_acwr_spike_uses_doc10_factors(streak: int, expected: float) -> None:
    outline = _outline(("build", 1.1), ("build", 1.1), ("build", 1.1), ("deload", 0.7))
    finished = FinishedWeek("build", 1.1, 4, 4, streak)
    result = advance_plan(_plan(acwr_status="spike", outline=outline, finished=finished))
    assert result.next_week.volume_factor == expected
    assert "acwr_spike" in result.next_week.reasons


def test_short_history_uses_only_available_data() -> None:
    outline = _outline(("build", 1.1), ("build", 1.1), ("deload", 0.7), ("build", 1.0))
    finished = FinishedWeek("build", 1.05, 4, 4, 2)
    short = advance_plan(
        _plan(weekly_load_au=(250.0, 280.0, 300.0), outline=outline, finished=finished)
    )
    assert short.history_weeks_used == 3
    assert short.next_week.volume_factor == 1.0
    assert "short_history" in short.next_week.reasons
    full = advance_plan(_plan(outline=outline, finished=finished))
    assert full.history_weeks_used == 12
    assert full.next_week.volume_factor == 1.1


def test_unfulfilled_week_does_not_raise_load() -> None:
    finished = FinishedWeek("build", 1.0, 4, 0, 1)
    result = advance_plan(_plan(finished=finished))
    assert result.next_week.volume_factor == 1.0
    assert "unfulfilled_week" in result.next_week.reasons


def test_growth_never_exceeds_ten_percent_over_finished_week() -> None:
    finished = FinishedWeek("build", 0.9, 4, 4, 1)
    outline = _outline(("build", 1.1), ("build", 1.1), ("deload", 0.7), ("build", 1.0))
    result = advance_plan(_plan(finished=finished, outline=outline))
    assert result.next_week.volume_factor == 0.99
    assert "growth_cap" in result.next_week.reasons


def test_beginner_level_caps_the_factor() -> None:
    outline = _outline(("build", 1.05), ("build", 1.1), ("deload", 0.7), ("build", 1.0))
    finished = FinishedWeek("build", 1.0, 4, 4, 1)
    result = advance_plan(_plan(level="beginner", outline=outline, finished=finished))
    assert result.next_week.volume_factor == 1.0
    assert "level_cap" in result.next_week.reasons


def test_race_outline_slides_with_the_skeleton() -> None:
    race = NEXT + timedelta(weeks=9)
    outline = _outline(("build", 1.0), ("build", 1.05), ("build", 1.1), ("deload", 0.7))
    finished = FinishedWeek("deload", 0.7, 4, 4, 0)
    result = advance_plan(_plan(goal="half", race_date=race, outline=outline, finished=finished))
    assert [w.kind for w in result.outline][-1] in {"build", "taper", "deload"}
    assert len(result.outline) == 4


def test_invalid_input_is_rejected() -> None:
    with pytest.raises(ValueError, match="outline"):
        advance_plan(_plan(outline=()))
    with pytest.raises(ValueError, match="race"):
        advance_plan(_plan(goal="10k", race_date=NEXT - timedelta(days=1)))


def test_deterministic() -> None:
    assert advance_plan(_plan()) == advance_plan(_plan())
