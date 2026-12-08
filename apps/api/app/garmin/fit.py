"""Reads the original activity file (a ZIP holding one FIT). Memory only."""

import io
import zipfile
from dataclasses import dataclass, field
from datetime import datetime

from garmin_fit_sdk import Decoder, Stream

from app.domain.run_detail import RunLap, RunSample, RunTotals

MAX_FIT_BYTES = 20 * 1024 * 1024
SEMICIRCLE_DEGREES = 180 / 2**31


@dataclass(frozen=True)
class FitRun:
    speeds: list[float] = field(default_factory=list)
    samples: list[RunSample] = field(default_factory=list)
    totals: RunTotals = field(default_factory=RunTotals)
    laps: list[RunLap] = field(default_factory=list)


def fit_bytes(archive: bytes) -> bytes | None:
    try:
        with zipfile.ZipFile(io.BytesIO(archive)) as files:
            member = next(
                (i for i in files.infolist() if i.filename.lower().endswith(".fit")), None
            )
            if member is None or member.file_size > MAX_FIT_BYTES:
                return None
            return files.read(member)
    except zipfile.BadZipFile:
        return None


def _speed(record: dict) -> float | None:
    return record.get("enhanced_speed", record.get("speed"))


def _spm(cycles: float | None, fraction: float | None = None) -> float | None:
    """FIT running cadence counts strides of one leg."""
    return None if cycles is None else round((cycles + (fraction or 0)) * 2, 1)


def _degrees(semicircles: int | None) -> float | None:
    return None if semicircles is None else round(semicircles * SEMICIRCLE_DEGREES, 6)


def _pauses(events: list[dict]) -> list[tuple[datetime, datetime | None]]:
    """(stopped_at, resumed_at) of every timer pause; resumed_at is None after a final stop."""
    pauses: list[tuple[datetime, datetime | None]] = []
    stopped_at: datetime | None = None
    for event in events:
        if event.get("event") != "timer" or event.get("timestamp") is None:
            continue
        if str(event.get("event_type", "")).startswith("stop"):
            stopped_at = stopped_at or event["timestamp"]
        elif stopped_at is not None:
            pauses.append((stopped_at, event["timestamp"]))
            stopped_at = None
    if stopped_at is not None:
        pauses.append((stopped_at, None))
    return pauses


def _paused_seconds(
    start: datetime, time: datetime, pauses: list[tuple[datetime, datetime | None]]
) -> float:
    total = 0.0
    for stopped, resumed in pauses:
        begin = max(start, stopped)
        end = time if resumed is None else min(time, resumed)
        if end > begin:
            total += (end - begin).total_seconds()
    return total


def _samples(records: list[dict], events: list[dict]) -> list[RunSample]:
    timed = [r for r in records if r.get("timestamp") and r.get("distance") is not None]
    if not timed:
        return []
    start, pauses = timed[0]["timestamp"], _pauses(events)
    samples = []
    for record in timed:
        time = record["timestamp"]
        paused = _paused_seconds(start, time, pauses)
        samples.append(
            RunSample(
                timer_s=round(max((time - start).total_seconds() - paused, 0), 1),
                distance_m=record["distance"],
                lat=_degrees(record.get("position_lat")),
                lon=_degrees(record.get("position_long")),
                hr_bpm=record.get("heart_rate"),
                speed_mps=_speed(record),
                cadence_spm=_spm(record.get("cadence"), record.get("fractional_cadence")),
                altitude_m=record.get("enhanced_altitude", record.get("altitude")),
                power_w=record.get("power"),
            )
        )
    return samples


def _totals(session: dict) -> RunTotals:
    return RunTotals(
        ascent_m=session.get("total_ascent"),
        descent_m=session.get("total_descent"),
        cadence_avg_spm=_spm(
            session.get("avg_running_cadence", session.get("avg_cadence")),
            session.get("avg_fractional_cadence"),
        ),
        cadence_max_spm=_spm(
            session.get("max_running_cadence", session.get("max_cadence")),
            session.get("max_fractional_cadence"),
        ),
        power_avg_w=session.get("avg_power"),
        power_max_w=session.get("max_power"),
    )


def _lap(lap: dict) -> RunLap:
    return RunLap(
        intensity=str(lap.get("intensity", "")),
        distance_m=lap.get("total_distance"),
        duration_s=lap.get("total_timer_time"),
    )


def read_run(archive: bytes) -> FitRun:
    """Empty when the file cannot be fully read."""
    content = fit_bytes(archive)
    if content is None:
        return FitRun()
    messages, errors = Decoder(Stream.from_byte_array(bytearray(content))).read()
    if errors:
        return FitRun()
    records = messages.get("record_mesgs", [])
    sessions = messages.get("session_mesgs", [])
    return FitRun(
        speeds=[speed for r in records if (speed := _speed(r)) is not None],
        samples=_samples(records, messages.get("event_mesgs", [])),
        totals=_totals(sessions[0] if sessions else {}),
        laps=[_lap(lap) for lap in messages.get("lap_mesgs", [])],
    )
