"""Production settings must fail fast on unsafe configuration."""

import importlib
import sys

import pytest
from django.core.exceptions import ImproperlyConfigured


def _import_production(monkeypatch, secret: str):
    monkeypatch.setenv("DJANGO_SECRET_KEY", secret)
    monkeypatch.setenv("ALLOWED_HOSTS", "example.com")
    monkeypatch.setenv("CSRF_TRUSTED_ORIGINS", "https://example.com")
    monkeypatch.setenv("CORS_ALLOWED_ORIGINS", "https://example.com")
    sys.modules.pop("config.settings.production", None)
    try:
        return importlib.import_module("config.settings.production")
    finally:
        sys.modules.pop("config.settings.production", None)


def test_production_rejects_short_secret_key(monkeypatch) -> None:
    with pytest.raises(ImproperlyConfigured):
        _import_production(monkeypatch, "too-short")


def test_production_accepts_long_secret_key(monkeypatch) -> None:
    module = _import_production(monkeypatch, "x" * 32)
    assert module.SECRET_KEY == "x" * 32


def test_production_requires_telegram_webhook_secret(monkeypatch) -> None:
    monkeypatch.setenv("TELEGRAM_WEBHOOK_URL", "https://example.com/telegram/webhook")
    monkeypatch.delenv("TELEGRAM_WEBHOOK_SECRET", raising=False)
    with pytest.raises(ImproperlyConfigured):
        _import_production(monkeypatch, "x" * 32)
