"""Read-only training progression."""

from fastapi import APIRouter, HTTPException

from app.api.users import AppSettings, Pool, UserId
from app.db.activity_log import fetch_activities, fetch_last_night, fetch_sets
from app.db.session import rls_transaction
from app.db.strength import fetch_is_demo
from app.schemas.progression import Progression
from app.services.history import reference_day
from app.services.progression import build_progression

router = APIRouter(prefix="/api/v1/users/{user_id}/progression", tags=["progression"])


@router.get(
    "",
    operation_id="getProgression",
    responses={404: {"description": "Unknown or hidden profile"}},
)
def get_progression(user_id: UserId, pool: Pool, settings: AppSettings) -> Progression:
    """Return strength progression per exercise for the athlete."""
    with rls_transaction(
        pool, user_id=user_id, enable_personal_profile=settings.personal_profile_enabled
    ) as conn:
        if fetch_is_demo(conn, user_id) is None:
            raise HTTPException(404, "PROFILE_NOT_FOUND")
        activities = fetch_activities(conn, user_id)
        sets = fetch_sets(conn, user_id, [a["id"] for a in activities])
        as_of = reference_day(activities, fetch_last_night(conn, user_id))
    return build_progression(activities, sets, as_of)
