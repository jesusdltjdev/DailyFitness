"""DB-free coverage of the data-access helpers and thin services: a fake connection records
the SQL and parameters, so the branches run without Postgres."""

from dataclasses import dataclass
from datetime import date, datetime, timedelta
from types import SimpleNamespace
from uuid import uuid4

import pytest

from app.db import levels as levels_db
from app.db import runs as runs_db
from app.db.biometrics import fetch_session_dates
from app.domain.athlete_level import LevelChange
from app.schemas.progression import Progression
from app.services import athlete_levels as levels_service
from app.services import biometrics as biometrics_service
from app.services import history as history_service
from app.services import progression as progression_service
from app.services import routines as routines_service
from app.services import session_names as names_service

TODAY = date(2026, 3, 10)


@dataclass
class _History:
    biometrics: list
    workouts: list


class FakeResult:
    def __init__(self, rows=(), rowcount=1):
        self._rows = list(rows)
        self.rowcount = rowcount

    def fetchone(self):
        return self._rows[0] if self._rows else None

    def fetchall(self):
        return self._rows


class FakeConn:
    def __init__(self, rows=(), rowcount=1):
        self.result = FakeResult(rows, rowcount)
        self.calls: list[tuple[object, object]] = []

    def execute(self, query, params=None):
        self.calls.append((query, params))
        return self.result

    def cursor(self, row_factory=None):
        return self

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        return False


# --- app.db.levels -------------------------------------------------------------------------


def test_save_manual_level_writes_manual_origin_and_user_last():
    conn = FakeConn()
    levels_db.save_manual_level(conn, "u1", "running", "beginner")
    query, params = conn.calls[0]
    assert params == ("beginner", "u1")
    assert "'manual'" in query.as_string()
    assert "runner_level" in query.as_string()


def test_save_automatic_change_records_previous_level():
    conn = FakeConn()
    change = LevelChange("strength", "beginner", "intermediate", "consistency")
    levels_db.save_automatic_change(conn, "u1", change, TODAY)
    query, params = conn.calls[0]
    assert params == ("intermediate", TODAY, "beginner", "u1")
    assert "strength_level_previous" in query.as_string()


@pytest.mark.parametrize("rowcount, expected", [(1, True), (0, False)])
def test_undo_automatic_change_reports_whether_a_row_matched(rowcount, expected):
    conn = FakeConn(rowcount=rowcount)
    assert levels_db.undo_automatic_change(conn, "u1", "running") is expected
    assert "'auto'" in conn.calls[0][0].as_string()


def test_fetch_levels_none_when_rls_hides_profile():
    assert levels_db.fetch_levels(FakeConn(rows=[]), "u1") is None


def test_fetch_levels_maps_row_into_both_disciplines():
    row = (
        True,
        "beginner", "auto", date(2026, 1, 5), "beginner",
        "experienced", None, None, None,
        TODAY,
    )  # fmt: skip
    got = levels_db.fetch_levels(FakeConn(rows=[row]), "u1")
    assert got.is_demo is True
    assert got.running.origin == "auto"
    assert got.strength.level == "experienced"
    assert got.as_of == TODAY


@pytest.mark.parametrize("row, expected", [((12,), 12), (None, 0)])
def test_count_biometric_days(row, expected):
    rows = [row] if row else []
    assert levels_db.count_biometric_days(FakeConn(rows=rows), "u1", TODAY) == expected


def test_fetch_activity_binds_window_end_and_user():
    conn = FakeConn(rows=[])
    assert levels_db.fetch_activity(conn, "u1", TODAY) == []
    assert conn.calls[0][1][0] == "u1"
    assert conn.calls[0][1][-1] == TODAY


# --- app.services.athlete_levels -----------------------------------------------------------


def _levels_row(*, is_demo=False, as_of=TODAY):
    keep = levels_db.LevelRow("beginner", None, None, None)
    return levels_db.LevelsRow(is_demo, keep, keep, as_of)


@pytest.mark.parametrize(
    "levels",
    [None, _levels_row(is_demo=True), _levels_row(as_of=None)],
    ids=["hidden-profile", "demo-profile", "no-biometrics"],
)
def test_refresh_levels_evaluates_nothing(monkeypatch, levels):
    monkeypatch.setattr(levels_service, "fetch_levels", lambda *_: levels)
    monkeypatch.setattr(
        levels_service, "fetch_activity", lambda *_: pytest.fail("must not read activity")
    )
    assert levels_service.refresh_levels(object(), "u1") == []


def test_refresh_levels_saves_every_change_the_rules_return(monkeypatch):
    saved = []
    change = LevelChange("running", "beginner", "intermediate", "consistency")
    monkeypatch.setattr(levels_service, "fetch_levels", lambda *_: _levels_row())
    monkeypatch.setattr(levels_service, "fetch_activity", lambda *_: [])
    monkeypatch.setattr(levels_service, "count_biometric_days", lambda *_: 20)
    monkeypatch.setattr(
        levels_service,
        "evaluate_level",
        lambda discipline, *_: change if discipline == "running" else None,
    )
    monkeypatch.setattr(
        levels_service, "save_automatic_change", lambda *args: saved.append(args[2:])
    )
    assert levels_service.refresh_levels(object(), "u1") == [change]
    assert saved == [(change, TODAY)]


@pytest.mark.parametrize(
    "origin, previous, can_undo",
    [("auto", "beginner", True), ("auto", None, False), ("manual", "beginner", False)],
)
def test_build_levels_only_offers_undo_after_an_automatic_change(origin, previous, can_undo):
    row = levels_db.LevelRow("intermediate", origin, TODAY, previous)
    built = levels_service.build_levels(levels_db.LevelsRow(False, row, row, TODAY))
    assert built.running.can_undo is can_undo
    assert built.strength.previous_level == previous


# --- app.db.runs / app.db.biometrics -------------------------------------------------------


@pytest.mark.parametrize("rowcount, expected", [(1, True), (0, False)])
def test_set_and_clear_interval_report_missing_run(rowcount, expected):
    run_id = uuid4()
    conn = FakeConn(rowcount=rowcount)
    assert runs_db.set_interval(conn, "u1", run_id, True) is expected
    assert runs_db.clear_interval(conn, "u1", run_id) is expected
    assert conn.calls[0][1] == {"user_id": "u1", "run_id": run_id, "is_interval": True}
    assert conn.calls[1][1] == {"user_id": "u1", "run_id": run_id}


def test_fetch_run_is_none_for_unknown_run_and_list_is_capped():
    run_id = uuid4()
    assert runs_db.fetch_run(FakeConn(rows=[]), "u1", run_id) is None
    assert f"LIMIT {runs_db.MAX_RUNS}" in runs_db.LIST_RUNS
    assert runs_db.fetch_runs(FakeConn(rows=[{"run_id": run_id}]), "u1") == [{"run_id": run_id}]


def test_fetch_session_dates_unwraps_first_column():
    conn = FakeConn(rows=[(TODAY,), (TODAY - timedelta(days=1),)])
    assert fetch_session_dates(conn, "u1", TODAY - timedelta(days=30)) == [
        TODAY,
        TODAY - timedelta(days=1),
    ]


# --- app.services.progression / session_names / history / biometrics -----------------------


def test_progression_without_data_is_empty():
    assert progression_service.build_progression([], [], None) == Progression(
        as_of=None, running_weeks=[], strength=[]
    )


def test_progression_counts_only_running_distance():
    ride, run = uuid4(), uuid4()
    activities = [
        {"id": run, "date": TODAY, "distance_m": 5000.0, "discipline": "running"},
        {"id": ride, "date": TODAY, "distance_m": 20000.0, "discipline": "cycling"},
    ]
    built = progression_service.build_progression(activities, [], TODAY)
    assert all(group.sessions_30d == 0 for group in built.strength)
    assert sum(week.distance_km for week in built.running_weeks) == 5.0


def test_session_name_service_names_a_strength_session_without_intervals():
    name = names_service.name_of(
        {"duration_min": 55.0}, "strength", ["pecho_hombro", "pecho_hombro"]
    )
    assert name == "Fuerza: tren superior"


def test_reference_day_takes_latest_of_night_and_newest_activity():
    activities = [{"date": date(2026, 3, 8)}, {"date": date(2026, 3, 1)}]
    assert history_service.reference_day(activities, date(2026, 3, 9)) == date(2026, 3, 9)
    assert history_service.reference_day(activities, date(2026, 3, 1)) == date(2026, 3, 8)
    assert history_service.reference_day(activities, None) == date(2026, 3, 8)
    assert history_service.reference_day([], None) is None


def test_build_history_without_reference_day_is_empty_but_keeps_records():
    records = history_service.build_records([], [], {})
    built = history_service.build_history([], [], [], None, records)
    assert (built.as_of, built.month_sessions, built.week, built.activities) == (None, 0, None, [])
    assert built.records == records
    assert built.records.runs == [] and built.records.lifts == []


def test_biometrics_trend_window_ends_on_reference_day():
    start = biometrics_service.trend_start(TODAY)
    assert (TODAY - start).days == biometrics_service.TREND_DAYS - 1


def test_biometrics_missing_night_has_no_measurements():
    missing = biometrics_service._missing(TODAY)
    assert missing["date"] == TODAY
    assert [v for k, v in missing.items() if k != "date"] == [None] * 4


# --- app.services.routines -----------------------------------------------------------------


def test_rest_veto_is_none_without_biometrics():
    history = SimpleNamespace(biometrics=[], workouts=[])
    assert routines_service.rest_veto(history) is None


def test_rest_veto_as_of_start_drops_the_session_itself(monkeypatch):
    start = datetime(2026, 3, 10, 18, 0)
    night = lambda d: SimpleNamespace(metric_date=d)  # noqa: E731
    workout = lambda at, minutes: SimpleNamespace(started_at=at, duration_min=minutes)  # noqa: E731
    history = _History(
        biometrics=[night(date(2026, 3, 9)), night(date(2026, 3, 11))],
        workouts=[workout(datetime(2026, 3, 10, 8, 0), 60), workout(start, 45)],
    )
    seen = {}
    monkeypatch.setattr(
        routines_service,
        "build_coach_context",
        lambda hist, _kind: seen.update(h=hist) or {},
    )
    flags = SimpleNamespace(flags=("overreaching",), medical_referral_advisory=False)
    monkeypatch.setattr(
        routines_service,
        "evaluate_safety_guardrails",
        lambda _state: {"safety": flags},
    )
    monkeypatch.setattr(routines_service, "P0_FLAGS", {"overreaching"})
    assert routines_service.rest_veto(history, start) is flags
    assert [b.metric_date for b in seen["h"].biometrics] == [date(2026, 3, 9)]
    assert [w.started_at for w in seen["h"].workouts] == [datetime(2026, 3, 10, 8, 0)]


def test_rest_veto_ignores_non_blocking_flags(monkeypatch):
    history = SimpleNamespace(biometrics=[SimpleNamespace(metric_date=TODAY)], workouts=[])
    monkeypatch.setattr(routines_service, "build_coach_context", lambda *_: {})
    monkeypatch.setattr(
        routines_service,
        "evaluate_safety_guardrails",
        lambda _state: {"safety": SimpleNamespace(flags=("other",))},
    )
    monkeypatch.setattr(routines_service, "P0_FLAGS", {"overreaching"})
    assert routines_service.rest_veto(history) is None


def test_warning_reason_adds_referral_notice_only_when_advised():
    plain = routines_service.warning_reason(SimpleNamespace(medical_referral_advisory=False))
    referral = routines_service.warning_reason(SimpleNamespace(medical_referral_advisory=True))
    assert plain == routines_service.REST_ADVICE
    assert referral == f"{plain} {routines_service.REFERRAL_NOTICE}"


def test_suggestion_falls_back_to_accessory_defaults_for_unplanned_exercise(monkeypatch):
    monkeypatch.setattr(routines_service, "_template", lambda *_: None)
    starter = routines_service._suggestion("any", "starter")
    other = routines_service._suggestion("any", "intermediate")
    assert (starter.sets, other.sets) == (2, 3)
    assert (starter.reps_min, starter.reps_max) == routines_service.ACCESSORY_REPS
    assert starter.target_rpe == routines_service.ACCESSORY_RPE
