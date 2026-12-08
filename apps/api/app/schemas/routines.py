"""Personal gym routines (RF-16): closed choices only, no typed names (RF-05)."""

from typing import Literal
from uuid import UUID

from pydantic import Field

from app.domain.models import AthleteLevel, SafetyFlag
from app.schemas.base import StrictModel
from app.schemas.strength import ExerciseId

MAX_ROUTINES = 10
MAX_EXERCISES = 12
MAX_SETS = 6

FixedRoutineName = Literal[
    "Cuerpo completo",
    "Torso",
    "Pierna",
    "Empuje",
    "Tirón",
    "Rutina A",
    "Rutina B",
    "Rutina C",
]
TargetRpe = Literal[5, 6, 7, 8, 9, 10]
RestSeconds = Literal[30, 60, 90, 120, 150, 180, 240, 300]


class RoutineSet(StrictModel):
    weight_kg: float = Field(ge=0, le=500, multiple_of=0.5)
    reps: int = Field(ge=1, le=50)
    target_rpe: TargetRpe | None = None
    rest_s: RestSeconds | None = None


class RoutineExercise(StrictModel):
    exercise_id: ExerciseId
    sets: list[RoutineSet] = Field(min_length=1, max_length=MAX_SETS)


class RoutineRequest(StrictModel):
    """The whole routine: saving replaces name and exercises."""

    # None: the name is generated from the muscle groups of the exercises, plus a letter.
    fixed_name: FixedRoutineName | None = None
    exercises: list[RoutineExercise] = Field(min_length=1, max_length=MAX_EXERCISES)


class Routine(StrictModel):
    routine_id: UUID
    name: str
    fixed_name: FixedRoutineName | None
    exercises: list[RoutineExercise]


class RoutineList(StrictModel):
    # In the athlete's order.
    routines: list[Routine]


class RoutineOrderRequest(StrictModel):
    # Every routine of the athlete, once, in the new order.
    routine_ids: list[UUID] = Field(min_length=1, max_length=MAX_ROUTINES)


class RoutineStart(StrictModel):
    routine: Routine
    # True on a day with a safety rest veto: training is allowed, with this warning.
    against_advice: bool
    warning_reason: str | None
    safety_flags: list[SafetyFlag]


class ExerciseSuggestion(StrictModel):
    exercise_id: str
    sets: int
    reps_min: int
    reps_max: int
    target_rpe: TargetRpe
    rest_s: RestSeconds


class RoutineSuggestions(StrictModel):
    """Pre-fill values by strength level (doc 11). Suggestions only, never enforced."""

    strength_level: AthleteLevel
    suggestions: list[ExerciseSuggestion]
