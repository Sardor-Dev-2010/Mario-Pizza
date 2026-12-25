"""Infrastructure smoke tests: liveness stays independent, readiness checks dependencies."""

from unittest.mock import MagicMock, patch

import pytest
from django.test import Client

pytestmark = pytest.mark.django_db


def test_health_endpoint_returns_ok() -> None:
    response = Client().get("/health/")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "service": "mario-pizza-worktime"}


def test_health_stays_ok_when_database_is_down() -> None:
    with patch("django.db.connection.cursor", side_effect=RuntimeError("db down")):
        response = Client().get("/health/")
    assert response.status_code == 200


def test_ready_endpoint_succeeds_with_real_dependencies() -> None:
    response = Client().get("/ready/")
    assert response.status_code == 200
    assert response.json() == {"status": "ready"}


def test_ready_returns_503_without_leaking_error_details() -> None:
    with patch("django.db.connection.cursor", side_effect=RuntimeError("secret dsn=...")):
        response = Client().get("/ready/")
    assert response.status_code == 503
    body = response.json()
    assert body["status"] == "not_ready"
    assert body["failed"] == ["database"]
    assert "secret" not in str(body)
    assert "dsn" not in str(body)


def test_ready_fails_when_cache_is_unavailable() -> None:
    fake_cache = MagicMock()
    fake_cache.get.return_value = None
    with patch("django.core.cache.cache", fake_cache):
        response = Client().get("/ready/")
    assert response.status_code == 503
    assert response.json()["failed"] == ["cache"]


def test_v1_root_is_mounted() -> None:
    # Phase 1 registers no business routes yet; 404 proves the prefix is routed by Django.
    response = Client().get("/api/v1/unknown/")
    assert response.status_code == 404
