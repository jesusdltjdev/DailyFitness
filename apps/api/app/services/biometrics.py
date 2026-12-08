"""Maps stored nights and sessions to the Salud screens. Arithmetic lives in app/domain/."""

from datetime import date, timedelta

from app.db.history import AthleteHistory
from app.domain.health_bands import SHORT_SLEEP_HOURS, sleep_band
from app.domain.health_trends import (
    TREND_DAYS,
    NightReading,
    compute_health_trends,
    compute_month_consistency,
)
from app.schemas.biometrics import BiometricsOverview, NightEntry
from app.services.dashboard import hrv_recovery


def trend_start(as_of: date) -> date:
    return as_of - timedelta(days=TREND_DAYS - 1)


def _missing(day: date) -> dict[str, object]:
    empty = dict.fromkeys(("sleep_hours", "sleep_efficiency_pct", "hrv_ms", "hr_rest_bpm"))
    return {"date": day, **empty}


def build_biometrics(
    history: AthleteHistory, nights: list[dict[str, object]], session_dates: list[date]
) -> BiometricsOverview:
    """`history` must hold at least one night; `nights` start at `trend_start`."""
    as_of = history.biometrics[-1].metric_date
    stored = {row["date"]: row for row in nights}
    target = history.user.target_sleep_hours
    entries = []
    for offset in range(TREND_DAYS):
        day = trend_start(as_of) + timedelta(days=offset)
        row = stored.get(day, _missing(day))
        band = sleep_band(sleep_hours=row["sleep_hours"], target_sleep_hours=target)
        entries.append(NightEntry(**row, sleep_band=band))
    hrv = hrv_recovery(history)
    return BiometricsOverview(
        as_of=as_of,
        target_sleep_hours=target,
        short_sleep_hours=SHORT_SLEEP_HOURS,
        nights=entries,
        hrv=hrv,
        trends=compute_health_trends(
            nights=tuple(
                NightReading(n.date, n.sleep_hours, n.hrv_ms, n.hr_rest_bpm, n.steps)
                for n in entries
            ),
            as_of=as_of,
            ln_hrv_band=hrv.swc1_range,
        ),
        consistency=compute_month_consistency(session_dates=tuple(session_dates), as_of=as_of),
    )
