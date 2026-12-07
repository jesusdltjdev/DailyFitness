"""Read-only recorded runs (route, splits and series)."""

from uuid import UUID

from fastapi import APIRouter, HTTPException

from app.api.users import AppSettings, Pool, UserId
from app.db.runs import fetch_run, fetch_runs
from app.db.session import rls_transaction
from app.domain.models import RunningEfficiencyInput
from app.domain.running_efficiency import compute_running_efficiency
from app.schemas.runs import Run, RunList, RunSummary

router = APIRouter(prefix="/api/v1/users/{user_id}/runs", tags=["runs"])


@router.get("", operation_id="listRuns")
def list_runs(user_id: UserId, pool: Pool, settings: AppSettings) -> RunList:
    with rls_transaction(
        pool, user_id=user_id, enable_personal_profile=settings.personal_profile_enabled
    ) as conn:
        rows = fetch_runs(conn, user_id)
    return RunList(runs=[RunSummary(**row) for row in rows])


@router.get(
    "/{run_id}",
    operation_id="getRun",
    responses={404: {"description": "Unknown or hidden run"}},
)
def get_run(user_id: UserId, run_id: UUID, pool: Pool, settings: AppSettings) -> Run:
    with rls_transaction(
        pool, user_id=user_id, enable_personal_profile=settings.personal_profile_enabled
    ) as conn:
        row = fetch_run(conn, user_id, run_id)
    if row is None:
        raise HTTPException(404, "RUN_NOT_FOUND")
    detail = row.pop("run_detail")
    recorded = {key: row.pop(key) for key in ("is_interval", "primary_zone", "speed_cv")}
    halves = row.pop("half_splits") or {}
    efficiency = compute_running_efficiency(
        RunningEfficiencyInput(
            duration_min=row["duration_min"],
            distance_m=row["distance_m"],
            hr_avg=row["hr_avg_bpm"],
            **recorded,
            **halves,
        )
    )
    return Run(summary=RunSummary(**row), efficiency=efficiency, detail=detail)
