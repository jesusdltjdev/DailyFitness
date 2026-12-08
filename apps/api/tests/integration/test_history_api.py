"""History endpoint against the seeded demo data, as the runtime role."""

import pytest
from fastapi.testclient import TestClient

from tests.integration.test_rf03_garmin_sync import (
    OWNER_URL,
    client,  # noqa: F401  (fixture)
    fake,  # noqa: F401  (fixture)
    seeded,  # noqa: F401  (fixture)
)

pytestmark = pytest.mark.skipif(not OWNER_URL, reason="DATABASE_OWNER_URL not set")


def test_demo_history_lists_sessions_and_totals_its_week(client: TestClient) -> None:  # noqa: F811
    body = client.get("/api/v1/users/demo-optimo/history").json()

    starts = [a["started_at"] for a in body["activities"]]
    assert starts == sorted(starts, reverse=True)
    week = body["week"]
    in_week = [a for a in body["activities"] if week["start"] <= a["date"] <= week["end"]]
    assert week["sessions"] == len(in_week)
    assert week["training_load_au"] == pytest.approx(sum(a["load_au"] for a in in_week))
    assert any(a["tonnage_kg"] for a in body["activities"])


def test_unknown_profile_is_not_found(client: TestClient) -> None:  # noqa: F811
    assert client.get("/api/v1/users/nobody-here/history").status_code == 404


def test_run_detail_serves_pa_hr_from_the_stored_halves(client: TestClient) -> None:  # noqa: F811
    base = "/api/v1/users/demo-optimo/runs"
    runs = client.get(base).json()["runs"]
    results = [client.get(f"{base}/{r['run_id']}").json()["efficiency"] for r in runs]

    assert any(r["pa_hr_pct"] is not None for r in results)


def test_demo_run_serves_its_route_and_splits(client: TestClient) -> None:  # noqa: F811
    base = "/api/v1/users/demo-optimo/runs"
    run_id = client.get(base).json()["runs"][0]["run_id"]

    detail = client.get(f"{base}/{run_id}").json()["detail"]

    assert detail["splits"] and detail["series"][0]["lat"] is not None


def test_demo_progression_serves_six_weeks_and_every_group(client: TestClient) -> None:  # noqa: F811
    body = client.get("/api/v1/users/demo-optimo/progression").json()

    assert len(body["running_weeks"]) == 6
    assert len(body["strength"]) == 4
    assert client.get("/api/v1/users/nobody-here/progression").status_code == 404


def test_demo_history_names_sessions_and_holds_records(client: TestClient) -> None:  # noqa: F811
    body = client.get("/api/v1/users/demo-optimo/history").json()
    records = body["records"]
    runs = [a for a in body["activities"] if a["discipline"] == "running"]

    longest = next(r for r in records["runs"] if r["kind"] == "longest_distance")
    assert longest["distance_m"] == max(a["distance_m"] for a in runs)
    assert records["longest_week"]["distance_m"] > 0
    assert any(lift["name"].startswith("Fuerza") for lift in records["lifts"])
    assert any(a["name"].startswith("Series") and " × " in a["name"] for a in runs)
    assert all(a["name"] for a in body["activities"])


def test_run_and_strength_screens_use_the_same_names(client: TestClient) -> None:  # noqa: F811
    base = "/api/v1/users/demo-optimo"
    activities = client.get(f"{base}/history").json()["activities"]
    names = {a["workout_id"]: a["name"] for a in activities}
    runs = client.get(f"{base}/runs").json()["runs"]

    assert all(r["name"] == names[r["run_id"]] for r in runs)
    summary = client.get(f"{base}/runs/{runs[0]['run_id']}").json()["summary"]
    assert summary["name"] == names[runs[0]["run_id"]]
    session = client.get(f"{base}/strength-sessions").json()["sessions"][0]
    assert session["name"].startswith("Fuerza")
