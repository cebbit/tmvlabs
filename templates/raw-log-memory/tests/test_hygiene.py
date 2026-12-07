"""Copy and repository hygiene checks for the raw-log memory template and docs."""
from __future__ import annotations

from pathlib import Path

TEMPLATE_ROOT = Path(__file__).resolve().parent.parent
REPO_ROOT = TEMPLATE_ROOT.parent.parent


def test_no_em_dash_or_old_handle_in_template_and_docs() -> None:
    targets: list[Path] = []
    for ext in ("*.py", "*.sql", "*.md", "*.toml"):
        targets.extend(TEMPLATE_ROOT.rglob(ext))

    for extra in (
        REPO_ROOT / "docs" / "tz-raw-log-fts-memory.md",
        REPO_ROOT / "content" / "cases" / "raw-log-fts-agent-memory-draft.md",
    ):
        if extra.exists():
            targets.append(extra)

    assert targets, "Expected files to verify"
    old_handle = "tmv" + "1301"
    for path in targets:
        if ".pytest_cache" in path.parts or "__pycache__" in path.parts:
            continue
        text = path.read_text(encoding="utf-8")
        assert "\u2014" not in text, f"Em-dash U+2014 found in {path}"
        assert old_handle not in text, f"Old handle found in {path}"
