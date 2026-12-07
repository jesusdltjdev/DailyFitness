from app.domain.run_detail import (
    MAX_SERIES_POINTS,
    RunSample,
    RunSplit,
    RunTotals,
    build_run_detail,
    compute_splits,
    downsample,
)


def test_splits_interpolate_boundaries_and_keep_the_partial_kilometre() -> None:
    samples = [
        RunSample(0, 0, hr_bpm=140),
        RunSample(240, 800, hr_bpm=150),
        RunSample(360, 1200, hr_bpm=160),
        RunSample(450, 1500),
    ]

    assert compute_splits(samples) == [
        RunSplit(1000, 300, 145),
        RunSplit(500, 150, 160),
    ]


def test_one_long_gap_can_close_several_kilometres_and_noise_is_dropped() -> None:
    assert compute_splits([RunSample(600, 2020)]) == [
        RunSplit(1000, 297, None),
        RunSplit(1000, 297, None),
    ]


def test_downsample_keeps_both_ends() -> None:
    samples = [RunSample(second, second) for second in range(5000)]

    series = downsample(samples)

    assert len(series) == MAX_SERIES_POINTS
    assert (series[0], series[-1]) == (samples[0], samples[-1])


def test_a_recording_without_distance_has_no_detail() -> None:
    assert build_run_detail([], RunTotals()) is None
    assert build_run_detail([RunSample(0, 0), RunSample(1, 0)], RunTotals()) is None
