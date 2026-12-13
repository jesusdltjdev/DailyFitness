import dataclasses

import pytest

from app.domain.replacement import WeekSession, replace_missed

ALL = frozenset(range(7))
MON, TUE, WED, THU, FRI, SAT, SUN = range(7)


def gym(day: int) -> WeekSession:
    return WeekSession(day, "strength")


def test_free_slot_moves_quality_to_thursday() -> None:
    week = [WeekSession(TUE, "quality_run", 45), WeekSession(WED, "easy_run", 30)]
    d = replace_missed(week, TUE, ALL, frozenset(), 300)
    assert (d.action, d.new_day, d.reason) == ("moved", THU, None)
    assert WeekSession(THU, "quality_run", 45) in d.sessions


def test_tie_between_free_days_picks_earliest() -> None:
    week = [WeekSession(MON, "easy_run", 30)]
    d = replace_missed(week, MON, ALL, frozenset(), 300)
    assert d.new_day == TUE


def test_no_slot_drops_and_week_is_unchanged() -> None:
    week = [WeekSession(d, "easy_run", 30) for d in range(SUN)] + [WeekSession(SUN, "long_run", 60)]
    d = replace_missed(week, SUN, ALL, frozenset(), 999)
    assert (d.action, d.reason, d.new_day) == ("dropped", "no_free_slot", None)
    assert d.sessions == tuple(s for s in week if s.day != SUN)


def test_missed_on_last_day_is_dropped() -> None:
    d = replace_missed([WeekSession(SUN, "long_run", 60)], SUN, ALL, frozenset(), 999)
    assert d.action == "dropped"


def test_volume_cap_drops_missed_easy_run() -> None:
    week = [WeekSession(MON, "easy_run", 30), WeekSession(WED, "long_run", 60)]
    d = replace_missed(week, MON, ALL, frozenset(), 70)
    assert (d.action, d.reason) == ("dropped", "volume_cap")


def test_hard_never_follows_or_precedes_hard() -> None:
    week = [WeekSession(TUE, "quality_run", 45), WeekSession(WED, "interval_run", 40)]
    d = replace_missed(week, TUE, {THU}, frozenset(), 300)
    assert (d.action, d.reason) == ("dropped", "hard_spacing")
    week = [WeekSession(TUE, "quality_run", 45), WeekSession(FRI, "long_run", 60)]
    assert replace_missed(week, TUE, {THU}, frozenset(), 300).action == "dropped"


def test_easy_run_may_follow_hard() -> None:
    week = [WeekSession(TUE, "easy_run", 30), WeekSession(WED, "long_run", 60)]
    assert replace_missed(week, TUE, {THU}, frozenset(), 300).new_day == THU


def test_veto_day_is_skipped_or_drops() -> None:
    week = [WeekSession(TUE, "easy_run", 30)]
    assert replace_missed(week, TUE, ALL, {WED}, 300).new_day == THU
    d = replace_missed(week, TUE, {WED}, {WED}, 300)
    assert (d.action, d.reason) == ("dropped", "safety_veto")


def test_unavailable_days_are_not_used() -> None:
    d = replace_missed([WeekSession(MON, "easy_run", 30)], MON, {SAT}, frozenset(), 300)
    assert d.new_day == SAT


def test_gym_sessions_are_untouched() -> None:
    week = [WeekSession(TUE, "easy_run", 30), gym(WED), gym(THU)]
    d = replace_missed(week, TUE, ALL, frozenset(), 300)
    assert d.new_day == FRI
    assert gym(WED) in d.sessions and gym(THU) in d.sessions


def test_missed_gym_or_unknown_day_is_rejected() -> None:
    with pytest.raises(ValueError):
        replace_missed([gym(TUE)], TUE, ALL, frozenset(), 300)
    with pytest.raises(ValueError):
        replace_missed([WeekSession(TUE, "easy_run", 30)], WED, ALL, frozenset(), 300)
    with pytest.raises(ValueError):
        replace_missed([WeekSession(TUE, "easy_run"), gym(TUE)], TUE, ALL, frozenset(), 300)


def test_deterministic_and_frozen() -> None:
    week = [WeekSession(TUE, "quality_run", 45), WeekSession(SAT, "long_run", 60)]
    assert replace_missed(week, TUE, ALL, frozenset(), 300) == replace_missed(
        list(reversed(week)), TUE, ALL, frozenset(), 300
    )
    with pytest.raises(dataclasses.FrozenInstanceError):
        week[0].day = 1  # type: ignore[misc]
