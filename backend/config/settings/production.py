"""Production settings.

Requires explicit secret, hosts, CORS and CSRF origins. TLS-related redirects/HSTS are
opt-in so deployments behind a correctly configured reverse proxy are not broken by default.
"""

import os

from django.core.exceptions import ImproperlyConfigured

from config.settings.base import *  # noqa: F403

DEBUG = False

# Fail fast: no fallback secret in production.
SECRET_KEY = os.environ["DJANGO_SECRET_KEY"]
if len(SECRET_KEY) < 32:
    raise ImproperlyConfigured(
        "DJANGO_SECRET_KEY must be at least 32 characters for HS256 JWT signing."
    )

# The operator supplies the written consent text through this path.
# No legal wording is embedded in source or inferred by the application.
FACE_CONSENT_TEXT_PATH = os.environ.get("FACE_CONSENT_TEXT_PATH", "")

ALLOWED_HOSTS = env_list("ALLOWED_HOSTS")  # noqa: F405
if not ALLOWED_HOSTS:
    raise ImproperlyConfigured("ALLOWED_HOSTS must be set in production.")

CSRF_TRUSTED_ORIGINS = env_list("CSRF_TRUSTED_ORIGINS")  # noqa: F405
if not CSRF_TRUSTED_ORIGINS:
    raise ImproperlyConfigured("CSRF_TRUSTED_ORIGINS must be set in production.")

CORS_ALLOWED_ORIGINS = env_list("CORS_ALLOWED_ORIGINS")  # noqa: F405
if not CORS_ALLOWED_ORIGINS:
    raise ImproperlyConfigured("CORS_ALLOWED_ORIGINS must be set in production.")
CORS_ALLOW_CREDENTIALS = False

# Telegram webhook must be authenticated with the Bot API secret token.
if os.environ.get("TELEGRAM_WEBHOOK_URL", "").strip() and not os.environ.get(
    "TELEGRAM_WEBHOOK_SECRET"
):
    raise ImproperlyConfigured(
        "TELEGRAM_WEBHOOK_SECRET must be set when TELEGRAM_WEBHOOK_URL is configured."
    )

SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True
SECURE_CONTENT_TYPE_NOSNIFF = True
X_FRAME_OPTIONS = "DENY"
SECURE_REFERRER_POLICY = "same-origin"

# Opt-in: enable only after HTTPS termination is verified end-to-end.
SECURE_SSL_REDIRECT = env_bool("SECURE_SSL_REDIRECT", False)  # noqa: F405
SECURE_HSTS_SECONDS = int(os.environ.get("SECURE_HSTS_SECONDS", "0"))
SECURE_HSTS_INCLUDE_SUBDOMAINS = SECURE_HSTS_SECONDS > 0 and env_bool(  # noqa: F405
    "SECURE_HSTS_INCLUDE_SUBDOMAINS", False
)
SECURE_HSTS_PRELOAD = SECURE_HSTS_SECONDS > 0 and env_bool("SECURE_HSTS_PRELOAD", False)  # noqa: F405

if env_bool("TRUST_X_FORWARDED_PROTO", False):  # noqa: F405
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "filters": {
        "redact": {"()": "common.logging.RedactionFilter"},
        "request_context": {"()": "common.logging.RequestContextFilter"},
    },
    "formatters": {
        "json": {"()": "common.logging.JsonFormatter"},
    },
    "handlers": {
        "console": {
            "class": "logging.StreamHandler",
            "formatter": "json",
            "filters": ["request_context", "redact"],
        },
    },
    "root": {"handlers": ["console"], "level": "WARNING"},
}
