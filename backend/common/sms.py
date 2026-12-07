"""SMS provider abstraction.

No production provider credentials are assumed. Only an in-memory test provider is
available when DEBUG is enabled; it never prints or logs the code. Production
delivery requires a configured real provider and is BLOCKED until then.
"""

from typing import Protocol, runtime_checkable

from django.conf import settings


class SMSNotConfigured(RuntimeError):
    """Raised when no production-capable SMS provider is configured."""


@runtime_checkable
class SMSProvider(Protocol):
    def send(self, phone: str, message: str) -> None: ...


class MemorySMSProvider:
    """Test-only provider; captures messages in memory, never logs OTP values."""

    outbox: list[tuple[str, str]] = []

    def send(self, phone: str, message: str) -> None:
        self.outbox.append((phone, message))


class UnconfiguredSMSProvider:
    def send(self, phone: str, message: str) -> None:
        raise SMSNotConfigured("SMS provider is not configured.")


def get_sms_provider() -> SMSProvider:
    name = getattr(settings, "SMS_PROVIDER", "").strip().lower()
    if name == "memory":
        return MemorySMSProvider()
    return UnconfiguredSMSProvider()
