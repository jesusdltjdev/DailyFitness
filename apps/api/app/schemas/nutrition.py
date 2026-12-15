"""Stateless recalculation contracts (CU-05)."""

from datetime import date

from pydantic import Field

from app.agent.contracts import PlanVariant
from app.domain.models import NutritionPlanResult
from app.schemas.base import StrictModel


class RecalculateRequest(StrictModel):
    """Closed inputs only (RF-05). `planned_workout` restores the planned session."""

    user_id: str = Field(
        pattern=r"^[a-z0-9-]{3,48}$", description="Profile identifier.", examples=["demo-runner"]
    )
    plan_variant: PlanVariant


class NutritionRecalculation(StrictModel):
    as_of: date
    plan_variant: PlanVariant
    nutrition: NutritionPlanResult
