"""Coach graph contracts: the numeric context in, the validated prescription out (CU-03)."""

from dataclasses import dataclass
from datetime import date
from typing import Literal

from pydantic import Field

from app.domain.models import (
    HRVRecoveryResult,
    HybridLoadResult,
    MuscleGroup,
    NutritionPlanResult,
    RunningEfficiencyResult,
    SafetyFlag,
)
from app.schemas.base import StrictModel

type PlanVariant = Literal["planned_workout", "total_rest"]
type SourceMode = Literal["precalculated", "live_byok"]
type LLMProviderName = Literal["gemini", "openai", "local_openai_compatible"]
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

AI_DISCLAIMER = "Generado por IA · Orientación deportiva, no consejo médico"


@dataclass(frozen=True, slots=True)
class PlannedSession:
    kind: PlannedSessionKind
    run_duration_min: float = 0.0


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
    intake_today: DayIntake | None = None

    @property
    def session(self) -> PlannedSession:
        """What is actually on the table: the rest variant drops the planned session."""
        return PlannedSession("rest") if self.plan_variant == "total_rest" else self.planned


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
    block_type: Literal["warmup", "main", "cooldown", "strength", "mobility"]
    discipline: Literal["running", "strength", "mobility"]
    duration_min: int = Field(ge=1, le=240)
    zone: BlockZone | None
    target_rpe: int = Field(ge=1, le=10)
    muscle_groups: list[MuscleGroup]


class CoachDraft(StrictModel):
    """What the LLM may decide. Everything numeric around it stays deterministic."""

    decision_status: DecisionStatus
    discipline: PrescriptionDiscipline
    session_title: str = Field(min_length=3, max_length=160)
    target_intensity: str = Field(min_length=2, max_length=120)
    workout_blocks: list[WorkoutBlock] = Field(max_length=8)
    coach_rationale: str = Field(min_length=10, max_length=1000)
    cited_chunk_ids: list[str] = Field(min_length=1, max_length=5)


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
