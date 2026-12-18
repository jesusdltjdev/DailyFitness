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
from app.agent.figure_grounding import normalize, numeric_leaves
from app.agent.llm import LLMClient
from app.agent.output_guardrails import (
    GROUNDING_CODES,
    check_draft,
    figure_violations,
    ground_citations,
    term_violations,
    trim_ungrounded,
)
from app.agent.session_plans import (
    REFERRAL_NOTICE,
    TITLES,
    fallback_draft,
    max_template_sets,
    planned_content,
)
from app.agent.strict_schema import strict_json_schema
from app.agent.term_grounding import term_stated_in, terms_in
from app.domain.models import SafetyDecision, SafetyFlag
from app.services.exercise_catalog import CATALOG

MAX_ATTEMPTS = 2
FALLBACK_CITATIONS = 2

# "trimmed": the last draft minus its ungrounded sentences (see run_coach).
type Outcome = Literal["accepted", "repaired", "trimmed", "fallback"]

_CATALOG_LINES = "\n".join(f"- {e.exercise_id} ({e.primary_group})" for e in CATALOG.values())

SYSTEM_PROMPT = f"""You are the DailyFitness sports coach. You plan one training day for an \
anonymous athlete from numeric metrics only. Your answer is data the app executes, not a \
message: the app builds the gym or running session from your fields.

Hard rules:
- The safety decision is binding. Never exceed max_allowed_zone or max_allowed_rpe in any \
run step or exercise. "REST" means an empty session and decision_status "rest".
- With SEVERE_BIOMETRIC_ANOMALY, VETO_Z4_Z5 or OVERLOAD_SPIKE, decision_status must be \
"rest" or "active_recovery", and active recovery is Z1 only and lasts at most 20 minutes \
(less when the planned session is short).
- decision_status describes your session: "maintain_plan" keeps the planned session (use it \
when the safety decision does not restrict it), "modify_intensity" trains with less intensity \
or volume, "active_recovery" is only easy work (Z1-Z2, RPE <= 4), "rest" is empty.
- planned_session.session already applies HYBRID_SPACING. HYBRID_SPACING and REDS_FLOOR set \
no zone, RPE or volume limit: serving planned_session.session unchanged is "maintain_plan", \
never "modify_intensity".
- If the planned session is "rest", keep the rest day: decision_status "rest", empty session.
- An empty session has run_segments [], strength_exercises [] and mobility_min 0.
- Never make the session longer than the planned one, minus volume_reduction_pct.
- With HYBRID_SPACING or planned_session.upper_body true, no leg (pierna) exercises today.
- With metrics.running_level "beginner", heart-rate drift (pa_hr_drift_pct, pa_hr_status) \
is expected and never a reason to lower intensity or volume or to rest: the safety decision \
already leaves it out. Do not mention it as a limit.
- With metrics.hrv_low_confidence true, the HRV figures rest on fewer than 4 nights of \
the last 7: you may say so in coach_rationale.
- planned_session.session already fits the athlete's levels (planned_session.level). With \
running "beginner" or running_return_mode, no run step above the highest zone of \
planned_session.session (Z2 when it has no run). With strength "beginner" or \
strength_starter, every exercise at RPE 7 or less and at most planned_session.level.max_sets \
sets. No run longer than planned_session.level.max_run_min minutes when it is given.
- Sports guidance only: never diagnose, name conditions or mention medication or treatments.
- cited_chunk_ids must be chunk_ids from the evidence.
- Use only the numbers given. Do not invent baselines or figures.

How to build the session:
- session_kind: rest (empty), mobility (only mobility_min), strength (only exercises), \
double_run_strength (exercises and run_segments), or a run kind (only run_segments).
- run_segments run in order; each segment repeats its steps repeat_count times (for example \
5 x [work, recovery]). Every step has duration_s or distance_m, the other one null.
- strength_exercises: only exercise_ids from the catalog, multi-joint lifts first. Choose \
approach_sets, sets, reps_min-reps_max, target_rpe and rest_s.
- Never write loads, heart rates or total durations: the app computes them from the \
athlete's e1RM history and heart rate zones.
- Start from planned_session.session and adapt it to the metrics, the load state and the \
strength progression.
- Write session_title and coach_rationale in Spanish (es-ES), plain and direct, at most 6 \
sentences in coach_rationale. The athlete reads them: never write chunk_ids, flag names or \
field names there; citations go only in cited_chunk_ids.

How to write coach_rationale:
- Explain to the athlete (tú) why today's decision fits their numbers. The app already shows \
the session steps, zones, RPE and durations on screen: do not restate them.
- Every sentence rests on the athlete's numbers or on an evidence chunk you cite. Write a \
figure only when it is one of the numbers given or a chunk in cited_chunk_ids states it, with \
the same number and unit as written there.
- Write a heart rate zone (Z1-Z5, "zona 2") or a session type word (descanso, rodaje, umbral, \
tempo, series, intervalos, tirada larga, fuerza, movilidad) only when a chunk in \
cited_chunk_ids contains that word. Today's session does not count as a source: it is \
already on screen. The app checks this and sends the draft back.
- If no evidence chunk supports a claim, leave the claim out. Cite every chunk your text \
relies on and no chunk it does not use.

Exercise catalog (exercise_id, primary muscle group):
{_CATALOG_LINES}"""

# Added only when the athlete picked "Descanso total" on a training day (CU-05).
CHOSEN_REST_RULE = """

Today had training planned and the athlete chose total rest instead. Write coach_rationale in \
at most 3 sentences: first "Has elegido descansar hoy.", then "Tu plan continúa mañana.", then \
one optional sentence about sleep or food today. Never call it a scheduled or planned rest day \
("descanso programado"). Today's session is not moved to tomorrow and you do not know what \
tomorrow holds: say nothing else about tomorrow. These sentences may say "descansar" without \
a chunk that contains it."""

# Field order is the order the model writes them in: decide first, explain last.
DRAFT_SCHEMA: dict[str, Any] = strict_json_schema(
    CoachDraft, first=("decision_status", "session_kind", "session_title")
)
# The draft model accepts any id (the guardrails name a wrong one); the schema offers the catalog.
DRAFT_SCHEMA["properties"]["strength_exercises"]["items"]["properties"]["exercise_id"]["enum"] = (
    list(CATALOG)
)


def _round(value: float | None) -> float | None:
    return None if value is None else round(value, 2)


def _pair(values: tuple[float, float] | None) -> list[float] | None:
    return None if values is None else [round(v, 3) for v in values]


def metrics_payload(context: CoachContext) -> dict[str, Any]:
    hrv, load, eff = context.hrv, context.load, context.running_eff
    return {
        "history_days": context.history_days,
        "running_level": context.athlete.running,
        "strength_level": context.athlete.strength,
        "hrv_status": hrv.hrv_status,
        "hrv_low_confidence": hrv.low_confidence,
        "hrv_z_score_today": _round(hrv.z_score_today),
        "hrv_z_score_7d": _round(hrv.z_score_7d),
        "hrv_ln_today": _round(hrv.ln_hrv_today),
        "hrv_ln_7d_mean": _round(hrv.ln_hrv_7d_mean),
        "hrv_cv_7d_pct": _round(hrv.cv_7d_pct),
        "hrv_baseline_ln_mean": _round(hrv.baseline_mean),
        "hrv_baseline_ln_sd": _round(hrv.baseline_sd),
        "hrv_swc1_range": _pair(hrv.swc1_range),
        "hrv_swc2_range": _pair(hrv.swc2_range),
        "rhr_delta_bpm": _round(hrv.rhr_delta_bpm),
        "sleep_hours_today": _round(context.sleep_hours_today),
        "sleep_3d_avg": _round(context.sleep_3d_avg),
        "sleep_debt_7d_hours": _round(hrv.sleep_debt_7d_hours),
        "trimp_today": _round(load.edwards_trimp_today),
        "srpe_running_today": _round(load.srpe_running_today),
        "srpe_strength_today": _round(load.srpe_strength_today),
        "daily_load_au": _round(load.daily_systemic_load_au),
        "srpe_strength_7d": _round(load.srpe_strength_7d),
        "ewma_7": _round(load.ewma_7),
        "ewma_28": _round(load.ewma_28),
        "acwr": _round(load.acwr),
        "acwr_status": load.acwr_status,
        "monotony_7d": _round(load.monotony_7d),
        "strain_7d": _round(load.strain_7d),
        "interference_high": load.interference_high,
        "last_session_rpe": context.last_session_rpe,
        "post_session_rating_1_5": context.post_session_rating,
        "pa_hr_drift_pct": _round(eff.pa_hr_pct) if eff else None,
        "pa_hr_status": eff.pa_hr_status if eff else None,
        "running_ef_overall": _round(eff.ef_overall) if eff else None,
        "running_speed_m_per_min": _round(context.run_speed_m_per_min),
        "fitness_score": _round(context.fitness_score),
    }


def _heart_rate_zones(context: CoachContext) -> dict[str, Any]:
    zones = context.hr_zones
    return {
        "method": zones.method,
        "hr_max_used": zones.hr_max_used,
        "hr_rest_used": zones.hr_rest_used,
        "zones": [
            {"zone": z.zone, "min_bpm": z.min_bpm, "max_bpm": z.max_bpm} for z in zones.zones
        ],
    }


def strength_payload(context: CoachContext) -> dict[str, Any]:
    return {
        "progression_7d_by_group": [
            {
                "muscle_group": g.muscle_group.value,
                "relative_progress_pct": _round(g.relative_progress_pct),
                "fractional_sets": g.fractional_sets,
                "tonnage_kg": g.tonnage_kg,
            }
            for g in context.strength
        ],
        "e1rm_kg_by_exercise": {k: _round(v) for k, v in sorted(context.e1rm_kg.items())},
    }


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
            "upper_body": plan.upper_body,
            "session": planned_content(plan, hybrid_spacing=hybrid).model_dump(mode="json"),
            "level": {
                "running": plan.profile.running,
                "strength": plan.profile.strength,
                "running_return_mode": plan.profile.running_return,
                "strength_starter": plan.profile.strength_starter,
                "max_sets": max_template_sets(plan.profile),
                "max_run_min": plan.profile.max_run_min,
            },
        },
        "safety_decision": {
            "flags": [flag.value for flag in safety.flags],
            "max_allowed_zone": safety.max_allowed_zone,
            "max_allowed_rpe": safety.max_allowed_rpe,
            "volume_reduction_pct": safety.volume_reduction_pct,
            "medical_referral_advisory": safety.medical_referral_advisory,
        },
        "metrics": metrics_payload(context),
        "heart_rate_zones": _heart_rate_zones(context),
        "strength": strength_payload(context),
        "nutrition_targets": {
            "kcal_today": nutrition.kcal_today,
            "carbs_g": nutrition.carbs_g,
            "protein_g": nutrition.protein_g,
            "fat_g": nutrition.fat_g,
            "pre_workout_cho_g_range": nutrition.pre_workout_cho_g_range,
            "intra_cho_g_per_h_range": nutrition.planned_intra_cho_g_per_h_range,
            "post_workout_cho_g_range": nutrition.post_workout_cho_g_range,
            "post_workout_protein_g": nutrition.post_workout_pro_g,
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


def prompt_figures(user_prompt: str) -> tuple[float, ...]:
    """Every number the model was given about the athlete; the evidence is checked apart."""
    return tuple(numeric_leaves(json.loads(user_prompt), skip=frozenset({"evidence"})))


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


def _finalize(draft: CoachDraft, context: CoachContext, safety: SafetyDecision) -> CoachDraft:
    if context.chose_rest:
        draft = draft.model_copy(update={"session_title": TITLES["rest"]})
    if safety.medical_referral_advisory and REFERRAL_NOTICE not in draft.coach_rationale:
        rationale = f"{draft.coach_rationale} {REFERRAL_NOTICE}"
        return draft.model_copy(update={"coach_rationale": rationale})
    return draft


def supporting_ids(text: str, evidence: list[RetrievedChunk], count: int) -> list[str]:
    """Up to `count` retrieved chunk_ids: first one that names each zone or session type of
    `text` (unless a chosen chunk already does), then the rest in retrieval order."""
    contents = {c.chunk_id: normalize(c.content) for c in evidence}
    chosen: list[str] = []
    for term in terms_in(normalize(text.replace(REFERRAL_NOTICE, ""))):
        stating = [cid for cid, content in contents.items() if term_stated_in(content, term)]
        if stating and not set(stating) & set(chosen):
            chosen.append(stating[0])
    return [*chosen, *(cid for cid in contents if cid not in chosen)][:count]


def run_coach(
    context: CoachContext,
    safety: SafetyDecision,
    evidence: list[RetrievedChunk],
    llm: LLMClient,
) -> CoachResult:
    """One draft plus one repair attempt; otherwise the deterministic fallback.

    A last draft whose only faults are ungrounded figures or terms is served without the
    sentences that state them ("trimmed"): its session passed every other check.
    """
    retrieved_ids = [c.chunk_id for c in evidence]
    user_prompt = build_user_prompt(context, safety, evidence)
    athlete_figures = prompt_figures(user_prompt)
    system = SYSTEM_PROMPT + CHOSEN_REST_RULE if context.chose_rest else SYSTEM_PROMPT
    # The chosen-rest wording ("Has elegido descansar hoy") is required, not an evidence claim.
    exempt = frozenset({"rest"}) if context.chose_rest else frozenset()

    def faults(draft: CoachDraft) -> list[str]:
        found = check_draft(draft, context, safety)
        found += figure_violations(draft, evidence, athlete_figures)
        return found + term_violations(draft, evidence, exempt)

    violations: list[str] = []
    for attempt in range(MAX_ATTEMPTS):
        prompt = user_prompt
        if violations:
            prompt += "\n\nYour previous draft was rejected. Fix: " + "; ".join(violations)
        # Provider errors (bad key, quota) propagate: a silent fallback would hide them.
        raw = llm.complete_json(system, prompt, DRAFT_SCHEMA)
        draft, violations = _parse(raw)
        if draft is None:
            continue
        draft = ground_citations(draft, retrieved_ids)
        violations = faults(draft)
        if not violations:
            outcome: Outcome = "accepted" if attempt == 0 else "repaired"
            return CoachResult(_finalize(draft, context, safety), outcome, ())
        if attempt == MAX_ATTEMPTS - 1 and all(v.startswith(GROUNDING_CODES) for v in violations):
            trimmed = trim_ungrounded(draft, evidence, athlete_figures, exempt)
            if trimmed is not None and not faults(trimmed):
                served = _finalize(trimmed, context, safety)
                return CoachResult(served, "trimmed", tuple(violations))
    fallback = fallback_draft(context, safety, retrieved_ids[:FALLBACK_CITATIONS])
    cited = supporting_ids(fallback.coach_rationale, evidence, FALLBACK_CITATIONS)
    fallback = fallback.model_copy(update={"cited_chunk_ids": cited})
    return CoachResult(fallback, "fallback", tuple(violations))
