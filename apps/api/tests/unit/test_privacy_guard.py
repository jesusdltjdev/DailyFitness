"""tools/privacy-guard.sh against a throwaway git repo with a key built at runtime."""

import shutil
import subprocess
from pathlib import Path

import pytest

GUARD = Path(__file__).resolve().parents[4] / "tools" / "privacy-guard.sh"
BASH = shutil.which("bash")
pytestmark = pytest.mark.skipif(BASH is None or not GUARD.exists(), reason="bash or guard missing")

ALLOWLIST = "# allowlist\n*\n!app\n"


def _git(repo: Path, *args: str) -> None:
    subprocess.run(["git", "-C", str(repo), *args], check=True, capture_output=True)


def _repo(tmp_path: Path, extra: dict[str, str]) -> Path:
    files = {
        ".dockerignore": ALLOWLIST,
        "apps/api/.dockerignore": ALLOWLIST,
        "apps/api/.vercelignore": ALLOWLIST,
        "apps/web/.vercelignore": ALLOWLIST,
        **extra,
    }
    _git(tmp_path, "init", "-q")
    for name, body in files.items():
        path = tmp_path / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(body, encoding="utf-8")
    _git(tmp_path, "add", "-A")
    return tmp_path


def _run(repo: Path) -> subprocess.CompletedProcess[str]:
    assert BASH is not None
    return subprocess.run([BASH, str(GUARD)], cwd=repo, capture_output=True, text=True, check=False)


def test_clean_repo_passes(tmp_path: Path) -> None:
    result = _run(_repo(tmp_path, {}))
    assert result.returncode == 0, result.stderr
    assert "privacy-guard: ok" in result.stdout


@pytest.mark.parametrize(
    "key",
    ["gsk_" + "a1B2" * 13, "vercel_" + "x9Y8" * 7],
)
def test_provider_key_shapes_fail(tmp_path: Path, key: str) -> None:
    result = _run(_repo(tmp_path, {"docs/notes.md": f"KEY={key}\n"}))
    assert result.returncode == 1
    assert "credential-like value" in result.stderr


def test_missing_vercelignore_fails(tmp_path: Path) -> None:
    repo = _repo(tmp_path, {})
    (repo / "apps/web/.vercelignore").unlink()
    result = _run(repo)
    assert result.returncode == 1
    assert "missing apps/web/.vercelignore" in result.stderr
