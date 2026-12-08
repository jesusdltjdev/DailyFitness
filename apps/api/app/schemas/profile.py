from datetime import date
from typing import Literal

from app.domain.models import AthleteLevel, HRZonesResult
from app.schemas.base import StrictModel


class ProfileDetail(StrictModel):
    """Stored profile parameters plus the zones derived from them."""

    user_id: str
    display_label: str
    is_demo: bool
    age_years: int
    sex: Literal["male", "female"]
    weight_kg: float
    height_cm: float
    target_sleep_hours: float
    protein_g_per_kg: float
    goal_delta_kcal: int
    # Running level (GET /levels has both disciplines and the last change). Not set reads
    # as "experienced", so the heart-rate drift guardrail stays on.
    runner_level: AthleteLevel
    last_data_date: date | None
    hr_zones: HRZonesResult
