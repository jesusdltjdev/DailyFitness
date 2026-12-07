"""Daily 30/30/40 balance score with renormalization when a pillar is missing."""

from typing import Literal

from app.domain.models import FitnessScoreResult
from app.domain.numeric import clamp, require_non_negative, require_positive, round_half_up

type Pillar = Literal["rest", "nutrition", "activity"]

WEIGHTS: dict[Pillar, float] = {"rest": 0.30, "nutrition": 0.30, "activity": 0.40}


def _score(value: float) -> float:
    return clamp(value, 0.0, 100.0)


def _rest(sleep_hours: float | None, target: float, hrv_z: float | None) -> float | None:
    if sleep_hours is None:
        return None
    require_positive(target_sleep_hours=target)
    require_non_negative(sleep_hours=sleep_hours)
    sleep = _score(sleep_hours / target * 100.0)
    if hrv_z is None:
        return sleep
    return 0.5 * sleep + 0.5 * _score(50.0 + hrv_z * 25.0)


def _nutrition(
    actual_kcal: float | None,
    target_kcal: float | None,
    actual_protein_g: float | None,
    target_protein_g: float | None,
) -> float | None:
    if (
        actual_kcal is None
        or target_kcal is None
        or actual_protein_g is None
        or target_protein_g is None
    ):
        return None
    require_positive(target_kcal=target_kcal, target_protein_g=target_protein_g)
    require_non_negative(actual_kcal=actual_kcal, actual_protein_g=actual_protein_g)
    kcal = _score(100.0 - abs((actual_kcal - target_kcal) / target_kcal) * 200.0)
    protein = _score(actual_protein_g / target_protein_g * 100.0)
    return 0.6 * kcal + 0.4 * protein


def _activity(acwr: float | None, adherence_pct: float | None) -> float | None:
    if adherence_pct is None:
        return None
    adherence = _score(adherence_pct)
    if acwr is None:
        return adherence
    distance = max(0.80 - acwr, acwr - 1.30, 0.0)
    return 0.6 * _score(100.0 - distance * 150.0) + 0.4 * adherence


def compute_fitness_score(
    *,
    sleep_hours: float | None,
    target_sleep_hours: float,
    hrv_z_score_today: float | None,
    actual_kcal: float | None,
    target_kcal: float | None,
    actual_protein_g: float | None,
    target_protein_g: float | None,
    acwr: float | None,
    session_adherence_pct: float | None,
) -> FitnessScoreResult:
    scores: dict[Pillar, float | None] = {
        "rest": _rest(sleep_hours, target_sleep_hours, hrv_z_score_today),
        "nutrition": _nutrition(actual_kcal, target_kcal, actual_protein_g, target_protein_g),
        "activity": _activity(acwr, session_adherence_pct),
    }
    available = {pillar: score for pillar, score in scores.items() if score is not None}
    weights: dict[Pillar, float] = dict.fromkeys(WEIGHTS, 0.0)
    total = None
    status: Literal["complete", "partial_renormalized", "insufficient_data"] = "insufficient_data"
    if len(available) >= 2:
        weight_sum = sum(WEIGHTS[pillar] for pillar in available)
        exact = {pillar: WEIGHTS[pillar] / weight_sum for pillar in available}
        total = round_half_up(sum(exact[p] * score for p, score in available.items()), 1)
        weights.update({pillar: round_half_up(weight, 4) for pillar, weight in exact.items()})
        status = "complete" if len(available) == len(WEIGHTS) else "partial_renormalized"

    rounded = {p: None if s is None else round_half_up(s, 1) for p, s in scores.items()}
    return FitnessScoreResult(
        rest_score=rounded["rest"],
        nutrition_score=rounded["nutrition"],
        activity_score=rounded["activity"],
        fitness_score=total,
        active_weights=weights,
        status=status,
    )
