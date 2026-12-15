"""Date-independence proof: `PYTEST_FAKE_TODAY=2026-12-07 uv run pytest` replays any day.

The whole app is imported first (so pydantic schemas keep the real `date`), then `app.*` modules and
every test module that imports `datetime` later get subclasses whose `today()` / `now()` answer the
frozen day. Parsing, arithmetic and pydantic validation are untouched.
"""

import datetime as dt
import importlib
import os
import pkgutil
import sys

_FAKE_TODAY = os.environ.get("PYTEST_FAKE_TODAY")


def _import_whole_app() -> None:
    import app

    for info in pkgutil.walk_packages(app.__path__, "app."):
        importlib.import_module(info.name)


def _install(day: dt.date) -> None:
    class FakeDate(dt.date):
        @classmethod
        def today(cls) -> FakeDate:
            return cls(day.year, day.month, day.day)

    class FakeDateTime(dt.datetime):
        @classmethod
        def now(cls, tz: dt.tzinfo | None = None) -> FakeDateTime:
            return cls(day.year, day.month, day.day, 10, 0, tzinfo=tz)

    for name, module in list(sys.modules.items()):
        if name.startswith("app"):
            if getattr(module, "date", None) is dt.date:
                module.date = FakeDate  # type: ignore[attr-defined]
            if getattr(module, "datetime", None) is dt.datetime:
                module.datetime = FakeDateTime  # type: ignore[attr-defined]
    dt.date = FakeDate  # type: ignore[misc]
    dt.datetime = FakeDateTime  # type: ignore[misc]


if _FAKE_TODAY:
    _import_whole_app()
    _install(dt.date.fromisoformat(_FAKE_TODAY))
