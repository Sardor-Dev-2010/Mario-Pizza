"""Open-source face adapter: embedding round-trip, quality gates, fail-closed paths.

The ONNX engine is replaced with a deterministic fake: these tests cover the
template format, cosine matching and the frame-quality gates, not model accuracy.
"""

import pytest

np = pytest.importorskip("numpy")

from apps.faceverification.oss_adapter import OpenSourceFaceAdapter  # noqa: E402

pytestmark = pytest.mark.django_db

GOOD_BBOX = (40, 40, 160, 160)  # 120x120 inside the 200x200 test image


def _unit(vector):
    vector = np.asarray(vector, dtype=np.float32)
    return vector / np.linalg.norm(vector)


class _FakeFace:
    def __init__(self, embedding, bbox=GOOD_BBOX):
        self.normed_embedding = embedding
        self.bbox = bbox


@pytest.fixture
def fake(monkeypatch):
    """Configure what the fake detector sees; the decoded image is sharp noise."""

    def setup(faces, image=None):
        picture = (
            image if image is not None else np.random.randint(0, 255, (200, 200, 3), dtype=np.uint8)
        )
        monkeypatch.setattr("cv2.imdecode", lambda buffer, flag: picture)
        monkeypatch.setattr(
            "apps.faceverification.oss_adapter._engine_instance",
            lambda: type("Engine", (), {"get": staticmethod(lambda _image: faces)})(),
        )

    return setup


def test_enroll_and_verify_same_face(fake):
    adapter = OpenSourceFaceAdapter()
    fake([_FakeFace(_unit([1.0, 0.0, 0.0]))])
    template = adapter.enroll(employee=None, frame=b"frame")

    assert template.startswith("oss:")
    fake([_FakeFace(_unit([1.0, 0.05, 0.0]))])
    assert adapter.verify(template_reference=template, frame=b"frame") is True
    fake([_FakeFace(_unit([0.0, 1.0, 0.0]))])
    assert adapter.verify(template_reference=template, frame=b"frame") is False


def test_diagnose_explains_rejection_reasons(fake):
    adapter = OpenSourceFaceAdapter()
    fake([_FakeFace(_unit([1.0, 0.0, 0.0]))])
    template = adapter.enroll(employee=None, frame=b"frame")

    fake([])
    ok, reason = adapter.diagnose(template_reference=template, frame=b"frame")
    assert not ok and "yuz topilmadi" in reason.lower()

    fake([_FakeFace(_unit([0.0, 1.0, 0.0]))])
    ok, reason = adapter.diagnose(template_reference=template, frame=b"frame")
    assert not ok and "mos kelmadi" in reason.lower()


def test_development_uses_real_face_adapter_by_default(settings):
    from apps.faceverification.adapters import get_face_adapter
    from apps.faceverification.oss_adapter import OpenSourceFaceAdapter

    assert settings.FACE_VERIFICATION_ADAPTER == "opensource"
    assert isinstance(get_face_adapter(), OpenSourceFaceAdapter)


def test_enroll_rejects_frame_without_face(fake):
    fake([])
    with pytest.raises(ValueError):
        OpenSourceFaceAdapter().enroll(employee=None, frame=b"frame")


def test_multiple_faces_are_rejected(fake):
    fake([_FakeFace(_unit([1.0, 0.0, 0.0])), _FakeFace(_unit([0.0, 1.0, 0.0]))])
    with pytest.raises(ValueError):
        OpenSourceFaceAdapter().enroll(employee=None, frame=b"frame")


def test_small_face_is_rejected(fake):
    fake([_FakeFace(_unit([1.0, 0.0, 0.0]), bbox=(0, 0, 40, 40))])
    with pytest.raises(ValueError):
        OpenSourceFaceAdapter().enroll(employee=None, frame=b"frame")


def test_blurry_frame_is_rejected(fake):
    fake([_FakeFace(_unit([1.0, 0.0, 0.0]))], image=np.full((200, 200, 3), 128, dtype=np.uint8))
    with pytest.raises(ValueError):
        OpenSourceFaceAdapter().enroll(employee=None, frame=b"frame")


def test_dark_frame_is_rejected(fake):
    dark = np.random.randint(0, 12, (200, 200, 3), dtype=np.uint8)
    fake([_FakeFace(_unit([1.0, 0.0, 0.0]))], image=dark)
    with pytest.raises(ValueError):
        OpenSourceFaceAdapter().enroll(employee=None, frame=b"frame")


def test_verify_fails_closed_on_bad_template(fake):
    adapter = OpenSourceFaceAdapter()
    fake([_FakeFace(_unit([1.0, 0.0, 0.0]))])
    assert adapter.verify(template_reference="not-a-template", frame=b"frame") is False
    assert adapter.verify(template_reference="oss:zzzz", frame=b"frame") is False


def test_threshold_is_configurable(fake, settings):
    adapter = OpenSourceFaceAdapter()
    fake([_FakeFace(_unit([1.0, 0.0, 0.0]))])
    template = adapter.enroll(employee=None, frame=b"frame")
    fake([_FakeFace(_unit([1.0, 0.05, 0.0]))])

    settings.FACE_OSS_MATCH_THRESHOLD = 0.9999
    assert adapter.verify(template_reference=template, frame=b"frame") is False
    settings.FACE_OSS_MATCH_THRESHOLD = 0.45
    assert adapter.verify(template_reference=template, frame=b"frame") is True


def test_available_follows_model_presence(settings, tmp_path):
    adapter = OpenSourceFaceAdapter()
    settings.FACE_OSS_MODEL_ROOT = str(tmp_path)
    assert adapter.available is False
    model_dir = tmp_path / "models" / "buffalo_s"
    model_dir.mkdir(parents=True)
    (model_dir / "det_500m.onnx").write_bytes(b"x")
    assert adapter.available is True
