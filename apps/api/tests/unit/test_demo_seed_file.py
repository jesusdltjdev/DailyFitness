from scripts.build_demo_seed import OUTPUT, build_sql


def test_committed_seed_matches_the_generator() -> None:
    assert OUTPUT.read_text(encoding="utf-8") == build_sql()
