"""Weekly plan history (CU-08): finished weeks of planned against recorded sessions.

| Case | Input | Expected |
|---|---|---|
| done, missed, extra | 3 planned days, 1 missed, 1 unplanned run | planned 3, done 3, missed 1 |
| double day | double_run_strength with only the run | planned 2, done 1, missed 1 |
| unrated session | strength without sRPE | counts as done, adds no load |
| current week | sessions of the week of as_of | left out |
| gap week | nothing in a week between two with data | zeros |
| window | data 15 weeks back, max 12 | only the last 12 weeks |
| no data | nothing before the current week | empty |
| bad window | max_weeks 0 | ValueError |
"""

from datetime import date, timedelta

import pytest

from app.domain.history import PlannedDay, PlanWeek, SessionRecord, compute_plan_weeks

# 2026-03-11 is a Wednesday: its week (the current one) starts on Monday the 9th.
AS_OF = date(2026, 3, 11)
WEEK = date(2026, 3, 2)


def _weeks(
    planned: tuple[PlannedDay, ...], sessions: tuple[SessionRecord, ...], max_weeks: int = 12
) -> tuple[PlanWeek, ...]:
    return compute_plan_weeks(planned=planned, sessions=sessions, as_of=AS_OF, max_weeks=max_weeks)


def test_a_week_counts_planned_done_and_missed_sessions() -> None:
    (week,) = _weeks(
        (
            PlannedDay(WEEK, "strength"),
            PlannedDay(WEEK + timedelta(days=2), "quality_run"),
            PlannedDay(WEEK + timedelta(days=3), "rest"),
            PlannedDay(WEEK + timedelta(days=6), "long_run"),
        ),
        (
            SessionRecord(WEEK, "strength", 50, 7),
            SessionRecord(WEEK + timedelta(days=3), "running", 30, 4, 5000),
            SessionRecord(WEEK + timedelta(days=6), "running", 90, 6, 15000),
        ),
    )

    assert week == PlanWeek(WEEK, WEEK + timedelta(days=6), 3, 3, 1, 350 + 120 + 540)


def test_a_double_day_plans_two_sessions_and_an_unrated_one_adds_no_load() -> None:
    (week,) = _weeks(
        (PlannedDay(WEEK, "double_run_strength"), PlannedDay(WEEK + timedelta(days=1), "strength")),
        (
            SessionRecord(WEEK, "running", 40, 5, 8000),
            SessionRecord(WEEK + timedelta(days=1), "strength", 45, None),
        ),
    )

    assert (week.sessions_planned, week.sessions_done, week.sessions_missed) == (3, 2, 1)
    assert week.training_load_au == 200


def test_the_current_week_is_left_out_and_a_gap_week_counts_as_zeros() -> None:
    earlier = WEEK - timedelta(weeks=2)
    weeks = _weeks(
        (PlannedDay(earlier, "easy_run"), PlannedDay(AS_OF, "easy_run")),
        (SessionRecord(WEEK, "running", 30, 4, 5000), SessionRecord(AS_OF, "running", 30, 4)),
    )

    assert [week.start for week in weeks] == [earlier, earlier + timedelta(weeks=1), WEEK]
    assert weeks[1] == PlanWeek(weeks[1].start, weeks[1].start + timedelta(days=6), 0, 0, 0, 0)
    assert (weeks[0].sessions_missed, weeks[2].sessions_done) == (1, 1)


def test_only_the_last_max_weeks_are_returned() -> None:
    old = WEEK - timedelta(weeks=14)

    weeks = _weeks((PlannedDay(old, "easy_run"),), (), max_weeks=12)

    assert len(weeks) == 12
    assert weeks[0].start == AS_OF - timedelta(days=2, weeks=12)
    assert all(week.sessions_planned == 0 for week in weeks)


def test_no_history_before_the_current_week_gives_no_weeks() -> None:
    assert _weeks((PlannedDay(AS_OF, "strength"),), ()) == ()


def test_max_weeks_must_be_positive() -> None:
    with pytest.raises(ValueError):
        _weeks((), (), max_weeks=0)
