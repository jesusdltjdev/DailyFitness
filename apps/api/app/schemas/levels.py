from datetime import date

from app.domain.models import AthleteLevel, LevelOrigin
from app.schemas.base import StrictModel


class DisciplineLevel(StrictModel):
    """The level of one discipline and its last change."""

    # Not set reads as "experienced".
    level: AthleteLevel
    # None: never changed in the app (default or seed).
    origin: LevelOrigin | None
    changed_on: date | None
    # The level before the last automatic change; None after a manual choice.
    previous_level: AthleteLevel | None
    # Only an automatic change can be undone, with one action.
    can_undo: bool


class AthleteLevels(StrictModel):
    running: DisciplineLevel
    strength: DisciplineLevel


class SetLevelRequest(StrictModel):
    """Closed choice from Perfil (RF-05: no free text)."""

    level: AthleteLevel
