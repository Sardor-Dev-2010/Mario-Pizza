"""Foundation smoke test: infrastructure endpoint must respond without auth."""

from django.test import Client


def test_health_endpoint_returns_ok() -> None:
    response = Client().get("/health/")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "service": "mario-pizza-worktime"}


def test_v1_root_is_mounted() -> None:
    # Phase 1 registers no business routes yet; 404 proves the prefix is routed by Django.
    response = Client().get("/api/v1/unknown/")
    assert response.status_code == 404
