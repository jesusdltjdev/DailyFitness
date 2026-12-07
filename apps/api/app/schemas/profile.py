from datetime import date
from typing import Literal

from app.domain.models import HRZonesResult
from app.schemas.base import StrictModel


class ProfileDetail(StrictModel):
    """Stored profile parameters (read-only) plus the zones derived from them."""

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
    last_data_date: date | None
    hr_zones: HRZonesResult
