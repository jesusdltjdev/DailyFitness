"""Turns an accepted draft into the executable session (RF-14). Every figure added is code."""

from app.agent.contracts import (
    CoachContext,
    CoachDraft,
    DraftRunStep,
    RunSegment,
    RunStep,
    SessionContent,
    StrengthExercise,
    TrainingSession,
    WorkoutBlock,
)
from app.agent.session_plans import (
    MOBILITY_RPE,
    ZONE_RANK,
    content_seconds,
    discipline_of,
    parts_of,
    peak_rpe,
    peak_zone,
)
from app.domain.models import MuscleGroup, SafetyDecision
from app.domain.session_targets import heart_rate_range, step_seconds, target_load_kg
from app.services.exercise_catalog import CATALOG

RANK_ZONE = {rank: zone for zone, rank in ZONE_RANK.items()}


def _run_step(step: DraftRunStep, context: CoachContext) -> RunStep:
    low, high = heart_rate_range(context.hr_zones, step.zone)
    return RunStep(**step.model_dump(), hr_min_bpm=low, hr_max_bpm=high)


def _exercise(draft: CoachDraft, index: int, context: CoachContext) -> StrengthExercise:
    exercise = draft.strength_exercises[index]
    load = target_load_kg(
        context.e1rm_kg.get(exercise.exercise_id),
        reps=exercise.reps_max,
        rpe=exercise.target_rpe,
        load_convention=CATALOG[exercise.exercise_id].load_convention,
    )
    return StrengthExercise(**exercise.model_dump(), load_kg=load)


def build_session(
    draft: CoachDraft, context: CoachContext, safety: SafetyDecision
) -> TrainingSession:
    """Adds heart rate bands, loads and the total duration. The draft passed the guardrails."""
    return TrainingSession(
        session_date=context.as_of,
        discipline=discipline_of(draft),
        session_kind=draft.session_kind,
        title=draft.session_title,
        decision_status=draft.decision_status,
        safety_flags=list(safety.flags),
        parts=parts_of(draft),
        duration_min=round(content_seconds(draft, context.run_speed_m_per_min) / 60),
        run_segments=[
            RunSegment(
                repeat_count=segment.repeat_count,
                steps=[_run_step(step, context) for step in segment.steps],
            )
            for segment in draft.run_segments
        ],
        strength_exercises=[
            _exercise(draft, i, context) for i in range(len(draft.strength_exercises))
        ],
        mobility_min=draft.mobility_min,
    )


def target_intensity(content: SessionContent) -> str:
    """Headline intensity, derived from the structure (never written by the LLM)."""
    rpe = peak_rpe(content)
    if not rpe:
        return "Sin entrenamiento"
    if not content.run_segments:
        return f"RPE {rpe}" if content.strength_exercises else f"Movilidad · RPE {rpe}"
    return f"Hasta {RANK_ZONE[peak_zone(content)]} · RPE {rpe}"


def _minutes(seconds: float) -> int:
    return max(1, round(seconds / 60))


def _run_blocks(session: TrainingSession, speed: float | None) -> list[WorkoutBlock]:
    blocks = []
    for segment in session.run_segments:
        seconds = segment.repeat_count * sum(
            step_seconds(duration_s=s.duration_s, distance_m=s.distance_m, speed_m_per_min=speed)
            for s in segment.steps
        )
        types = {s.step_type for s in segment.steps}
        block_type = next(iter(types)) if types <= {"warmup"} or types <= {"cooldown"} else "main"
        top = max(segment.steps, key=lambda s: (ZONE_RANK[s.zone], s.target_rpe))
        blocks.append(
            WorkoutBlock(
                block_type=block_type,
                discipline="running",
                duration_min=_minutes(seconds),
                zone=top.zone,
                target_rpe=max(s.target_rpe for s in segment.steps),
                muscle_groups=[],
            )
        )
    return blocks


def _strength_block(session: TrainingSession) -> WorkoutBlock:
    lifts = session.strength_exercises
    seconds = content_seconds(
        SessionContent(run_segments=[], strength_exercises=lifts, mobility_min=0), None
    )
    groups = {CATALOG[e.exercise_id].primary_group for e in lifts}
    return WorkoutBlock(
        block_type="strength",
        discipline="strength",
        duration_min=_minutes(seconds),
        zone=None,
        target_rpe=max(e.target_rpe for e in lifts),
        muscle_groups=[g for g in MuscleGroup if g.value in groups],
    )


def summary_blocks(session: TrainingSession, speed: float | None) -> list[WorkoutBlock]:
    """One bar per run segment, one for the lifts and one for mobility, in execution order."""
    blocks: list[WorkoutBlock] = []
    for part in session.parts:
        if part == "strength":
            blocks.append(_strength_block(session))
        elif part == "running":
            blocks.extend(_run_blocks(session, speed))
        else:
            blocks.append(
                WorkoutBlock(
                    block_type="mobility",
                    discipline="mobility",
                    duration_min=session.mobility_min,
                    zone="Z1",
                    target_rpe=MOBILITY_RPE,
                    muscle_groups=[],
                )
            )
    return blocks
