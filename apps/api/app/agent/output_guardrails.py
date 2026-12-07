"""Deterministic checks on the LLM draft. Any violation means the draft is not served."""

import re

from app.agent.contracts import CoachContext, CoachDraft
from app.agent.session_plans import (
    P0_FLAGS,
    exceeds_ceiling,
    planned_blocks,
    total_minutes,
)
from app.domain.models import MuscleGroup, SafetyDecision, SafetyFlag

# Near-maximal strength (> 85 % e1RM) is approximated as RPE above 7 (app convention).
MAX_STRENGTH_RPE_WITHOUT_Z4 = 7
# What "active recovery" may contain at most (app convention).
ACTIVE_RECOVERY_CEILING = ("Z2", 4)

# Non-MDR boundary (RNF-05): no diagnoses, conditions or medication.
MEDICAL_TERMS = re.compile(
    r"diagn[oó]stic|patolog|enfermedad|s[ií]ndrome|trastorno|infecci[oó]n|arritmia"
    r"|f[aá]rmaco|medicament|medicaci[oó]n|analg[eé]sic|antiinflamatori|ibuprofeno"
    r"|paracetamol|tratamiento|terapia",
    re.IGNORECASE,
)


# Chunk ids and SNAKE_CASE flag or field names must never reach the athlete.
INTERNAL_IDS = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)+/[a-z0-9-]+|[A-Za-z0-9]+(?:_[A-Za-z0-9]+)+")


def _status_matches_blocks(draft: CoachDraft) -> bool:
    if draft.decision_status == "rest":
        return not draft.workout_blocks
    if draft.decision_status == "active_recovery":
        return bool(draft.workout_blocks) and not exceeds_ceiling(
            draft.workout_blocks, *ACTIVE_RECOVERY_CEILING
        )
    return bool(draft.workout_blocks)


def ground_citations(draft: CoachDraft, retrieved_ids: list[str]) -> CoachDraft:
    """Keeps only chunk_ids that were actually retrieved, in their original order."""
    known = [cid for cid in dict.fromkeys(draft.cited_chunk_ids) if cid in retrieved_ids]
    return draft.model_copy(update={"cited_chunk_ids": known})


def check_draft(draft: CoachDraft, context: CoachContext, safety: SafetyDecision) -> list[str]:
    plan = context.session
    blocks = draft.workout_blocks
    planned = planned_blocks(plan, hybrid_spacing=SafetyFlag.HYBRID_SPACING in safety.flags)
    flags = set(safety.flags)
    violations = []

    if not draft.cited_chunk_ids:
        violations.append("CITATIONS_NOT_GROUNDED: cite at least one retrieved chunk_id")
    if exceeds_ceiling(blocks, safety.max_allowed_zone, safety.max_allowed_rpe):
        violations.append(
            f"ZONE_CEILING: no block may exceed {safety.max_allowed_zone} "
            f"or RPE {safety.max_allowed_rpe}"
        )
    if (plan.kind == "rest" or safety.max_allowed_zone == "REST") and (
        draft.decision_status != "rest" or blocks
    ):
        violations.append("REST_REQUIRED: decision_status must be rest with no blocks")
    if flags & P0_FLAGS and draft.decision_status not in ("rest", "active_recovery"):
        violations.append("P0_FLAG: decision_status must be rest or active_recovery")
    if draft.decision_status == "maintain_plan" and exceeds_ceiling(
        planned, safety.max_allowed_zone, safety.max_allowed_rpe
    ):
        violations.append("PLAN_OVER_CEILING: the planned session cannot be maintained")
    limit = total_minutes(planned) * (1 - safety.volume_reduction_pct / 100)
    if plan.kind != "rest" and total_minutes(blocks) > limit:
        violations.append(f"VOLUME: total block minutes must be <= {limit:.0f}")
    strength = [b for b in blocks if b.discipline == "strength"]
    if SafetyFlag.HYBRID_SPACING in flags and any(
        MuscleGroup.PIERNA in b.muscle_groups for b in strength
    ):
        violations.append("HYBRID_SPACING: no leg strength today")
    if not safety.allow_z4_z5 and any(b.target_rpe > MAX_STRENGTH_RPE_WITHOUT_Z4 for b in strength):
        violations.append(
            f"STRENGTH_MAXIMAL: strength RPE must be <= {MAX_STRENGTH_RPE_WITHOUT_Z4}"
        )
    text = f"{draft.session_title} {draft.target_intensity} {draft.coach_rationale}"
    if MEDICAL_TERMS.search(text):
        violations.append("NON_MDR: no diagnoses, conditions, treatments or medication")
    if not _status_matches_blocks(draft):
        violations.append(
            "STATUS_MISMATCH: rest has no blocks; active_recovery needs blocks up to Z2 and "
            "RPE 4; maintain_plan and modify_intensity need blocks"
        )
    if INTERNAL_IDS.search(text):
        violations.append("INTERNAL_IDS: no chunk_ids, flag or field names in the Spanish text")
    return violations
