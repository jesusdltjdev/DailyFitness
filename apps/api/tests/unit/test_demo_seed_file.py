from app.domain.plan_rules import HARD_KINDS
from scripts.build_demo_seed import OUTPUT, SCENARIOS, build_sql, day_session_kind


def test_committed_seed_matches_the_generator() -> None:
    assert OUTPUT.read_text(encoding="utf-8") == build_sql()


def test_no_demo_plans_a_hard_session_today_right_after_a_hard_day() -> None:
    for scenario in SCENARIOS:
        yesterday = day_session_kind([s for s in scenario.sessions if s.day == 13])
        assert not {yesterday, scenario.today_kind} <= HARD_KINDS, scenario.user_id
