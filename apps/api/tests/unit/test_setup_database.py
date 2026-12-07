from pathlib import Path

import pytest

from app.config import Settings
from scripts.setup_database import (
    DB_DIR,
    pending_migrations,
    runtime_url,
    store_env_value,
    without_personal_profile,
)


def test_hosted_seed_never_contains_the_personal_profile() -> None:
    seed = (DB_DIR / "seed_base.sql").read_text(encoding="utf-8")

    cleaned = without_personal_profile(seed)

    assert "personal-garmin" not in cleaned
    assert "demo-optimo" in cleaned


def test_a_seed_it_cannot_clean_is_refused() -> None:
    with pytest.raises(ValueError, match="personal profile"):
        without_personal_profile("INSERT INTO users (user_id) VALUES ('demo-optimo');")


def test_first_migrations_only_run_on_an_empty_database() -> None:
    files = [Path("004_c.sql"), Path("001_a.sql"), Path("003_b.sql")]

    assert [f.name for f in pending_migrations(files, schema_exists=False)] == [
        "001_a.sql",
        "003_b.sql",
        "004_c.sql",
    ]
    assert [f.name for f in pending_migrations(files, schema_exists=True)] == ["004_c.sql"]


def test_runtime_url_replaces_the_owner_login_and_keeps_host_and_options() -> None:
    url = runtime_url("postgresql://owner:x@host-pooler.example/db?sslmode=require", "secret")

    assert url == "postgresql://dailyfitness_app:secret@host-pooler.example/db?sslmode=require"


def test_storing_a_value_preserves_other_lines(tmp_path: Path) -> None:
    env = tmp_path / ".env.local"
    env.write_text("OTHER=1\nAPP_DATABASE_URL=old\n", encoding="utf-8")

    store_env_value(env, "APP_DATABASE_URL", "new")

    assert env.read_text(encoding="utf-8") == "OTHER=1\nAPP_DATABASE_URL=new\n"


def test_the_app_prefers_the_runtime_url_over_the_owner_one() -> None:
    both = Settings(app_database_url="postgresql://app", database_url="postgresql://owner")

    assert both.runtime_database_url == "postgresql://app"
    assert Settings(database_url="postgresql://only").runtime_database_url == "postgresql://only"
