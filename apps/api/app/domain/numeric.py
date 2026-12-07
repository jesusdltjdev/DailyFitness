"""Shared numeric helpers: half-up output rounding and input validation."""

from decimal import ROUND_HALF_UP, Decimal

from app.domain.models import DomainValidationError


def round_half_up(value: float, digits: int) -> float:
    quantum = Decimal(1).scaleb(-digits)
    return float(Decimal(repr(value)).quantize(quantum, rounding=ROUND_HALF_UP))


def clamp(value: float, low: float, high: float) -> float:
    return max(low, min(high, value))


def require_positive(**values: float) -> None:
    for name, value in values.items():
        if value <= 0:
            raise DomainValidationError(f"{name} must be > 0, got {value}")


def require_non_negative(**values: float) -> None:
    for name, value in values.items():
        if value < 0:
            raise DomainValidationError(f"{name} must be >= 0, got {value}")


def require_range(name: str, value: float, low: float, high: float) -> None:
    if not low <= value <= high:
        raise DomainValidationError(f"{name} must be within [{low}, {high}], got {value}")
