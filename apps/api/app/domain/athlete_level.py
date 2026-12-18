"""Athlete level per discipline: automatic changes, return mode and the session profile.

Owner decisions of 2026-12-08 (docs/core/11-ATHLETE_LEVELS_RESEARCH.md). Levels change only
by training consistency, never by pace, heart rate or loads. A change in either direction is
blocked for 12 weeks after any change, and missing data never lowers a level. All counts and
thresholds are DailyFitness proposals [P] anchored in the sources of doc 11, not validated.
"""

from dataclasses import dataclass
from datetime import date, timedelta
from math import floor
from typing import Literal

from app.domain.models import AthleteLevel, LevelDiscipline, LevelOrigin

LEVELS: tuple[AthleteLevel, ...] = ("beginner", "intermediate", "experienced")
WEEK_DAYS = 7
# Consistency: weeks (7-day blocks ending on the reference day) with 2+ sessions.
WINDOW_WEEKS = 26
SUSTAINED_WEEKS = 156
ACTIVE_WEEK_SESSIONS = 2
MIN_ACTIVE_WEEKS = 20
# Running also needs recent runs of 30+ minutes (the goal of Couch to 5K, doc 11 [13]).
RECENT_DAYS = 28
LONG_RUN_MIN = 30.0
MIN_LONG_RUNS = 4
# Going down needs proof of inactivity: biometrics on at least 75 % of the window.
MIN_BIOMETRIC_SHARE = 0.75
LOCK_DAYS = 12 * WEEK_DAYS
# A break of 4+ weeks starts 2 weeks of short, easy sessions; the level stays.
BREAK_DAYS = 28
RETURN_DAYS = 14
RETURN_VOLUME_FACTOR = 0.7
# A beginner lifts 2 sets per exercise until 4 weeks with strength sessions.
STARTER_WEEKS = 4
# Light quality dose of a beginner runner, by weeks with 2+ runs (0-6, 7-13, 14+).
QUALITY_DOSE_FROM_WEEKS = (0, 7, 14)
# No run longer than 110 % of the longest run of the 30 days before it (doc 11 section 2.2).
RUN_CAP_DAYS = 30
RUN_CAP_RATIO = 1.1
# Recorded runs shorter than this are no evidence for the cap (an accidental start or a
# warm-up file), and the cap never drops below it (DailyFitness convention [P], audit O-4).
MIN_CAP_RUN_MIN = 10.0

type ChangeReason = Literal["consistency", "sustained_consistency", "inactivity"]


@dataclass(frozen=True, slots=True)
class TrainingRecord:
    """One recorded session: what the level rules read (no pace, heart rate or load)."""

    day: date
    discipline: str
    duration_min: float


@dataclass(frozen=True, slots=True)
class LevelState:
    level: AthleteLevel
    origin: LevelOrigin | None = None
    changed_on: date | None = None


@dataclass(frozen=True, slots=True)
class LevelChange:
    discipline: LevelDiscipline
    from_level: AthleteLevel
    to_level: AthleteLevel
    reason: ChangeReason


def _days(records: list[TrainingRecord], discipline: str, as_of: date) -> set[date]:
    return {r.day for r in records if r.discipline == discipline and r.day <= as_of}


def active_weeks(days: set[date], as_of: date, weeks: int) -> list[bool]:
    """Newest first: week k holds the 7 days ending k weeks before `as_of`. Days with a
    session count, so a run split in two files is still one."""
    counts = [0] * weeks
    for day in days:
        week = (as_of - day).days // WEEK_DAYS
        if 0 <= week < weeks:
            counts[week] += 1
    return [count >= ACTIVE_WEEK_SESSIONS for count in counts]


def _consistent(weeks: list[bool]) -> bool:
    return sum(weeks) >= MIN_ACTIVE_WEEKS


def _long_runs(records: list[TrainingRecord], as_of: date) -> int:
    since = as_of - timedelta(days=RECENT_DAYS - 1)
    return sum(
        1
        for r in records
        if r.discipline == "running" and since <= r.day <= as_of and r.duration_min >= LONG_RUN_MIN
    )


def _promotion(
    discipline: LevelDiscipline,
    level: AthleteLevel,
    records: list[TrainingRecord],
    as_of: date,
) -> ChangeReason | None:
    if discipline == "running" and _long_runs(records, as_of) < MIN_LONG_RUNS:
        return None
    days = _days(records, discipline, as_of)
    if level == "beginner":
        return "consistency" if _consistent(active_weeks(days, as_of, WINDOW_WEEKS)) else None
    if level == "intermediate":
        weeks = active_weeks(days, as_of, SUSTAINED_WEEKS)
        blocks = [weeks[i : i + WINDOW_WEEKS] for i in range(0, SUSTAINED_WEEKS, WINDOW_WEEKS)]
        return "sustained_consistency" if all(_consistent(b) for b in blocks) else None
    return None


def _inactive(
    discipline: LevelDiscipline, records: list[TrainingRecord], biometric_days: int, as_of: date
) -> bool:
    window = WINDOW_WEEKS * WEEK_DAYS
    since = as_of - timedelta(days=window - 1)
    trained = any(day >= since for day in _days(records, discipline, as_of))
    return not trained and biometric_days >= MIN_BIOMETRIC_SHARE * window


def is_locked(state: LevelState, as_of: date) -> bool:
    return state.changed_on is not None and (as_of - state.changed_on).days < LOCK_DAYS


def evaluate_level(
    discipline: LevelDiscipline,
    state: LevelState,
    records: list[TrainingRecord],
    biometric_days: int,
    as_of: date,
) -> LevelChange | None:
    """The automatic change for one discipline on `as_of`, or None.

    `records` must cover the last 156 weeks and `biometric_days` counts the days with
    biometrics in the last 26 weeks, both ending on `as_of`.
    """
    if is_locked(state, as_of):
        return None
    index = LEVELS.index(state.level)
    if index > 0 and _inactive(discipline, records, biometric_days, as_of):
        return LevelChange(discipline, state.level, LEVELS[index - 1], "inactivity")
    reason = _promotion(discipline, state.level, records, as_of)
    if reason is None:
        return None
    return LevelChange(discipline, state.level, LEVELS[index + 1], reason)


def return_until(discipline: str, records: list[TrainingRecord], as_of: date) -> date | None:
    """Last day of return mode after a break of 4+ weeks, or None.

    An ongoing break makes the next 2 weeks easy; after a resumed break, the 2 weeks start
    on the first session back. No session at all is no evidence of a break.
    """
    days = sorted(_days(records, discipline, as_of))
    if not days:
        return None
    if (as_of - days[-1]).days >= BREAK_DAYS:
        return as_of + timedelta(days=RETURN_DAYS - 1)
    for previous, current in zip(reversed(days[:-1]), reversed(days[1:]), strict=True):
        if (as_of - current).days >= RETURN_DAYS:
            return None
        if (current - previous).days > BREAK_DAYS:
            return current + timedelta(days=RETURN_DAYS - 1)
    return None


type DatedMinutes = tuple[tuple[date, float], ...]


def max_run_minutes(recorded: DatedMinutes, planned: DatedMinutes, day: date) -> float | None:
    """110 % of the longest run in the 30 days before `day`, in whole minutes and never under
    10; None without a recorded run of 10+ minutes in that window. Planned runs of the same
    plan count once there is one."""
    since = day - timedelta(days=RUN_CAP_DAYS)
    recorded_in = [m for d, m in recorded if since <= d < day and m >= MIN_CAP_RUN_MIN]
    if not recorded_in:
        return None
    longest = max(recorded_in + [m for d, m in planned if since <= d < day])
    return max(MIN_CAP_RUN_MIN, float(floor(round(longest * RUN_CAP_RATIO, 6))))


@dataclass(frozen=True, slots=True)
class SessionProfile:
    """How one session is shaped for the athlete's levels on its day."""

    running: AthleteLevel = "experienced"
    strength: AthleteLevel = "experienced"
    running_return: bool = False
    strength_return: bool = False
    # 0-2: the light quality session of a beginner runner.
    quality_dose: int = 0
    # Beginner runner without a recorded run of 30+ minutes: alternate running and walking.
    walk_run: bool = False
    # 2 sets per exercise (beginner's first weeks, or return mode).
    strength_starter: bool = False
    max_run_min: float | None = None


@dataclass(frozen=True, slots=True)
class AthleteProfile:
    """Levels and history facts that shape every session of the athlete from `as_of`."""

    running: AthleteLevel = "experienced"
    strength: AthleteLevel = "experienced"
    running_return_until: date | None = None
    strength_return_until: date | None = None
    quality_dose: int = 0
    walk_run: bool = False
    strength_starter: bool = False
    # Recorded runs (date, minutes) of the 30 days before `as_of` and after it.
    recent_runs: DatedMinutes = ()

    def running_return_on(self, day: date) -> bool:
        return self.running_return_until is not None and day <= self.running_return_until

    def strength_return_on(self, day: date) -> bool:
        return self.strength_return_until is not None and day <= self.strength_return_until

    def max_run_min(self, day: date, planned: DatedMinutes = ()) -> float | None:
        return max_run_minutes(self.recent_runs, planned, day)

    def session(self, day: date, max_run_min: float | None = None) -> SessionProfile:
        strength_return = self.strength_return_on(day)
        return SessionProfile(
            running=self.running,
            strength=self.strength,
            running_return=self.running_return_on(day),
            strength_return=strength_return,
            quality_dose=self.quality_dose,
            walk_run=self.walk_run,
            strength_starter=self.strength_starter or strength_return,
            max_run_min=max_run_min,
        )


def athlete_profile(
    running: AthleteLevel,
    strength: AthleteLevel,
    records: list[TrainingRecord],
    as_of: date,
) -> AthleteProfile:
    """`records` cover the last 156 weeks up to `as_of`."""
    run_days = _days(records, "running", as_of)
    strength_days = _days(records, "strength", as_of)
    run_weeks = sum(active_weeks(run_days, as_of, WINDOW_WEEKS))
    strength_weeks = sum(
        1 for week in range(WINDOW_WEEKS) if _has_day_in_week(strength_days, as_of, week)
    )
    since = as_of - timedelta(days=RUN_CAP_DAYS)
    return AthleteProfile(
        running=running,
        strength=strength,
        running_return_until=return_until("running", records, as_of),
        strength_return_until=return_until("strength", records, as_of),
        quality_dose=sum(run_weeks >= weeks for weeks in QUALITY_DOSE_FROM_WEEKS[1:]),
        walk_run=running == "beginner"
        and not any(
            r.discipline == "running" and r.day <= as_of and r.duration_min >= LONG_RUN_MIN
            for r in records
        ),
        strength_starter=strength == "beginner" and strength_weeks < STARTER_WEEKS,
        recent_runs=tuple(
            (r.day, r.duration_min)
            for r in records
            if r.discipline == "running" and since <= r.day <= as_of
        ),
    )


def _has_day_in_week(days: set[date], as_of: date, week: int) -> bool:
    return any((as_of - day).days // WEEK_DAYS == week for day in days)
