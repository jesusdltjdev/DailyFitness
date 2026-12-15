from datetime import date

from pydantic import Field

from app.domain.models import AthleteLevel, LevelOrigin
from app.schemas.base import StrictModel


class DisciplineLevel(StrictModel):
    """The level of one discipline and its last change."""

    # Not set reads as "experienced".
    level: AthleteLevel
    # None: never changed in the app (default or seed).
    origin: LevelOrigin | None
    changed_on: date | None = Field(description="Day of the last change.", examples=["2026-12-08"])
    # The level before the last automatic change; None after a manual choice.
    previous_level: AthleteLevel | None
    # Only an automatic change can be undone, with one action.
    can_undo: bool = Field(
        description="True while the last automatic change can be undone.", examples=[True]
    )


class AthleteLevels(StrictModel):
    running: DisciplineLevel
    strength: DisciplineLevel


class SetLevelRequest(StrictModel):
    """Closed choice from Perfil (RF-05: no free text)."""

    level: AthleteLevel
