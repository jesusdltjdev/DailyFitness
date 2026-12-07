"""Deterministic session shapes: the planned session as blocks, and the safe fallback.

Block durations are DailyFitness conventions, not literature figures.
"""

from typing import Literal

from app.agent.contracts import (
    BlockZone,
    CoachContext,
    CoachDraft,
    PlannedSession,
    WorkoutBlock,
    ZoneCeiling,
)
from app.domain.models import MuscleGroup, SafetyDecision, SafetyFlag

STRENGTH_SESSION_MIN = 60
DOUBLE_STRENGTH_MIN = 45
QUALITY_WARMUP_MIN, QUALITY_COOLDOWN_MIN = 15, 10
MOBILITY_MIN = 20
EASY_RUN_MIN_RANGE = (30, 45)

ZONE_RANK: dict[str, int] = {"REST": 0, "Z1": 1, "Z2": 2, "Z3": 3, "Z4": 4, "Z5": 5}
ALL_GROUPS = list(MuscleGroup)
UPPER_BODY = [MuscleGroup.PECHO_HOMBRO, MuscleGroup.ESPALDA, MuscleGroup.BRAZOS_CORE]
P0_FLAGS = {
    SafetyFlag.SEVERE_BIOMETRIC_ANOMALY,
    SafetyFlag.VETO_Z4_Z5,
    SafetyFlag.OVERLOAD_SPIKE,
}
REFERRAL_NOTICE = (
    "Si esta alteración de tus métricas persiste, consulta con un profesional sanitario."
)


def _run(
    block_type: Literal["warmup", "main", "cooldown"], minutes: float, zone: BlockZone, rpe: int
) -> WorkoutBlock:
    return WorkoutBlock(
        block_type=block_type,
        discipline="running",
        duration_min=max(1, round(minutes)),
        zone=zone,
        target_rpe=rpe,
        muscle_groups=[],
    )


def _strength(minutes: int, rpe: int, groups: list[MuscleGroup]) -> WorkoutBlock:
    return WorkoutBlock(
        block_type="strength",
        discipline="strength",
        duration_min=minutes,
        zone=None,
        target_rpe=rpe,
        muscle_groups=groups,
    )


def planned_blocks(plan: PlannedSession, *, hybrid_spacing: bool = False) -> list[WorkoutBlock]:
    minutes = plan.run_duration_min
    match plan.kind:
        case "rest":
            return []
        case "easy_run":
            return [_run("main", minutes, "Z2", 4)]
        case "long_run":
            return [_run("main", minutes, "Z2", 5)]
        case "quality_run" | "interval_run":
            zone: BlockZone = "Z4" if plan.kind == "quality_run" else "Z5"
            main = max(1.0, minutes - QUALITY_WARMUP_MIN - QUALITY_COOLDOWN_MIN)
            return [
                _run("warmup", QUALITY_WARMUP_MIN, "Z1", 3),
                _run("main", main, zone, 8 if zone == "Z4" else 9),
                _run("cooldown", QUALITY_COOLDOWN_MIN, "Z1", 2),
            ]
        case "strength":
            return [_strength(STRENGTH_SESSION_MIN, 7, ALL_GROUPS)]
        case "double_run_strength":
            groups = UPPER_BODY if hybrid_spacing else ALL_GROUPS
            return [_strength(DOUBLE_STRENGTH_MIN, 7, groups), _run("main", minutes, "Z2", 4)]


def scale_blocks(blocks: list[WorkoutBlock], factor: float) -> list[WorkoutBlock]:
    return [
        b.model_copy(update={"duration_min": max(1, round(b.duration_min * factor))})
        for b in blocks
    ]


def total_minutes(blocks: list[WorkoutBlock]) -> int:
    return sum(b.duration_min for b in blocks)


def peak_zone(blocks: list[WorkoutBlock]) -> int:
    return max((ZONE_RANK[b.zone] for b in blocks if b.zone), default=0)


def exceeds_ceiling(blocks: list[WorkoutBlock], ceiling: ZoneCeiling, max_rpe: int) -> bool:
    return peak_zone(blocks) > ZONE_RANK[ceiling] or any(b.target_rpe > max_rpe for b in blocks)


def discipline_of(blocks: list[WorkoutBlock]) -> Literal["running", "strength", "hybrid", "rest"]:
    kinds = {b.discipline for b in blocks} - {"mobility"}
    if not kinds:
        return "rest"
    return "hybrid" if len(kinds) > 1 else next(iter(kinds))


def _reduced_run_minutes(context: CoachContext, safety: SafetyDecision) -> float:
    planned = context.session.run_duration_min or float(EASY_RUN_MIN_RANGE[1])
    low, high = EASY_RUN_MIN_RANGE
    keep = 1 - safety.volume_reduction_pct / 100
    minutes = min(high, max(low, planned * keep))
    # The easy-run floor never overrides the volume limit of the planned session.
    limit = total_minutes(planned_blocks(context.session)) * keep
    return int(min(minutes, limit)) if limit else minutes


def fallback_draft(
    context: CoachContext, safety: SafetyDecision, cited_chunk_ids: list[str]
) -> CoachDraft:
    """The most conservative prescription the safety decision allows. Spanish copy."""
    plan = context.session
    hybrid = SafetyFlag.HYBRID_SPACING in safety.flags
    blocks = planned_blocks(plan, hybrid_spacing=hybrid)
    flags = set(safety.flags)

    if plan.kind == "rest" or safety.max_allowed_zone == "REST":
        status, title, intensity, blocks = "rest", "Descanso total", "Sin entrenamiento", []
        rationale = (
            "Hoy toca descanso total. Dormir bien y comer según el presupuesto del día "
            "forman parte de la adaptación al entrenamiento."
        )
    elif flags & P0_FLAGS:
        status, title, intensity = "active_recovery", "Recuperación activa: movilidad", "Z1 · RPE 2"
        blocks = [
            WorkoutBlock(
                block_type="mobility",
                discipline="mobility",
                duration_min=MOBILITY_MIN,
                zone="Z1",
                target_rpe=2,
                muscle_groups=[],
            )
        ]
        rationale = (
            "Tus métricas de recuperación o de carga están fuera de rango, así que se retira "
            "la intensidad prevista. Haz solo movilidad suave y prioriza el sueño."
        )
    elif exceeds_ceiling(blocks, safety.max_allowed_zone, safety.max_allowed_rpe):
        status = "modify_intensity"
        rpe = min(4, safety.max_allowed_rpe)
        if plan.kind == "strength":
            title, intensity = "Fuerza a intensidad moderada", f"RPE {rpe}"
            blocks = [_strength(STRENGTH_SESSION_MIN, rpe, ALL_GROUPS)]
        else:
            title, intensity = "Rodaje aeróbico suave", f"Z2 · RPE {rpe}"
            blocks = [_run("main", _reduced_run_minutes(context, safety), "Z2", rpe)]
        rationale = (
            "La sesión prevista supera la intensidad que permiten hoy tus métricas. Se cambia "
            "por un trabajo aeróbico suave que mantiene el estímulo sin sumar fatiga."
        )
    elif safety.volume_reduction_pct > 0:
        status, title = "modify_intensity", "Sesión planificada con menos volumen"
        intensity = f"Hasta {safety.max_allowed_zone}"
        blocks = scale_blocks(blocks, 1 - safety.volume_reduction_pct / 100)
        rationale = (
            f"Se mantiene el tipo de sesión, pero con un {safety.volume_reduction_pct} % "
            "menos de volumen para no acumular fatiga."
        )
    else:
        status, title = "maintain_plan", "Sesión planificada"
        intensity = f"Hasta {safety.max_allowed_zone}"
        rationale = "Tus métricas están en rango: mantén la sesión planificada."

    if safety.medical_referral_advisory:
        rationale = f"{rationale} {REFERRAL_NOTICE}"
    return CoachDraft(
        decision_status=status,
        discipline=discipline_of(blocks),
        session_title=title,
        target_intensity=intensity,
        workout_blocks=blocks,
        coach_rationale=rationale,
        cited_chunk_ids=cited_chunk_ids,
    )
