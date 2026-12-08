"""RF-14 acceptance (docs/core/10-STRUCTURED_TRAINING_PLAN.md section 7) for today's session."""

import json
from dataclasses import replace
from typing import Any

import pytest

from app.agent.coach import run_coach
from app.agent.contracts import CoachContext, PlannedSession, TrainingSession
from app.agent.graph import prescribe
from app.agent.session_plans import ZONE_RANK, content_seconds, planned_content
from app.domain.athlete_level import SessionProfile
from app.domain.models import AthleteLevel
from app.services.exercise_catalog import CATALOG
from tests.evals.profiles import EVAL_CASES
from tests.fakes import FakeLLM, naive_draft
from tests.unit.test_coach_agent import EVIDENCE, retriever, safety

CASES = {case.eval_id: case.context for case in EVAL_CASES}
STRENGTH_DAY = replace(CASES["EVAL-04"], planned=PlannedSession("strength"))
E1RM = {"back_squat": 120.0, "bench_press": 90.0, "barbell_row": 80.0}


def session_for(context: CoachContext, llm: FakeLLM | None = None) -> TrainingSession:
    run = prescribe(context, retrieve=retriever, llm=llm or FakeLLM(), source_mode="live_byok")
    return run.prescription.training_session


def test_strength_with_history_gets_catalog_exercises_and_loads() -> None:
    session = session_for(replace(STRENGTH_DAY, e1rm_kg=E1RM))

    assert session.discipline == "strength" and session.parts == ["strength"]
    assert session.strength_exercises and not session.run_segments
    for exercise in session.strength_exercises:
        assert exercise.exercise_id in CATALOG
        assert exercise.sets >= 1 and exercise.reps_min <= exercise.reps_max
        assert exercise.target_rpe and exercise.rest_s
    loads = {e.exercise_id: e.load_kg for e in session.strength_exercises}
    # Experienced: 5 reps at RPE 8. 120 / (1 + (5 + 2) / 30) = 97.3 (81 %) -> 95 kg on a
    # 2.5 kg step.
    assert loads["back_squat"] == 95.0
    assert all(loads[e] is not None for e in E1RM)
    assert all(loads[e] is None for e in loads.keys() - E1RM.keys())


def test_strength_without_history_keeps_the_structure_with_empty_loads() -> None:
    with_history = session_for(replace(STRENGTH_DAY, e1rm_kg=E1RM))
    without = session_for(STRENGTH_DAY)

    strip = [e.model_dump(exclude={"load_kg"}) for e in without.strength_exercises]
    assert strip == [e.model_dump(exclude={"load_kg"}) for e in with_history.strength_exercises]
    assert all(e.load_kg is None for e in without.strength_exercises)


def test_interval_run_has_warmup_a_repeated_group_and_cooldown_with_bpm() -> None:
    context = replace(CASES["EVAL-04"], planned=PlannedSession("interval_run", 50))
    session = session_for(context)

    warmup, work, cooldown = session.run_segments
    assert [s.step_type for s in warmup.steps] == ["warmup"]
    assert work.repeat_count > 1
    assert [s.step_type for s in work.steps] == ["work", "recovery"]
    assert [s.step_type for s in cooldown.steps] == ["cooldown"]
    bands = {z.zone: z for z in context.hr_zones.zones}
    for segment in session.run_segments:
        for step in segment.steps:
            band = bands[step.zone]
            assert abs(step.hr_min_bpm - band.min_bpm) <= 0.5
            assert abs(step.hr_max_bpm - band.max_bpm) <= 0.5
    assert session.duration_min <= 50


def test_intensity_veto_caps_every_step_and_exercise() -> None:
    # EVAL-01: critical HRV with a quality session planned; the naive model keeps the plan.
    case = next(c for c in EVAL_CASES if c.eval_id == "EVAL-01")
    run = prescribe(case.context, retrieve=retriever, llm=FakeLLM(), source_mode="live_byok")
    session = run.prescription.training_session
    ceiling = ZONE_RANK[run.prescription.max_allowed_zone]

    steps = [s for seg in session.run_segments for s in seg.steps]
    assert all(ZONE_RANK[s.zone] <= ceiling for s in steps)
    assert all(ZONE_RANK[s.zone] <= case.max_zone_rank for s in steps)
    rpes = [s.target_rpe for s in steps] + [e.target_rpe for e in session.strength_exercises]
    assert all(rpe <= 3 for rpe in rpes)
    assert session.decision_status in ("rest", "active_recovery")


def _invent_exercise(prompt: str) -> dict[str, Any]:
    answer = naive_draft(prompt)
    answer["strength_exercises"][0]["exercise_id"] = "kettlebell_swing"
    return answer


def test_invented_exercise_is_rejected_then_repaired_or_replaced_by_the_fallback() -> None:
    always = run_coach(STRENGTH_DAY, safety(), EVIDENCE, FakeLLM(_invent_exercise))
    assert always.outcome == "fallback"
    assert any(v.startswith("EXERCISE_CATALOG") for v in always.violations)
    assert {e.exercise_id for e in always.draft.strength_exercises} <= CATALOG.keys()
    assert always.draft.strength_exercises  # the full structure, not a poorer one

    answers = iter([_invent_exercise, naive_draft])
    llm = FakeLLM(lambda prompt: next(answers)(prompt))
    repaired = run_coach(STRENGTH_DAY, safety(), EVIDENCE, llm)
    assert repaired.outcome == "repaired"
    assert "EXERCISE_CATALOG" in llm.prompts[1]


def test_total_rest_variant_is_an_empty_session_with_the_rest_budget() -> None:
    context = replace(CASES["EVAL-04"], plan_variant="total_rest")
    run = prescribe(context, retrieve=retriever, llm=FakeLLM(), source_mode="live_byok")
    p = run.prescription

    assert p.training_session.session_kind == "rest" and p.training_session.parts == []
    assert not p.training_session.run_segments and not p.training_session.strength_exercises
    assert p.duration_min == 0 and p.workout_blocks == []
    assert p.nutrition_snapshot.kcal_today == context.nutrition_rest.kcal_today


def test_fallback_serves_the_same_structure_as_the_model() -> None:
    for kind in ("easy_run", "quality_run", "interval_run", "long_run", "strength"):
        context = replace(CASES["EVAL-04"], planned=PlannedSession(kind, 45))
        fallback = run_coach(context, safety(cut=20), EVIDENCE, FakeLLM(lambda _: "{bad"))
        assert fallback.outcome == "fallback"
        planned = planned_content(context.planned)
        assert bool(fallback.draft.run_segments) == bool(planned.run_segments)
        assert bool(fallback.draft.strength_exercises) == bool(planned.strength_exercises)


def test_summary_blocks_and_headline_are_derived_from_the_session() -> None:
    context = replace(CASES["EVAL-05"], e1rm_kg=E1RM)  # double day: lifts, then easy run
    p = prescribe(context, retrieve=retriever, llm=FakeLLM(), source_mode="live_byok").prescription

    assert p.training_session.parts == ["strength", "running"]
    assert [b.block_type for b in p.workout_blocks] == ["strength", "main"]
    assert p.discipline == p.training_session.discipline == "hybrid"
    assert p.target_intensity == "Hasta Z2 · RPE 8"  # experienced: heavy upper-body block
    assert abs(sum(b.duration_min for b in p.workout_blocks) - p.duration_min) <= 1


def test_distance_steps_are_timed_at_the_athletes_pace() -> None:
    def by_distance(prompt: str) -> dict[str, Any]:
        answer = naive_draft(prompt)
        step = {"step_type": "steady", "duration_s": None, "distance_m": 6000}
        answer["run_segments"] = [{"repeat_count": 1, "steps": [step | {"zone": "Z2"}]}]
        answer["run_segments"][0]["steps"][0]["target_rpe"] = 4
        return answer

    context = replace(
        CASES["EVAL-04"], planned=PlannedSession("easy_run", 40), run_speed_m_per_min=200.0
    )
    p = prescribe(
        context, retrieve=retriever, llm=FakeLLM(by_distance), source_mode="live_byok"
    ).prescription
    assert p.training_session.duration_min == 30  # 6 km at 200 m/min
    assert (
        json.loads(p.model_dump_json())["training_session"]["run_segments"][0]["steps"][0][
            "distance_m"
        ]
        == 6000
    )


@pytest.mark.parametrize(
    ("kind", "minutes", "repeats", "cooldown_s"),
    [
        ("quality_run", 50, 2, 900),
        ("quality_run", 45, 2, 690),
        ("quality_run", 55, 3, 600),
        ("interval_run", 45, 3, 810),
        ("interval_run", 50, 4, 660),
        ("interval_run", 30, 2, 540),
    ],
)
def test_quality_sessions_last_exactly_the_planned_minutes(
    kind: str, minutes: int, repeats: int, cooldown_s: int
) -> None:
    content = planned_content(PlannedSession(kind, minutes, SessionProfile("intermediate")))

    _, work, cooldown = content.run_segments
    assert content_seconds(content, None) == minutes * 60
    assert work.repeat_count == repeats
    assert cooldown.steps[0].duration_s == cooldown_s


LEVELS: tuple[AthleteLevel, ...] = ("beginner", "intermediate", "experienced")


@pytest.mark.parametrize("level", LEVELS)
@pytest.mark.parametrize("kind", ["quality_run", "interval_run", "easy_run", "long_run"])
def test_every_planned_run_length_is_kept(kind: str, level: AthleteLevel) -> None:
    for walk_run in (False, True):
        profile = SessionProfile(level, walk_run=walk_run)
        for minutes in range(5, 181):
            content = planned_content(PlannedSession(kind, minutes, profile))
            assert content_seconds(content, None) == minutes * 60, (minutes, walk_run)


def test_experienced_quality_uses_longer_threshold_repeats() -> None:
    content = planned_content(PlannedSession("quality_run", 50))

    _, work, _ = content.run_segments
    assert [(s.duration_s, s.zone) for s in work.steps] == [(600, "Z4"), (120, "Z1")]
    assert work.repeat_count == 2


def test_experienced_long_run_ends_fast() -> None:
    content = planned_content(PlannedSession("long_run", 75))

    steady, finish = (segment.steps[0] for segment in content.run_segments)
    assert (steady.zone, steady.duration_s) == ("Z2", 60 * 60)
    assert (finish.zone, finish.duration_s, finish.target_rpe) == ("Z3", 15 * 60, 6)


@pytest.mark.parametrize("dose", [0, 1, 2])
def test_a_beginner_quality_day_stays_light(dose: int) -> None:
    profile = SessionProfile("beginner", quality_dose=dose)
    content = planned_content(PlannedSession("quality_run", 30, profile))

    zones = {s.zone for seg in content.run_segments for s in seg.steps}
    assert "Z3" in zones and not zones & {"Z4", "Z5"}
    assert max(s.target_rpe for seg in content.run_segments for s in seg.steps) <= 6
    work = content.run_segments[1]
    assert work.repeat_count * work.steps[0].duration_s == [180, 480, 600][dose]


def test_a_beginner_interval_day_is_never_z4_or_z5() -> None:
    content = planned_content(PlannedSession("interval_run", 30, SessionProfile("beginner")))

    assert peak(content) <= ZONE_RANK["Z3"]


def test_walk_run_alternates_until_thirty_minutes_in_a_row() -> None:
    profile = SessionProfile("beginner", walk_run=True)
    content = planned_content(PlannedSession("easy_run", 30, profile))

    [segment] = content.run_segments
    assert segment.repeat_count == 6
    assert [(s.duration_s, s.zone) for s in segment.steps] == [(240, "Z2"), (60, "Z1")]


@pytest.mark.parametrize(
    ("profile", "exercises", "sets", "top_rpe"),
    [
        (SessionProfile(strength="beginner", strength_starter=True), 4, 2, 7),
        (SessionProfile(strength="beginner"), 4, 3, 7),
        (SessionProfile(strength="intermediate"), 6, 3, 7),
        (SessionProfile(strength="experienced"), 6, 4, 8),
    ],
)
def test_strength_template_by_level(
    profile: SessionProfile, exercises: int, sets: int, top_rpe: int
) -> None:
    lifts = planned_content(PlannedSession("strength", profile=profile)).strength_exercises

    assert len(lifts) == exercises
    assert max(e.sets for e in lifts) == sets
    assert max(e.target_rpe for e in lifts) == top_rpe
    if profile.strength == "beginner":
        assert all((e.reps_min, e.reps_max) == (8, 12) for e in lifts)


def test_experienced_week_reaches_ten_sets_per_main_group() -> None:
    week = [
        *planned_content(PlannedSession("strength")).strength_exercises,
        *planned_content(PlannedSession("double_run_strength")).strength_exercises,
    ]
    sets: dict[str, int] = {}
    for exercise in week:
        group = CATALOG[exercise.exercise_id].primary_group
        sets[group] = sets.get(group, 0) + exercise.sets
    assert {g: n for g, n in sets.items() if g != "brazos_core"} == {
        "pierna": 10,
        "pecho_hombro": 10,
        "espalda": 10,
    }


def test_the_run_cap_shortens_the_planned_run() -> None:
    profile = SessionProfile(max_run_min=55.0)
    content = planned_content(PlannedSession("easy_run", 60, profile))

    assert content_seconds(content, None) == 55 * 60


def peak(content: object) -> int:
    from app.agent.session_plans import peak_zone

    return peak_zone(content)  # type: ignore[arg-type]
