"""Mutation-testing additions for replacement: boundaries, defaults and error messages."""

from dataclasses import FrozenInstanceError

import pytest

from app.domain.replacement import ReplacementDecision, WeekSession, _rejection, replace_missed

ALL = frozenset(range(7))


def test_week_session_minutes_default_to_zero() -> None:
    assert WeekSession(2, "easy_run").minutes == 0.0


def test_value_objects_are_immutable_and_slotted() -> None:
    session = WeekSession(1, "easy_run", 30)
    decision = ReplacementDecision("dropped", session, None, "volume_cap", ())
    for value, attribute in ((session, "day"), (decision, "action")):
        with pytest.raises(FrozenInstanceError):
            setattr(value, attribute, 0)
        assert not hasattr(value, "__dict__")


def test_an_occupied_day_is_rejected_as_no_free_slot() -> None:
    missed = WeekSession(0, "easy_run", 30)
    occupied = {2: WeekSession(2, "strength")}
    assert _rejection(2, missed, occupied, frozenset()) == "no_free_slot"
    assert _rejection(3, missed, occupied, frozenset()) is None


def test_session_on_day_seven_is_invalid() -> None:
    with pytest.raises(ValueError, match=r"^sessions need one distinct day each, 0 to 6$"):
        replace_missed(
            [WeekSession(0, "easy_run"), WeekSession(7, "easy_run")], 0, ALL, frozenset(), 99
        )


def test_two_sessions_on_one_day_are_invalid() -> None:
    with pytest.raises(ValueError, match=r"^sessions need one distinct day each, 0 to 6$"):
        replace_missed(
            [WeekSession(0, "easy_run"), WeekSession(0, "strength")], 0, ALL, frozenset(), 99
        )


@pytest.mark.parametrize("missed_day", [0, 4])
def test_missed_session_must_be_a_run_of_the_week(missed_day: int) -> None:
    week = [WeekSession(0, "strength"), WeekSession(1, "easy_run")]
    with pytest.raises(ValueError, match=r"^the missed session must be a run of the week$"):
        replace_missed(week, missed_day, ALL, frozenset(), 99)


def test_volume_exactly_at_the_cap_still_moves() -> None:
    week = [WeekSession(0, "easy_run", 30), WeekSession(2, "easy_run", 40)]
    assert replace_missed(week, 0, ALL, frozenset(), 70).action == "moved"
    assert replace_missed(week, 0, ALL, frozenset(), 69.9).reason == "volume_cap"
