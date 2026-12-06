"""Celery application. Django settings are the single source of configuration."""

import os

from celery import Celery
from django.core.exceptions import ImproperlyConfigured

settings_module = os.environ.get("DJANGO_SETTINGS_MODULE")
if not settings_module:
    if os.environ.get("DJANGO_ENV", "development").lower() == "production":
        raise ImproperlyConfigured(
            "DJANGO_SETTINGS_MODULE must be set explicitly when DJANGO_ENV=production."
        )
    settings_module = "config.settings.development"

os.environ.setdefault("DJANGO_SETTINGS_MODULE", settings_module)

app = Celery("mario_pizza_worktime")
app.config_from_object("django.conf:settings", namespace="CELERY")
app.autodiscover_tasks()
