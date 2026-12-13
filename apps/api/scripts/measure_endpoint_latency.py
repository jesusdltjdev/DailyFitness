"""Dev-only: measures the public deterministic endpoints on the real deployment (never CI).

Sends 30 sequential calls per endpoint, at most 1 request per second (ADR-006 allows 120 per
60 s per IP) and aborts on any 429. Only stateless, LLM-free endpoints with invented bodies.
The first call of the whole run is the "cold" one; the report also lists each endpoint's
first call. Prints p50/p95/max in ms and the status codes per endpoint as JSON.

Usage (PowerShell):
  uv run python -m scripts.measure_endpoint_latency [--base-url https://dailyfitness-api.vercel.app]
"""

import argparse
import json
import math
import sys
import time
import urllib.error
import urllib.request
from collections import Counter
from collections.abc import Sequence
from dataclasses import dataclass
from datetime import date, timedelta
from typing import Any

BASE_URL = "https://dailyfitness-api.vercel.app"
CALLS = 30
MIN_INTERVAL_S = 1.0
TIMEOUT_S = 30.0
MONDAY = date(2027, 1, 4)


@dataclass(frozen=True)
class Endpoint:
    name: str
    method: str
    path: str
    body: dict[str, Any] | None = None


def percentile(sorted_values: Sequence[float], fraction: float) -> float:
    """Nearest-rank percentile of an ascending, non-empty sequence."""
    rank = max(1, math.ceil(fraction * len(sorted_values)))
    return sorted_values[rank - 1]


def summarize(samples_ms: Sequence[float]) -> dict[str, float]:
    ordered = sorted(samples_ms)
    return {
        "n": len(ordered),
        "p50_ms": round(percentile(ordered, 0.50)),
        "p95_ms": round(percentile(ordered, 0.95)),
        "max_ms": round(ordered[-1]),
    }


def preview_body(today: date) -> dict[str, Any]:
    return {
        "today": today.isoformat(),
        "focus": "run",
        "goal": "10k",
        "race_date": (today + timedelta(weeks=19)).isoformat(),
        "available_days": ["tuesday", "thursday", "saturday", "sunday"],
        "long_run_day": "sunday",
        "gym": True,
        "runner_level": "intermediate",
        "weekly_volume": "10_25",
    }


def advance_body() -> dict[str, Any]:
    weeks = [("build", 1.05), ("build", 1.1), ("deload", 0.7), ("build", 1.0)]
    return {
        "goal": "half",
        "race_date": None,
        "runner_level": "intermediate",
        "acwr_status": "optimal",
        "finished": {
            "kind": "build",
            "volume_factor": 1.0,
            "sessions_planned": 4,
            "sessions_done": 4,
            "consecutive_build_weeks": 1,
        },
        "outline": [
            {"start": (MONDAY + timedelta(weeks=i)).isoformat(), "kind": k, "volume_factor": f}
            for i, (k, f) in enumerate(weeks)
        ],
        "weekly_load_au": [300.0] * 8,
    }


def replace_missed_body() -> dict[str, Any]:
    return {
        "sessions": [
            {"weekday": "tuesday", "kind": "quality_run", "minutes": 45.0},
            {"weekday": "wednesday", "kind": "strength", "minutes": 0.0},
            {"weekday": "saturday", "kind": "easy_run", "minutes": 35.0},
            {"weekday": "sunday", "kind": "long_run", "minutes": 60.0},
        ],
        "missed_day": "tuesday",
        "available_days": ["tuesday", "wednesday", "thursday", "saturday", "sunday"],
        "vetoed_days": [],
        "volume_cap_minutes": 200.0,
    }


def decision_body() -> dict[str, Any]:
    return {"saved_kind": "quality_run", "safety_flags": ["MODULATE_TO_Z2"], "decision": "accept"}


def endpoints(today: date) -> list[Endpoint]:
    return [
        Endpoint("health", "GET", "/health"),
        Endpoint("dashboard", "GET", "/api/v1/users/demo-optimo/dashboard"),
        Endpoint("plans_preview", "POST", "/api/v1/plans/preview", preview_body(today)),
        Endpoint("plans_advance", "POST", "/api/v1/plans/advance", advance_body()),
        Endpoint("replace_missed", "POST", "/api/v1/plans/replace-missed", replace_missed_body()),
        Endpoint("daily_decision", "POST", "/api/v1/daily/decision", decision_body()),
    ]


def call(base_url: str, endpoint: Endpoint) -> tuple[int, float]:
    data = json.dumps(endpoint.body).encode() if endpoint.body is not None else None
    request = urllib.request.Request(  # noqa: S310 - fixed https base URL
        base_url + endpoint.path,
        data=data,
        method=endpoint.method,
        headers={"Content-Type": "application/json", "User-Agent": "latency-check"},
    )
    started = time.perf_counter()
    try:
        with urllib.request.urlopen(request, timeout=TIMEOUT_S) as response:  # noqa: S310
            response.read()
            status = response.status
    except urllib.error.HTTPError as error:
        error.read()
        status = error.code
    return status, (time.perf_counter() - started) * 1000


def measure_endpoint(base_url: str, endpoint: Endpoint) -> dict[str, Any]:
    samples: list[float] = []
    statuses: Counter[int] = Counter()
    for index in range(CALLS):
        started = time.monotonic()
        status, elapsed_ms = call(base_url, endpoint)
        if status == 429:
            raise SystemExit(f"429 on {endpoint.name} after {index + 1} calls: aborting")
        statuses[status] += 1
        samples.append(elapsed_ms)
        print(f"{endpoint.name} {index + 1}/{CALLS}: {status} {elapsed_ms:.0f} ms", flush=True)
        time.sleep(max(0.0, MIN_INTERVAL_S - (time.monotonic() - started)))
    return {
        "first_ms": round(samples[0]),
        "all": summarize(samples),
        "statuses": {str(code): count for code, count in sorted(statuses.items())},
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base-url", default=BASE_URL)
    base_url = parser.parse_args().base_url.rstrip("/")
    report = {e.name: measure_endpoint(base_url, e) for e in endpoints(date.today())}
    print(json.dumps(report, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
