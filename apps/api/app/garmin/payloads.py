"""The subset of Garmin responses that is stored. Names follow the official Swagger docs.

Unknown fields are ignored on purpose: these are upstream payloads, not our HTTP contract.
"""

from datetime import date, datetime

from pydantic import BaseModel, Field


class SleepScore(BaseModel):
    value: float | None = None


class SleepScores(BaseModel):
    overall: SleepScore | None = None


class DailySleep(BaseModel):
    sleepTimeSeconds: float | None = None
    deepSleepSeconds: float | None = None
    lightSleepSeconds: float | None = None
    remSleepSeconds: float | None = None
    awakeSleepSeconds: float | None = None
    # Epoch milliseconds already shifted to local time.
    sleepStartTimestampLocal: datetime | None = None
    sleepEndTimestampLocal: datetime | None = None
    sleepScores: SleepScores | None = None
    avgHeartRate: float | None = None
    averageRespirationValue: float | None = None
    averageSpO2Value: float | None = None


class FitnessAge(BaseModel):
    fitnessAge: float | None = None


class HrvSummary(BaseModel):
    calendarDate: date
    lastNightAvg: float | None = None


class HrvSummaries(BaseModel):
    hrvSummaries: list[HrvSummary] | None = None


class HeartRate(BaseModel):
    restingValue: float | None = None


class Steps(BaseModel):
    value: float | None = None
    goal: float | None = None
    distanceInMeters: float | None = None


class Movement(BaseModel):
    steps: Steps | None = None


class DailySummary(BaseModel):
    calendarDate: date
    heartRate: HeartRate | None = None
    movement: Movement | None = None


class DailySummaries(BaseModel):
    data: list[DailySummary] | None = None


class ActivityType(BaseModel):
    typeKey: str | None = None


class Activity(BaseModel):
    activityId: int
    activityType: ActivityType | None = None
    startTimeLocal: datetime | None = None
    startTimeGMT: datetime | None = None
    duration: float | None = None
    distance: float | None = None
    calories: float | None = None
    averageHR: float | None = None
    maxHR: float | None = None
    manufacturer: str | None = None
    hrTimeInZone_1: float | None = None
    hrTimeInZone_2: float | None = None
    hrTimeInZone_3: float | None = None
    hrTimeInZone_4: float | None = None
    hrTimeInZone_5: float | None = None


class ActivityMeasurements(BaseModel):
    directWorkoutRpe: int | None = None


class ActivityDetail(BaseModel):
    summaryDTO: ActivityMeasurements = Field(default_factory=ActivityMeasurements)


class HeartRateZones(BaseModel):
    sport: str | None = None
    maxHeartRateUsed: int | None = None
