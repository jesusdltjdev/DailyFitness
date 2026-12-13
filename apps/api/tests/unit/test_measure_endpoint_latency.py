from datetime import date

import pytest

from app.schemas.daily_decision import DailyDecisionRequest
from app.schemas.plan_advance import PlanAdvanceRequest
from app.schemas.plan_preview import PlanPreviewRequest
from app.schemas.plan_replacement import ReplaceMissedRequest
from scripts.measure_endpoint_latency import (
    advance_body,
    decision_body,
    endpoints,
    percentile,
    preview_body,
    replace_missed_body,
    summarize,
)


@pytest.mark.parametrize(
    ("fraction", "expected"),
    [(0.50, 15.0), (0.95, 29.0), (1.0, 30.0), (0.01, 1.0)],
)
def test_nearest_rank_percentile(fraction: float, expected: float) -> None:
    assert percentile([float(n) for n in range(1, 31)], fraction) == expected


def test_summarize_sorts_and_rounds() -> None:
    assert summarize([300.4, 100.2, 200.0]) == {"n": 3, "p50_ms": 200, "p95_ms": 300, "max_ms": 300}


@pytest.mark.parametrize(
    ("model", "body"),
    [
        (PlanPreviewRequest, preview_body(date.today())),
        (PlanAdvanceRequest, advance_body()),
        (ReplaceMissedRequest, replace_missed_body()),
        (DailyDecisionRequest, decision_body()),
    ],
)
def test_bodies_satisfy_the_closed_request_contracts(model: type, body: dict) -> None:
    model.model_validate(body)


def test_only_the_six_public_deterministic_paths_are_called() -> None:
    paths = [e.path for e in endpoints(date(2027, 1, 4))]
    assert paths == [
        "/health",
        "/api/v1/users/demo-optimo/dashboard",
        "/api/v1/plans/preview",
        "/api/v1/plans/advance",
        "/api/v1/plans/replace-missed",
        "/api/v1/daily/decision",
    ]
