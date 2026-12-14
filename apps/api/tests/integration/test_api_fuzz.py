"""Schema-based fuzzing of the public API (opt-in: RUN_FUZZ=1, never part of the CI run).

Fixed seed and 25 examples per operation, so a run is fast and repeatable. Positive and negative
data both run against the production app. Every response must be a documented status, conform to
the schema and carry no internals; CPU-only endpoints must answer in under 2 s.
See docs/backend/09-FUZZING_API.md.
"""

import os
import re
from time import perf_counter

import pytest
import schemathesis
from hypothesis import HealthCheck, Phase, settings
from schemathesis.checks import not_a_server_error
from schemathesis.specs.openapi.checks import (
    response_schema_conformance,
    status_code_conformance,
)

from app.config import Settings
from app.main import create_app
from tests.integration.test_cu01_demo_metrics import OWNER_URL, SEED, app_role_url, client_for

pytestmark = [
    pytest.mark.skipif(not OWNER_URL, reason="DATABASE_OWNER_URL not set"),
    pytest.mark.skipif(os.environ.get("RUN_FUZZ") != "1", reason="RUN_FUZZ=1 not set"),
]

# Read-only routes and the stateless POSTs: the fuzz never mutates demo rows.
OPERATIONS = (
    r"^/(health|ready)$|^/api/v1/(users$|users/[^/]+/(dashboard|biometrics|levels|training-plan"
    r"|history|progression|routines|routine-suggestions|runs)$|coach/prescribe-demo$"
    r"|plans/(preview|advance|replace-missed)$|daily/decision$|nutrition/recalculate$)"
)
MAX_SECONDS = 2.0
# Strings that only a leaked traceback, SQL error or filesystem path contains.
INTERNALS = re.compile(
    r"Traceback|File \"|psycopg|SELECT |INSERT |\bat 0x|site-packages|\.py\b|pydantic_core",
    re.IGNORECASE,
)

_app = create_app(Settings(app_env="production", database_url=app_role_url() if OWNER_URL else ""))
schema = schemathesis.openapi.from_dict(_app.openapi())
# Production serves no /openapi.json, so the schema comes from the app and calls go in-process.
schema.app = _app
schema = schema.include(path_regex=OPERATIONS)


@pytest.fixture(scope="module", autouse=True)
def seeded() -> None:
    import psycopg

    with psycopg.connect(OWNER_URL, autocommit=True) as connection:
        connection.execute(SEED.read_text(encoding="utf-8"))


@schema.parametrize()
@settings(
    max_examples=25,
    derandomize=True,
    deadline=None,
    database=None,
    suppress_health_check=list(HealthCheck),
    phases=[Phase.generate],
)
def test_api_holds_under_fuzzing(case: schemathesis.Case) -> None:
    started = perf_counter()
    response = case.call()
    elapsed = perf_counter() - started

    # Semantic rules (date ranges, cross-field checks) legitimately reject schema-valid data.
    case.validate_response(
        response,
        checks=[not_a_server_error, response_schema_conformance, status_code_conformance],
    )
    assert not INTERNALS.search(response.text), response.text
    if response.status_code >= 400:
        assert response.headers["content-type"][0].startswith("application/problem+json")
    assert elapsed < MAX_SECONDS, f"{case.method} {case.path} took {elapsed:.2f}s"


def test_personal_profile_is_always_not_found() -> None:
    with client_for(app_env="production") as client:
        for route in ("dashboard", "history", "biometrics", "training-plan"):
            assert client.get(f"/api/v1/users/personal-garmin/{route}").status_code == 404
