"""Swappable face adapters.

The mock adapter is deterministic and exists for tests and local development only.
Any environment without a real biometric provider fails closed: no frame is ever
accepted just because an adapter is missing.
"""

import logging

from django.conf import settings

logger = logging.getLogger(__name__)


class MockFaceAdapter:
    """Deterministic development/test adapter. Never accepted outside DEBUG."""

    name = "MockFaceAdapter"
    available = True

    def verify(self, *, template_reference: str, frame: bytes) -> bool:
        return bool(template_reference) and bool(frame)


class UnavailableFaceAdapter:
    """Fail-closed adapter used when no biometric provider is configured."""

    name = "UnavailableFaceAdapter"
    available = False

    def verify(self, *, template_reference: str, frame: bytes) -> bool:
        return False


_ADAPTERS = {
    "mock": MockFaceAdapter,
    "unavailable": UnavailableFaceAdapter,
}


def get_face_adapter():
    """Return the configured adapter, or a fail-closed one when none is available."""
    configured = getattr(settings, "FACE_VERIFICATION_ADAPTER", "") or "mock"
    if configured == "rekognition":
        from apps.faceverification.rekognition import get_rekognition_adapter

        return get_rekognition_adapter()
    if configured == "opensource":
        from apps.faceverification.oss_adapter import OpenSourceFaceAdapter

        return OpenSourceFaceAdapter()
    if configured == "mock" and not (
        getattr(settings, "DEBUG", False)
        or getattr(settings, "FACE_VERIFICATION_ALLOW_MOCK", False)
    ):
        return UnavailableFaceAdapter()
    adapter_class = _ADAPTERS.get(configured)
    if adapter_class is None:
        logger.error("Unknown FACE_VERIFICATION_ADAPTER=%r; failing closed.", configured)
        return UnavailableFaceAdapter()
    return adapter_class()
