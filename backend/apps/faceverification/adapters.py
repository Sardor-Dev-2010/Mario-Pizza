"""Swappable face adapters. Test adapter is deterministic; no raw frame is stored."""


class MockFaceAdapter:
    def verify(self, *, template_reference: str, frame: bytes) -> bool:
        return bool(template_reference) and bool(frame)
