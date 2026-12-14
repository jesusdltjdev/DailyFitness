"""Shared Hypothesis settings and strategies of the domain property tests (seeded, fast)."""

from datetime import date, timedelta

from hypothesis import HealthCheck, settings
from hypothesis import strategies as st

from app.domain.cold_start_plan import (
    RACE_FOCUSES,
    ColdStartAnswers,
    Focus,
    Weekday,
    WeeklyVolume,
)
from app.domain.periodization import TAPER_WEEKS

PROFILE = settings(
    max_examples=100,
    derandomize=True,
    deadline=None,
    database=None,
    suppress_health_check=[HealthCheck.too_slow, HealthCheck.filter_too_much],
)

LEVELS = st.sampled_from(["beginner", "intermediate", "experienced"])
RACE_GOALS = st.sampled_from(sorted(TAPER_WEEKS))
mondays = st.dates(min_value=date(2026, 1, 5), max_value=date(2030, 12, 31)).map(
    lambda d: d - timedelta(days=d.weekday())
)


@st.composite
def answers_for(draw, level=LEVELS, race_date=None):
    """Closed onboarding answers; a race date (when given) is used for race focuses only."""
    focus = draw(st.sampled_from(list(Focus)))
    days = draw(st.frozensets(st.sampled_from(list(Weekday)), min_size=1))
    racing = focus in RACE_FOCUSES
    return ColdStartAnswers(
        focus=focus,
        goal=draw(RACE_GOALS) if racing else "general_fitness",
        race_date=race_date if racing else None,
        available_days=days,
        long_run_day=draw(st.sampled_from(sorted(days))) if racing else None,
        gym=draw(st.booleans()),
        level=draw(level),
        weekly_volume=draw(st.sampled_from(list(WeeklyVolume))),
    )
