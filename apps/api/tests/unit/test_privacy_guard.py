"""tools/privacy-guard.sh against a throwaway git repo with a key built at runtime."""

import os
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

GUARD = Path(__file__).resolve().parents[4] / "tools" / "privacy-guard.sh"


def _find_bash() -> str | None:
    """A bash that can run the guard on this host.

    On Windows `bash` on PATH is usually the WSL launcher, which cannot open Windows paths
    (exit 127), so the bash of Git for Windows is used instead: the one next to `git`, or the
    default install folders. Elsewhere it is the `bash` on PATH."""
    if sys.platform != "win32":
        return shutil.which("bash")
    roots = [Path(os.environ.get(var, "")) / "Git" for var in ("ProgramFiles", "ProgramFiles(x86)")]
    if git := shutil.which("git"):
        roots = [*Path(git).resolve().parents, *roots]
    return next(
        (str(bash) for root in roots if (bash := root / "bin" / "bash.exe").is_file()), None
    )


BASH = _find_bash()
pytestmark = pytest.mark.skipif(
    BASH is None or not GUARD.exists(),
    reason="no bash that runs the guard (Git for Windows bash on Windows) or guard missing",
)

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
    return subprocess.run(
        [BASH, GUARD.as_posix()], cwd=repo, capture_output=True, text=True, check=False
    )


def test_clean_repo_passes(tmp_path: Path) -> None:
    result = _run(_repo(tmp_path, {}))
    assert result.returncode == 0, result.stderr
    assert "privacy-guard: ok" in result.stdout


@pytest.mark.parametrize(
    "key",
    # Neon API keys (`napi_`) control the whole database project, not just one login.
    ["gsk_" + "a1B2" * 13, "vercel_" + "x9Y8" * 7, "napi_" + "q7w3" * 16],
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


# Positive cases: values are invented and built so they do not trip the guard on this file.
PERSONAL_POSITIVE = {
    "fitlog": ("run.fitlog", "x"),
    "email": ("docs/notes.md", "contact: " + "real.person" + "@" + "gmail.com\n"),
    "coordinates": ("apps/api/tests/fixtures/point.json", '{"p": "40.41531, -3.68442"}\n'),
    "iban": ("docs/notes.md", "cuenta " + "ES91 2100 0418 4502 0005 1332" + " fin\n"),
    "phone-intl": ("docs/notes.md", "tel " + "+34 612 345 678" + " fin\n"),
    "phone-es": ("docs/notes.md", "tel " + "612 345 678" + " fin\n"),
    "garmin-url": (
        "docs/notes.md",
        "https://connect.garmin.com/modern/activity/" + "12345678901\n",
    ),
    "garmin-key": ("apps/api/tests/fixtures/profile.json", '{"' + 'userProfilePk": 1}\n'),
    "display-name": ("apps/api/tests/fixtures/profile.json", '{"' + 'displayName": "x"}\n'),
}


@pytest.mark.parametrize("case", sorted(PERSONAL_POSITIVE))
def test_personal_data_shapes_fail(tmp_path: Path, case: str) -> None:
    name, body = PERSONAL_POSITIVE[case]
    result = _run(_repo(tmp_path, {name: body}))
    assert result.returncode == 1, result.stdout
    assert name in result.stderr


PERSONAL_NEGATIVE = {
    "noreply": "Co-Authored-By: Claude <noreply@anthropic.com> and 1+x@users.noreply.github.com\n",
    "example-domains": "a@example.com b@ejemplo.com c@host.example d@svc.test\n",
    "short-decimals": "ratio 0.5, 1.25 and version 1.2.3, 4.5\n",
    "date-and-ids": "2026-12-05 and 1234567890 and ES-2026\n",
    "plain-url": "https://connect.garmin.com/ and https://connect.garmin.com/modern/\n",
    "similar-key": '{"displayNameKey": "x", "name": "y"}\n',
}


@pytest.mark.parametrize("case", sorted(PERSONAL_NEGATIVE))
def test_benign_text_passes(tmp_path: Path, case: str) -> None:
    result = _run(_repo(tmp_path, {"docs/notes.md": PERSONAL_NEGATIVE[case]}))
    assert result.returncode == 0, result.stderr


def test_coordinates_allowlist_for_public_landmark_recording(tmp_path: Path) -> None:
    body = "PARK_LAT, PARK_LON = 40.4153, -3.6844\n"
    result = _run(_repo(tmp_path, {"apps/api/scripts/demo_run_recording.py": body}))
    assert result.returncode == 0, result.stderr
