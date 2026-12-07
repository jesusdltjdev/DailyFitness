"""Exercise catalog and gym logging. Demo profiles are read-only."""

from datetime import UTC, datetime, timedelta

from fastapi import APIRouter, HTTPException

from app.api.users import AppSettings, Pool, UserId
from app.db.session import rls_transaction
from app.db.strength import fetch_is_demo, fetch_sessions, save_session
from app.schemas.strength import (
    ExerciseCatalog,
    ExerciseInfo,
    StrengthSessionList,
    StrengthSessionRequest,
)
from app.services.exercise_catalog import CATALOG

router = APIRouter(prefix="/api/v1", tags=["strength"])

CLOCK_SKEW = timedelta(minutes=10)


@router.get("/exercises", operation_id="listExercises")
def list_exercises() -> ExerciseCatalog:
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
        save_session(conn, user_id, body)
