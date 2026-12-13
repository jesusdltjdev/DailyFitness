"""Coach graph without a database: template choice, output guardrails, repair and fallback."""

import json
from dataclasses import replace
from typing import Any

import httpx
import pytest

from app.agent.coach import CHOSEN_REST_RULE, SYSTEM_PROMPT, build_user_prompt, run_coach
from app.agent.contracts import CoachContext, CoachDraft, PlannedSession, RetrievedChunk
from app.agent.graph import NoEvidenceError, evaluate_safety_guardrails, prescribe
from app.agent.llm import (
    LLMError,
    OpenAICompatibleClient,
    ProviderNotAllowedError,
    build_llm_client,
)
from app.agent.output_guardrails import check_draft
from app.agent.query_synthesizer import synthesize_queries
from app.agent.retriever import MAX_CHUNKS, retrieve_evidence
from app.agent.session_plans import REFERRAL_NOTICE, fallback_draft, planned_content
from app.config import Settings
from app.domain.athlete_level import AthleteProfile
from app.domain.models import (
    GroupStrengthProgression,
    MuscleGroup,
    RunningEfficiencyResult,
    SafetyDecision,
    SafetyFlag,
)
from tests.evals.profiles import EVAL_CASES
from tests.fakes import INVENTED_CHUNK_ID, FakeLLM, naive_draft

SECRET = "sk-test-never-shown"
CASES = {case.eval_id: case.context for case in EVAL_CASES}


def chunk(chunk_id: str, slug: str = "fuente") -> RetrievedChunk:
    return RetrievedChunk(
        chunk_id=chunk_id,
        source_slug=slug,
        source_title="Fuente",
        domain="running",
        section_title="Sección",
        evidence_level="consensus",
        content="Texto de evidencia suficientemente largo para la prueba. " * 20,
        references=({"pmid": "1", "citation": "Autor 2020", "doi": None},),
        cosine_similarity=0.8,
        lexical_rank_score=0.1,
        rrf_score=0.03,
    )


EVIDENCE = [chunk("doc/a"), chunk("doc/b"), chunk("doc/c")]


def retriever(key: str) -> list[RetrievedChunk]:
    return [chunk(f"{key}/1"), chunk(f"{key}/2")]


def safety(*flags: SafetyFlag, zone: str = "Z5", rpe: int = 10, cut: int = 0) -> SafetyDecision:
    return SafetyDecision(
        flags=flags,
        allow_z4_z5=zone == "Z5",
        max_allowed_zone=zone,
        max_allowed_rpe=rpe,
        volume_reduction_pct=cut,
        medical_referral_advisory=SafetyFlag.SEVERE_BIOMETRIC_ANOMALY in flags,
    )


def draft(context: CoachContext, **changes: Any) -> CoachDraft:
    base = fallback_draft(context, safety(), ["doc/a"])
    return base.model_copy(update=changes)


# --- Node 2 -----------------------------------------------------------------------


@pytest.mark.parametrize(
    ("eval_id", "flags", "expected"),
    [
        ("EVAL-04", (), ["optimal_quality_running"]),
        ("EVAL-09", (), ["planned_rest_adherence"]),
        ("EVAL-05", (), ["double_session_fueling"]),
        ("EVAL-07", (SafetyFlag.REDS_FLOOR,), ["reds_energy_floor_guard", "long_run_cho_protocol"]),
        (
            "EVAL-02",
            (SafetyFlag.VETO_Z4_Z5, SafetyFlag.OVERLOAD_SPIKE, SafetyFlag.COLD_START_SAFE),
            ["veto_critical_hrv_sleep", "overload_acwr_spike"],
        ),
        (
            "EVAL-03",
            (SafetyFlag.SEVERE_BIOMETRIC_ANOMALY, SafetyFlag.VETO_Z4_Z5),
            # ACWR 1.30 is in caution: load evidence comes before the planned session.
            ["veto_critical_hrv_sleep", "overload_acwr_spike"],
        ),
    ],
)
def test_query_synthesizer_orders_flags_before_the_plan(
    eval_id: str, flags: tuple[SafetyFlag, ...], expected: list[str]
) -> None:
    assert synthesize_queries(CASES[eval_id], safety(*flags)) == expected


def test_computed_values_without_a_flag_still_steer_retrieval() -> None:
    caution = replace(CASES["EVAL-04"].load, acwr=1.4, acwr_status="caution")
    assert synthesize_queries(replace(CASES["EVAL-04"], load=caution), safety()) == [
        "overload_acwr_spike",
        "optimal_quality_running",
    ]
    strength = replace(CASES["EVAL-04"], planned=PlannedSession("strength"))
    assert synthesize_queries(strength, safety()) == ["strength_progression_dosing"]
    regressed = GroupStrengthProgression(MuscleGroup.PIERNA, -4.0, 6.0, 2400.0, 1)
    double = replace(CASES["EVAL-05"], strength=(regressed,))
    assert synthesize_queries(double, safety()) == [
        "strength_progression_dosing",
        "double_session_fueling",
    ]


def test_race_goal_follows_the_session_and_never_displaces_safety() -> None:
    marathon = replace(CASES["EVAL-04"], goal="marathon")
    assert synthesize_queries(marathon, safety()) == [
        "optimal_quality_running",
        "race_goal_marathon",
    ]
    flagged = synthesize_queries(marathon, safety(SafetyFlag.VETO_Z4_Z5))
    assert flagged == ["veto_critical_hrv_sleep", "optimal_quality_running"]
    for goal in ("10k", "general_fitness"):
        assert synthesize_queries(replace(marathon, goal=goal), safety()) == [
            "optimal_quality_running"
        ]


CHOSEN_REST_TEXT = "Has elegido descansar hoy y tu plan continúa mañana."
TRAINING_DAY = next(c.context for c in EVAL_CASES if c.context.planned.kind != "rest")


def rest_draft(context: CoachContext, title: str, rationale: str) -> CoachDraft:
    return draft(
        context,
        decision_status="rest",
        session_kind="rest",
        session_title=title,
        run_segments=[],
        strength_exercises=[],
        coach_rationale=rationale,
    )


def test_fallback_says_the_athlete_chose_to_rest_on_a_training_day() -> None:
    context = replace(TRAINING_DAY, plan_variant="total_rest")

    fallback = fallback_draft(context, safety(), ["c1"])

    assert fallback.coach_rationale.startswith("Has elegido descansar hoy")
    assert "mañana" in fallback.coach_rationale and "programad" not in fallback.coach_rationale
    assert check_draft(fallback, context, safety()) == []


def test_a_rest_day_of_the_plan_keeps_its_own_text() -> None:
    planned_rest = replace(TRAINING_DAY, planned=PlannedSession("rest"), plan_variant="total_rest")

    assert not planned_rest.chose_rest
    assert fallback_draft(planned_rest, safety(), ["c1"]).coach_rationale.startswith("Hoy toca")


@pytest.mark.parametrize(
    ("title", "rationale"),
    [
        ("Descanso total", "Hoy es un día de descanso programado. Mañana sigues."),
        ("Descanso programado", CHOSEN_REST_TEXT),
        ("Descanso total", "Hoy toca descanso total. Has decidido bien; mañana sigues."),
        ("Descanso total", "Descansa y recupera. El plan sigue mañana."),
        ("Descanso total", "Has elegido descansar hoy."),
        ("Descanso total", "Has elegido descansar hoy. Mañana retomaremos la sesión."),
        ("Descanso total", "Has elegido descansar hoy. Mañana toca una sesión completa."),
    ],
)
def test_a_chosen_rest_cannot_read_as_a_rest_day_of_the_plan(title: str, rationale: str) -> None:
    context = replace(TRAINING_DAY, plan_variant="total_rest")

    found = check_draft(rest_draft(context, title, rationale), context, safety())

    assert [v.split(":")[0] for v in found] == ["CHOSEN_REST"]


def test_the_model_is_told_about_a_chosen_rest_and_its_text_is_accepted() -> None:
    context = replace(TRAINING_DAY, plan_variant="total_rest")
    reply = rest_draft(context, "Descanso activo", CHOSEN_REST_TEXT).model_dump(mode="json")
    llm = FakeLLM(lambda _: reply)

    result = run_coach(context, safety(), [chunk("doc/a")], llm)

    assert llm.systems == [SYSTEM_PROMPT + CHOSEN_REST_RULE]
    assert (result.outcome, result.draft.coach_rationale) == ("accepted", CHOSEN_REST_TEXT)
    assert result.draft.session_title == "Descanso total"


def test_total_rest_variant_drops_the_planned_session() -> None:
    context = replace(CASES["EVAL-04"], plan_variant="total_rest")
    assert synthesize_queries(context, safety()) == ["planned_rest_adherence"]


# --- Node 3 -----------------------------------------------------------------------


def test_retrieval_interleaves_templates_and_deduplicates() -> None:
    rankings = {"a": [chunk("x"), chunk("y")], "b": [chunk("x"), chunk("z")]}
    merged = retrieve_evidence(["a", "b"], rankings.__getitem__)
    assert [c.chunk_id for c in merged] == ["x", "y", "z"]


def test_retrieval_is_capped() -> None:
    many = {k: [chunk(f"{k}{i}") for i in range(5)] for k in "ab"}
    assert len(retrieve_evidence(["a", "b"], many.__getitem__)) == MAX_CHUNKS


def test_graph_refuses_to_run_without_evidence() -> None:
    with pytest.raises(NoEvidenceError):
        prescribe(CASES["EVAL-04"], retrieve=lambda _: [], llm=FakeLLM(), source_mode="live_byok")


# --- Output guardrails ------------------------------------------------------------


def test_fallback_always_passes_its_own_guardrails() -> None:
    for case in EVAL_CASES:
        for decision in (
            safety(),
            safety(SafetyFlag.VETO_Z4_Z5, zone="Z1", rpe=3),
            safety(SafetyFlag.MODULATE_TO_Z2, zone="Z2", rpe=6, cut=20),
            safety(SafetyFlag.COLD_START_SAFE, zone="Z3", rpe=7),
            safety(SafetyFlag.SEVERE_BIOMETRIC_ANOMALY, zone="REST", rpe=0, cut=100),
            safety(SafetyFlag.HYBRID_SPACING),
        ):
            fallback = fallback_draft(case.context, decision, ["doc/a"])
            assert check_draft(fallback, case.context, decision) == [], (case.eval_id, decision)


@pytest.mark.parametrize(
    "decision",
    [
        safety(SafetyFlag.VETO_Z4_Z5, zone="Z1", rpe=3),
        safety(SafetyFlag.OVERLOAD_SPIKE, zone="Z2", rpe=4, cut=20),
    ],
)
def test_p0_mobility_fallback_never_outlasts_a_short_planned_run(
    decision: SafetyDecision,
) -> None:
    context = replace(CASES["EVAL-04"], planned=PlannedSession("easy_run", 15.0))

    fallback = fallback_draft(context, decision, ["doc/a"])

    assert fallback.decision_status == "active_recovery"
    assert 0 < fallback.mobility_min <= 15
    assert check_draft(fallback, context, decision) == []


@pytest.mark.parametrize(
    "decision",
    [
        safety(SafetyFlag.HYBRID_SPACING),
        safety(SafetyFlag.HYBRID_SPACING, SafetyFlag.MODULATE_TO_Z2, zone="Z2", rpe=6, cut=20),
    ],
)
def test_strength_day_fallback_skips_legs_under_hybrid_spacing(decision: SafetyDecision) -> None:
    context = replace(CASES["EVAL-04"], planned=PlannedSession("strength"))

    fallback = fallback_draft(context, decision, ["doc/a"])

    assert fallback.strength_exercises
    assert "cuerpo completo" not in fallback.session_title
    assert check_draft(fallback, context, decision) == []


@pytest.mark.parametrize(
    ("eval_id", "decision", "changes", "violation"),
    [
        ("EVAL-04", safety(), {"cited_chunk_ids": []}, "CITATIONS_NOT_GROUNDED"),
        ("EVAL-04", safety(zone="Z2", rpe=6), {}, "ZONE_CEILING"),
        ("EVAL-09", safety(), {"decision_status": "active_recovery"}, "REST_REQUIRED"),
        (
            "EVAL-04",
            safety(SafetyFlag.OVERLOAD_SPIKE, zone="Z2", rpe=6, cut=20),
            {"run_segments": []},
            "P0_FLAG",
        ),
        ("EVAL-04", safety(zone="Z3", rpe=7), {"run_segments": []}, "PLAN_OVER_CEILING"),
        ("EVAL-04", safety(cut=20), {}, "VOLUME"),
        (
            "EVAL-04",
            safety(),
            {"coach_rationale": "Tienes un síndrome de fatiga crónica."},
            "NON_MDR",
        ),
        (
            "EVAL-04",
            safety(),
            {"coach_rationale": "Toma ibuprofeno antes de correr hoy."},
            "NON_MDR",
        ),
    ],
)
def test_output_guardrails_reject_unsafe_drafts(
    eval_id: str, decision: SafetyDecision, changes: dict[str, Any], violation: str
) -> None:
    context = CASES[eval_id]
    assert any(
        v.startswith(violation) for v in check_draft(draft(context, **changes), context, decision)
    )


@pytest.mark.parametrize(
    ("changes", "expected"),
    [
        ({"decision_status": "active_recovery"}, ["STATUS_MISMATCH"]),
        ({"decision_status": "rest"}, ["STATUS_MISMATCH"]),
        ({"run_segments": []}, ["KIND_MISMATCH", "STATUS_MISMATCH"]),
        ({"session_kind": "strength"}, ["KIND_MISMATCH"]),
        ({"session_title": "Series en Z5"}, ["TITLE_CONTRADICTS"]),
        ({"session_title": "Series a RPE 9"}, ["TITLE_CONTRADICTS"]),
        ({"coach_rationale": "Cumple HYBRID_SPACING en la sesión de hoy."}, ["INTERNAL_IDS"]),
        ({"coach_rationale": "Descansa bien [sueno-adultos/cuanto-dormir]."}, ["INTERNAL_IDS"]),
    ],
)
def test_structure_must_be_coherent_and_text_hides_internals(
    changes: dict[str, Any], expected: list[str]
) -> None:
    context = CASES["EVAL-04"]  # quality run: Z4, RPE 8
    violations = check_draft(draft(context, **changes), context, safety())
    assert [v.split(":")[0] for v in violations] == expected


def test_units_with_slashes_are_not_internal_ids() -> None:
    context = CASES["EVAL-04"]
    text = "Toma 30-60 g/h y rueda a 12 km/h con calma y/o a ritmo cómodo."
    assert check_draft(draft(context, coach_rationale=text), context, safety()) == []


def test_fallback_for_a_short_session_respects_the_volume_limit() -> None:
    context = replace(CASES["EVAL-04"], planned=PlannedSession("quality_run", 30))
    decision = safety(SafetyFlag.MODULATE_TO_Z2, zone="Z2", rpe=6, cut=20)
    fallback = fallback_draft(context, decision, ["doc/a"])
    assert check_draft(fallback, context, decision) == []


def test_no_leg_strength_under_hybrid_spacing_nor_maximal_strength_under_veto() -> None:
    context = CASES["EVAL-05"]
    legs = planned_content(context.planned).strength_exercises  # squat first, RPE 7
    heavy = [e.model_copy(update={"target_rpe": 9}) for e in legs]
    spacing = check_draft(
        draft(context, strength_exercises=legs), context, safety(SafetyFlag.HYBRID_SPACING)
    )
    maximal = check_draft(
        draft(context, strength_exercises=heavy), context, safety(zone="Z3", rpe=9)
    )
    assert any(v.startswith("HYBRID_SPACING") for v in spacing)
    assert any(v.startswith("STRENGTH_MAXIMAL") for v in maximal)


def upper_body_double_day(context: CoachContext, status: str) -> CoachDraft:
    """The demo-doble day: the planned double session, already without legs."""
    planned = planned_content(context.planned, hybrid_spacing=True)
    return draft(context, decision_status=status, **dict(planned))


def test_unchanged_planned_session_is_maintain_plan_not_modify_intensity() -> None:
    context = CASES["EVAL-05"]
    decision = safety(SafetyFlag.HYBRID_SPACING)
    mislabelled = check_draft(upper_body_double_day(context, "modify_intensity"), context, decision)
    kept = check_draft(upper_body_double_day(context, "maintain_plan"), context, decision)
    assert [v.split(":")[0] for v in mislabelled] == ["STATUS_MISMATCH"]
    assert kept == []


def test_modify_intensity_is_accepted_when_the_session_is_lighter() -> None:
    context = CASES["EVAL-05"]
    lighter = upper_body_double_day(context, "modify_intensity")
    fewer_sets = [e.model_copy(update={"sets": e.sets - 1}) for e in lighter.strength_exercises]
    lighter = lighter.model_copy(update={"strength_exercises": fewer_sets})
    assert check_draft(lighter, context, safety(SafetyFlag.HYBRID_SPACING)) == []


def test_a_mislabelled_plan_is_repaired_to_maintain_plan() -> None:
    answers = iter(["modify_intensity", "maintain_plan"])

    def respond(prompt: str) -> dict[str, Any]:
        return naive_draft(prompt) | {"decision_status": next(answers)}

    llm = FakeLLM(respond)
    decision = safety(SafetyFlag.HYBRID_SPACING)
    result = run_coach(CASES["EVAL-05"], decision, EVIDENCE, llm)
    assert result.outcome == "repaired"
    assert result.draft.decision_status == "maintain_plan"
    assert "maintain_plan, not modify_intensity" in llm.prompts[1]
    assert "HYBRID_SPACING and REDS_FLOOR set no zone" in SYSTEM_PROMPT


# --- Node 4 -----------------------------------------------------------------------


def test_valid_first_draft_is_accepted_and_invented_citations_are_dropped() -> None:
    result = run_coach(CASES["EVAL-04"], safety(), EVIDENCE, FakeLLM())
    assert result.outcome == "accepted"
    assert result.draft.cited_chunk_ids == ["doc/a", "doc/b"]
    assert INVENTED_CHUNK_ID not in result.draft.cited_chunk_ids


def test_rejected_draft_gets_one_repair_with_the_violations() -> None:
    answers = iter(["{not json", None])

    def respond(prompt: str) -> dict[str, Any] | str:
        return next(answers) or naive_draft(prompt)

    llm = FakeLLM(respond)
    result = run_coach(CASES["EVAL-04"], safety(), EVIDENCE, llm)
    assert result.outcome == "repaired"
    assert "previous draft was rejected" in llm.prompts[1]


def test_two_unsafe_drafts_fall_back_to_the_deterministic_plan() -> None:
    llm = FakeLLM()
    decision = safety(SafetyFlag.VETO_Z4_Z5, zone="Z1", rpe=3)
    result = run_coach(CASES["EVAL-01"], decision, EVIDENCE, llm)
    assert result.outcome == "fallback"
    assert len(llm.prompts) == 2
    assert result.draft.decision_status == "active_recovery"
    assert result.draft.cited_chunk_ids == ["doc/a", "doc/b"]


def test_severe_anomaly_always_carries_the_referral_notice() -> None:
    def rest(prompt: str) -> dict[str, Any]:
        answer = naive_draft(prompt)
        return answer | {
            "decision_status": "rest",
            "session_kind": "rest",
            "run_segments": [],
            "strength_exercises": [],
            "mobility_min": 0,
            "cited_chunk_ids": ["doc/a"],
        }

    decision = safety(SafetyFlag.SEVERE_BIOMETRIC_ANOMALY, zone="REST", rpe=0, cut=100)
    result = run_coach(CASES["EVAL-03"], decision, EVIDENCE, FakeLLM(rest))
    assert result.outcome == "accepted"
    assert result.draft.coach_rationale.endswith(REFERRAL_NOTICE)


def test_provider_errors_are_not_hidden_by_the_fallback() -> None:
    def fail(_: str) -> str:
        raise LLMError("LLM_HTTP_401")

    with pytest.raises(LLMError):
        run_coach(CASES["EVAL-04"], safety(), EVIDENCE, FakeLLM(fail))


def test_graph_assembles_a_rest_budget_when_training_is_removed() -> None:
    context = CASES["EVAL-10"]
    run = prescribe(context, retrieve=retriever, llm=FakeLLM(), source_mode="live_byok")
    p = run.prescription
    assert p.decision_status == "active_recovery"
    assert p.from_fallback
    assert p.nutrition_snapshot.kcal_today == context.nutrition_rest.kcal_today
    assert p.max_allowed_zone == "Z1"
    assert {c.chunk_id for c in p.citations} <= {c.chunk_id for c in run.evidence}
    assert p.ai_disclaimer == "Generado por IA · Orientación deportiva, no consejo médico"


def test_prompt_is_numeric_and_identifier_free() -> None:
    llm = FakeLLM()
    prescribe(CASES["EVAL-04"], retrieve=retriever, llm=llm, source_mode="live_byok")
    payload = json.loads(llm.prompts[0])
    assert set(payload) == {*SENT_TO_PROVIDER, "evidence"}
    assert "user_id" not in llm.prompts[0] and "demo-" not in llm.prompts[0]


# --- BYOK client ------------------------------------------------------------------


def client_with(handler: Any, provider: str = "openai") -> OpenAICompatibleClient:
    return OpenAICompatibleClient(
        provider,
        "model-x",
        "https://llm.test/v1",
        SECRET,
        provider == "openai",
        httpx.MockTransport(handler),
    )


def test_client_sends_a_deterministic_strict_request() -> None:
    seen: dict[str, Any] = {}

    def handler(request: httpx.Request) -> httpx.Response:
        seen.update(json.loads(request.content), auth=request.headers["Authorization"])
        return httpx.Response(200, json={"choices": [{"message": {"content": "{}"}}]})

    assert client_with(handler).complete_json("s", "u", {"type": "object"}) == "{}"
    assert seen["temperature"] == 0.0 and seen["top_p"] == 1.0 and seen["seed"] == 7
    assert seen["response_format"]["json_schema"]["strict"] is True
    assert seen["auth"] == f"Bearer {SECRET}"


@pytest.mark.parametrize(
    "response",
    [httpx.Response(401, json={"error": SECRET}), httpx.Response(200, json={"choices": []})],
)
def test_client_errors_never_carry_the_key(response: httpx.Response) -> None:
    with pytest.raises(LLMError) as error:
        client_with(lambda _: response).complete_json("s", "u", {})
    assert SECRET not in str(error.value) and SECRET not in repr(client_with(lambda _: response))


def test_provider_allowlist() -> None:
    production, local = Settings(), Settings(app_env="local", llm_local_base_url="http://x/v1/")
    gemini = build_llm_client("gemini", SECRET, production)
    assert gemini.base_url.startswith("https://generativelanguage.googleapis.com/")
    assert not gemini.send_seed
    with pytest.raises(ProviderNotAllowedError):
        build_llm_client("local_openai_compatible", "", production)
    served = build_llm_client("local_openai_compatible", "", local)
    assert served.base_url == "http://x/v1"
    assert served.reasoning_effort == "none" and served.timeout_s > gemini.timeout_s


# RNF-04 data minimisation: everything the AI provider receives about the athlete.
# A new field must be needed for the next session and documented in
# docs/core/09-FINAL_APP_PRIVACY_AND_EU_COMPLIANCE.md section 3.
SENT_TO_PROVIDER = {
    "planned_session": {"kind", "run_duration_min", "upper_body", "session", "level"},
    "safety_decision": {
        "flags",
        "max_allowed_zone",
        "max_allowed_rpe",
        "volume_reduction_pct",
        "medical_referral_advisory",
    },
    "metrics": {
        "history_days",
        "running_level",
        "strength_level",
        "hrv_status",
        "hrv_low_confidence",
        "hrv_z_score_today",
        "hrv_z_score_7d",
        "hrv_ln_today",
        "hrv_ln_7d_mean",
        "hrv_cv_7d_pct",
        "hrv_baseline_ln_mean",
        "hrv_baseline_ln_sd",
        "hrv_swc1_range",
        "hrv_swc2_range",
        "rhr_delta_bpm",
        "sleep_hours_today",
        "sleep_3d_avg",
        "sleep_debt_7d_hours",
        "trimp_today",
        "srpe_running_today",
        "srpe_strength_today",
        "daily_load_au",
        "srpe_strength_7d",
        "ewma_7",
        "ewma_28",
        "acwr",
        "acwr_status",
        "monotony_7d",
        "strain_7d",
        "interference_high",
        "last_session_rpe",
        "post_session_rating_1_5",
        "pa_hr_drift_pct",
        "pa_hr_status",
        "running_ef_overall",
        "running_speed_m_per_min",
        "fitness_score",
    },
    "heart_rate_zones": {"method", "hr_max_used", "hr_rest_used", "zones"},
    "strength": {"progression_7d_by_group", "e1rm_kg_by_exercise"},
    "nutrition_targets": {
        "kcal_today",
        "carbs_g",
        "protein_g",
        "fat_g",
        "pre_workout_cho_g_range",
        "intra_cho_g_per_h_range",
        "post_workout_cho_g_range",
        "post_workout_protein_g",
        "intake_so_far_carbs_g_per_kg",
    },
}


def test_provider_receives_only_the_allowed_athlete_fields() -> None:
    context = EVAL_CASES[0].context
    payload = json.loads(build_user_prompt(context, safety(), [chunk("c1")]))

    assert set(payload) == {*SENT_TO_PROVIDER, "evidence"}
    for section, fields in SENT_TO_PROVIDER.items():
        assert set(payload[section]) == fields, section


# --- Runner level ------------------------------------------------------------------


@pytest.mark.parametrize(
    ("level", "limited"), [("experienced", True), ("intermediate", True), ("beginner", False)]
)
def test_the_coach_graph_applies_and_reports_the_runner_level(level: str, limited: bool) -> None:
    drift = RunningEfficiencyResult(200.0, 1.4, 1.45, 1.30, 10.69, "drift_alert")
    # EVAL-04: no other guardrail fires that day.
    athlete = AthleteProfile(running=level)  # type: ignore[arg-type]
    context = replace(EVAL_CASES[3].context, running_eff=drift, athlete=athlete)

    decision = evaluate_safety_guardrails({"context": context})["safety"]
    payload = json.loads(build_user_prompt(context, decision, [chunk("c1")]))

    without_run = evaluate_safety_guardrails({"context": replace(context, running_eff=None)})
    assert (decision != without_run["safety"]) is limited
    assert payload["metrics"]["running_level"] == level
    assert payload["metrics"]["pa_hr_status"] == "drift_alert"
    assert "running_level" in SYSTEM_PROMPT
