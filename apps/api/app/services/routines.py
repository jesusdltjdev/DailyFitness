"""Routine names, level-based suggestions and the rest-veto warning (RF-16)."""

from dataclasses import replace
from datetime import date, datetime, timedelta

from app.agent.contracts import DraftExercise
from app.agent.graph import evaluate_safety_guardrails
from app.agent.session_plans import (
    P0_FLAGS,
    REFERRAL_NOTICE,
    STRENGTH_TEMPLATES,
    StrengthTier,
    strength_tier,
)
from app.db.history import AthleteHistory
from app.domain.models import MuscleGroup, SafetyDecision
from app.domain.routine_names import lettered_name, routine_base_name
from app.schemas.routines import ExerciseSuggestion, Routine, RoutineRequest, RoutineSuggestions
from app.services.dashboard import athlete_of, build_coach_context
from app.services.exercise_catalog import CATALOG

REST_ADVICE = (
    "Hoy tus métricas de recuperación o de carga aconsejan no entrenar fuerza. Puedes "
    "hacerlo igualmente: la sesión quedará marcada como hecha en contra del consejo."
)
# Exercises outside the level's plan templates: 8-12 reps at RPE 7 (doc 11).
ACCESSORY_REPS = (8, 12)
ACCESSORY_RPE = 7
ACCESSORY_REST_S = 90


def routine_name(routine: RoutineRequest, *, current: Routine | None, others: list[Routine]) -> str:
    if routine.fixed_name is not None:
        return routine.fixed_name
    set_groups = tuple(
        MuscleGroup(CATALOG[item.exercise_id].primary_group)
        for item in routine.exercises
        for _ in item.sets
    )
    return lettered_name(
        routine_base_name(set_groups),
        current=current.name if current else None,
        taken={other.name for other in others},
    )


def _template(exercise_id: str, tier: StrengthTier) -> DraftExercise | None:
    return next(
        (e for day in STRENGTH_TEMPLATES[tier] for e in day if e.exercise_id == exercise_id),
        None,
    )


def _suggestion(exercise_id: str, tier: StrengthTier) -> ExerciseSuggestion:
    planned = _template(exercise_id, tier)
    return ExerciseSuggestion(
        exercise_id=exercise_id,
        sets=planned.sets if planned else 2 if tier == "starter" else 3,
        reps_min=planned.reps_min if planned else ACCESSORY_REPS[0],
        reps_max=planned.reps_max if planned else ACCESSORY_REPS[1],
        target_rpe=planned.target_rpe if planned else ACCESSORY_RPE,
        rest_s=planned.rest_s if planned else ACCESSORY_REST_S,
    )


def build_suggestions(history: AthleteHistory, today: date) -> RoutineSuggestions:
    """The same level, first weeks and return mode that shape the planned gym sessions."""
    as_of = history.biometrics[-1].metric_date if history.biometrics else today
    profile = athlete_of(history, as_of).session(as_of)
    tier = strength_tier(profile)
    return RoutineSuggestions(
        strength_level=profile.strength,
        suggestions=[_suggestion(exercise_id, tier) for exercise_id in CATALOG],
    )


def _as_of_start(history: AthleteHistory, started_at: datetime) -> AthleteHistory:
    """What was known when the session started: the session itself (or its watch recording)
    must not count against it."""
    return replace(
        history,
        biometrics=[b for b in history.biometrics if b.metric_date <= started_at.date()],
        workouts=[
            w
            for w in history.workouts
            if w.started_at + timedelta(minutes=w.duration_min) <= started_at
        ],
    )


def rest_veto(history: AthleteHistory, started_at: datetime | None = None) -> SafetyDecision | None:
    """The guardrail decision when it withdraws today's training, else None. Without
    `started_at` it reads the latest data, like the dashboard and the Coach."""
    if started_at is not None:
        history = _as_of_start(history, started_at)
    if not history.biometrics:
        return None
    context = build_coach_context(history, "planned_workout")
    safety = evaluate_safety_guardrails({"context": context})["safety"]
    return safety if P0_FLAGS & set(safety.flags) else None


def warning_reason(veto: SafetyDecision) -> str:
    if veto.medical_referral_advisory:
        return f"{REST_ADVICE} {REFERRAL_NOTICE}"
    return REST_ADVICE
