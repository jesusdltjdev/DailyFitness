"""Fail-loud check of the live demo budget configuration (audit M2).

A run reserves its worst case (`LIVE_MAX_CALLS` provider calls) up front. If a cap is below
that, every run is refused with `budget_ip` / `budget_global` and the demo silently serves
snapshots only. The check yields short codes (never values or secrets) for a start-up error
line and for `/ready`.
"""

from typing import Literal

from app.agent.llm import LIVE_MAX_CALLS
from app.config import Settings

LiveDemoStatus = Literal["off", "ok", "misconfigured"]


def live_config_problems(settings: Settings) -> list[str]:
    """Codes of the caps that can never admit one run; empty when off or consistent."""
    if not settings.live_demo_enabled:
        return []
    problems: list[str] = []
    if settings.live_daily_budget_per_ip < LIVE_MAX_CALLS:
        problems.append("LIVE_DAILY_BUDGET_PER_IP_BELOW_RUN_COST")
    if settings.live_daily_budget < LIVE_MAX_CALLS:
        problems.append("LIVE_DAILY_BUDGET_BELOW_RUN_COST")
    return problems


def live_demo_status(settings: Settings) -> LiveDemoStatus:
    if not settings.live_demo_enabled:
        return "off"
    return "misconfigured" if live_config_problems(settings) else "ok"
