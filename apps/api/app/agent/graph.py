"""The 4-node coach graph (RF-07). Nodes 1-3 are deterministic; node 4 calls the LLM."""

from dataclasses import dataclass
from typing import TypedDict

from langgraph.graph import END, START, StateGraph
from langgraph.graph.state import CompiledStateGraph

from app.agent.coach import CoachResult, run_coach
from app.agent.contracts import (
    Citation,
    CoachContext,
    DailyPrescription,
    NutritionSnapshot,
    PhysiologySnapshot,
    Reference,
    RetrievedChunk,
    SourceMode,
)
from app.agent.llm import LLMClient
from app.agent.query_synthesizer import synthesize_queries
from app.agent.retriever import TemplateRetriever, retrieve_evidence
from app.agent.session_builder import build_session, summary_blocks, target_intensity
from app.domain.models import NutritionPlanResult, SafetyDecision
from app.domain.safety_guardrails import evaluate_safety_guardrails as evaluate_flags

EXCERPT_CHARS = 600


class CoachState(TypedDict, total=False):
    context: CoachContext
    safety: SafetyDecision
    template_keys: list[str]
    evidence: list[RetrievedChunk]
    result: CoachResult


@dataclass(frozen=True)
class CoachRun:
    prescription: DailyPrescription
    result: CoachResult
    template_keys: list[str]
    evidence: list[RetrievedChunk]


def _planned_nutrition(context: CoachContext) -> NutritionPlanResult:
    return context.nutrition_rest if context.session.kind == "rest" else context.nutrition_planned


def evaluate_safety_guardrails(state: CoachState) -> CoachState:
    """Node 1: binding flags from the deterministic domain engine, before any prompt."""
    context = state["context"]
    safety = evaluate_flags(
        history_days=context.history_days,
        hrv=context.hrv,
        load=context.load,
        running_eff=context.running_eff,
        nutrition=_planned_nutrition(context),
        sleep_hours_today=context.sleep_hours_today,
        sleep_3d_avg=context.sleep_3d_avg,
        last_session_rpe=context.last_session_rpe,
        post_session_rating=context.post_session_rating,
        runner_level=context.runner_level,
    )
    return {"safety": safety}


def _excerpt(text: str) -> str:
    if len(text) <= EXCERPT_CHARS:
        return text
    return text[:EXCERPT_CHARS].rsplit(" ", 1)[0] + "…"


def citation_of(chunk: RetrievedChunk) -> Citation:
    return Citation(
        chunk_id=chunk.chunk_id,
        source_title=chunk.source_title,
        section_title=chunk.section_title,
        excerpt=_excerpt(chunk.content),
        rrf_score=chunk.rrf_score,
        cosine_similarity=chunk.cosine_similarity,
        references=[Reference.model_validate(ref) for ref in chunk.references],
    )


def _nutrition(plan: NutritionPlanResult) -> NutritionSnapshot:
    return NutritionSnapshot(
        kcal_today=plan.kcal_today,
        protein_g=plan.protein_g,
        carbs_g=plan.carbs_g,
        fat_g=plan.fat_g,
        pre_workout_cho_g_range=plan.pre_workout_cho_g_range,
        planned_intra_cho_g_per_h_range=plan.planned_intra_cho_g_per_h_range,
        post_workout_cho_g_range=plan.post_workout_cho_g_range,
        post_workout_pro_g=plan.post_workout_pro_g,
        reds_floor_triggered=plan.reds_floor_triggered,
    )


def _physiology(context: CoachContext) -> PhysiologySnapshot:
    return PhysiologySnapshot(
        fitness_score=context.fitness_score,
        hrv_status=context.hrv.hrv_status,
        z_score_today=context.hrv.z_score_today,
        rhr_delta_bpm=context.hrv.rhr_delta_bpm,
        sleep_hours_today=context.sleep_hours_today,
        acwr=context.load.acwr,
        acwr_status=context.load.acwr_status,
        monotony_7d=context.load.monotony_7d,
        last_session_rpe=context.last_session_rpe,
        post_session_rating=context.post_session_rating,
        history_days=context.history_days,
    )


def assemble_prescription(
    state: CoachState, *, llm: LLMClient, source_mode: SourceMode
) -> DailyPrescription:
    context, safety, draft = state["context"], state["safety"], state["result"].draft
    by_id = {chunk.chunk_id: chunk for chunk in state["evidence"]}
    session = build_session(draft, context, safety)
    discipline = session.discipline
    # Training fuel only applies when there is training left in the day (CU-05).
    nutrition = context.nutrition_rest if discipline == "rest" else context.nutrition_planned
    return DailyPrescription(
        prescription_date=context.as_of,
        plan_variant=context.plan_variant,
        source_mode=source_mode,
        decision_status=draft.decision_status,
        discipline=discipline,
        session_title=draft.session_title,
        duration_min=session.duration_min,
        target_intensity=target_intensity(draft),
        max_allowed_zone=safety.max_allowed_zone,
        safety_flags=list(safety.flags),
        workout_blocks=summary_blocks(session, context.run_speed_m_per_min),
        training_session=session,
        nutrition_snapshot=_nutrition(nutrition),
        physiology_snapshot=_physiology(context),
        citations=[citation_of(by_id[cid]) for cid in draft.cited_chunk_ids],
        coach_rationale=draft.coach_rationale,
        llm_provider=llm.provider,
        llm_model=llm.model,
        template_keys=state["template_keys"],
        from_fallback=state["result"].outcome == "fallback",
    )


def build_coach_graph(retrieve: TemplateRetriever, llm: LLMClient) -> CompiledStateGraph:
    def synthesize(state: CoachState) -> CoachState:
        return {"template_keys": synthesize_queries(state["context"], state["safety"])}

    def retrieve_node(state: CoachState) -> CoachState:
        return {"evidence": retrieve_evidence(state["template_keys"], retrieve)}

    def coach_and_guardrail(state: CoachState) -> CoachState:
        return {"result": run_coach(state["context"], state["safety"], state["evidence"], llm)}

    graph = StateGraph(CoachState)
    graph.add_node("evaluate_safety_guardrails", evaluate_safety_guardrails)
    graph.add_node("synthesize_queries", synthesize)
    graph.add_node("retrieve_evidence", retrieve_node)
    graph.add_node("coach_and_guardrail", coach_and_guardrail)
    graph.add_edge(START, "evaluate_safety_guardrails")
    graph.add_edge("evaluate_safety_guardrails", "synthesize_queries")
    graph.add_edge("synthesize_queries", "retrieve_evidence")
    graph.add_edge("retrieve_evidence", "coach_and_guardrail")
    graph.add_edge("coach_and_guardrail", END)
    return graph.compile()


class NoEvidenceError(RuntimeError):
    """The knowledge base returned nothing: there is nothing to ground a prescription on."""


def prescribe(
    context: CoachContext,
    *,
    retrieve: TemplateRetriever,
    llm: LLMClient,
    source_mode: SourceMode,
) -> CoachRun:
    graph = build_coach_graph(_require_evidence(retrieve), llm)
    state: CoachState = graph.invoke({"context": context})
    return CoachRun(
        prescription=assemble_prescription(state, llm=llm, source_mode=source_mode),
        result=state["result"],
        template_keys=state["template_keys"],
        evidence=state["evidence"],
    )


def _require_evidence(retrieve: TemplateRetriever) -> TemplateRetriever:
    def guarded(template_key: str) -> list[RetrievedChunk]:
        chunks = retrieve(template_key)
        if not chunks:
            raise NoEvidenceError(template_key)
        return chunks

    return guarded
