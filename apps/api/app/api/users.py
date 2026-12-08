"""Profile and dashboard endpoints (CU-01). Only the athlete levels can be written."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Path, Request
from psycopg_pool import ConnectionPool

from app.config import Settings
from app.db.biometrics import fetch_nights, fetch_session_dates
from app.db.history import fetch_history, fetch_users
from app.db.levels import LevelsRow, fetch_levels, save_manual_level, undo_automatic_change
from app.db.session import rls_transaction
from app.domain.models import LevelDiscipline
from app.schemas.biometrics import BiometricsOverview
from app.schemas.dashboard import Dashboard, ProfileList, ProfileSummary
from app.schemas.levels import AthleteLevels, SetLevelRequest
from app.schemas.profile import ProfileDetail
from app.services.athlete_levels import build_levels
from app.services.biometrics import build_biometrics, trend_start
from app.services.dashboard import build_dashboard
from app.services.profile import build_profile

router = APIRouter(prefix="/api/v1/users", tags=["users"])


def get_pool(request: Request) -> ConnectionPool:
    pool: ConnectionPool | None = request.app.state.pool
    if pool is None:
        raise HTTPException(503, "DATABASE_UNAVAILABLE")
    return pool


def get_app_settings(request: Request) -> Settings:
    return request.app.state.settings


Pool = Annotated[ConnectionPool, Depends(get_pool)]
AppSettings = Annotated[Settings, Depends(get_app_settings)]
UserId = Annotated[str, Path(pattern=r"^[a-z0-9-]{3,48}$")]


@router.get("", operation_id="listProfiles")
def list_profiles(pool: Pool, settings: AppSettings) -> ProfileList:
    with rls_transaction(pool, enable_personal_profile=settings.personal_profile_enabled) as conn:
        users = fetch_users(conn)
    return ProfileList(
        profiles=[
            ProfileSummary(user_id=u.user_id, display_label=u.display_label, is_demo=u.is_demo)
            for u in users
        ]
    )


@router.get(
    "/{user_id}/dashboard",
    operation_id="getDashboard",
    responses={404: {"description": "Unknown or hidden profile, or no data yet"}},
)
def get_dashboard(user_id: UserId, pool: Pool, settings: AppSettings) -> Dashboard:
    with rls_transaction(
        pool, user_id=user_id, enable_personal_profile=settings.personal_profile_enabled
    ) as conn:
        history = fetch_history(conn, user_id)
    if history is None:
        raise HTTPException(404, "PROFILE_NOT_FOUND")
    if not history.biometrics:
        raise HTTPException(404, "PROFILE_HAS_NO_DATA")
    return build_dashboard(history)


@router.get(
    "/{user_id}/biometrics",
    operation_id="getBiometrics",
    responses={404: {"description": "Unknown or hidden profile, or no data yet"}},
)
def get_biometrics(user_id: UserId, pool: Pool, settings: AppSettings) -> BiometricsOverview:
    with rls_transaction(
        pool, user_id=user_id, enable_personal_profile=settings.personal_profile_enabled
    ) as conn:
        history = fetch_history(conn, user_id)
        if history is None:
            raise HTTPException(404, "PROFILE_NOT_FOUND")
        if not history.biometrics:
            raise HTTPException(404, "PROFILE_HAS_NO_DATA")
        as_of = history.biometrics[-1].metric_date
        since = trend_start(as_of)
        nights = fetch_nights(conn, user_id, since)
        sessions = fetch_session_dates(conn, user_id, min(since, as_of.replace(day=1)))
    return build_biometrics(history, nights, sessions)


@router.get(
    "/{user_id}/profile",
    operation_id="getProfile",
    responses={404: {"description": "Unknown or hidden profile"}},
)
def get_profile(user_id: UserId, pool: Pool, settings: AppSettings) -> ProfileDetail:
    with rls_transaction(
        pool, user_id=user_id, enable_personal_profile=settings.personal_profile_enabled
    ) as conn:
        history = fetch_history(conn, user_id)
    if history is None:
        raise HTTPException(404, "PROFILE_NOT_FOUND")
    return build_profile(history)


@router.get(
    "/{user_id}/levels",
    operation_id="getAthleteLevels",
    responses={404: {"description": "Unknown or hidden profile"}},
)
def get_levels(user_id: UserId, pool: Pool, settings: AppSettings) -> AthleteLevels:
    with rls_transaction(
        pool, user_id=user_id, enable_personal_profile=settings.personal_profile_enabled
    ) as conn:
        levels = fetch_levels(conn, user_id)
    if levels is None:
        raise HTTPException(404, "PROFILE_NOT_FOUND")
    return build_levels(levels)


WRITE_RESPONSES: dict[int | str, dict[str, object]] = {
    403: {"description": "Demo profiles are read-only"},
    404: {"description": "Unknown or hidden profile"},
}


@router.put(
    "/{user_id}/levels/{discipline}",
    operation_id="setAthleteLevel",
    responses=WRITE_RESPONSES,
)
def set_level(
    user_id: UserId,
    discipline: LevelDiscipline,
    body: SetLevelRequest,
    pool: Pool,
    settings: AppSettings,
) -> AthleteLevels:
    """A manual choice always wins and blocks automatic changes for 12 weeks."""
    with rls_transaction(
        pool, user_id=user_id, enable_personal_profile=settings.personal_profile_enabled
    ) as conn:
        _writable(fetch_levels(conn, user_id))
        save_manual_level(conn, user_id, discipline, body.level)
        return build_levels(_writable(fetch_levels(conn, user_id)))


@router.post(
    "/{user_id}/levels/{discipline}/undo",
    operation_id="undoLevelChange",
    responses={**WRITE_RESPONSES, 409: {"description": "The last change was not automatic"}},
)
def undo_level_change(
    user_id: UserId, discipline: LevelDiscipline, pool: Pool, settings: AppSettings
) -> AthleteLevels:
    """Restores the level before the last automatic change; it then counts as manual."""
    with rls_transaction(
        pool, user_id=user_id, enable_personal_profile=settings.personal_profile_enabled
    ) as conn:
        _writable(fetch_levels(conn, user_id))
        if not undo_automatic_change(conn, user_id, discipline):
            raise HTTPException(409, "NO_AUTOMATIC_CHANGE")
        return build_levels(_writable(fetch_levels(conn, user_id)))


def _writable(levels: LevelsRow | None) -> LevelsRow:
    if levels is None:
        raise HTTPException(404, "PROFILE_NOT_FOUND")
    if levels.is_demo:
        raise HTTPException(403, "DEMO_READ_ONLY")
    return levels
