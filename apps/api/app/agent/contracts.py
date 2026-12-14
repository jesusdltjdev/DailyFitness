"""Coach graph contracts: the numeric context in, the validated prescription out (CU-03)."""

from dataclasses import dataclass, field
from datetime import date
from typing import Literal, Self

from pydantic import Field, model_validator

from app.domain.athlete_level import AthleteProfile, SessionProfile
from app.domain.models import (
    AthleteLevel,
    GroupStrengthProgression,
    HRVRecoveryResult,
    HRZonesResult,
    HybridLoadResult,
    MuscleGroup,
    NutritionPlanResult,
    RunningEfficiencyResult,
    SafetyFlag,
)
from app.domain.periodization import Goal
from app.domain.plan_rules import FuelingProfile
from app.schemas.base import StrictModel
from app.schemas.strength import ExerciseId

type PlanVariant = Literal["planned_workout", "total_rest"]
type SourceMode = Literal["precalculated", "live_byok", "live_server"]
type LLMProviderName = Literal["gemini", "openai", "local_openai_compatible", "mistral", "groq"]
type DecisionStatus = Literal["maintain_plan", "modify_intensity", "active_recovery", "rest"]
type PrescriptionDiscipline = Literal["running", "strength", "hybrid", "rest"]
type BlockZone = Literal["Z1", "Z2", "Z3", "Z4", "Z5"]
type ZoneCeiling = Literal["REST", "Z1", "Z2", "Z3", "Z5"]
type PlannedSessionKind = Literal[
    "rest",
    "easy_run",
    "quality_run",
    "interval_run",
    "long_run",
    "strength",
    "double_run_strength",
]
# What is served today: a planned kind, or mobility when the plan is replaced by it.
type SessionKind = Literal[
    "rest",
    "easy_run",
    "quality_run",
    "interval_run",
    "long_run",
    "strength",
    "double_run_strength",
    "mobility",
]
type RunStepType = Literal["warmup", "work", "recovery", "steady", "cooldown"]
type SessionPart = Literal["strength", "running", "mobility"]

AI_DISCLAIMER = "Generado por IA · Orientación deportiva, no consejo médico"


@dataclass(frozen=True, slots=True)
class PlannedSession:
    kind: PlannedSessionKind
    run_duration_min: float = 0.0
    # The athlete's levels on that day: they shape the session content.
    profile: SessionProfile = SessionProfile()
    # A gym day next to a hard day: the light upper-body session (`light_gym_days`, ADR-012).
    upper_body: bool = False


@dataclass(frozen=True, slots=True)
class DayIntake:
    intake_kcal: float
    protein_g: float
    carbs_g: float
    fat_g: float


@dataclass(frozen=True, slots=True)
class CoachContext:
    """Anonymous numeric state of one athlete on the day to prescribe. No identifiers."""

    as_of: date
    plan_variant: PlanVariant
    planned: PlannedSession
    weight_kg: float
    history_days: int
    hrv: HRVRecoveryResult
    load: HybridLoadResult
    running_eff: RunningEfficiencyResult | None
    nutrition_planned: NutritionPlanResult
    nutrition_rest: NutritionPlanResult
    fitness_score: float | None
    sleep_hours_today: float | None
    sleep_3d_avg: float | None
    last_session_rpe: int | None
    post_session_rating: int | None
    hr_zones: HRZonesResult
    intake_today: DayIntake | None = None
    strength: tuple[GroupStrengthProgression, ...] = ()
    # Best Epley e1RM per catalog exercise over the lookback window.
    e1rm_kg: dict[str, float] = field(default_factory=dict)
    run_speed_m_per_min: float | None = None
    # Levels per discipline, return mode and recent runs (app/domain/athlete_level.py).
    athlete: AthleteProfile = AthleteProfile()
    # The athlete's closed goal (ADR-012); None until the plan stores one.
    goal: Goal | None = None

    @property
    def runner_level(self) -> AthleteLevel:
        """The running level: "beginner" turns the heart-rate drift guardrail off."""
        return self.athlete.running

    @property
    def session(self) -> PlannedSession:
        """What is actually on the table: the rest variant drops the planned session."""
        if self.plan_variant == "total_rest":
            return PlannedSession("rest", profile=self.planned.profile)
        return self.planned

    @property
    def chose_rest(self) -> bool:
        """The athlete picked "Descanso total" on a day that had training planned (CU-05)."""
        return self.plan_variant == "total_rest" and self.planned.kind != "rest"


@dataclass(frozen=True, slots=True)
class RetrievedChunk:
    chunk_id: str
    source_slug: str
    source_title: str
    domain: str
    section_title: str
    evidence_level: str
    content: str
    references: tuple[dict[str, str | None], ...]
    cosine_similarity: float
    lexical_rank_score: float
    rrf_score: float


class WorkoutBlock(StrictModel):
    """Coarse summary of the session for the timeline bars. Derived from `training_session`."""

    block_type: Literal["warmup", "main", "cooldown", "strength", "mobility"]
    discipline: Literal["running", "strength", "mobility"]
    duration_min: int = Field(ge=1, le=240)
    zone: BlockZone | None
    target_rpe: int = Field(ge=1, le=10)
    muscle_groups: list[MuscleGroup]


class DraftRunStep(StrictModel):
    """One run step as the LLM may choose it: a duration or a distance, never both."""

    step_type: RunStepType
    duration_s: int | None = Field(ge=30, le=14400)
    distance_m: int | None = Field(ge=100, le=42195)
    zone: BlockZone
    target_rpe: int = Field(ge=1, le=10)

    @model_validator(mode="after")
    def one_measure(self) -> Self:
        if (self.duration_s is None) == (self.distance_m is None):
            raise ValueError("set exactly one of duration_s and distance_m")
        return self


class DraftRunSegment(StrictModel):
    """Steps run in order, `repeat_count` times (1 for a plain step)."""

    repeat_count: int = Field(ge=1, le=20)
    steps: list[DraftRunStep] = Field(min_length=1, max_length=4)


class DraftExercise(StrictModel):
    """One catalog exercise. The catalog is checked by the output guardrails."""

    exercise_id: str = Field(min_length=2, max_length=48)
    approach_sets: int = Field(ge=0, le=4)
    sets: int = Field(ge=1, le=8)
    reps_min: int = Field(ge=1, le=20)
    reps_max: int = Field(ge=1, le=20)
    target_rpe: int = Field(ge=1, le=10)
    rest_s: int = Field(ge=30, le=300)

    @model_validator(mode="after")
    def ordered_reps(self) -> Self:
        if self.reps_min > self.reps_max:
            raise ValueError("reps_min must be <= reps_max")
        return self


class SessionContent(StrictModel):
    """The executable part of a session, before the deterministic figures are added."""

    run_segments: list[DraftRunSegment] = Field(max_length=8)
    strength_exercises: list[DraftExercise] = Field(max_length=10)
    mobility_min: int = Field(ge=0, le=60)


class CoachDraft(SessionContent):
    """What the LLM may decide. Every figure around it stays deterministic."""

    decision_status: DecisionStatus
    session_kind: SessionKind
    session_title: str = Field(min_length=3, max_length=160)
    coach_rationale: str = Field(min_length=10, max_length=1000)
    cited_chunk_ids: list[str] = Field(min_length=1, max_length=5)


class RunStep(DraftRunStep):
    # Heart rate band of `zone` for this athlete (Karvonen, or %HRmax without resting HR).
    hr_min_bpm: int = Field(ge=40, le=230)
    hr_max_bpm: int = Field(ge=40, le=230)


class RunSegment(DraftRunSegment):
    steps: list[RunStep] = Field(min_length=1, max_length=4)


class StrengthExercise(DraftExercise):
    exercise_id: ExerciseId
    # From the athlete's own e1RM at reps_max and target_rpe; null without history.
    load_kg: float | None = Field(ge=0, le=600)


class TrainingSession(SessionContent):
    """RF-14: the session the app builds and runs. No screen parses `coach_rationale`."""

    session_date: date
    discipline: PrescriptionDiscipline
    session_kind: SessionKind
    title: str = Field(min_length=3, max_length=160)
    decision_status: DecisionStatus
    safety_flags: list[SafetyFlag]
    # Execution order of the non-empty parts below.
    parts: list[SessionPart]
    duration_min: int = Field(ge=0, le=480)
    run_segments: list[RunSegment] = Field(max_length=8)
    strength_exercises: list[StrengthExercise] = Field(max_length=10)


class Reference(StrictModel):
    pmid: str
    citation: str
    doi: str | None


class Citation(StrictModel):
    chunk_id: str
    source_title: str
    section_title: str
    excerpt: str
    rrf_score: float
    cosine_similarity: float
    references: list[Reference]


class NutritionSnapshot(StrictModel):
    kcal_today: float
    protein_g: float
    carbs_g: float
    fat_g: float
    pre_workout_cho_g_range: tuple[float, float]
    planned_intra_cho_g_per_h_range: tuple[float, float]
    post_workout_cho_g_range: tuple[float, float]
    post_workout_pro_g: float
    reds_floor_triggered: bool


class PhysiologySnapshot(StrictModel):
    fitness_score: float | None
    hrv_status: str
    z_score_today: float | None
    rhr_delta_bpm: float | None
    sleep_hours_today: float | None
    acwr: float | None
    acwr_status: str
    monotony_7d: float | None
    last_session_rpe: int | None
    post_session_rating: int | None
    history_days: int


class DailyPrescription(StrictModel):
    """Mirrors daily_prescriptions minus storage columns (schema doc section 3.3)."""

    prescription_date: date
    plan_variant: PlanVariant
    source_mode: SourceMode
    decision_status: DecisionStatus
    discipline: PrescriptionDiscipline
    session_title: str = Field(min_length=3, max_length=160)
    duration_min: int = Field(ge=0, le=480)
    target_intensity: str = Field(min_length=2, max_length=120)
    max_allowed_zone: ZoneCeiling
    safety_flags: list[SafetyFlag]
    workout_blocks: list[WorkoutBlock]
    training_session: TrainingSession
    nutrition_snapshot: NutritionSnapshot
    physiology_snapshot: PhysiologySnapshot
    citations: list[Citation] = Field(min_length=1)
    coach_rationale: str = Field(min_length=10, max_length=1200)
    ai_disclaimer: Literal["Generado por IA · Orientación deportiva, no consejo médico"] = (
        AI_DISCLAIMER
    )
    llm_provider: LLMProviderName
    llm_model: str = Field(min_length=2, max_length=100)
    template_keys: list[str]
    # True when both LLM drafts were rejected and the deterministic session is served.
    from_fallback: bool = False


# --- 4-week plan (RF-14, docs/core/10-STRUCTURED_TRAINING_PLAN.md section 4) -----------

type ModelWeekFocus = Literal["aerobic_base", "threshold", "intervals", "strength", "mixed"]
# The 4th week is always the deload, set by code.
type WeekFocus = Literal["aerobic_base", "threshold", "intervals", "strength", "mixed", "deload"]


class PlanDraft(StrictModel):
    """What the LLM may decide for the month: closed options only."""

    week_focus: list[ModelWeekFocus] = Field(min_length=3, max_length=3)
    day_kinds: list[PlannedSessionKind] = Field(min_length=28, max_length=28)
    cited_chunk_ids: list[str] = Field(min_length=1, max_length=5)


class PlanReplyWeek(StrictModel):
    """One week of the model's reply, one named field per day: a small model cannot miscount
    a week the way it miscounts a flat list of 28 days."""

    monday: PlannedSessionKind
    tuesday: PlannedSessionKind
    wednesday: PlannedSessionKind
    thursday: PlannedSessionKind
    friday: PlannedSessionKind
    saturday: PlannedSessionKind
    sunday: PlannedSessionKind


class PlanReply(StrictModel):
    """The model's answer for the month; code flattens it into a `PlanDraft`."""

    week_focus: list[ModelWeekFocus] = Field(min_length=3, max_length=3)
    weeks: list[PlanReplyWeek] = Field(min_length=4, max_length=4)
    cited_chunk_ids: list[str] = Field(min_length=1, max_length=5)

    def to_draft(self) -> PlanDraft:
        days = [kind for week in self.weeks for kind in week.model_dump().values()]
        return PlanDraft(
            week_focus=self.week_focus, day_kinds=days, cited_chunk_ids=self.cited_chunk_ids
        )


class PlanDay(StrictModel):
    plan_date: date
    session_kind: PlannedSessionKind
    discipline: PrescriptionDiscipline
    # Quality, interval or long run: the days the spacing rules apply to.
    is_hard: bool
    run_duration_min: float = Field(ge=0, le=600)
    planned_workout_kcal: float = Field(ge=0, le=6000)
    fueling_profile: FuelingProfile
    # Fixed by history (a logged plan or recorded sessions), not proposed by the model.
    from_history: bool


class PlanWeek(StrictModel):
    week_index: int = Field(ge=1, le=4)
    focus: WeekFocus
    # Run volume of the week against the base session (deterministic progression).
    volume_factor: float = Field(gt=0, le=2)
    days: list[PlanDay] = Field(min_length=7, max_length=7)


class TrainingPlan(StrictModel):
    """Four weeks from the Monday of the current week. The source of each planned session."""

    start_date: date
    end_date: date
    source_mode: SourceMode
    weeks: list[PlanWeek] = Field(min_length=4, max_length=4)
    citations: list[Citation] = Field(min_length=1)
    template_keys: list[str]
    ai_disclaimer: Literal["Generado por IA · Orientación deportiva, no consejo médico"] = (
        AI_DISCLAIMER
    )
    llm_provider: LLMProviderName
    llm_model: str = Field(min_length=2, max_length=100)
    from_fallback: bool = False
