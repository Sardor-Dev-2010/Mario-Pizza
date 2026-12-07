"""Scoped DRF rate limits for authentication endpoints."""

from rest_framework.throttling import SimpleRateThrottle


class TelegramAuthThrottle(SimpleRateThrottle):
    """Limits Telegram initData login attempts per client IP."""

    scope = "telegram"

    def get_cache_key(self, request, view):
        return self.cache_format % {"scope": self.scope, "ident": self.get_ident(request)}


class AuthEndpointThrottle(SimpleRateThrottle):
    """Limits refresh/logout calls per authenticated user (falls back to IP)."""

    scope = "auth"

    def get_cache_key(self, request, view):
        user = getattr(request, "user", None)
        if user is not None and getattr(user, "is_authenticated", False):
            ident = f"user:{user.pk}"
        else:
            ident = self.get_ident(request)
        return self.cache_format % {"scope": self.scope, "ident": ident}


class PasswordAuthThrottle(SimpleRateThrottle):
    """Limits phone+password login/setup calls per client IP."""

    scope = "password_auth"

    def get_cache_key(self, request, view):
        return self.cache_format % {"scope": self.scope, "ident": self.get_ident(request)}
