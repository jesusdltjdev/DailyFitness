"""Read-only recorded runs (route, splits and series)."""

from uuid import UUID

from fastapi import APIRouter, HTTPException

from app.api.users import AppSettings, Pool, UserId
from app.db.runs import fetch_run, fetch_runs
from app.db.session import rls_transaction
from app.domain.models import RunningEfficiencyInput
from app.domain.running_efficiency import compute_running_efficiency
from app.schemas.runs import Run, RunList, RunSummary
from app.services.session_names import name_of

router = APIRouter(prefix="/api/v1/users/{user_id}/runs", tags=["runs"])


def _summary(row: dict) -> RunSummary:
    naming_only = ("is_interval", "primary_zone", "intervals")
    values = {k: v for k, v in row.items() if k not in naming_only}
    return RunSummary(**values, name=name_of(row, "running"))


@router.get("", operation_id="listRuns")
def list_runs(user_id: UserId, pool: Pool, settings: AppSettings) -> RunList:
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
    return Run(summary=summary, efficiency=efficiency, detail=detail)
