"""Structured logging, redaction and request-id regression tests."""

import json
import logging

from django.conf import settings
from django.test import Client

from common.logging import JsonFormatter, RedactionFilter, redact

JWT = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ0b2tlbl90eXBlIjoicmVmcmVzaCJ9.c2lnbmF0dXJlLXNlY3JldA"


def test_redacts_tokens_aws_keys_and_phones():
    text = (
        f"auth={JWT} aws=AKIAIOSFODNN7EXAMPLE phone=+998901234567 "
        "initData=query_id=abc&hash=def token=supersecret"
    )
    cleaned = redact(text)
    assert JWT not in cleaned
    assert "AKIAIOSFODNN7EXAMPLE" not in cleaned
    assert "+998901234567" not in cleaned
    assert "supersecret" not in cleaned
    assert "query_id=abc" not in cleaned


def test_redaction_filter_rewrites_record_message():
    record = logging.LogRecord("test", logging.INFO, __file__, 1, "login token=%s", (JWT,), None)
    RedactionFilter().filter(record)
    assert JWT not in record.getMessage()


def test_json_formatter_emits_stable_fields():
    record = logging.LogRecord("test.logger", logging.INFO, __file__, 1, "hello", (), None)
    record.request_id = "req-1"
    record.task_id = "task-1"
    payload = json.loads(JsonFormatter().format(record))
    assert payload["level"] == "INFO"
    assert payload["logger"] == "test.logger"
    assert payload["message"] == "hello"
    assert payload["request_id"] == "req-1"
    assert payload["task_id"] == "task-1"


def test_json_formatter_redacts_exceptions():
    try:
        raise ValueError(f"bad token={JWT}")
    except ValueError:
        import sys

        record = logging.LogRecord("test", logging.ERROR, __file__, 1, "failed", (), sys.exc_info())
    payload = json.loads(JsonFormatter().format(record))
    assert JWT not in payload["exception"]


def test_request_id_middleware_echoes_valid_id():
    response = Client().get("/health/", HTTP_X_REQUEST_ID="trace-123")
    assert response["X-Request-ID"] == "trace-123"


def test_request_id_middleware_replaces_unsafe_id():
    response = Client().get("/health/", HTTP_X_REQUEST_ID="bad id with spaces")
    request_id = response["X-Request-ID"]
    assert len(request_id) == 32
    assert all(char in "0123456789abcdef" for char in request_id)


def test_logging_config_uses_json_and_redaction():
    handler = settings.LOGGING["handlers"]["console"]
    assert handler["formatter"] == "json"
    assert "redact" in handler["filters"]
    assert "request_context" in handler["filters"]
