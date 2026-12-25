"""Local development settings."""

import os
import socket

# Local defaults matching docker-compose.yml so `pytest` works on a host without
# exporting environment variables. Explicit CI/Docker/operator values always win.
os.environ.setdefault("POSTGRES_DB", "mario_pizza")
os.environ.setdefault("POSTGRES_USER", "mario")
os.environ.setdefault("POSTGRES_PASSWORD", "dev-only-change-me")
try:
    socket.getaddrinfo("db", 5432)
except OSError:
    os.environ.setdefault("POSTGRES_HOST", "127.0.0.1")
# Use the real local InsightFace ONNX adapter by default. The mock adapter
# accepts any non-empty frame and must never silently guard attendance.
os.environ.setdefault("FACE_VERIFICATION_ADAPTER", "opensource")

from config.settings.base import *  # noqa: F403,E402
from config.settings.base import BASE_DIR

DEBUG = True
ALLOWED_HOSTS = ["*"]

# Local test surface only: the three seeded test accounts use phone + password.
FACE_CONSENT_TEXT_PATH = os.environ.get(
    "FACE_CONSENT_TEXT_PATH",
    str(BASE_DIR.parent / "docs/legal/BIOMETRIC_CONSENT_UZ.md"),
)
# Local development and the test suite may use the deterministic mock adapter.
# Production never sets this: verification fails closed without a real provider.
FACE_VERIFICATION_ALLOW_MOCK = True

# `runserver` is multi-threaded and can spawn a new DB connection per thread.
# Persistent connections accumulate as idle sessions until Postgres hits
# max_connections (100) and login starts returning HTTP 500. Close after each
# request in development; production uses gunicorn with a bounded worker count.
CONN_MAX_AGE = 0

# Tests and local development must not depend on an external Redis instance for throttling.
CACHES = {"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}}

MAILERS = {
    "default": {"BACKEND": "django.core.mail.backends.console.EmailBackend"},
}
CELERY_TASK_ALWAYS_EAGER = False
