"""Structured JSON logging with request/task context and secret redaction.

No third-party dependency: production logs must be machine-parseable while
never containing tokens, Telegram initData, phone numbers or AWS credentials.
"""

import contextvars
import json
import logging
import re
from datetime import UTC, datetime

REQUEST_ID: contextvars.ContextVar[str] = contextvars.ContextVar("request_id", default="-")

_JWT = re.compile(r"eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}")
_AWS_KEY = re.compile(r"\b(?:AKIA|ASIA)[0-9A-Z]{16}\b")
_KEY_VALUE = re.compile(
    r"(?i)\b(token|password|secret|init_?data|api[_-]?key|authorization)"
    r"(\s*[=:]\s*[\"']?)([^\s\"',;}&]+)"
)
_UZ_PHONE = re.compile(r"(?:\+998|\b998)[\s-]?\d{2}[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}\b")
_LONG_DIGITS = re.compile(r"\b\d{12,}\b")

REPLACEMENTS = (
    (_JWT, "[REDACTED_JWT]"),
    (_AWS_KEY, "[REDACTED_AWS_KEY]"),
    (_UZ_PHONE, "[REDACTED_PHONE]"),
    (_LONG_DIGITS, "[REDACTED_NUMBER]"),
)


def redact(value: str) -> str:
    """Remove credential- and PII-shaped values from arbitrary text."""
    if not value:
        return value
    text = _KEY_VALUE.sub(lambda m: f"{m.group(1)}{m.group(2)}[REDACTED]", value)
    for pattern, replacement in REPLACEMENTS:
        text = pattern.sub(replacement, text)
    return text


class RedactionFilter(logging.Filter):
    """Redact the formatted message before any handler sees it."""

    def filter(self, record: logging.LogRecord) -> bool:
        try:
            record.msg = redact(record.getMessage())
            record.args = ()
        except Exception:  # noqa: BLE001 - logging must never break the request
            pass
        return True


class RequestContextFilter(logging.Filter):
    """Attach the current request id and Celery task id to every record."""

    def filter(self, record: logging.LogRecord) -> bool:
        record.request_id = REQUEST_ID.get()
        try:
            from celery import current_task

            record.task_id = current_task.request.id or "-"
        except Exception:  # noqa: BLE001 - outside Celery context
            record.task_id = "-"
        return True


class JsonFormatter(logging.Formatter):
    """One JSON object per line with a stable field set."""

    def format(self, record: logging.LogRecord) -> str:
        payload = {
            "ts": datetime.now(UTC).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "message": redact(record.getMessage()),
            "request_id": getattr(record, "request_id", "-"),
            "task_id": getattr(record, "task_id", "-"),
        }
        if record.exc_info:
            payload["exception"] = redact(self.formatException(record.exc_info))
        return json.dumps(payload, ensure_ascii=False)
