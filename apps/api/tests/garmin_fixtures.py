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


# A structured workout: warm-up, three repetitions with recovery, cool-down.
INTERVAL_LAPS = ("warmup", *("interval", "recovery") * 3, "cooldown")


def fit_zip(speeds: list[float], *, pause_s: int = 0, laps: tuple[str, ...] = ()) -> bytes:
    """One record per second. A pause, if any, happens before the last record."""
    encoder = Encoder()
    encoder.write_mesg({"mesg_num": Profile["mesg_num"]["FILE_ID"], "type": "activity"})
    distance = 0.0
    for second, speed in enumerate(speeds):
        distance += speed
        if pause_s and second == len(speeds) - 1:
            for offset, kind in ((second - 1, "stop_all"), (second - 1 + pause_s, "start")):
                encoder.write_mesg(
                    {
                        "mesg_num": Profile["mesg_num"]["EVENT"],
                        "timestamp": 1_000_000_000 + offset,
                        "event": "timer",
                        "event_type": kind,
                    }
                )
            second += pause_s
        encoder.write_mesg(
            {
                "mesg_num": Profile["mesg_num"]["RECORD"],
                "timestamp": 1_000_000_000 + second,
                "enhanced_speed": speed,
                "distance": distance,
                # Invented positions in the middle of the ocean.
                "position_lat": second * 1000,
                "position_long": second * 1000,
                "heart_rate": 150,
                "cadence": 85,
            }
        )
    for intensity in laps:
        encoder.write_mesg(
            {
                "mesg_num": Profile["mesg_num"]["LAP"],
                "intensity": intensity,
                "total_distance": 400.0,
                "total_timer_time": 97.4,
            }
        )
    encoder.write_mesg(
        {"mesg_num": Profile["mesg_num"]["SESSION"], "total_ascent": 12, "total_descent": 9}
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
        self.laps: tuple[str, ...] = ()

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
            return httpx.Response(200, content=fit_zip(self.speeds, laps=self.laps))
        return httpx.Response(200, json=self._payload(request))

    def _payload(self, request: httpx.Request) -> object:
        path = request.url.path
        today, yesterday = self.today.isoformat(), (self.today - timedelta(days=1)).isoformat()
        if path == "/sleep-service/sleep/dailySleep":
            if request.url.params["date"] != today:
                return {"sleepTimeSeconds": None}
            return {
                "sleepTimeSeconds": 27000,
                "deepSleepSeconds": 5400,
                "lightSleepSeconds": 15600,
                "remSleepSeconds": 6000,
                "awakeSleepSeconds": 900,
                # 2026-01-01 23:00 and 2026-01-02 06:45, as local wall clock.
                "sleepStartTimestampLocal": 1767308400000,
                "sleepEndTimestampLocal": 1767336300000,
                "sleepScores": {"overall": {"value": 81}},
                "avgHeartRate": 52.0,
                "averageRespirationValue": 14.0,
                "averageSpO2Value": 96.0,
            }
        if path.startswith("/fitnessage-service/fitnessage/v2/"):
            return {"fitnessAge": 27.5}
        if path.startswith("/hrv-service/hrv/daily/"):
            return {"hrvSummaries": [{"calendarDate": today, "lastNightAvg": 64}]}
        if path == "/usersummary-service/v2/dailysummaries":
            resting = ((today, 48), (yesterday, 50))
            return {
                "data": [
                    {
                        "calendarDate": day,
                        "heartRate": {"restingValue": value},
                        "movement": {
                            "steps": {"value": 8000, "goal": 10000, "distanceInMeters": 6100.0}
                        },
                    }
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
