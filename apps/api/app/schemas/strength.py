from datetime import date, datetime
from typing import Literal
from uuid import UUID

from pydantic import AwareDatetime, Field

from app.schemas.base import StrictModel
from app.services.exercise_catalog import CATALOG

# A closed enum in the contract: no typed exercise names (RF-05).
ExerciseId = Literal[tuple(CATALOG)]
MuscleGroupName = Literal["pecho_hombro", "espalda", "pierna", "brazos_core"]


class ExerciseInfo(StrictModel):
    exercise_id: str
    name: str
    primary_group: MuscleGroupName
    secondary_groups: list[MuscleGroupName]
    load_convention: Literal["total_load", "per_hand"]


class ExerciseCatalog(StrictModel):
    exercises: list[ExerciseInfo]


class LoggedSet(StrictModel):
    exercise_id: ExerciseId
    weight_kg: float = Field(ge=0, le=600)
    reps: int = Field(ge=1, le=100)
    is_warmup: bool = False


class StrengthSessionRequest(StrictModel):
    # Chosen by the client so a retried save does not create a second session.
    session_id: UUID
    started_at: AwareDatetime
    duration_min: float = Field(ge=1, le=600)
    srpe: int = Field(ge=1, le=10)
    sets: list[LoggedSet] = Field(min_length=1, max_length=80)
    # Started from a routine: on a rest-veto day it is stored as done against advice.
    from_routine: bool = False


class StoredSet(StrictModel):
    exercise_id: str
    weight_kg: float
    reps: int
    is_warmup: bool


class RateSessionRequest(StrictModel):
    srpe: int = Field(ge=1, le=10)


class StrengthSession(StrictModel):
    workout_id: UUID
    # Generated from the muscle groups worked; never typed by a person.
    name: str
    workout_date: date
    started_at: datetime
    duration_min: float
    # None while the watch session is unrated.
    srpe: int | None
    hr_avg_bpm: float | None
    estimated_kcal: float | None
    source_device: str
    # Done from a routine on a day with a safety rest veto.
    against_advice: bool
    sets: list[StoredSet]


class StrengthSessionList(StrictModel):
    sessions: list[StrengthSession]


class ExerciseHistoryItem(StrictModel):
    exercise_id: str
    last_date: date
    last_sets: list[StoredSet]
    best_weight_kg: float | None
    best_e1rm_kg: float | None


class ExerciseHistoryList(StrictModel):
    exercises: list[ExerciseHistoryItem]


class SessionSummaryRequest(StrictModel):
    sets: list[LoggedSet] = Field(min_length=1, max_length=80)


class PersonalRecordItem(StrictModel):
    exercise_id: str
    weight_kg: float
    reps: int
    e1rm_kg: float | None
    weight_gain_kg: float | None
    e1rm_gain_kg: float | None


class SessionSummaryResult(StrictModel):
    effective_sets: int
    tonnage_kg: float
    fractional_sets: dict[MuscleGroupName, float]
    records: list[PersonalRecordItem]
