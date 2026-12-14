"""Mutation-testing additions for training_load: rounding, EWMA seeding, monotony branches."""

from app.domain.models import ZoneMinutes
from app.domain.training_load import compute_hybrid_load

NO_MINUTES: ZoneMinutes = {1: 0.0, 2: 0.0, 3: 0.0, 4: 0.0, 5: 0.0}


def load(
    loads: tuple[float, ...],
    *,
    minutes: ZoneMinutes = NO_MINUTES,
    running: float = 1.0,
    strength: float = 1.0,
    strength_7d: tuple[float, ...] = (),
    leg: bool = False,
    hard_run: bool = False,
):
    return compute_hybrid_load(
        daily_systemic_loads=loads,
        today_zone_minutes=minutes,
        today_running_srpe=running,
        today_strength_srpe=strength,
        strength_loads_last_7d=strength_7d,
        has_leg_strength_24h=leg,
        has_high_or_long_run_24h=hard_run,
    )


def test_every_figure_is_rounded_to_its_own_precision() -> None:
    """Kills training_load #14 #15 #66 #67 #69 #70 #72 #73 (digits and EWMA window)."""
    result = load(
        (100.0, 0.0, 50.0, 0.0, 80.0, 0.0, 120.0, 60.0),
        minutes={1: 1.25, 2: 0.0, 3: 0.0, 4: 0.0, 5: 0.0},
        running=10.04,
        strength=20.04,
        strength_7d=(1.04, 2.04),
    )
    assert result.edwards_trimp_today == 1.3
    assert result.srpe_running_today == 10.0
    assert result.srpe_strength_today == 20.0
    assert result.daily_systemic_load_au == 30.1
    assert result.srpe_strength_7d == 3.1
    assert (result.ewma_7, result.ewma_28, result.acwr) == (55.58, 49.03, 1.13)
    assert (result.monotony_7d, result.strain_7d) == (1.02, 316.5)


def test_small_but_nonzero_variance_is_a_real_monotony() -> None:
    """Kills #40 #43 #44: deviation below 1 still divides, and is not flagged zero-variance."""
    result = load((100.0,) * 6 + (101.0,))
    assert result.monotony_7d == 286.18
    assert result.strain_7d == 200613.6
    assert result.monotony_zero_variance is False


def test_constant_low_load_is_capped_and_flagged() -> None:
    """Kills #45: a constant 0.5 AU week still has mean > 0."""
    result = load((0.5,) * 7)
    assert (result.monotony_7d, result.strain_7d) == (10.0, 35.0)
    assert result.monotony_zero_variance is True


def test_short_history_is_not_flagged_zero_variance() -> None:
    """Kills #56: fewer than 7 days leaves every window figure empty and the flag false."""
    result = load((10.0,) * 6)
    assert result.monotony_7d is None
    assert result.monotony_zero_variance is False


def test_interference_needs_both_leg_strength_and_hard_run() -> None:
    """Kills #74 (and -> or)."""
    assert load((), leg=True, hard_run=True).interference_high is True
    assert load((), leg=True, hard_run=False).interference_high is False
    assert load((), leg=False, hard_run=True).interference_high is False
