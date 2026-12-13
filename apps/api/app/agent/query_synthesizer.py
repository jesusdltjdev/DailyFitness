"""Node 2: picks query templates from the safety flags, the computed metrics and the planned
session. No LLM and no runtime embedding: every key maps to a precomputed template vector."""

from app.agent.contracts import CoachContext, PlannedSessionKind
from app.domain.models import SafetyDecision, SafetyFlag
from app.domain.periodization import Goal

MAX_TEMPLATES = 2

# Flag order is the priority order: the most restrictive concern is retrieved first.
FLAG_TEMPLATES: tuple[tuple[SafetyFlag, str], ...] = (
    (SafetyFlag.SEVERE_BIOMETRIC_ANOMALY, "veto_critical_hrv_sleep"),
    (SafetyFlag.VETO_Z4_Z5, "veto_critical_hrv_sleep"),
    (SafetyFlag.OVERLOAD_SPIKE, "overload_acwr_spike"),
    (SafetyFlag.MODULATE_TO_Z2, "modulate_z2_cardiac_drift"),
    (SafetyFlag.COLD_START_SAFE, "cold_start_calibration"),
    (SafetyFlag.REDS_FLOOR, "reds_energy_floor_guard"),
    (SafetyFlag.HYBRID_SPACING, "hybrid_interference_spacing"),
)

SESSION_TEMPLATES: dict[PlannedSessionKind, str] = {
    "rest": "planned_rest_adherence",
    "easy_run": "optimal_quality_running",
    "quality_run": "optimal_quality_running",
    "interval_run": "optimal_quality_running",
    "long_run": "long_run_cho_protocol",
    "strength": "strength_progression_dosing",
    "double_run_strength": "double_session_fueling",
}


# Race goals with their own corpus (knowledge/objetivo-*.md). The other goals add nothing.
GOAL_TEMPLATES: dict[Goal, str] = {
    "5k": "race_goal_5k",
    "half": "race_goal_half_marathon",
    "marathon": "race_goal_marathon",
    "hyrox": "race_goal_hyrox",
}


STRENGTH_KINDS = {"strength", "double_run_strength"}


def _signal_templates(context: CoachContext) -> list[str]:
    """Domain results that change the evidence without raising a safety flag."""
    signals = []
    if context.load.acwr_status in ("caution", "spike"):
        signals.append("overload_acwr_spike")
    regressed = any(
        g.relative_progress_pct is not None and g.relative_progress_pct < 0
        for g in context.strength
    )
    if regressed and context.session.kind in STRENGTH_KINDS:
        signals.append("strength_progression_dosing")
    return signals


def synthesize_queries(context: CoachContext, safety: SafetyDecision) -> list[str]:
    """Ordered, de-duplicated template keys; at most MAX_TEMPLATES."""
    candidates = [template for flag, template in FLAG_TEMPLATES if flag in safety.flags]
    candidates += _signal_templates(context)
    candidates.append(SESSION_TEMPLATES[context.session.kind])
    # Today's session outranks the long-term goal: safety, signals, session, then goal.
    if context.goal in GOAL_TEMPLATES:
        candidates.append(GOAL_TEMPLATES[context.goal])
    return list(dict.fromkeys(candidates))[:MAX_TEMPLATES]
