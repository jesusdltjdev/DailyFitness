"""Node 2: picks query templates from the safety flags and the planned session. No LLM."""

from app.agent.contracts import CoachContext, PlannedSessionKind
from app.domain.models import SafetyDecision, SafetyFlag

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
    "strength": "hybrid_interference_spacing",
    "double_run_strength": "double_session_fueling",
}


def synthesize_queries(context: CoachContext, safety: SafetyDecision) -> list[str]:
    """Ordered, de-duplicated template keys; at most MAX_TEMPLATES."""
    candidates = [template for flag, template in FLAG_TEMPLATES if flag in safety.flags]
    candidates.append(SESSION_TEMPLATES[context.session.kind])
    return list(dict.fromkeys(candidates))[:MAX_TEMPLATES]
