"""Load the operator-supplied consent text. No legal wording is invented here."""

import hashlib
from pathlib import Path

from django.conf import settings
from django.core.exceptions import ImproperlyConfigured


def load_consent_text() -> str:
    path = getattr(settings, "FACE_CONSENT_TEXT_PATH", "")
    if not path:
        raise ImproperlyConfigured("FACE_CONSENT_TEXT_PATH is not configured.")
    consent_path = Path(path)
    if not consent_path.is_file():
        raise ImproperlyConfigured("FACE_CONSENT_TEXT_PATH does not point to a file.")
    text = consent_path.read_text(encoding="utf-8").strip()
    if not text:
        raise ImproperlyConfigured("FACE_CONSENT_TEXT_PATH is empty.")
    return text


def consent_sha256() -> str:
    return hashlib.sha256(load_consent_text().encode("utf-8")).hexdigest()
