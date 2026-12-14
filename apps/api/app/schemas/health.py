from typing import Literal

from app.schemas.base import StrictModel


class HealthResponse(StrictModel):
    status: Literal["ok"]


class ReadyResponse(StrictModel):
    status: Literal["ready"]
    # "misconfigured": the live caps cannot admit one run, so only snapshots are served.
    live_demo: Literal["off", "ok", "misconfigured"]
