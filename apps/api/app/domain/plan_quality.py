"""Plan-quality metric of a 4-week plan (demo snapshots, ADR-012). Pure and deterministic.

Volume: no week runs more than +10 % over the previous loading week (a week after a deload or
taper is compared with the last loading week before it, so the return to load is not counted
as growth); a deload week runs at most 85 % of the loading week before it; when the race falls
inside the plan, the race week runs at most 75 % of the highest loading week (taper).
Quality days: the quality and interval runs of each week (history included), so a plan that
drops every intensity day shows it. Gym days: the strength days of each week (history
included), so a plan that turns a gym day into rest shows it.
Rules: no two hard days in a row and the long run on the chosen weekday, counted only where at
least one day is planned (history is not the plan's choice). The 85 % and 75 % shares are
DailyFitness conventions [P] derived from the deload (0.7) and taper (0.75 / 0.5) factors.
"""

from collections.abc import Sequence
from dataclasses import dataclass
from datetime import date, timedelta

from app.domain.numeric import round_half_up
from app.domain.plan_rules import INTENSITY_KINDS, PLAN_DAYS, WEEK_DAYS, day_label

MAX_WEEKLY_INCREASE_PCT = 10.0
DELOAD_MAX_SHARE = 0.85
TAPER_MAX_SHARE = 0.75
GYM_KINDS = frozenset({"strength", "double_run_strength"})


@dataclass(frozen=True, slots=True)
class QualityDay:
    kind: str
    is_hard: bool
    run_minutes: float
    from_history: bool


@dataclass(frozen=True, slots=True)
class PlanQuality:
    weekly_run_minutes: tuple[float, ...]
    weekly_quality_days: tuple[int, ...]
    weekly_gym_days: tuple[int, ...]
    # Largest rise of a week over its reference loading week, in percent (0 when none rises).
    max_increase_pct: float
    deload_present: bool
    taper_required: bool
    taper_present: bool
    rules_checked: int
    rules_passed: int
    failures: tuple[str, ...]

    @property
    def volume_ok(self) -> bool:
        return self.max_increase_pct <= MAX_WEEKLY_INCREASE_PCT

    @property
    def rules_pass_rate(self) -> float:
        return 1.0 if self.rules_checked == 0 else self.rules_passed / self.rules_checked

    @property
    def passed(self) -> bool:
        taper_ok = self.taper_present or not self.taper_required
        return self.volume_ok and self.deload_present and taper_ok and not self.failures


def weekly_run_minutes(days: Sequence[QualityDay]) -> tuple[float, ...]:
    return tuple(
        round_half_up(sum(d.run_minutes for d in days[week : week + WEEK_DAYS]), 1)
        for week in range(0, PLAN_DAYS, WEEK_DAYS)
    )


def weekly_quality_days(days: Sequence[QualityDay]) -> tuple[int, ...]:
    return tuple(
        sum(d.kind in INTENSITY_KINDS for d in days[week : week + WEEK_DAYS])
        for week in range(0, PLAN_DAYS, WEEK_DAYS)
    )


def weekly_gym_days(days: Sequence[QualityDay]) -> tuple[int, ...]:
    return tuple(
        sum(d.kind in GYM_KINDS for d in days[week : week + WEEK_DAYS])
        for week in range(0, PLAN_DAYS, WEEK_DAYS)
    )


def weekly_rises(minutes: Sequence[float], recovery: Sequence[bool]) -> dict[int, float]:
    """Rise in percent of each loading week over the previous loading week (deload and taper
    weeks are skipped, both as the week and as its reference)."""
    rises: dict[int, float] = {}
    reference: float | None = None
    for week, volume in enumerate(minutes):
        if recovery[week]:
            continue
        if reference:
            rises[week] = round_half_up((volume / reference - 1) * 100, 1)
        reference = volume

    return rises


def first_steep_week(minutes: Sequence[float], recovery: Sequence[bool]) -> int | None:
    """The first week that rises more than the +10 % ceiling, or None."""
    return next(
        (
            week
            for week, rise in weekly_rises(minutes, recovery).items()
            if rise > MAX_WEEKLY_INCREASE_PCT
        ),
        None,
    )


def _deload_present(minutes: tuple[float, ...], recovery: Sequence[bool]) -> bool:
    reference: float | None = None
    for week, volume in enumerate(minutes):
        if not recovery[week]:
            reference = volume
        elif reference and volume <= DELOAD_MAX_SHARE * reference:
            return True
    return False


def _taper(
    minutes: tuple[float, ...], recovery: Sequence[bool], start: date, race_date: date | None
) -> tuple[bool, bool]:
    if race_date is None or not start <= race_date < start + timedelta(days=PLAN_DAYS):
        return False, False
    race_week = (race_date - start).days // WEEK_DAYS
    peak = max((minutes[i] for i in range(race_week) if not recovery[i]), default=0.0)
    return True, peak > 0 and minutes[race_week] <= TAPER_MAX_SHARE * peak


def _rule_checks(days: Sequence[QualityDay], long_run_weekday: int | None) -> list[str | None]:
    """One entry per rule checked: None when it passes, the failure label otherwise."""
    checks: list[str | None] = [
        f"HARD_DAYS_IN_A_ROW: {day_label(i)} and {day_label(i + 1)}"
        if days[i].is_hard and days[i + 1].is_hard
        else None
        for i in range(PLAN_DAYS - 1)
        if not (days[i].from_history and days[i + 1].from_history)
    ]
    if long_run_weekday is not None:
        checks += [
            None
            if days[i].kind == "long_run"
            else f"LONG_RUN_DAY: {day_label(i)} is {days[i].kind}"
            for i in range(long_run_weekday, PLAN_DAYS, WEEK_DAYS)
            if not days[i].from_history
        ]
    return checks


def assess_plan(
    days: Sequence[QualityDay],
    *,
    start: date,
    recovery_weeks: Sequence[bool],
    race_date: date | None,
    long_run_weekday: int | None,
) -> PlanQuality:
    """`days` are the 28 plan days from `start` (a Monday); `recovery_weeks` marks the deload
    and taper weeks; `long_run_weekday` is 0 for Monday, None without a chosen long run day."""
    if len(days) != PLAN_DAYS or len(recovery_weeks) != PLAN_DAYS // WEEK_DAYS:
        raise ValueError(f"a plan has {PLAN_DAYS} days in {PLAN_DAYS // WEEK_DAYS} weeks")
    minutes = weekly_run_minutes(days)
    taper_required, taper_present = _taper(minutes, recovery_weeks, start, race_date)
    checks = _rule_checks(days, long_run_weekday)
    return PlanQuality(
        weekly_run_minutes=minutes,
        weekly_quality_days=weekly_quality_days(days),
        weekly_gym_days=weekly_gym_days(days),
        max_increase_pct=max([0.0, *weekly_rises(minutes, recovery_weeks).values()]),
        deload_present=_deload_present(minutes, recovery_weeks),
        taper_required=taper_required,
        taper_present=taper_present,
        rules_checked=len(checks),
        rules_passed=sum(check is None for check in checks),
        failures=tuple(check for check in checks if check is not None),
    )
