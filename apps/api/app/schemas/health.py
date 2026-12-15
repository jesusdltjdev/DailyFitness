from typing import Literal

from pydantic import Field

from app.schemas.base import StrictModel


class HealthResponse(StrictModel):
    status: Literal["ok"] = Field(description="Always ok while the process is up.", examples=["ok"])


class ReadyResponse(StrictModel):
    status: Literal["ready"] = Field(
        description="Always ready when dependencies answer.", examples=["ready"]
    )
    # "misconfigured": the live caps cannot admit one run, so only snapshots are served.
    live_demo: Literal["off", "ok", "misconfigured"] = Field(
        description="State of the live demo: off, ok or misconfigured.", examples=["ok"]
    )
