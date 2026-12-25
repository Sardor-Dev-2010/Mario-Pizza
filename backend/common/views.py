"""Infrastructure endpoints that do not expose business data."""

import logging
import os
import uuid

from django.db import connection
from django.http import JsonResponse
from django.views.decorators.http import require_GET

logger = logging.getLogger(__name__)


@require_GET
def health(request):  # noqa: ARG001
    """Liveness probe. Deliberately independent of DB, Redis and Celery."""
    return JsonResponse({"status": "ok", "service": "mario-pizza-worktime"})


@require_GET
def ready(request):  # noqa: ARG001
    """Readiness probe with short timeouts and no configuration disclosure."""
    checks: dict[str, str] = {}
    failures: list[str] = []

    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
            cursor.fetchone()
        checks["database"] = "ok"
    except Exception:  # noqa: BLE001 - only a category is returned
        checks["database"] = "unavailable"
        failures.append("database")

    try:
        from django.core.cache import cache

        key = f"ready:{uuid.uuid4().hex}"
        cache.set(key, "1", timeout=5)
        value = cache.get(key)
        cache.delete(key)
        checks["cache"] = "ok" if value == "1" else "unavailable"
        if value != "1":
            failures.append("cache")
    except Exception:  # noqa: BLE001
        checks["cache"] = "unavailable"
        failures.append("cache")

    if os.environ.get("READINESS_CHECK_CELERY", "").lower() in {"1", "true", "yes", "on"}:
        try:
            from celery import current_app

            inspector = current_app.control.inspect(timeout=1)
            workers = inspector.ping() or {}
            checks["celery"] = "ok" if workers else "unavailable"
            if not workers:
                failures.append("celery")
        except Exception:  # noqa: BLE001
            checks["celery"] = "unavailable"
            failures.append("celery")

    payload: dict[str, object] = {"status": "ready" if not failures else "not_ready"}
    if failures:
        # No exception text, DSN, host, credential or setting is exposed.
        payload["failed"] = failures
    return JsonResponse(payload, status=200 if not failures else 503)
