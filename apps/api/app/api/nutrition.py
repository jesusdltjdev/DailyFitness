"""Stateless nutrition recalculation (CU-05 / RF-11): reads history, writes nothing."""

from fastapi import APIRouter, HTTPException

from app.api.users import AppSettings, Pool
from app.db.history import fetch_history
from app.db.session import rls_transaction
from app.schemas.nutrition import NutritionRecalculation, RecalculateRequest
from app.services.dashboard import recalculate_nutrition

router = APIRouter(prefix="/api/v1/nutrition", tags=["nutrition"])


@router.post(
    "/recalculate",
    operation_id="recalculateNutrition",
    responses={404: {"description": "Unknown or hidden profile, or no data yet"}},
)
def recalculate(
    body: RecalculateRequest, pool: Pool, settings: AppSettings
) -> NutritionRecalculation:
    """Recalculate calorie and macro targets from the stored profile and today's activity."""
    with rls_transaction(
        pool, user_id=body.user_id, enable_personal_profile=settings.personal_profile_enabled
    ) as conn:
        history = fetch_history(conn, body.user_id)
    if history is None or not history.biometrics:
        raise HTTPException(404, "PROFILE_NOT_FOUND")
    return recalculate_nutrition(history, body.plan_variant)
