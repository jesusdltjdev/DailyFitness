"""Read-only Garmin Personal API client (paths from garmin/connect-personal-api-python).

Errors carry a status code only: neither the key, the bearer token nor any payload may
reach a log or a response.
"""

from datetime import date
from typing import Any, Self

import httpx
from pydantic import TypeAdapter, ValidationError

from app.garmin.payloads import (
    Activity,
    ActivityDetail,
    DailySleep,
    DailySummaries,
    FitnessAge,
    HeartRateZones,
    HrvSummaries,
)

DEFAULT_BASE_URL = "https://personal.connectapi.garmin.com"
TOKEN_PATH = "/personalapitoken-service/personal-api/personal-api-key/token"
TIMEOUT_SECONDS = 30.0
PAGE_SIZE = 100


class GarminError(Exception):
    def __init__(self, detail: str) -> None:
        super().__init__(detail)
        self.detail = detail


class GarminClient:
    def __init__(
        self, api_key: str, base_url: str, transport: httpx.BaseTransport | None = None
    ) -> None:
        self._api_key = api_key
        self._http = httpx.Client(
            base_url=base_url or DEFAULT_BASE_URL, timeout=TIMEOUT_SECONDS, transport=transport
        )

    def __enter__(self) -> Self:
        """Exchanges the key for the bearer token used by every later read."""
        try:
            response = self._send(
                "POST", TOKEN_PATH, headers={"Authorization": f"ApiKey {self._api_key}"}
            )
            token = response.text.strip()
            if not token:
                raise GarminError("GARMIN_INVALID_RESPONSE")
        except GarminError:
            self._http.close()
            raise
        self._http.headers["Authorization"] = f"Bearer {token}"
        return self

    def __exit__(self, *_: object) -> None:
        self._http.close()

    def _send(self, method: str, path: str, **kwargs: Any) -> httpx.Response:
        try:
            response = self._http.request(method, path, **kwargs)
        except httpx.HTTPError:
            raise GarminError("GARMIN_UNREACHABLE") from None
        if not response.is_success:
            raise GarminError(f"GARMIN_UPSTREAM_{response.status_code}")
        return response

    def _get[T](
        self, path: str, model: type[T], empty: bytes, params: dict[str, str | int] | None = None
    ) -> T:
        content = self._send("GET", path, params=params).content
        try:
            return TypeAdapter(model).validate_json(content or empty)
        except ValidationError:
            # The validation message quotes the payload: drop it.
            raise GarminError("GARMIN_INVALID_RESPONSE") from None

    def daily_sleep(self, day: date) -> DailySleep:
        params = {"date": day.isoformat()}
        return self._get("/sleep-service/sleep/dailySleep", DailySleep, b"{}", params)

    def fitness_age(self, day: date) -> FitnessAge:
        path = f"/fitnessage-service/fitnessage/v2/{day.isoformat()}"
        return self._get(path, FitnessAge, b"{}")

    def hrv_summaries(self, start: date, end: date) -> HrvSummaries:
        path = f"/hrv-service/hrv/daily/{start.isoformat()}/{end.isoformat()}"
        return self._get(path, HrvSummaries, b"{}")

    def daily_summaries(self, start: date, end: date) -> DailySummaries:
        params = {"startDate": start.isoformat(), "endDate": end.isoformat()}
        return self._get("/usersummary-service/v2/dailysummaries", DailySummaries, b"{}", params)

    def activities(self, start: date, end: date) -> list[Activity]:
        found: list[Activity] = []
        while True:
            page = self._get(
                "/activitylist-service/activities/search/activities",
                list[Activity],
                b"[]",
                {
                    "start": len(found),
                    "limit": PAGE_SIZE,
                    "startDate": start.isoformat(),
                    "endDate": end.isoformat(),
                },
            )
            found.extend(page)
            if len(page) < PAGE_SIZE:
                return found

    def activity_detail(self, activity_id: int) -> ActivityDetail:
        return self._get(f"/activity-service/activity/{activity_id}", ActivityDetail, b"{}")

    def activity_file(self, activity_id: int) -> bytes:
        """ZIP with the original FIT file."""
        return self._send("GET", f"/download-service/files/activity/{activity_id}").content

    def heart_rate_zones(self) -> list[HeartRateZones]:
        return self._get("/biometric-service/heartRateZones/v2", list[HeartRateZones], b"[]")
