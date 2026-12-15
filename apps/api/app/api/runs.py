"""Recorded runs (route, splits and series). Only the interval mark can be changed."""

from uuid import UUID

from fastapi import APIRouter, HTTPException
from psycopg import Connection

from app.api.users import AppSettings, Pool, UserId
from app.db.runs import clear_interval, fetch_run, fetch_runs, set_interval
from app.db.session import rls_transaction
from app.db.strength import fetch_is_demo
from app.domain.grade_adjusted_pace import grade_adjusted_pace
from app.domain.models import RunningEfficiencyInput
from app.domain.run_detail import RunSample
from app.domain.running_efficiency import compute_running_efficiency
from app.schemas.runs import Run, RunIntervalRequest, RunList, RunSummary
from app.services.session_names import name_of

router = APIRouter(prefix="/api/v1/users/{user_id}/runs", tags=["runs"])


def _summary(row: dict) -> RunSummary:
    naming_only = ("is_interval", "primary_zone", "intervals")
    values = {k: v for k, v in row.items() if k not in naming_only}
    return RunSummary(**values, name=name_of(row, "running"))


@router.get("", operation_id="listRuns")
def list_runs(user_id: UserId, pool: Pool, settings: AppSettings) -> RunList:
    """List the athlete's runs, newest first."""
    with rls_transaction(
        pool, user_id=user_id, enable_personal_profile=settings.personal_profile_enabled
    ) as conn:
        rows = fetch_runs(conn, user_id)
    return RunList(runs=[_summary(row) for row in rows])


@router.get(
    "/{run_id}",
    operation_id="getRun",
    responses={404: {"description": "Unknown or hidden run"}},
)
def get_run(user_id: UserId, run_id: UUID, pool: Pool, settings: AppSettings) -> Run:
    """Return one run with its summary and intervals."""
    with rls_transaction(
        pool, user_id=user_id, enable_personal_profile=settings.personal_profile_enabled
    ) as conn:
        row = fetch_run(conn, user_id, run_id)
    if row is None:
        raise HTTPException(404, "RUN_NOT_FOUND")
    detail = row.pop("run_detail")
    recorded = {key: row[key] for key in ("is_interval", "primary_zone")}
    recorded["speed_cv"] = row.pop("speed_cv")
    halves = row.pop("half_splits") or {}
    origin = row.pop("interval_origin")
    efficiency = compute_running_efficiency(
        RunningEfficiencyInput(
            duration_min=row["duration_min"],
            distance_m=row["distance_m"],
            hr_avg=row["hr_avg_bpm"],
            **recorded,
            **halves,
        )
    )
    summary = _summary(row | {"intervals": (detail or {}).get("intervals")})
    series = [RunSample(**sample) for sample in (detail or {}).get("series", [])]
    return Run(
        summary=summary,
        efficiency=efficiency,
        detail=detail,
        is_interval=recorded["is_interval"],
        interval_origin=origin,
        gap_s_per_km=grade_adjusted_pace(series),
    )


MARK_RESPONSES: dict[int | str, dict[str, str]] = {
    403: {"description": "Demo profiles are read-only"},
    404: {"description": "Unknown or hidden profile or run"},
}


def _require_editable(conn: Connection, user_id: str) -> None:
    is_demo = fetch_is_demo(conn, user_id)
    if is_demo is None:
        raise HTTPException(404, "PROFILE_NOT_FOUND")
    if is_demo:
        raise HTTPException(403, "DEMO_READ_ONLY")


@router.put(
    "/{run_id}/interval",
    operation_id="setRunInterval",
    status_code=204,
    responses=MARK_RESPONSES,
)
def mark_interval(
    user_id: UserId,
    run_id: UUID,
    body: RunIntervalRequest,
    pool: Pool,
    settings: AppSettings,
) -> None:
    """Marks or unmarks a run as intervals; the sync keeps this value from then on."""
    with rls_transaction(
        pool, user_id=user_id, enable_personal_profile=settings.personal_profile_enabled
    ) as conn:
        _require_editable(conn, user_id)
        if not set_interval(conn, user_id, run_id, body.is_interval):
            raise HTTPException(404, "RUN_NOT_FOUND")


@router.delete(
    "/{run_id}/interval",
    operation_id="clearRunInterval",
    status_code=204,
    responses=MARK_RESPONSES,
)
def clear_interval_mark(user_id: UserId, run_id: UUID, pool: Pool, settings: AppSettings) -> None:
    """Drops the manual mark: the run goes back to the automatic result."""
    with rls_transaction(
        pool, user_id=user_id, enable_personal_profile=settings.personal_profile_enabled
    ) as conn:
        _require_editable(conn, user_id)
        if not clear_interval(conn, user_id, run_id):
            raise HTTPException(404, "RUN_NOT_FOUND")
