"""Local development settings."""

import os

from config.settings.base import *  # noqa: F403
from config.settings.base import BASE_DIR

DEBUG = True
ALLOWED_HOSTS = ["*"]

# Local test surface only: the three seeded test accounts use phone + password.
FACE_CONSENT_TEXT_PATH = os.environ.get(
    "FACE_CONSENT_TEXT_PATH",
    str(BASE_DIR.parent / "docs/legal/BIOMETRIC_CONSENT_UZ.md"),
)

# Tests and local development must not depend on an external Redis instance for throttling.
CACHES = {"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}}

MAILERS = {
    "default": {"BACKEND": "django.core.mail.backends.console.EmailBackend"},
}
CELERY_TASK_ALWAYS_EAGER = False
