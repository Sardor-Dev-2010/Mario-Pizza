"""Conservative model-license checks; absence of a finding is not legal clearance."""

from __future__ import annotations

from collections.abc import Iterable
from pathlib import Path

# iBUG 300-W-derived predictor: do not silently use it in commercial products.
RESTRICTED_MODEL_NAMES = frozenset({"shape_predictor_68_face_landmarks.dat"})


def is_restricted_model(value: str | Path) -> bool:
    """Return True for known restricted model assets, matching either name or path."""
    return Path(str(value)).name in RESTRICTED_MODEL_NAMES


def find_restricted_models(roots: Iterable[str | Path]) -> list[Path]:
    """Scan filesystem roots for known restricted model files without reading model contents."""
    findings: list[Path] = []
    for root_value in roots:
        root = Path(root_value)
        if root.is_file():
            if is_restricted_model(root):
                findings.append(root)
            continue
        if not root.is_dir():
            continue
        for path in root.rglob("*"):
            if path.is_file() and is_restricted_model(path):
                findings.append(path)
    return sorted(set(findings))
