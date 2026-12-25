"""Open-source face adapter: InsightFace ONNX models on CPU.

Free alternative to the cloud providers: SCRFD detection + ArcFace embeddings
with cosine matching. It proves that the same face appears in the frame; it
does NOT provide liveness/anti-spoof guarantees, so high-risk attendance still
keeps the manager-approval fallback.
"""

import logging
import threading
from pathlib import Path

from django.conf import settings
from django.core.exceptions import ImproperlyConfigured

logger = logging.getLogger(__name__)

MODEL_NAME = "buffalo_s"

# Frame quality gates: a spoofing-resistant adapter must not accept a frame it
# cannot read well. Values are deliberately conservative.
MIN_FACE_PIXELS = 112
MIN_SHARPNESS = 100.0
MIN_BRIGHTNESS = 50.0
MAX_BRIGHTNESS = 210.0
# Cosine similarity for ArcFace embeddings. Genuine same-person matches are
# typically 0.65-0.85, different people < 0.35; 0.58 rejects lookalikes while
# tolerating normal pose/lighting variation.
DEFAULT_MATCH_THRESHOLD = 0.58

_lock = threading.Lock()
_engine = None


def _model_dir() -> Path:
    return Path(getattr(settings, "FACE_OSS_MODEL_ROOT", "")) / "models" / MODEL_NAME


def models_present() -> bool:
    directory = _model_dir()
    return directory.is_dir() and any(directory.glob("*.onnx"))


def _engine_instance():
    """Load the models once per process; never download at runtime."""
    global _engine
    with _lock:
        if _engine is None:
            if not models_present():
                raise ImproperlyConfigured(
                    "Open-source face models are missing. Run scripts/face/download_models.sh."
                )
            from insightface.app import FaceAnalysis

            engine = FaceAnalysis(
                name=MODEL_NAME,
                root=str(settings.FACE_OSS_MODEL_ROOT),
                providers=["CPUExecutionProvider"],
                allowed_modules=["detection", "recognition"],
            )
            engine.prepare(ctx_id=-1, det_size=(640, 640))
            _engine = engine
    return _engine


class OpenSourceFaceAdapter:
    """Local InsightFace adapter. Templates are embeddings stored by our own DB."""

    name = "OpenSourceFaceAdapter"
    # The embedding is persisted as the template, so enroll() must be called and
    # remote deletion is a no-op (local deletion already erases the template).
    remote_templates = True

    @property
    def available(self) -> bool:
        return models_present()

    def _embedding_with_reason(self, frame: bytes):
        """Return (ArcFace embedding, reason); reason explains rejections to the user."""
        import cv2
        import numpy as np

        if not frame:
            return None, "Kadr bo‘sh."
        image = cv2.imdecode(np.frombuffer(frame, dtype=np.uint8), cv2.IMREAD_COLOR)
        if image is None:
            return None, "Rasmni o‘qib bo‘lmadi. JPG/PNG rasm yuklang."
        faces = _engine_instance().get(image)
        if not faces:
            return None, "Rasmda yuz topilmadi. Yuzingizni ramkaga aniq joylang."
        # Exactly one person: another face in the frame could be the one matched.
        if len(faces) > 1:
            logger.warning("Rejected frame with %d faces", len(faces))
            return None, "Rasmda bir nechta yuz bor. Faqat o‘zingizni yuklang."
        face = faces[0]
        x1, y1, x2, y2 = (int(value) for value in face.bbox)
        if (x2 - x1) < MIN_FACE_PIXELS or (y2 - y1) < MIN_FACE_PIXELS:
            logger.warning("Rejected too-small face %sx%s", x2 - x1, y2 - y1)
            return None, "Yuz juda kichik. Yaqinroqdan, yorug‘ joyda oling."
        crop = image[max(y1, 0) : max(y2, 0), max(x1, 0) : max(x2, 0)]
        if crop.size == 0:
            return None, "Yuz qismi o‘qilmadi."
        gray = cv2.cvtColor(crop, cv2.COLOR_BGR2GRAY)
        if float(cv2.Laplacian(gray, cv2.CV_64F).var()) < MIN_SHARPNESS:
            logger.warning("Rejected blurry frame")
            return None, "Rasm xira. Qayta, aniqroq oling."
        brightness = float(gray.mean())
        if brightness < MIN_BRIGHTNESS:
            logger.warning("Rejected dark frame (brightness=%.0f)", brightness)
            return None, "Rasm juda qorong‘i. Yorug‘ joyda oling."
        if brightness > MAX_BRIGHTNESS:
            logger.warning("Rejected overexposed frame (brightness=%.0f)", brightness)
            return None, "Rasm juda yorug‘. Soyada oling."
        return face.normed_embedding, ""

    def _embedding(self, frame: bytes):
        embedding, _reason = self._embedding_with_reason(frame)
        return embedding

    def diagnose(self, *, template_reference: str, frame: bytes) -> tuple[bool, str]:
        """Verify a frame and return (matched, human-readable reason)."""
        import numpy as np

        if not template_reference.startswith("oss:"):
            return False, "Yuz namunasi topilmadi. Avval yuz namunasini yuklang."
        try:
            stored = np.frombuffer(bytes.fromhex(template_reference[4:]), dtype=np.float32)
        except ValueError:
            return False, "Yuz namunasi buzilgan. Qayta yuklang."
        embedding, reason = self._embedding_with_reason(frame)
        if embedding is None:
            return False, reason
        similarity = float(np.dot(stored, embedding))
        threshold = float(getattr(settings, "FACE_OSS_MATCH_THRESHOLD", DEFAULT_MATCH_THRESHOLD))
        logger.info("Open-source face match similarity=%.3f threshold=%.2f", similarity, threshold)
        if similarity < threshold:
            return False, "Yuz mos kelmadi. O‘z yuzingizni yorug‘ joyda qayta oling."
        return True, ""

    def enroll(self, *, employee, frame: bytes) -> str:
        embedding, reason = self._embedding_with_reason(frame)
        if embedding is None:
            raise ValueError(reason or "No face found in the frame.")
        return "oss:" + embedding.astype("float32").tobytes().hex()

    def verify(self, *, template_reference: str, frame: bytes) -> bool:
        matched, _reason = self.diagnose(template_reference=template_reference, frame=frame)
        return matched

    def delete_template(self, template_reference: str) -> None:
        """Nothing remote: the template lives only in our database."""
        return None
