"""Periodization skeleton (ADR-012): 4-week blocks counted back from the race date.

Every block is 3 build weeks plus 1 deload week (volume factors 1.0 / 1.05 / 1.1 / 0.7, as in
plan_rules; the caller passes the flatter build factors of a beginner, 1.0 / 1.0 / 1.05).
The taper (1 week for 5K and 10K, 2 for the other race goals) closes the plan and
replaces the deload of the last block; it cuts volume and keeps intensity and frequency
(knowledge/puesta-a-punto-tapering.md). The leading partial block runs into the first full block:
a run of 5 or 6 build weeks gets its own deload in the middle (3+2 or 2+2 build weeks, the first
part climbing from the base), so after the first (calibration) week no run of build weeks passes
3 and no week rises more than +10 % over the last loading week. The taper length of 5K/10K,
the minimum lead times and the +10 % volume ceiling are DailyFitness conventions, not literature
figures (ADR-012 §2.1).
Pure and deterministic: the same input always gives the same skeleton.
"""

from dataclasses import dataclass
from datetime import date, timedelta
from typing import Literal

type Goal = Literal["5k", "10k", "half", "marathon", "hyrox", "general_fitness"]
type WeekKind = Literal["build", "deload", "taper"]

WEEK_DAYS = 7
BLOCK_WEEKS = 4
BUILD_WEEKS_PER_BLOCK = BLOCK_WEEKS - 1
# A leading run of this many build weeks gets its own deload (calibration week + 4 builds).
SPLIT_LEADING_RUN_FROM = BLOCK_WEEKS + 1

type BuildFactors = tuple[float, float, float]

BUILD_FACTORS: BuildFactors = (1.0, 1.05, 1.1)
DELOAD_FACTOR = 0.7
# Volume of the taper weeks against the base, last entry = race week (progressive cut).
TAPER_FACTORS = (0.75, 0.5)
# Short lead: no week goes above +10 % of the current volume.
SHORT_LEAD_MAX_FACTOR = 1.1

TAPER_WEEKS: dict[Goal, int] = {"5k": 1, "10k": 1, "half": 2, "marathon": 2, "hyrox": 2}
MIN_LEAD_WEEKS: dict[Goal, int] = {"5k": 6, "10k": 8, "half": 10, "hyrox": 10, "marathon": 16}


@dataclass(frozen=True)
class PeriodizedWeek:
    index: int
    start: date
    kind: WeekKind
    volume_factor: float


@dataclass(frozen=True)
class Periodization:
    goal: Goal
    start: date
    race_date: date | None
    short_lead: bool
    weeks: tuple[PeriodizedWeek, ...]


def periodize(
    goal: Goal,
    start: date,
    race_date: date | None = None,
    build_factors: BuildFactors = BUILD_FACTORS,
) -> Periodization:
    """Return the week-by-week skeleton from `start` (Monday of the first plan week).

    `build_factors` are the volume factors of the 3 build weeks of a block, in order."""
    if race_date is None:
        return Periodization(goal, start, None, False, _rolling_block(start, build_factors))
    if goal not in TAPER_WEEKS:
        raise ValueError(f"goal {goal!r} does not take a race date")
    if race_date < start:
        raise ValueError("race date is before the plan start")
    total = (race_date - start).days // WEEK_DAYS + 1
    short = total < MIN_LEAD_WEEKS[goal]
    kinds, climbing = _split_leading_run(_kinds_counted_back(total, min(TAPER_WEEKS[goal], total)))
    weeks = _weeks(start, kinds, short, build_factors, climbing)
    return Periodization(goal, start, race_date, short, weeks)


def _rolling_block(start: date, build_factors: BuildFactors) -> tuple[PeriodizedWeek, ...]:
    kinds: list[WeekKind] = ["build"] * BUILD_WEEKS_PER_BLOCK + ["deload"]
    return _weeks(start, kinds[:BLOCK_WEEKS], False, build_factors)


def _kinds_counted_back(total: int, taper: int) -> list[WeekKind]:
    """Kind of each week: the last block ends in the taper, earlier ones in a deload.

    A deload needs a full run of build weeks before it, so a short leading remainder stays build.
    """
    kinds: list[WeekKind] = []
    for back in range(total):  # back = 0 is the race week
        is_block_end = back % BLOCK_WEEKS == 0
        has_builds_before = total - 1 - back >= BUILD_WEEKS_PER_BLOCK
        if back < taper:
            kinds.append("taper")
        elif is_block_end and has_builds_before:
            kinds.append("deload")
        else:
            kinds.append("build")
    return kinds[::-1]


def _split_leading_run(kinds: list[WeekKind]) -> tuple[list[WeekKind], int]:
    """A leading run of 5-6 build weeks gets a deload in its middle. Returns the kinds and the
    number of leading build weeks that climb from the base (0 when nothing was split)."""
    run = next((i for i, kind in enumerate(kinds) if kind != "build"), len(kinds))
    if run < SPLIT_LEADING_RUN_FROM:
        return kinds, 0
    middle = run // 2
    return [*kinds[:middle], "deload", *kinds[middle + 1 :]], middle


def _weeks(
    start: date,
    kinds: list[WeekKind],
    short_lead: bool,
    build_factors: BuildFactors,
    climbing: int = 0,
) -> tuple[PeriodizedWeek, ...]:
    """Build the weeks; a build week's factor depends on how many build weeks follow it, except
    the first `climbing` weeks, which climb from the base (the first, second, third factor)."""
    total = len(kinds)
    factors = [0.0] * total
    builds_ahead = 0
    for index in range(total - 1, -1, -1):
        kind = kinds[index]
        builds_ahead = builds_ahead + 1 if kind == "build" else 0
        factors[index] = _factor(kind, builds_ahead, total - 1 - index, short_lead, build_factors)
    for index in range(climbing):
        builds_ahead = BUILD_WEEKS_PER_BLOCK - index
        weeks_to_race = total - 1 - index
        factors[index] = _factor("build", builds_ahead, weeks_to_race, short_lead, build_factors)
    return tuple(
        PeriodizedWeek(index, start + timedelta(weeks=index), kind, factors[index])
        for index, kind in enumerate(kinds)
    )


def _factor(
    kind: WeekKind,
    builds_ahead: int,
    weeks_to_race: int,
    short_lead: bool,
    build_factors: BuildFactors,
) -> float:
    if kind == "deload":
        return DELOAD_FACTOR
    if kind == "taper":
        return TAPER_FACTORS[len(TAPER_FACTORS) - 1 - weeks_to_race]
    factor = build_factors[max(0, len(build_factors) - builds_ahead)]
    return min(factor, SHORT_LEAD_MAX_FACTOR) if short_lead else factor
