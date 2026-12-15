"""Read-only history and weekly summary."""

from datetime import timedelta

from fastapi import APIRouter, HTTPException

from app.api.users import AppSettings, Pool, UserId
from app.db.activity_log import (
    fetch_activities,
    fetch_all_runs,
    fetch_last_night,
    fetch_sets,
    fetch_strength_durations,
    fetch_week_nights,
)
from app.db.session import rls_transaction
from app.db.strength import fetch_is_demo, fetch_set_history
from app.schemas.history import History
from app.services.history import build_history, build_records, reference_day

router = APIRouter(prefix="/api/v1/users/{user_id}/history", tags=["history"])


@router.get(
    "",
    operation_id="getHistory",
    responses={404: {"description": "Unknown or hidden profile"}},
)
def get_history(user_id: UserId, pool: Pool, settings: AppSettings) -> History:
    """Return the read-only training history and the weekly summary."""
    with rls_transaction(
        pool, user_id=user_id, enable_personal_profile=settings.personal_profile_enabled
    ) as conn:
        if fetch_is_demo(conn, user_id) is None:
            raise HTTPException(404, "PROFILE_NOT_FOUND")
        activities = fetch_activities(conn, user_id)
        sets = fetch_sets(conn, user_id, [a["id"] for a in activities])
        as_of = reference_day(activities, fetch_last_night(conn, user_id))
        nights = (
            fetch_week_nights(conn, user_id, as_of - timedelta(days=as_of.weekday()))
            if as_of
            else []
        )
        records = build_records(
            fetch_all_runs(conn, user_id),
            fetch_set_history(conn, user_id),
            fetch_strength_durations(conn, user_id),
        )
    return build_history(activities, sets, nights, as_of, records)
