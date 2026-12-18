"""Deterministic session shapes (RF-14): the planned session per kind and level, and the safe
fallback.

Durations, set and rep schemes are DailyFitness conventions, not literature figures; the
differences by level are the proposals [P] of docs/core/11-ATHLETE_LEVELS_RESEARCH.md.
Exercise order follows the ACSM position (knowledge/progresion-fuerza-acsm.md): multi-joint
lifts first.
"""

from math import floor
from typing import Literal

from app.agent.contracts import (
    BlockZone,
    CoachContext,
    CoachDraft,
    DecisionStatus,
    DraftExercise,
    DraftRunSegment,
    DraftRunStep,
    PlannedSession,
    PrescriptionDiscipline,
    RunStepType,
    SessionContent,
    SessionKind,
    SessionPart,
    ZoneCeiling,
)
from app.domain.athlete_level import SessionProfile
from app.domain.models import AthleteLevel, MuscleGroup, SafetyDecision, SafetyFlag
from app.domain.plan_rules import RUN_MIN
from app.domain.safety_guardrails import LIMITS, P0_FLAGS
from app.domain.session_targets import exercise_seconds, step_seconds
from app.services.exercise_catalog import CATALOG

QUALITY_WARMUP_S, QUALITY_COOLDOWN_S = 15 * 60, 10 * 60
# Repeat units of the quality sessions: (work s, zone, RPE, recovery s). Experienced runners
# get longer threshold repeats.
REPEAT_UNITS: dict[str, tuple[int, BlockZone, int, int]] = {
    "quality_run": (8 * 60, "Z4", 8, 2 * 60),
    "interval_run": (3 * 60, "Z5", 9, 3 * 60),
}
EXPERIENCED_QUALITY_UNIT: tuple[int, BlockZone, int, int] = (10 * 60, "Z4", 8, 2 * 60)
# Beginner light quality by dose (athlete_level.quality_dose): (repeats, work s, recovery s),
# work at Z3 and RPE 6. Strides first, then short tempo bits close to intermediate.
LIGHT_QUALITY: tuple[tuple[int, int, int], ...] = ((6, 30, 90), (4, 120, 120), (3, 300, 120))
LIGHT_WARMUP_S, LIGHT_MIN_COOLDOWN_S = 10 * 60, 5 * 60
MAX_REPEATS = 20
# Walk-run until 30 minutes in a row (Couch to 5K style): run 4 min, walk 1 min.
WALK_RUN_UNIT_S = (4 * 60, 60)
# Experienced long run: the last fifth (at most 15 min) at Z3.
FAST_FINISH_MAX_S = 15 * 60
MOBILITY_MIN = 20
MOBILITY_RPE = 2
EASY_RUN_S_RANGE = (30 * 60, 45 * 60)

ZONE_RANK: dict[str, int] = {"REST": 0, "Z1": 1, "Z2": 2, "Z3": 3, "Z4": 4, "Z5": 5}
REFERRAL_NOTICE = (
    "Si esta alteración de tus métricas persiste, consulta con un profesional sanitario."
)
PART_ORDER: tuple[SessionPart, ...] = ("strength", "running", "mobility")


def _exercise(
    exercise_id: str, approach: int, sets: int, reps: tuple[int, int], rest_s: int, rpe: int = 7
) -> DraftExercise:
    return DraftExercise(
        exercise_id=exercise_id,
        approach_sets=approach,
        sets=sets,
        reps_min=reps[0],
        reps_max=reps[1],
        target_rpe=rpe,
        rest_s=rest_s,
    )


FULL_BODY = (
    _exercise("back_squat", 2, 3, (6, 8), 150),
    _exercise("bench_press", 1, 3, (6, 8), 150),
    _exercise("barbell_row", 0, 3, (8, 10), 120),
    _exercise("romanian_deadlift", 0, 3, (8, 10), 120),
    _exercise("overhead_press", 0, 2, (8, 10), 90),
    _exercise("lat_pulldown", 0, 2, (10, 12), 90),
)
DOUBLE_DAY_FULL = (
    _exercise("back_squat", 1, 3, (6, 8), 150),
    _exercise("bench_press", 1, 3, (6, 8), 150),
    _exercise("barbell_row", 0, 3, (8, 10), 120),
)
UPPER_BODY = (
    _exercise("bench_press", 1, 3, (6, 8), 150),
    _exercise("barbell_row", 0, 3, (8, 10), 120),
    _exercise("overhead_press", 0, 3, (8, 10), 90),
    _exercise("lat_pulldown", 0, 2, (10, 12), 90),
)


def _beginner(sets: int) -> tuple[tuple[DraftExercise, ...], ...]:
    """4-exercise full body at 8-12 reps and RPE 7 (ACSM 2009 novice loads)."""
    return (
        (
            _exercise("leg_press", 1, sets, (8, 12), 90),
            _exercise("bench_press", 1, sets, (8, 12), 90),
            _exercise("lat_pulldown", 0, sets, (8, 12), 90),
            _exercise("romanian_deadlift", 0, sets, (8, 12), 90),
        ),
        (
            _exercise("leg_press", 1, sets, (8, 12), 90),
            _exercise("bench_press", 1, sets, (8, 12), 90),
            _exercise("lat_pulldown", 0, sets, (8, 12), 90),
        ),
        (
            _exercise("bench_press", 1, sets, (8, 12), 90),
            _exercise("lat_pulldown", 0, sets, (8, 12), 90),
            _exercise("overhead_press", 0, sets, (8, 12), 90),
            _exercise("barbell_row", 0, sets, (8, 12), 90),
        ),
    )


# Experienced: main lifts at 3-5 reps and RPE 8 (about 81 % of e1RM, ACSM 2026: >= 80 % for
# maximal strength) and >= 10 weekly sets per main group over the template week (strength
# day plus double day).
EXPERIENCED = (
    (
        _exercise("back_squat", 2, 4, (3, 5), 180, 8),
        _exercise("bench_press", 1, 4, (3, 5), 180, 8),
        _exercise("barbell_row", 0, 4, (5, 6), 150, 8),
        _exercise("romanian_deadlift", 0, 3, (6, 8), 120),
        _exercise("overhead_press", 0, 3, (6, 8), 90),
        _exercise("lat_pulldown", 0, 3, (8, 10), 90),
    ),
    (
        _exercise("back_squat", 1, 3, (3, 5), 180, 8),
        _exercise("bench_press", 1, 3, (3, 5), 180, 8),
        _exercise("barbell_row", 0, 3, (5, 6), 150, 8),
    ),
    (
        _exercise("bench_press", 1, 4, (3, 5), 180, 8),
        _exercise("barbell_row", 0, 4, (5, 6), 150, 8),
        _exercise("overhead_press", 0, 3, (6, 8), 90),
        _exercise("lat_pulldown", 0, 3, (8, 10), 90),
    ),
)
# (full body, double day, upper body) per strength tier: "starter" is a beginner's first
# 4 weeks with strength sessions, or a return after a break (2 sets).
type StrengthTier = Literal["starter", "beginner", "intermediate", "experienced"]
STRENGTH_TEMPLATES: dict[StrengthTier, tuple[tuple[DraftExercise, ...], ...]] = {
    "starter": _beginner(2),
    "beginner": _beginner(3),
    "intermediate": (FULL_BODY, DOUBLE_DAY_FULL, UPPER_BODY),
    "experienced": EXPERIENCED,
}

UPPER_BODY_TITLE = "Fuerza de tren superior"
TITLES: dict[SessionKind, str] = {
    "rest": "Descanso total",
    "easy_run": "Rodaje suave",
    "quality_run": "Series a umbral",
    "interval_run": "Intervalos",
    "long_run": "Tirada larga",
    "strength": "Fuerza de cuerpo completo",
    "double_run_strength": "Fuerza y rodaje",
    "mobility": "Recuperación activa: movilidad",
}


def planned_title(plan: PlannedSession) -> str | None:
    """A title for the level-specific shapes; None keeps the title of the kind."""
    profile = plan.profile
    if plan.kind in ("quality_run", "interval_run") and profile.running == "beginner":
        return "Rodaje con cambios de ritmo suaves"
    if plan.kind in ("easy_run", "long_run") and profile.walk_run and profile.running == "beginner":
        return "Correr y caminar"
    if plan.kind == "long_run" and profile.running == "experienced":
        return "Tirada larga con final rápido"
    if plan.kind == "strength" and plan.upper_body:
        return UPPER_BODY_TITLE
    return None


def _step(kind: RunStepType, seconds: int, zone: BlockZone, rpe: int) -> DraftRunStep:
    return DraftRunStep(
        step_type=kind, duration_s=max(30, seconds), distance_m=None, zone=zone, target_rpe=rpe
    )


def _single(step: DraftRunStep) -> DraftRunSegment:
    return DraftRunSegment(repeat_count=1, steps=[step])


def _quality(unit: tuple[int, BlockZone, int, int], total_s: int) -> list[DraftRunSegment]:
    work_s, zone, rpe, recovery_s = unit
    warmup = min(QUALITY_WARMUP_S, total_s * 3 // 10)
    cooldown = min(QUALITY_COOLDOWN_S, total_s // 5)
    main = total_s - warmup - cooldown
    unit = work_s + recovery_s
    if main >= unit:
        repeats = min(MAX_REPEATS, main // unit)
        # Time that does not fill a whole repeat goes to the cooldown: the session lasts
        # exactly the planned minutes.
        cooldown += main - repeats * unit
        work = DraftRunSegment(
            repeat_count=repeats,
            steps=[_step("work", work_s, zone, rpe), _step("recovery", recovery_s, "Z1", 2)],
        )
    else:
        work = _single(_step("work", main, zone, rpe))
    return [
        _single(_step("warmup", warmup, "Z1", 3)),
        work,
        _single(_step("cooldown", cooldown, "Z1", 2)),
    ]


def run_minutes(kind: str, level: AthleteLevel) -> float:
    return RUN_MIN[level][kind]


def _run_seconds(plan: PlannedSession) -> int:
    minutes = plan.run_duration_min or run_minutes(plan.kind, plan.profile.running)
    if plan.profile.max_run_min is not None:
        minutes = min(minutes, plan.profile.max_run_min)
    return round(minutes * 60)


def _walk_run(total_s: int) -> list[DraftRunSegment]:
    run_s, walk_s = WALK_RUN_UNIT_S
    repeats = min(MAX_REPEATS, total_s // (run_s + walk_s))
    rest = total_s - repeats * (run_s + walk_s)
    if repeats == 0:
        return [_single(_step("steady", total_s, "Z2", 4))]
    segments = [
        DraftRunSegment(
            repeat_count=repeats,
            steps=[_step("steady", run_s, "Z2", 4), _step("recovery", walk_s, "Z1", 2)],
        )
    ]
    if rest:
        segments.append(_single(_step("steady", rest, "Z2", 4)))
    return segments


def _fast_finish(total_s: int) -> list[DraftRunSegment]:
    finish = min(FAST_FINISH_MAX_S, total_s // 5)
    return [
        _single(_step("steady", total_s - finish, "Z2", 5)),
        _single(_step("work", finish, "Z3", 6)),
    ]


def _steady(plan: PlannedSession, rpe: int) -> list[DraftRunSegment]:
    total = _run_seconds(plan)
    profile = plan.profile
    if profile.walk_run and profile.running == "beginner":
        return _walk_run(total)
    if plan.kind == "long_run" and profile.running == "experienced":
        return _fast_finish(total)
    return [_single(_step("steady", total, "Z2", rpe))]


def _light_quality(total_s: int, dose: int) -> list[DraftRunSegment]:
    """A beginner's quality day: easy running with short Z3 bits, never Z4 or Z5."""
    repeats, work_s, recovery_s = LIGHT_QUALITY[max(0, min(dose, len(LIGHT_QUALITY) - 1))]
    warmup = min(LIGHT_WARMUP_S, total_s * 3 // 10)
    unit = work_s + recovery_s
    repeats = min(repeats, (total_s - warmup - LIGHT_MIN_COOLDOWN_S) // unit)
    if repeats < 1:
        return [_single(_step("steady", total_s, "Z2", 4))]
    return [
        _single(_step("warmup", warmup, "Z2", 3)),
        DraftRunSegment(
            repeat_count=repeats,
            steps=[_step("work", work_s, "Z3", 6), _step("recovery", recovery_s, "Z1", 2)],
        ),
        _single(_step("cooldown", total_s - warmup - repeats * unit, "Z1", 2)),
    ]


def _intensity(plan: PlannedSession) -> list[DraftRunSegment]:
    if plan.profile.running == "beginner":
        return _light_quality(_run_seconds(plan), plan.profile.quality_dose)
    unit = REPEAT_UNITS[plan.kind]
    if plan.kind == "quality_run" and plan.profile.running == "experienced":
        unit = EXPERIENCED_QUALITY_UNIT
    return _quality(unit, _run_seconds(plan))


def strength_tier(profile: SessionProfile) -> StrengthTier:
    return "starter" if profile.strength_starter else profile.strength


def _lifts(plan: PlannedSession, hybrid_spacing: bool) -> tuple[DraftExercise, ...]:
    full, double, upper = STRENGTH_TEMPLATES[strength_tier(plan.profile)]
    if hybrid_spacing or plan.upper_body:
        return upper
    return double if plan.kind == "double_run_strength" else full


def planned_content(plan: PlannedSession, *, hybrid_spacing: bool = False) -> SessionContent:
    """The planned session as executable steps and exercises, for the athlete's levels."""
    runs: list[DraftRunSegment] = []
    lifts: tuple[DraftExercise, ...] = ()
    match plan.kind:
        case "rest":
            pass
        case "easy_run" | "long_run":
            runs = _steady(plan, 4 if plan.kind == "easy_run" else 5)
        case "quality_run" | "interval_run":
            runs = _intensity(plan)
        case "strength":
            lifts = _lifts(plan, hybrid_spacing)
        case "double_run_strength":
            lifts = _lifts(plan, hybrid_spacing)
            runs = _steady(plan, 4)
    return SessionContent(run_segments=runs, strength_exercises=list(lifts), mobility_min=0)


def max_template_sets(profile: SessionProfile) -> int:
    full, double, upper = STRENGTH_TEMPLATES[strength_tier(profile)]
    return max(e.sets for e in (*full, *double, *upper))


def _steps(content: SessionContent) -> list[DraftRunStep]:
    return [step for segment in content.run_segments for step in segment.steps]


def content_seconds(content: SessionContent, speed_m_per_min: float | None) -> int:
    runs = sum(
        segment.repeat_count
        * sum(
            step_seconds(
                duration_s=s.duration_s, distance_m=s.distance_m, speed_m_per_min=speed_m_per_min
            )
            for s in segment.steps
        )
        for segment in content.run_segments
    )
    lifts = sum(
        exercise_seconds(approach_sets=e.approach_sets, sets=e.sets, rest_s=e.rest_s)
        for e in content.strength_exercises
    )
    return runs + lifts + content.mobility_min * 60


def peak_zone(content: SessionContent) -> int:
    ranks = [ZONE_RANK[s.zone] for s in _steps(content)]
    if content.mobility_min:
        ranks.append(ZONE_RANK["Z1"])
    return max(ranks, default=0)


def peak_rpe(content: SessionContent) -> int:
    rpes = [s.target_rpe for s in _steps(content)]
    rpes += [e.target_rpe for e in content.strength_exercises]
    if content.mobility_min:
        rpes.append(MOBILITY_RPE)
    return max(rpes, default=0)


def exceeds_ceiling(content: SessionContent, ceiling: ZoneCeiling | str, max_rpe: int) -> bool:
    return peak_zone(content) > ZONE_RANK[ceiling] or peak_rpe(content) > max_rpe


def is_empty(content: SessionContent) -> bool:
    return not (content.run_segments or content.strength_exercises or content.mobility_min)


def parts_of(content: SessionContent) -> list[SessionPart]:
    """Strength before running on a double day (DailyFitness convention), mobility last."""
    present = {
        "strength": bool(content.strength_exercises),
        "running": bool(content.run_segments),
        "mobility": bool(content.mobility_min),
    }
    return [part for part in PART_ORDER if present[part]]


def discipline_of(content: SessionContent) -> PrescriptionDiscipline:
    parts = set(parts_of(content)) - {"mobility"}
    if not parts:
        return "rest"
    return "hybrid" if len(parts) > 1 else "strength" if "strength" in parts else "running"


def leg_exercises(content: SessionContent) -> list[str]:
    return [
        e.exercise_id
        for e in content.strength_exercises
        if e.exercise_id in CATALOG and CATALOG[e.exercise_id].primary_group == MuscleGroup.PIERNA
    ]


def scale_content(content: SessionContent, factor: float) -> SessionContent:
    """Cuts volume, never intensity: shorter steps and fewer sets."""

    def step(s: DraftRunStep) -> DraftRunStep:
        if s.duration_s is not None:
            return s.model_copy(update={"duration_s": max(30, floor(s.duration_s * factor))})
        return s.model_copy(update={"distance_m": max(100, floor((s.distance_m or 0) * factor))})

    return SessionContent(
        run_segments=[
            seg.model_copy(update={"steps": [step(s) for s in seg.steps]})
            for seg in content.run_segments
        ],
        strength_exercises=[
            e.model_copy(
                update={
                    "sets": max(1, floor(e.sets * factor)),
                    "approach_sets": floor(e.approach_sets * factor),
                }
            )
            for e in content.strength_exercises
        ],
        mobility_min=floor(content.mobility_min * factor),
    )


def fit_to_limit(
    content: SessionContent, limit_s: float, speed_m_per_min: float | None
) -> SessionContent:
    """Drops trailing exercises (the lightest, by ACSM order) until the volume limit holds."""
    lifts = list(content.strength_exercises)
    fitted = content
    while len(lifts) > 1 and content_seconds(fitted, speed_m_per_min) > limit_s:
        lifts.pop()
        fitted = fitted.model_copy(update={"strength_exercises": lifts})
    return fitted


def planned_seconds(context: CoachContext, safety: SafetyDecision) -> int:
    hybrid = SafetyFlag.HYBRID_SPACING in safety.flags
    content = planned_content(context.session, hybrid_spacing=hybrid)
    return content_seconds(content, context.run_speed_m_per_min)


# Under a P0 decision only active recovery or rest is served: at most 20 min (audit O-2), and
# never more than the cut the mildest volume flag gives, so a worse readiness never allows a
# longer session (the doc 02 limits table stays as it is). DailyFitness convention [P].
P0_RECOVERY_MAX_S = 20 * 60
P0_MIN_REDUCTION_PCT = max(
    limit.volume_reduction_pct for flag, limit in LIMITS.items() if flag not in P0_FLAGS
)


def session_limit_s(planned_s: float, safety: SafetyDecision) -> float:
    """Longest session the decision allows for a planned session of `planned_s` seconds."""
    if not P0_FLAGS & set(safety.flags):
        return planned_s * (1 - safety.volume_reduction_pct / 100)
    reduction = max(safety.volume_reduction_pct, P0_MIN_REDUCTION_PCT)
    return min(planned_s * (1 - reduction / 100), P0_RECOVERY_MAX_S)


def volume_limit_s(context: CoachContext, safety: SafetyDecision) -> float:
    return session_limit_s(planned_seconds(context, safety), safety)


def _reduced_run_seconds(context: CoachContext, safety: SafetyDecision) -> int:
    plan = context.session
    planned = plan.run_duration_min * 60 or EASY_RUN_S_RANGE[1]
    low, high = EASY_RUN_S_RANGE
    keep = 1 - safety.volume_reduction_pct / 100
    seconds = min(high, max(low, planned * keep))
    # The easy-run floor never overrides the volume limit of the planned session, nor the
    # level's run cap (110 % of the longest recent run): on a double day the volume limit
    # also holds the lifts, so it alone would let the run grow past the cap.
    if plan.profile.max_run_min is not None:
        seconds = min(seconds, plan.profile.max_run_min * 60)
    return int(min(seconds, volume_limit_s(context, safety)))


def _draft(
    status: DecisionStatus,
    kind: SessionKind,
    content: SessionContent,
    rationale: str,
    cited: list[str],
    title: str | None = None,
) -> CoachDraft:
    return CoachDraft(
        **content.model_dump(),
        decision_status=status,
        session_kind=kind,
        session_title=title or TITLES[kind],
        coach_rationale=rationale,
        cited_chunk_ids=cited,
    )


def fallback_draft(
    context: CoachContext, safety: SafetyDecision, cited_chunk_ids: list[str]
) -> CoachDraft:
    """The most conservative prescription the safety decision allows, in the same structure."""
    plan = context.session
    hybrid = SafetyFlag.HYBRID_SPACING in safety.flags
    planned = planned_content(plan, hybrid_spacing=hybrid)
    keep = 1 - safety.volume_reduction_pct / 100
    flags = set(safety.flags)
    title = planned_title(plan)
    if hybrid and plan.kind == "double_run_strength":
        title = "Fuerza de tren superior y rodaje"
    elif hybrid and plan.kind == "strength":
        title = UPPER_BODY_TITLE

    # Recovery mobility never lasts longer than the volume limit of the planned session.
    mobility_min = min(MOBILITY_MIN, int(volume_limit_s(context, safety) // 60))

    if context.chose_rest:
        draft = _draft(
            "rest",
            "rest",
            SessionContent(run_segments=[], strength_exercises=[], mobility_min=0),
            "Has elegido descansar hoy y tu plan continúa mañana. Dormir bien y comer según "
            "el presupuesto del día te ayudan a recuperarte.",
            cited_chunk_ids,
        )
    elif plan.kind == "rest" or safety.max_allowed_zone == "REST" or mobility_min == 0:
        draft = _draft(
            "rest",
            "rest",
            SessionContent(run_segments=[], strength_exercises=[], mobility_min=0),
            "Hoy toca descanso total. Dormir bien y comer según el presupuesto del día "
            "forman parte de la adaptación al entrenamiento.",
            cited_chunk_ids,
        )
    elif flags & P0_FLAGS:
        draft = _draft(
            "active_recovery",
            "mobility",
            SessionContent(run_segments=[], strength_exercises=[], mobility_min=mobility_min),
            "Tus métricas de recuperación o de carga están fuera de rango, así que se retira "
            "la intensidad prevista. Haz solo movilidad suave y prioriza el sueño.",
            cited_chunk_ids,
        )
    elif exceeds_ceiling(planned, safety.max_allowed_zone, safety.max_allowed_rpe):
        rpe = min(4, safety.max_allowed_rpe)
        rationale = (
            "La sesión prevista supera la intensidad que permiten hoy tus métricas. Se cambia "
            "por un trabajo suave que mantiene el estímulo sin sumar fatiga."
        )
        if plan.kind == "strength":
            lifts = [e.model_copy(update={"target_rpe": rpe}) for e in planned.strength_exercises]
            content = scale_content(planned.model_copy(update={"strength_exercises": lifts}), keep)
            content = fit_to_limit(content, volume_limit_s(context, safety), None)
            draft = _draft(
                "modify_intensity",
                "strength",
                content,
                rationale,
                cited_chunk_ids,
                "Fuerza a intensidad moderada",
            )
        else:
            easy = _single(_step("steady", _reduced_run_seconds(context, safety), "Z2", rpe))
            content = SessionContent(run_segments=[easy], strength_exercises=[], mobility_min=0)
            draft = _draft(
                "modify_intensity",
                "easy_run",
                content,
                rationale,
                cited_chunk_ids,
                "Rodaje aeróbico suave",
            )
    elif safety.volume_reduction_pct > 0:
        content = fit_to_limit(
            scale_content(planned, keep),
            volume_limit_s(context, safety),
            context.run_speed_m_per_min,
        )
        draft = _draft(
            "modify_intensity",
            plan.kind,
            content,
            f"Se mantiene el tipo de sesión, pero con un {safety.volume_reduction_pct} % "
            "menos de volumen para no acumular fatiga.",
            cited_chunk_ids,
            title,
        )
    else:
        draft = _draft(
            "maintain_plan",
            plan.kind,
            planned,
            "Tus métricas están en rango: mantén la sesión planificada.",
            cited_chunk_ids,
            title,
        )

    if safety.medical_referral_advisory:
        rationale = f"{draft.coach_rationale} {REFERRAL_NOTICE}"
        draft = draft.model_copy(update={"coach_rationale": rationale})
    return draft
