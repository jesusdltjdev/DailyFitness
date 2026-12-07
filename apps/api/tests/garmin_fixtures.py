"""Invented Garmin payloads served through httpx.MockTransport. No real data."""

import io
import zipfile
from datetime import date, timedelta

import httpx
from garmin_fit_sdk import Encoder, Profile

from app.garmin.client import TOKEN_PATH

API_KEY = "invented-api-key"
BEARER = "invented.bearer.token"


def activity(activity_id: int, type_key: str, day: date, **extra: object) -> dict[str, object]:
    return {
        "activityId": activity_id,
        "activityType": {"typeKey": type_key},
        "startTimeLocal": f"{day.isoformat()} 08:30:00",
        "startTimeGMT": f"{day.isoformat()} 07:30:00",
        "duration": 3600.0,
        "ignoredField": "x",
    } | extra


def fit_zip(speeds: list[float]) -> bytes:
    encoder = Encoder()
    encoder.write_mesg({"mesg_num": Profile["mesg_num"]["FILE_ID"], "type": "activity"})
    for second, speed in enumerate(speeds):
        encoder.write_mesg(
            {
                "mesg_num": Profile["mesg_num"]["RECORD"],
                "timestamp": 1_000_000_000 + second,
                "enhanced_speed": speed,
            }
        )
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w") as files:
        files.writestr("1_ACTIVITY.fit", bytes(encoder.close()))
    return buffer.getvalue()


class FakeGarmin:
    """Today has all values, yesterday only resting HR, older days are empty."""

    def __init__(self, today: date, *, failing_path: str = "", status: int = 500) -> None:
        self.today = today
        self.failing_path = failing_path
        self.status = status
        self.requests: list[httpx.Request] = []
        yesterday = today - timedelta(days=1)
        zones = {f"hrTimeInZone_{zone}": zone * 60.0 for zone in range(1, 6)}
        strength = {"calories": 300.0, "averageHR": 120.0, "maxHR": 160.0, "manufacturer": "GARMIN"}
        self.activities = [
            activity(1, "strength_training", today, **strength, **zones),
            activity(2, "running", today),
            activity(3, "yoga", yesterday),
            activity(4, "golf", yesterday),
            activity(5, "cycling", yesterday, duration=None),
        ]
        self.rpe = {1: 70}
        self.hr_max = 188
        self.speeds: list[float] = [2.0, 4.0]

    def transport(self) -> httpx.MockTransport:
        return httpx.MockTransport(self._handle)

    def _handle(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        path = request.url.path
        if self.failing_path and self.failing_path in path:
            return httpx.Response(self.status, text="upstream body that must not leak")
        if path == TOKEN_PATH:
            return httpx.Response(200, text=f"{BEARER}\n")
        if path.startswith("/download-service/files/activity/"):
            return httpx.Response(200, content=fit_zip(self.speeds))
        return httpx.Response(200, json=self._payload(request))

    def _payload(self, request: httpx.Request) -> object:
        path = request.url.path
        today, yesterday = self.today.isoformat(), (self.today - timedelta(days=1)).isoformat()
        if path == "/sleep-service/sleep/dailySleep":
            return {"sleepTimeSeconds": 27000 if request.url.params["date"] == today else None}
        if path.startswith("/hrv-service/hrv/daily/"):
            return {"hrvSummaries": [{"calendarDate": today, "lastNightAvg": 64}]}
        if path == "/usersummary-service/v2/dailysummaries":
            resting = ((today, 48), (yesterday, 50))
            return {
                "data": [
                    {"calendarDate": day, "heartRate": {"restingValue": value}}
                    for day, value in resting
                ]
            }
        if path == "/activitylist-service/activities/search/activities":
            start, limit = (int(request.url.params[key]) for key in ("start", "limit"))
            return self.activities[start : start + limit]
        if path.startswith("/activity-service/activity/"):
            activity_id = int(path.rsplit("/", 1)[1])
            return {"summaryDTO": {"directWorkoutRpe": self.rpe.get(activity_id)}}
        if path == "/biometric-service/heartRateZones/v2":
            return [{"sport": "DEFAULT", "maxHeartRateUsed": self.hr_max}]
        raise AssertionError(f"unexpected path {path}")
