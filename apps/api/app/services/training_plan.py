"""Maps stored history to the inputs of the 4-week plan (RF-14). Arithmetic lives in app/domain/."""

from datetime import date, timedelta

from app.agent.contracts import PlannedSessionKind
from app.agent.graph import evaluate_safety_guardrails
from app.agent.training_plan import HistoryDay, PlanInputs
from app.db.history import AthleteHistory, WorkoutRow
from app.domain.plan_rules import (
    DEFAULT_RUN_KCAL_PER_MIN,
    DEFAULT_STRENGTH_KCAL_PER_MIN,
    kcal_per_minute,
    keeps_logged_today,
    recorded_session_kind,
)
from app.schemas.training_goal import WEEK, TrainingGoal
from app.services.dashboard import build_coach_context


def _rate(workouts: list[WorkoutRow], discipline: str, default: float) -> float:
    rows = [w for w in workouts if w.discipline == discipline and w.estimated_kcal is not None]
    return kcal_per_minute(
        tuple(w.estimated_kcal or 0.0 for w in rows), tuple(w.duration_min for w in rows), default
    )


def _recorded_day(sessions: list[WorkoutRow]) -> HistoryDay:
    runs = [w for w in sessions if w.discipline == "running"]
    run_minutes = sum(w.duration_min for w in runs)
    kind = recorded_session_kind(
        run_minutes=run_minutes,
        has_strength=any(w.discipline == "strength" for w in sessions),
        has_interval_run=any(w.is_interval for w in runs),
    )
    kcal = sum(w.estimated_kcal or 0.0 for w in sessions)
    # double_run_strength hides the intervals, so they are carried next to the kind.
    intervals_with_gym = kind == "double_run_strength" and any(w.is_interval for w in runs)
    return HistoryDay(kind, run_minutes, kcal, intervals_with_gym)  # type: ignore[arg-type]


def _history_day(history: AthleteHistory, day: date) -> HistoryDay:
    """A past day: what was recorded, or its logged plan when nothing was recorded."""
    recorded = [w for w in history.workouts if w.workout_date == day]
    log = next((n for n in history.nutrition if n.log_date == day), None)
    if recorded or log is None:
        return _recorded_day(recorded)
    kind: PlannedSessionKind = log.planned_session_kind  # type: ignore[assignment]
    return HistoryDay(kind, log.planned_run_duration_min, log.planned_workout_kcal)


def _today(history: AthleteHistory, today: date, yesterday: HistoryDay) -> HistoryDay | None:
    """Today is fixed by a recorded session, or by its logged plan when that plan does not
    put a hard day after a hard day. Otherwise the planner decides today."""
    recorded = [w for w in history.workouts if w.workout_date == today]
    if recorded:
        return _recorded_day(recorded)
    if not any(n.log_date == today for n in history.nutrition):
        return None
    logged = _history_day(history, today)
    return logged if keeps_logged_today(logged.kind, yesterday_hard=yesterday.is_hard) else None


def _fixed_days(history: AthleteHistory, start: date, today: date) -> dict[date, HistoryDay]:
    """Days before today are history: what was recorded, or the logged plan."""
    fixed = {
        start + timedelta(days=offset): _history_day(history, start + timedelta(days=offset))
        for offset in range((today - start).days)
    }
    yesterday = today - timedelta(days=1)
    previous = fixed.get(yesterday) or _history_day(history, yesterday)
    if (planned_today := _today(history, today, previous)) is not None:
        fixed[today] = planned_today
    return fixed


def _training_days(goal: TrainingGoal | None) -> frozenset[int]:
    if goal is None:
        return frozenset(range(len(WEEK)))
    return frozenset(WEEK.index(day) for day in goal.weekdays)


def build_plan_inputs(history: AthleteHistory, goal: TrainingGoal | None = None) -> PlanInputs:
    """`history` needs at least one night of biometrics. Without a stored goal every weekday
    is a training day."""
    context = build_coach_context(history, "planned_workout")
    start = context.as_of - timedelta(days=context.as_of.weekday())
    return PlanInputs(
        context=context,
        safety=evaluate_safety_guardrails({"context": context})["safety"],
        start_date=start,
        fixed=_fixed_days(history, start, context.as_of),
        run_kcal_per_min=_rate(history.workouts, "running", DEFAULT_RUN_KCAL_PER_MIN),
        strength_kcal_per_min=_rate(history.workouts, "strength", DEFAULT_STRENGTH_KCAL_PER_MIN),
        hard_before_start=_history_day(history, start - timedelta(days=1)).is_hard,
        available_days=_training_days(goal),
    )
