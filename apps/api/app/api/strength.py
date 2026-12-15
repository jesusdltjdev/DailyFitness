"""Exercise catalog and gym logging. Demo profiles are read-only."""

from dataclasses import asdict
from datetime import UTC, datetime, timedelta
from uuid import UUID

from fastapi import APIRouter, HTTPException

from app.api.users import AppSettings, Pool, UserId
from app.db.history import fetch_history
from app.db.session import rls_transaction
from app.db.strength import (
    fetch_is_demo,
    fetch_sessions,
    fetch_set_history,
    has_strength_session,
    rate_session,
    save_session,
)
from app.domain.models import MuscleGroup, StrengthSetInput
from app.domain.strength_records import (
    DatedSet,
    compute_exercise_history,
    compute_session_summary,
)
from app.schemas.strength import (
    ExerciseCatalog,
    ExerciseHistoryItem,
    ExerciseHistoryList,
    ExerciseInfo,
    LoggedSet,
    PersonalRecordItem,
    RateSessionRequest,
    SessionSummaryRequest,
    SessionSummaryResult,
    StoredSet,
    StrengthSessionList,
    StrengthSessionRequest,
)
from app.services.exercise_catalog import CATALOG
from app.services.routines import rest_veto

router = APIRouter(prefix="/api/v1", tags=["strength"])

CLOCK_SKEW = timedelta(minutes=10)


@router.get("/exercises", operation_id="listExercises")
def list_exercises() -> ExerciseCatalog:
    """List the closed catalogue of strength exercises."""
    return ExerciseCatalog(
        exercises=[
            ExerciseInfo(
                exercise_id=e.exercise_id,
                name=e.name,
                primary_group=e.primary_group,
                secondary_groups=list(e.secondary_groups),
                load_convention=e.load_convention,
            )
            for e in CATALOG.values()
        ]
    )


@router.get(
    "/users/{user_id}/strength-sessions",
    operation_id="listStrengthSessions",
    responses={404: {"description": "Unknown or hidden profile"}},
)
def list_sessions(user_id: UserId, pool: Pool, settings: AppSettings) -> StrengthSessionList:
    """List the athlete's logged strength sessions, newest first."""
    with rls_transaction(
        pool, user_id=user_id, enable_personal_profile=settings.personal_profile_enabled
    ) as conn:
        if fetch_is_demo(conn, user_id) is None:
            raise HTTPException(404, "PROFILE_NOT_FOUND")
        sessions = fetch_sessions(conn, user_id)
    return StrengthSessionList(sessions=sessions)


@router.post(
    "/users/{user_id}/strength-sessions",
    operation_id="logStrengthSession",
    status_code=204,
    responses={
        403: {"description": "Demo profiles are read-only"},
        404: {"description": "Unknown or hidden profile"},
    },
)
def log_session(
    user_id: UserId, body: StrengthSessionRequest, pool: Pool, settings: AppSettings
) -> None:
    """Log a strength session with its sets. Returns no content on success."""
    if body.started_at > datetime.now(UTC) + CLOCK_SKEW:
        raise HTTPException(422, "SESSION_IN_THE_FUTURE")
    with rls_transaction(
        pool, user_id=user_id, enable_personal_profile=settings.personal_profile_enabled
    ) as conn:
        is_demo = fetch_is_demo(conn, user_id)
        if is_demo is None:
            raise HTTPException(404, "PROFILE_NOT_FOUND")
        if is_demo:
            raise HTTPException(403, "DEMO_READ_ONLY")
        history = fetch_history(conn, user_id) if body.from_routine else None
        against_advice = history is not None and rest_veto(history, body.started_at) is not None
        save_session(conn, user_id, body, against_advice=against_advice)


@router.put(
    "/users/{user_id}/strength-sessions/{workout_id}/rpe",
    operation_id="rateStrengthSession",
    status_code=204,
    responses={
        403: {"description": "Demo profiles are read-only"},
        404: {"description": "Unknown or hidden profile or session"},
        409: {"description": "The session already has a rating not given here"},
    },
)
def rate(
    user_id: UserId,
    workout_id: UUID,
    body: RateSessionRequest,
    pool: Pool,
    settings: AppSettings,
) -> None:
    """Effort of a watch gym session that arrived without one; it then counts as load."""
    with rls_transaction(
        pool, user_id=user_id, enable_personal_profile=settings.personal_profile_enabled
    ) as conn:
        is_demo = fetch_is_demo(conn, user_id)
        if is_demo is None:
            raise HTTPException(404, "PROFILE_NOT_FOUND")
        if is_demo:
            raise HTTPException(403, "DEMO_READ_ONLY")
        if not rate_session(conn, user_id, workout_id, body.srpe):
            if has_strength_session(conn, user_id, workout_id):
                raise HTTPException(409, "SESSION_ALREADY_RATED")
            raise HTTPException(404, "SESSION_NOT_FOUND")


def _stored(item: StrengthSetInput) -> StoredSet:
    return StoredSet(
        exercise_id=item.exercise_id,
        weight_kg=item.weight_kg,
        reps=item.reps,
        is_warmup=item.is_warmup,
    )


def _domain_set(logged: LoggedSet) -> StrengthSetInput:
    exercise = CATALOG[logged.exercise_id]
    return StrengthSetInput(
        exercise_id=logged.exercise_id,
        primary_group=MuscleGroup(exercise.primary_group),
        secondary_groups=tuple(map(MuscleGroup, exercise.secondary_groups)),
        weight_kg=logged.weight_kg,
        reps=logged.reps,
        load_convention=exercise.load_convention,
        is_bilateral_pair=exercise.is_bilateral_pair,
        is_warmup=logged.is_warmup,
    )


def _history(user_id: str, pool: Pool, settings: AppSettings) -> list[DatedSet]:
    with rls_transaction(
        pool, user_id=user_id, enable_personal_profile=settings.personal_profile_enabled
    ) as conn:
        if fetch_is_demo(conn, user_id) is None:
            raise HTTPException(404, "PROFILE_NOT_FOUND")
        return fetch_set_history(conn, user_id)


@router.get(
    "/users/{user_id}/exercise-history",
    operation_id="listExerciseHistory",
    responses={404: {"description": "Unknown or hidden profile"}},
)
def exercise_history(user_id: UserId, pool: Pool, settings: AppSettings) -> ExerciseHistoryList:
    """Return the history of one exercise for the athlete: sets, volume and records."""
    return ExerciseHistoryList(
        exercises=[
            ExerciseHistoryItem(
                exercise_id=h.exercise_id,
                last_date=h.last_date,
                last_sets=[_stored(s) for s in h.last_sets],
                best_weight_kg=h.best_weight_kg,
                best_e1rm_kg=h.best_e1rm_kg,
            )
            for h in compute_exercise_history(_history(user_id, pool, settings))
        ]
    )


@router.post(
    "/users/{user_id}/strength-summary",
    operation_id="summarizeStrengthSession",
    responses={404: {"description": "Unknown or hidden profile"}},
)
def session_summary(
    user_id: UserId, body: SessionSummaryRequest, pool: Pool, settings: AppSettings
) -> SessionSummaryResult:
    """Stateless: compares a session not yet saved with the stored ones (Demo included)."""
    summary = compute_session_summary(
        history=_history(user_id, pool, settings), current=[_domain_set(s) for s in body.sets]
    )
    return SessionSummaryResult(
        effective_sets=summary.effective_sets,
        tonnage_kg=summary.tonnage_kg,
        fractional_sets={group.value: n for group, n in summary.fractional_sets.items()},
        records=[PersonalRecordItem(**asdict(r)) for r in summary.records],
    )
