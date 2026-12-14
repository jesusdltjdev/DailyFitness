"""Hypothesis profile for the property tests: fixed seed, no wall-clock deadline."""

from hypothesis import HealthCheck, settings

settings.register_profile(
    "domain",
    max_examples=200,
    derandomize=True,
    deadline=None,
    suppress_health_check=[HealthCheck.too_slow],
)
settings.load_profile("domain")
