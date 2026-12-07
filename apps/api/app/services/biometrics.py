"""Maps stored nights and sessions to the Salud screens. Arithmetic lives in app/domain/."""

from datetime import date, timedelta

from app.db.history import AthleteHistory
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


def build_biometrics(
    history: AthleteHistory, nights: list[tuple], session_dates: list[date]
) -> BiometricsOverview:
    """`history` must hold at least one night; `nights` start at `trend_start`."""
    as_of = history.biometrics[-1].metric_date
    stored = {row[0]: row[1:] for row in nights}
    entries = []
    for offset in range(TREND_DAYS):
        day = trend_start(as_of) + timedelta(days=offset)
        sleep, efficiency, hrv_ms, hr_rest = stored.get(day, (None, None, None, None))
        entries.append(
            NightEntry(
                date=day,
                sleep_hours=sleep,
                sleep_efficiency_pct=efficiency,
                hrv_ms=hrv_ms,
                hr_rest_bpm=hr_rest,
            )
        )
    hrv = hrv_recovery(history)
    return BiometricsOverview(
        as_of=as_of,
        target_sleep_hours=history.user.target_sleep_hours,
        nights=entries,
        hrv=hrv,
        trends=compute_health_trends(
            nights=tuple(
                NightReading(n.date, n.sleep_hours, n.hrv_ms, n.hr_rest_bpm) for n in entries
            ),
            as_of=as_of,
            ln_hrv_band=hrv.swc1_range,
        ),
        consistency=compute_month_consistency(session_dates=tuple(session_dates), as_of=as_of),
    )
