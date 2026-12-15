"""Personal gym routines (RF-16): CRUD, order, start and suggestions. Demos are read-only."""

from collections.abc import Iterator
from contextlib import contextmanager
from datetime import date
from typing import Any
from uuid import UUID

from fastapi import APIRouter, HTTPException
from psycopg import Connection
from psycopg_pool import ConnectionPool

from app.api.users import AppSettings, Pool, UserId
from app.config import Settings
from app.db.history import fetch_history
from app.db.routines import (
    delete_routine,
    fetch_routines,
    insert_routine,
    lock_routines,
    reorder_routines,
    update_routine,
)
from app.db.session import rls_transaction
from app.db.strength import fetch_is_demo
from app.schemas.routines import (
    MAX_ROUTINES,
    Routine,
    RoutineList,
    RoutineOrderRequest,
    RoutineRequest,
    RoutineStart,
    RoutineSuggestions,
)
from app.services.routines import (
    build_suggestions,
    rest_veto,
    routine_name,
    warning_reason,
)

router = APIRouter(prefix="/api/v1/users/{user_id}", tags=["routines"])

NOT_FOUND: dict[int | str, dict[str, Any]] = {
    404: {"description": "Unknown or hidden profile or routine"}
}
WRITE_ERRORS = NOT_FOUND | {403: {"description": "Demo profiles are read-only"}}


@contextmanager
def _profile(pool: ConnectionPool, settings: Settings, user_id: str) -> Iterator[Connection]:
    with rls_transaction(
        pool, user_id=user_id, enable_personal_profile=settings.personal_profile_enabled
    ) as conn:
        if fetch_is_demo(conn, user_id) is None:
            raise HTTPException(404, "PROFILE_NOT_FOUND")
        yield conn


@contextmanager
def _writable(pool: ConnectionPool, settings: Settings, user_id: str) -> Iterator[Connection]:
    with _profile(pool, settings, user_id) as conn:
        if fetch_is_demo(conn, user_id):
            raise HTTPException(403, "DEMO_READ_ONLY")
        lock_routines(conn, user_id)
        yield conn


def _find(routines: list[Routine], routine_id: UUID) -> Routine:
    for routine in routines:
        if routine.routine_id == routine_id:
            return routine
    raise HTTPException(404, "ROUTINE_NOT_FOUND")


@router.get("/routines", operation_id="listRoutines", responses=NOT_FOUND)
def list_routines(user_id: UserId, pool: Pool, settings: AppSettings) -> RoutineList:
    """List the athlete's saved strength routines in display order."""
    with _profile(pool, settings, user_id) as conn:
        return RoutineList(routines=fetch_routines(conn, user_id))


@router.post(
    "/routines",
    operation_id="createRoutine",
    status_code=201,
    responses=WRITE_ERRORS | {409: {"description": "The athlete already has 10 routines"}},
)
def create(user_id: UserId, body: RoutineRequest, pool: Pool, settings: AppSettings) -> Routine:
    """Create a routine. An athlete can hold at most 10 routines (409 otherwise)."""
    with _writable(pool, settings, user_id) as conn:
        routines = fetch_routines(conn, user_id)
        if len(routines) >= MAX_ROUTINES:
            raise HTTPException(409, "ROUTINE_LIMIT_REACHED")
        name = routine_name(body, current=None, others=routines)
        routine_id = insert_routine(conn, user_id, name, body)
        return _find(fetch_routines(conn, user_id), routine_id)


@router.put("/routines/{routine_id}", operation_id="updateRoutine", responses=WRITE_ERRORS)
def update(
    user_id: UserId,
    routine_id: UUID,
    body: RoutineRequest,
    pool: Pool,
    settings: AppSettings,
) -> Routine:
    """Replace the content of an existing routine."""
    with _writable(pool, settings, user_id) as conn:
        routines = fetch_routines(conn, user_id)
        current = _find(routines, routine_id)
        others = [r for r in routines if r.routine_id != routine_id]
        name = routine_name(body, current=current, others=others)
        update_routine(conn, user_id, routine_id, name, body)
        return _find(fetch_routines(conn, user_id), routine_id)


@router.delete(
    "/routines/{routine_id}",
    operation_id="deleteRoutine",
    status_code=204,
    responses=WRITE_ERRORS,
)
def delete(user_id: UserId, routine_id: UUID, pool: Pool, settings: AppSettings) -> None:
    """Delete a routine. Returns no content on success."""
    with _writable(pool, settings, user_id) as conn:
        _find(fetch_routines(conn, user_id), routine_id)
        delete_routine(conn, user_id, routine_id)


@router.put(
    "/routine-order",
    operation_id="reorderRoutines",
    responses=WRITE_ERRORS | {409: {"description": "The list is not the athlete's routines"}},
)
def reorder(
    user_id: UserId, body: RoutineOrderRequest, pool: Pool, settings: AppSettings
) -> RoutineList:
    """Set the display order of the athlete's routines."""
    with _writable(pool, settings, user_id) as conn:
        stored = [r.routine_id for r in fetch_routines(conn, user_id)]
        if sorted(body.routine_ids) != sorted(stored):
            raise HTTPException(409, "ROUTINE_ORDER_MISMATCH")
        reorder_routines(conn, user_id, body.routine_ids)
        return RoutineList(routines=fetch_routines(conn, user_id))


@router.get("/routines/{routine_id}/start", operation_id="startRoutine", responses=NOT_FOUND)
def start(user_id: UserId, routine_id: UUID, pool: Pool, settings: AppSettings) -> RoutineStart:
    """Stateless. A rest veto never blocks: it warns, and the logged session is marked."""
    with _profile(pool, settings, user_id) as conn:
        routine = _find(fetch_routines(conn, user_id), routine_id)
        history = fetch_history(conn, user_id)
    veto = rest_veto(history) if history else None
    return RoutineStart(
        routine=routine,
        against_advice=veto is not None,
        warning_reason=warning_reason(veto) if veto else None,
        safety_flags=list(veto.flags) if veto else [],
    )


@router.get("/routine-suggestions", operation_id="listRoutineSuggestions", responses=NOT_FOUND)
def suggestions(user_id: UserId, pool: Pool, settings: AppSettings) -> RoutineSuggestions:
    """Suggest routines for the athlete based on level and recent training."""
    with _profile(pool, settings, user_id) as conn:
        history = fetch_history(conn, user_id)
    if history is None:
        raise HTTPException(404, "PROFILE_NOT_FOUND")
    return build_suggestions(history, date.today())
