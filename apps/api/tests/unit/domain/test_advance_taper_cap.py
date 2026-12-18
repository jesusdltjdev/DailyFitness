"""A taper week never takes more volume than the first taper factor (audit O-3).

Case | Input | Expected
client outline taper 2.0 | advance_plan | next week factor 0.75, kind taper
client outline taper 0.5 (race week) | advance_plan | factor 0.5 unchanged
any taper factor in (0, 2] | advance_plan | factor <= 0.75
"""

from datetime import date, timedelta

import pytest

from app.domain.periodization import TAPER_FACTORS
from app.domain.weekly_advance import AdvanceInput, FinishedWeek, WeekOutline, advance_plan

NEXT = date(2026, 12, 21)


def _taper(factor: float) -> AdvanceInput:
    return AdvanceInput(
        goal="10k",
        race_date=NEXT + timedelta(days=5),
        level="experienced",
        acwr_status="optimal",
        finished=FinishedWeek("build", 1.1, 4, 4, 2),
        outline=(WeekOutline(NEXT, "taper", factor),),
        weekly_load_au=(300.0,) * 12,
    )


def test_an_inflated_taper_week_is_held_to_the_first_taper_factor() -> None:
    week = advance_plan(_taper(2.0)).next_week
    assert (week.kind, week.volume_factor) == ("taper", TAPER_FACTORS[0])


def test_a_lower_taper_factor_is_kept() -> None:
    assert advance_plan(_taper(0.5)).next_week.volume_factor == 0.5


@pytest.mark.parametrize("factor", [0.1, 0.5, 0.75, 0.76, 1.0, 1.1, 1.5, 2.0])
def test_taper_never_exceeds_the_first_taper_factor(factor: float) -> None:
    assert advance_plan(_taper(factor)).next_week.volume_factor <= TAPER_FACTORS[0]
