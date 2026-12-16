from pathlib import Path

from apps.faceverification.licensing import find_restricted_models, is_restricted_model

BACKEND_ROOT = Path(__file__).resolve().parents[2]
REPO_ROOT = BACKEND_ROOT.parent


def test_shape_predictor_68_commercial_restriction_is_detected(tmp_path):
    restricted = tmp_path / "shape_predictor_68_face_landmarks.dat"
    restricted.write_bytes(b"not a real model")
    allowed = tmp_path / "shape_predictor_5_face_landmarks.dat"
    allowed.write_bytes(b"not a real model")

    assert is_restricted_model(restricted.name)
    assert is_restricted_model(restricted)
    assert not is_restricted_model(allowed.name)
    assert find_restricted_models([tmp_path]) == [restricted]


def test_restricted_model_inventory_and_notices_exist():
    model_inventory = (REPO_ROOT / "docs/compliance/MODEL_LICENSE_INVENTORY.md").read_text(
        encoding="utf-8"
    )
    licenses = (REPO_ROOT / "docs/compliance/THIRD_PARTY_LICENSES.md").read_text(encoding="utf-8")
    notices = (REPO_ROOT / "THIRD_PARTY_NOTICES.md").read_text(encoding="utf-8")

    for document in (model_inventory, licenses, notices):
        assert "shape_predictor_68_face_landmarks.dat" in document
        assert "fully compliant" not in document.lower()
        assert "legally compliant" not in document.lower()
    assert "Boost Software License 1.0" in licenses
    assert "Apache License 2.0" in licenses
    assert "CC0 1.0" in licenses
    frontend_root = REPO_ROOT / "mini-app"
    assert (frontend_root / "src").is_dir()
    assert find_restricted_models([BACKEND_ROOT, frontend_root]) == []
