"""Re-placement of a missed run session inside its own week (CU-10, ADR-012 §3.2).

A missed run moves to the earliest later free day of the same week, or it is dropped. It is
never crammed, its volume is never paid back, hard runs never touch another hard run and gym
sessions never change. When the week cannot take the session, the missed one is dropped
(ADR-012 §3.2): no other session is displaced, so importance never has to be compared.
"""

from collections.abc import Collection
from dataclasses import dataclass
from typing import Literal

from app.domain.plan_rules import HARD_KINDS, RUN_DAY_KINDS, WEEK_DAYS

type DropReason = Literal["volume_cap", "hard_spacing", "safety_veto", "no_free_slot"]


@dataclass(frozen=True, slots=True)
class WeekSession:
    """One planned session of the week; `day` is 0 (Monday) to 6 (Sunday)."""

    day: int
    kind: str
    minutes: float = 0.0


@dataclass(frozen=True, slots=True)
class ReplacementDecision:
    action: Literal["moved", "dropped"]
    missed: WeekSession
    new_day: int | None
    reason: DropReason | None
    # The week after the decision: other sessions untouched, the missed one moved or gone.
    sessions: tuple[WeekSession, ...]


def _is_hard(kind: str) -> bool:
    return kind in HARD_KINDS


def _rejection(
    day: int,
    missed: WeekSession,
    occupied: dict[int, WeekSession],
    vetoed_days: Collection[int],
) -> DropReason | None:
    """Why `day` cannot take the missed session, or None when it can."""
    if day in occupied:
        return "no_free_slot"
    if day in vetoed_days:
        return "safety_veto"
    if _is_hard(missed.kind) and any(
        (n := occupied.get(day + step)) is not None and _is_hard(n.kind) for step in (-1, 1)
    ):
        return "hard_spacing"
    return None


def replace_missed(
    sessions: Collection[WeekSession],
    missed_day: int,
    available_days: Collection[int],
    vetoed_days: Collection[int],
    volume_cap_minutes: float,
) -> ReplacementDecision:
    """Move the run missed on `missed_day` to a later day of the week, or drop it."""
    week = tuple(sorted(sessions, key=lambda s: (s.day, s.kind)))
    if len({s.day for s in week}) != len(week) or any(not 0 <= s.day < WEEK_DAYS for s in week):
        raise ValueError("sessions need one distinct day each, 0 to 6")
    missed = next((s for s in week if s.day == missed_day), None)
    if missed is None or missed.kind not in RUN_DAY_KINDS:
        raise ValueError("the missed session must be a run of the week")

    others = tuple(s for s in week if s is not missed)
    occupied = {s.day: s for s in others}
    run_minutes = sum(s.minutes for s in others if s.kind in RUN_DAY_KINDS)

    reason: DropReason = "no_free_slot"
    if run_minutes + missed.minutes > volume_cap_minutes:
        reason = "volume_cap"
    else:
        rejections: list[DropReason] = []
        for day in range(missed_day + 1, WEEK_DAYS):
            if day not in available_days:
                continue
            rejection = _rejection(day, missed, occupied, vetoed_days)
            if rejection is None:
                moved = WeekSession(day, missed.kind, missed.minutes)
                kept = tuple(sorted((*others, moved), key=lambda s: (s.day, s.kind)))
                return ReplacementDecision("moved", missed, day, None, kept)
            rejections.append(rejection)
        # The most specific cause among the days the athlete could have trained.
        for cause in ("hard_spacing", "safety_veto"):
            if cause in rejections:
                reason = cause  # type: ignore[assignment]
                break
    return ReplacementDecision("dropped", missed, None, reason, others)
