"""Invented watch recording of one demo run: a synthetic loop, never a real track.

The route is a computed wobbly ellipse placed in a public city park (Parque del Retiro,
Madrid). Samples hit the run's distance, duration, average and maximum heart rate and speed
variation, so the splits derived from them tell the same story as the run's totals.
"""

from bisect import bisect_right
from dataclasses import dataclass
from itertools import accumulate, pairwise
from math import cos, hypot, pi, radians, sin
from random import Random
from statistics import fmean

from app.domain.run_detail import WARMUP_S, RunLap, RunSample, RunTotals

SAMPLE_S = 30
PARK_LAT, PARK_LON = 40.4153, -3.6844
METRES_PER_DEGREE = 111_320.0
LOOP_VERTICES = 240
BASE_ALTITUDE_M = 650.0
# Interval session, in samples: repetitions, recoveries and the closing jog.
WORK, REST, COOL_DOWN = 4, 3, 10
# The last samples of a steady run climb to its maximum heart rate.
FINISH_KICK = (0.4, 0.7, 1.0)


@dataclass(frozen=True)
class RunShape:
    duration_min: float
    distance_m: int
    hr_avg: int
    hr_max: int
    speed_cv: float
    half_speed_gap: float
    is_interval: bool


@dataclass(frozen=True)
class Loop:
    """A closed path in metres around the park, walked by distance."""

    points: tuple[tuple[float, float], ...]
    lengths: tuple[float, ...]  # cumulative, starting at 0

    def at(self, distance_m: float) -> tuple[float, float, float]:
        """East and north offsets in metres, and the share of the lap done."""
        along = distance_m % self.lengths[-1]
        index = min(bisect_right(self.lengths, along), len(self.lengths) - 1)
        start, end = self.points[index - 1], self.points[index]
        share = (along - self.lengths[index - 1]) / (self.lengths[index] - self.lengths[index - 1])
        east, north = (a + share * (b - a) for a, b in zip(start, end, strict=True))
        return east, north, along / self.lengths[-1]


def _loop(rng: Random) -> Loop:
    east_m, north_m = rng.uniform(280, 340), rng.uniform(420, 500)
    tilt, phase = rng.uniform(-0.4, 0.4), rng.uniform(0, 2 * pi)
    points = []
    for vertex in range(LOOP_VERTICES):
        angle = 2 * pi * vertex / LOOP_VERTICES
        wobble = 1 + 0.12 * sin(3 * angle + phase) + 0.05 * sin(7 * angle)
        x, y = east_m * wobble * cos(angle), north_m * wobble * sin(angle)
        points.append((x * cos(tilt) - y * sin(tilt), x * sin(tilt) + y * cos(tilt)))
    points.append(points[0])
    steps = (hypot(b[0] - a[0], b[1] - a[1]) for a, b in pairwise(points))
    return Loop(tuple(points), tuple(accumulate(steps, initial=0.0)))


def _segments(samples: int, is_interval: bool) -> list[tuple[str, int]]:
    """Consecutive (phase, length) blocks covering `samples` 30 s intervals."""
    warmup = int(WARMUP_S) // SAMPLE_S
    if not is_interval:
        # The two halves after the warm-up are the ones Pa:Hr compares.
        half = (samples - warmup) // 2
        return [("warmup", warmup), ("half1", half), ("half2", samples - warmup - half)]
    repeats = (samples - warmup - COOL_DOWN) // (WORK + REST)
    cool = samples - warmup - repeats * (WORK + REST)
    return [("warmup", warmup), *[("work", WORK), ("rest", REST)] * repeats, ("cool", cool)]


def _centred_noise(rng: Random, segments: list[tuple[str, int]]) -> list[float]:
    """Zero mean inside each block, so noise never moves a block's average."""
    noise: list[float] = []
    for _, length in segments:
        block = [rng.gauss(0, 1) for _ in range(length)]
        mean = fmean(block)
        noise += [value - mean for value in block]
    return noise


def _speeds(shape: RunShape, segments: list[tuple[str, int]], rng: Random) -> list[float]:
    """Metres per second of each interval: exact mean and coefficient of variation."""
    if shape.is_interval:
        levels = {"warmup": -0.6, "work": 1.4, "rest": -0.9, "cool": -0.7}
    else:
        gap = shape.half_speed_gap
        levels = {"warmup": -0.03, "half1": gap, "half2": -gap}
    offsets = [levels[phase] for phase, length in segments for _ in range(length)]
    middle = fmean(offsets)
    offsets = [value - middle for value in offsets]
    if shape.is_interval:
        # Repetitions carry almost all the variation; noise fills the rest.
        scale = 0.97 * shape.speed_cv / fmean(v * v for v in offsets) ** 0.5
        offsets = [value * scale for value in offsets]
    noise = _centred_noise(rng, segments)
    spread = max(0.0, shape.speed_cv**2 - fmean(v * v for v in offsets))
    weight = (spread / fmean(v * v for v in noise)) ** 0.5
    mean = shape.distance_m / (shape.duration_min * 60)
    return [mean * (1 + o + weight * n) for o, n in zip(offsets, noise, strict=True)]


def _heart_rates(shape: RunShape, segments: list[tuple[str, int]], rng: Random) -> list[int]:
    """One value per sample, with the run's average and maximum."""
    levels = {"half1": -1.0, "half2": 1.0, "work": 12.0, "rest": -2.0, "cool": -10.0}
    curve: list[float] = []
    for phase, length in segments:
        if phase == "warmup":
            curve += [-22 + 20 * min(1.0, i / (length * 0.8)) for i in range(length)]
            continue
        previous = curve[-1]
        for i in range(length):
            # The heart lags the change of pace by about a minute.
            lag = min(1.0, (i + 1) / 3) if shape.is_interval else 1.0
            curve.append(previous + lag * (levels[phase] - previous))
    curve = [curve[0], *(value + rng.uniform(-0.6, 0.6) for value in curve)]
    if not shape.is_interval:
        for back, share in enumerate(reversed(FINISH_KICK), 1):
            curve[-back] = share * (shape.hr_max - shape.hr_avg)
    top, mean = max(curve), fmean(curve)
    scale = (shape.hr_max - shape.hr_avg) / (top - mean)
    return [round(shape.hr_max + scale * (value - top)) for value in curve]


def _altitude(lap_share: float) -> float:
    return round(
        BASE_ALTITUDE_M + 9 * sin(2 * pi * lap_share) + 3 * sin(6 * pi * lap_share + 1.0), 1
    )


def record_run(shape: RunShape, weight_kg: float, rng: Random) -> list[RunSample]:
    segments = _segments(round(shape.duration_min * 60) // SAMPLE_S, shape.is_interval)
    speeds = _speeds(shape, segments, rng)
    distances = list(accumulate((speed * SAMPLE_S for speed in speeds), initial=0.0))
    distances[-1] = float(shape.distance_m)
    heart_rates = _heart_rates(shape, segments, rng)
    loop = _loop(rng)
    mean = fmean(speeds)
    samples = []
    for index, (distance, heart_rate) in enumerate(zip(distances, heart_rates, strict=True)):
        speed = speeds[max(index - 1, 0)]
        east, north, lap_share = loop.at(distance)
        lat = PARK_LAT + (north + rng.uniform(-3, 3)) / METRES_PER_DEGREE
        lon = PARK_LON + (east + rng.uniform(-3, 3)) / (METRES_PER_DEGREE * cos(radians(PARK_LAT)))
        samples.append(
            RunSample(
                timer_s=float(index * SAMPLE_S),
                distance_m=round(distance, 1),
                lat=round(lat, 5),
                lon=round(lon, 5),
                hr_bpm=heart_rate,
                speed_mps=round(speed, 3),
                cadence_spm=round(170 + 22 * (speed / mean - 1) + rng.uniform(-2, 2)),
                altitude_m=_altitude(lap_share),
                power_w=round(1.04 * weight_kg * speed + rng.uniform(-5, 5)),
            )
        )
    return samples


def laps_of(shape: RunShape) -> list[RunLap]:
    """The timed laps a watch would record for the same phases."""
    segments = _segments(round(shape.duration_min * 60) // SAMPLE_S, shape.is_interval)
    intensity = {"work": "interval", "rest": "recovery"}
    return [
        RunLap(intensity.get(phase, phase), duration_s=float(length * SAMPLE_S))
        for phase, length in segments
    ]


def totals_of(samples: list[RunSample]) -> RunTotals:
    climbs = [b.altitude_m - a.altitude_m for a, b in pairwise(samples)]
    cadences = [sample.cadence_spm for sample in samples]
    powers = [sample.power_w for sample in samples]
    return RunTotals(
        ascent_m=round(sum(climb for climb in climbs if climb > 0)),
        descent_m=round(-sum(climb for climb in climbs if climb < 0)),
        cadence_avg_spm=round(fmean(cadences)),
        cadence_max_spm=max(cadences),
        power_avg_w=round(fmean(powers)),
        power_max_w=max(powers),
    )
