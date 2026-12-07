"""Node 4: the LLM drafts the session; deterministic guardrails decide whether it is served."""

import json
from dataclasses import dataclass
from typing import Any, Literal

from pydantic import ValidationError

from app.agent.contracts import (
    CoachContext,
    CoachDraft,
    RetrievedChunk,
)
from app.agent.llm import LLMClient
from app.agent.output_guardrails import check_draft, ground_citations
from app.agent.session_plans import REFERRAL_NOTICE, fallback_draft, planned_blocks
from app.domain.models import MuscleGroup, SafetyDecision, SafetyFlag

MAX_ATTEMPTS = 2
FALLBACK_CITATIONS = 2

type Outcome = Literal["accepted", "repaired", "fallback"]

SYSTEM_PROMPT = """You are the DailyFitness sports coach. You plan one training day for an \
anonymous athlete from numeric metrics only.

Hard rules:
- The safety decision is binding. Never exceed max_allowed_zone or max_allowed_rpe in any \
block. "REST" means no blocks and decision_status "rest".
- With SEVERE_BIOMETRIC_ANOMALY, VETO_Z4_Z5 or OVERLOAD_SPIKE, decision_status must be \
"rest" or "active_recovery".
- decision_status describes your blocks: "maintain_plan" keeps the planned session (use it when \
the safety decision does not restrict it), "modify_intensity" trains with less intensity or \
volume, "active_recovery" is only easy work (Z1-Z2, RPE <= 4), "rest" has no blocks.
- If the planned session is "rest", keep the rest day: decision_status "rest", no blocks.
- Never add more total minutes than the planned session, minus volume_reduction_pct.
- With HYBRID_SPACING, no leg (pierna) strength today.
- Sports guidance only: never diagnose, name conditions or mention medication or treatments.
- Ground every claim in the evidence. cited_chunk_ids must be chunk_ids from the evidence.
- Use only the numbers given. Do not invent baselines or figures.
- Write session_title, target_intensity and coach_rationale in Spanish (es-ES), plain and \
direct, at most 6 sentences in coach_rationale. The athlete reads them: never write chunk_ids, \
flag names or field names there; citations go only in cited_chunk_ids."""

_BLOCK_SCHEMA: dict[str, Any] = {
    "type": "object",
    "additionalProperties": False,
    "required": [
        "block_type",
        "discipline",
        "duration_min",
        "zone",
        "target_rpe",
        "muscle_groups",
    ],
    "properties": {
        "block_type": {
            "type": "string",
            "enum": ["warmup", "main", "cooldown", "strength", "mobility"],
        },
        "discipline": {"type": "string", "enum": ["running", "strength", "mobility"]},
        "duration_min": {"type": "integer"},
        "zone": {"type": ["string", "null"], "enum": ["Z1", "Z2", "Z3", "Z4", "Z5", None]},
        "target_rpe": {"type": "integer"},
        "muscle_groups": {
            "type": "array",
            "items": {"type": "string", "enum": [g.value for g in MuscleGroup]},
        },
    },
}

DRAFT_SCHEMA: dict[str, Any] = {
    "type": "object",
    "additionalProperties": False,
    "required": [
        "decision_status",
        "discipline",
        "session_title",
        "target_intensity",
        "workout_blocks",
        "coach_rationale",
        "cited_chunk_ids",
    ],
    "properties": {
        "decision_status": {
            "type": "string",
            "enum": ["maintain_plan", "modify_intensity", "active_recovery", "rest"],
        },
        "discipline": {"type": "string", "enum": ["running", "strength", "hybrid", "rest"]},
        "session_title": {"type": "string"},
        "target_intensity": {"type": "string"},
        "workout_blocks": {"type": "array", "items": _BLOCK_SCHEMA},
        "coach_rationale": {"type": "string"},
        "cited_chunk_ids": {"type": "array", "items": {"type": "string"}},
    },
}


def _round(value: float | None) -> float | None:
    return None if value is None else round(value, 2)


def build_user_prompt(
    context: CoachContext, safety: SafetyDecision, evidence: list[RetrievedChunk]
) -> str:
    """Numeric, identifier-free payload (RNF-04 PII stripping)."""
    plan = context.session
    hybrid = SafetyFlag.HYBRID_SPACING in safety.flags
    nutrition = context.nutrition_rest if plan.kind == "rest" else context.nutrition_planned
    intake = context.intake_today
    payload = {
        "planned_session": {
            "kind": plan.kind,
            "run_duration_min": plan.run_duration_min,
            "blocks": [
                b.model_dump(mode="json") for b in planned_blocks(plan, hybrid_spacing=hybrid)
            ],
        },
        "safety_decision": {
            "flags": [flag.value for flag in safety.flags],
            "max_allowed_zone": safety.max_allowed_zone,
            "max_allowed_rpe": safety.max_allowed_rpe,
            "volume_reduction_pct": safety.volume_reduction_pct,
            "medical_referral_advisory": safety.medical_referral_advisory,
        },
        "metrics": {
            "history_days": context.history_days,
            "hrv_status": context.hrv.hrv_status,
            "hrv_z_score_today": _round(context.hrv.z_score_today),
            "rhr_delta_bpm": _round(context.hrv.rhr_delta_bpm),
            "sleep_hours_today": _round(context.sleep_hours_today),
            "sleep_3d_avg": _round(context.sleep_3d_avg),
            "acwr": _round(context.load.acwr),
            "monotony_7d": _round(context.load.monotony_7d),
            "last_session_rpe": context.last_session_rpe,
            "post_session_rating_1_5": context.post_session_rating,
            "pa_hr_drift_pct": _round(context.running_eff.pa_hr_pct)
            if context.running_eff
            else None,
            "fitness_score": _round(context.fitness_score),
        },
        "nutrition_targets": {
            "kcal_today": nutrition.kcal_today,
            "carbs_g": nutrition.carbs_g,
            "protein_g": nutrition.protein_g,
            "pre_workout_cho_g_range": nutrition.pre_workout_cho_g_range,
            "intra_cho_g_per_h_range": nutrition.planned_intra_cho_g_per_h_range,
            "intake_so_far_carbs_g_per_kg": round(intake.carbs_g / context.weight_kg, 2)
            if intake
            else None,
        },
        "evidence": [
            {
                "chunk_id": c.chunk_id,
                "source_title": c.source_title,
                "section_title": c.section_title,
                "content": c.content,
            }
            for c in evidence
        ],
    }
    return json.dumps(payload, ensure_ascii=False)


@dataclass(frozen=True)
class CoachResult:
    draft: CoachDraft
    outcome: Outcome
    violations: tuple[str, ...]


def _parse(raw: str) -> tuple[CoachDraft | None, list[str]]:
    try:
        return CoachDraft.model_validate_json(raw), []
    except ValidationError as error:
        return None, [f"SCHEMA: {e['loc']} {e['msg']}" for e in error.errors()[:5]]


def _finalize(draft: CoachDraft, safety: SafetyDecision) -> CoachDraft:
    if safety.medical_referral_advisory and REFERRAL_NOTICE not in draft.coach_rationale:
        rationale = f"{draft.coach_rationale} {REFERRAL_NOTICE}"
        return draft.model_copy(update={"coach_rationale": rationale})
    return draft


def run_coach(
    context: CoachContext,
    safety: SafetyDecision,
    evidence: list[RetrievedChunk],
    llm: LLMClient,
) -> CoachResult:
    """One draft plus one repair attempt; otherwise the deterministic fallback."""
    retrieved_ids = [c.chunk_id for c in evidence]
    user_prompt = build_user_prompt(context, safety, evidence)
    violations: list[str] = []
    for attempt in range(MAX_ATTEMPTS):
        prompt = user_prompt
        if violations:
            prompt += "\n\nYour previous draft was rejected. Fix: " + "; ".join(violations)
        # Provider errors (bad key, quota) propagate: a silent fallback would hide them.
        raw = llm.complete_json(SYSTEM_PROMPT, prompt, DRAFT_SCHEMA)
        draft, violations = _parse(raw)
        if draft is None:
            continue
        draft = ground_citations(draft, retrieved_ids)
        violations = check_draft(draft, context, safety)
        if not violations:
            outcome: Outcome = "accepted" if attempt == 0 else "repaired"
            return CoachResult(_finalize(draft, safety), outcome, ())
    fallback = fallback_draft(context, safety, retrieved_ids[:FALLBACK_CITATIONS])
    return CoachResult(fallback, "fallback", tuple(violations))
