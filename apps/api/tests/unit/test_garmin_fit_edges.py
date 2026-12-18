"""The defensive branches of the FIT reader: a bad file never raises, it reads as empty."""

import io
import zipfile
from datetime import UTC, datetime, timedelta
from typing import Any

import pytest

from app.garmin import fit
from app.garmin.fit import FitRun, fit_bytes, read_run
from tests.garmin_fixtures import fit_zip

T0 = datetime(2026, 12, 7, 8, 0, 0, tzinfo=UTC)


def archive(**members: bytes) -> bytes:
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w") as files:
        for name, content in members.items():
            files.writestr(name.replace("__", "."), content)
    return buffer.getvalue()


def test_an_archive_without_a_fit_member_is_empty() -> None:
    notes = archive(notes__txt=b"hello")

    assert fit_bytes(notes) is None
    assert read_run(notes) == FitRun()


def test_the_fit_member_is_found_whatever_the_case_of_its_extension() -> None:
    assert fit_bytes(archive(ACTIVITY__FIT=b"payload")) == b"payload"


def test_an_oversized_fit_member_is_never_read(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(fit, "MAX_FIT_BYTES", 8)

    assert fit_bytes(archive(big__fit=b"123456789")) is None
    assert fit_bytes(archive(small__fit=b"12345678")) == b"12345678"


def test_a_fit_member_that_does_not_decode_cleanly_is_empty() -> None:
    assert read_run(archive(garbage__fit=b"this is not a fit file at all")) == FitRun()


def test_a_valid_archive_still_reads() -> None:
    assert read_run(fit_zip([3.0, 3.0, 3.0])).speeds


@pytest.mark.parametrize(
    "events",
    [
        # Case: another kind of event is ignored.
        [{"event": "lap", "event_type": "stop_all", "timestamp": T0}],
        # Case: a timer event without a timestamp is ignored.
        [{"event": "timer", "event_type": "stop_all", "timestamp": None}],
    ],
)
def test_events_that_are_not_timed_timer_events_make_no_pause(events: list[dict[str, Any]]) -> None:
    assert fit._pauses(events) == []


def test_a_stop_without_a_restart_is_an_open_pause_and_a_double_stop_keeps_the_first() -> None:
    events = [
        {"event": "timer", "event_type": "stop_all", "timestamp": T0},
        {"event": "timer", "event_type": "stop", "timestamp": T0 + timedelta(seconds=30)},
        {"event": "timer", "event_type": "start", "timestamp": T0 + timedelta(seconds=60)},
        {"event": "timer", "event_type": "stop_all", "timestamp": T0 + timedelta(seconds=90)},
    ]

    assert fit._pauses(events) == [
        (T0, T0 + timedelta(seconds=60)),
        (T0 + timedelta(seconds=90), None),
    ]
