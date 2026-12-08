"""Per-session figures and the Monday-Sunday summary of the history screen."""

from dataclasses import dataclass
from datetime import date, timedelta
from statistics import fmean

from app.domain.numeric import require_non_negative, require_positive, round_half_up


@dataclass(frozen=True, slots=True)
class SessionRecord:
    date: date
    discipline: str
    duration_min: float
    # None while the session is unrated: it counts as a session but adds no load.
    srpe: int | None
    distance_m: float | None = None


@dataclass(frozen=True, slots=True)
class WeekNight:
    date: date
    sleep_hours: float | None
    sleep_efficiency_pct: float | None


@dataclass(frozen=True, slots=True)
class WeekSummary:
    start: date
    end: date
    sessions: int
    running_sessions: int
    strength_sessions: int
    other_sessions: int
    # None when no session of the week recorded a running distance.
    running_distance_m: float | None
    training_load_au: float
    active_dates: tuple[date, ...]
    sleep_avg_hours: float | None
    sleep_efficiency_avg_pct: float | None


def session_load_au(*, duration_min: float, srpe: int) -> float:
    """Foster session load."""
    require_positive(duration_min=duration_min, srpe=srpe)
    return round_half_up(duration_min * srpe, 1)


def pace_s_per_km(*, duration_min: float, distance_m: float) -> float:
    require_positive(duration_min=duration_min, distance_m=distance_m)
    return round_half_up(duration_min * 60_000 / distance_m, 1)


def sessions_in_month(*, dates: tuple[date, ...], as_of: date) -> int:
    return sum(as_of.replace(day=1) <= d <= as_of for d in dates)


def _mean(values: list[float], digits: int) -> float | None:
    return round_half_up(fmean(values), digits) if values else None


def compute_week_summary(
    *, sessions: tuple[SessionRecord, ...], nights: tuple[WeekNight, ...], as_of: date
) -> WeekSummary:
    start = as_of - timedelta(days=as_of.weekday())
    end = start + timedelta(days=6)
    week = [s for s in sessions if start <= s.date <= end]
    for item in week:
        require_non_negative(distance_m=item.distance_m or 0.0)
    count = {kind: sum(s.discipline == kind for s in week) for kind in ("running", "strength")}
    distances = [s.distance_m for s in week if s.discipline == "running" and s.distance_m]
    slept = [n for n in nights if start <= n.date <= end]
    return WeekSummary(
        start=start,
        end=end,
        sessions=len(week),
        running_sessions=count["running"],
        strength_sessions=count["strength"],
        other_sessions=len(week) - sum(count.values()),
        running_distance_m=round_half_up(sum(distances), 1) if distances else None,
        training_load_au=round_half_up(
            sum(
                session_load_au(duration_min=s.duration_min, srpe=s.srpe)
                for s in week
                if s.srpe is not None
            ),
            1,
        ),
        active_dates=tuple(sorted({s.date for s in week})),
        sleep_avg_hours=_mean([n.sleep_hours for n in slept if n.sleep_hours is not None], 2),
        sleep_efficiency_avg_pct=_mean(
            [n.sleep_efficiency_pct for n in slept if n.sleep_efficiency_pct is not None], 1
        ),
    )
