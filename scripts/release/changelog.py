#!/usr/bin/env python3
# /// script
# requires-python = ">=3.12"
# ///
"""Update CHANGELOG.md [Unreleased] from Conventional Commits or extract release notes.

Stdlib only; run with `uv run scripts/release/changelog.py` or `python3`.
"""

from __future__ import annotations

import argparse
import re
import subprocess
import sys
from collections import defaultdict
from dataclasses import dataclass
from pathlib import Path

DEFAULT_CHANGELOG = Path("CHANGELOG.md")
SEMVER_TAG_RE = re.compile(r"^v\d+\.\d+\.\d+$")
CONVENTIONAL_RE = re.compile(
    r"^(?P<type>[a-z]+)(?:\((?P<scope>[^)]+)\))?(?P<breaking>!)?:\s*(?P<subject>.+)$"
)
UNRELEASED_HEADER = "## [Unreleased]"
SECTION_HEADER_RE = re.compile(r"^## \[([^\]]+)\]")
LINK_DEF_RE = re.compile(r"^\[[^\]]+\]:\s+https?://")

SECTION_ORDER: tuple[tuple[str, str], ...] = (
    ("feat", "Añadido"),
    ("fix", "Corregido"),
    ("perf", "Cambiado"),
    ("refactor", "Cambiado"),
    ("docs", "Documentación"),
    ("ci", "Mantenimiento"),
    ("build", "Mantenimiento"),
    ("chore", "Mantenimiento"),
    ("test", "Mantenimiento"),
    ("style", "Mantenimiento"),
)
TYPE_TO_SECTION: dict[str, str] = dict(SECTION_ORDER)
ORDERED_HEADINGS: tuple[str, ...] = tuple(dict.fromkeys(heading for _, heading in SECTION_ORDER))


@dataclass(frozen=True)
class CommitEntry:
    sha: str
    commit_type: str
    scope: str | None
    breaking: bool
    subject: str

    @property
    def heading(self) -> str:
        return TYPE_TO_SECTION.get(self.commit_type, "Mantenimiento")

    def format_bullet(self) -> str:
        prefix = "**Breaking:** " if self.breaking else ""
        scope = f"**{self.scope}**: " if self.scope else ""
        return f"- {prefix}{scope}{self.subject} (`{self.sha[:7]}`)"


def run_git(args: list[str], cwd: Path | None = None) -> str:
    result = subprocess.run(
        ["git", *args],
        cwd=cwd,
        check=True,
        capture_output=True,
        text=True,
        encoding="utf-8",
    )
    return result.stdout.strip()


def find_last_tag(cwd: Path | None = None) -> str | None:
    """Return the latest vX.Y.Z tag reachable from HEAD, falling back to any v* tag."""
    output = run_git(["tag", "--merged", "HEAD", "--sort=-creatordate"], cwd=cwd)
    tags = [line.strip() for line in output.splitlines() if line.strip()]
    for tag in tags:
        if SEMVER_TAG_RE.match(tag):
            return tag
    for tag in tags:
        if tag.startswith("v"):
            return tag
    return None


def parse_commit(sha: str, raw_subject: str) -> CommitEntry | None:
    match = CONVENTIONAL_RE.match(raw_subject.strip())
    if not match:
        return None
    return CommitEntry(
        sha=sha,
        commit_type=match.group("type"),
        scope=match.group("scope"),
        breaking=bool(match.group("breaking")),
        subject=match.group("subject").strip(),
    )


def collect_commits(
    from_ref: str | None,
    to_ref: str = "HEAD",
    *,
    cwd: Path | None = None,
) -> list[CommitEntry]:
    rev_range = f"{from_ref}..{to_ref}" if from_ref else to_ref
    output = run_git(["log", "--no-merges", "--format=%H%x1f%s", rev_range], cwd=cwd)
    entries: list[CommitEntry] = []
    for line in output.splitlines():
        if "\x1f" not in line:
            continue
        sha, subject = line.split("\x1f", maxsplit=1)
        parsed = parse_commit(sha.strip(), subject)
        if parsed is not None:
            entries.append(parsed)
    return entries


def render_unreleased_body(entries: list[CommitEntry]) -> str:
    grouped: dict[str, list[str]] = defaultdict(list)
    for entry in entries:
        grouped[entry.heading].append(entry.format_bullet())

    blocks: list[str] = []
    for heading in ORDERED_HEADINGS:
        bullets = grouped.get(heading)
        if bullets:
            blocks.append(f"### {heading}\n\n" + "\n".join(bullets))
    return "\n\n".join(blocks)


def update_changelog_text(changelog_text: str, unreleased_body: str) -> str:
    lines = changelog_text.splitlines()
    start_idx: int | None = None
    for idx, line in enumerate(lines):
        if line.strip() == UNRELEASED_HEADER:
            start_idx = idx
            break
    if start_idx is None:
        raise ValueError(f"Could not find '{UNRELEASED_HEADER}' section in changelog.")

    end_idx = len(lines)
    for idx in range(start_idx + 1, len(lines)):
        if SECTION_HEADER_RE.match(lines[idx]) or LINK_DEF_RE.match(lines[idx]):
            end_idx = idx
            break

    replacement = [UNRELEASED_HEADER, ""]
    if unreleased_body:
        replacement.extend(unreleased_body.splitlines())
        replacement.append("")

    updated = [*lines[:start_idx], *replacement, *lines[end_idx:]]
    return "\n".join(updated).rstrip() + "\n"


def extract_release_notes(changelog_text: str, tag: str) -> str:
    """Return the markdown body for a tag such as v0.2.0 or 0.2.0."""
    normalized = tag.removeprefix("v")
    accepted = {normalized, f"v{normalized}"}
    lines = changelog_text.splitlines()

    start_idx: int | None = None
    for idx, line in enumerate(lines):
        match = SECTION_HEADER_RE.match(line)
        if match and match.group(1) in accepted:
            start_idx = idx + 1
            break
    if start_idx is None:
        raise ValueError(f"No CHANGELOG section found for version '{tag}'.")

    end_idx = len(lines)
    for idx in range(start_idx, len(lines)):
        if SECTION_HEADER_RE.match(lines[idx]) or LINK_DEF_RE.match(lines[idx]):
            end_idx = idx
            break

    notes = "\n".join(lines[start_idx:end_idx]).strip()
    if not notes:
        raise ValueError(f"CHANGELOG section for version '{tag}' is empty.")
    return notes + "\n"


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Update CHANGELOG.md [Unreleased] from Conventional Commits or extract notes."
    )
    parser.add_argument(
        "--changelog",
        type=Path,
        default=DEFAULT_CHANGELOG,
        help="Path to CHANGELOG.md (default: CHANGELOG.md).",
    )
    parser.add_argument(
        "--from-ref",
        default=None,
        help="Start git ref (exclusive). Defaults to the latest v*.*.* tag.",
    )
    parser.add_argument(
        "--to-ref",
        default="HEAD",
        help="End git ref (inclusive). Defaults to HEAD.",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Print the generated [Unreleased] section without modifying CHANGELOG.md.",
    )
    parser.add_argument(
        "--extract",
        metavar="TAG",
        default=None,
        help="Extract release notes for TAG (e.g. v0.2.0) to stdout and exit.",
    )
    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    changelog_path: Path = args.changelog

    if args.extract is not None:
        try:
            notes = extract_release_notes(
                changelog_path.read_text(encoding="utf-8"),
                args.extract,
            )
        except (OSError, ValueError) as exc:
            print(f"error: {exc}", file=sys.stderr)
            return 1
        sys.stdout.write(notes)
        return 0

    from_ref = args.from_ref if args.from_ref is not None else find_last_tag()
    entries = collect_commits(from_ref, args.to_ref)
    body = render_unreleased_body(entries)

    if args.dry_run:
        header = f"{UNRELEASED_HEADER}\n"
        sys.stdout.write(header + (f"\n{body}\n" if body else "\n"))
        return 0

    try:
        current = changelog_path.read_text(encoding="utf-8")
        updated = update_changelog_text(current, body)
    except (OSError, ValueError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 1

    changelog_path.write_text(updated, encoding="utf-8")
    range_label = f"{from_ref}..{args.to_ref}" if from_ref else args.to_ref
    print(
        f"Updated {changelog_path} [Unreleased] with {len(entries)} commit(s) from {range_label}."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
