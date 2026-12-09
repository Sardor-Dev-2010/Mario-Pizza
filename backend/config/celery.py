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

# Celery 5.7 reads legacy worker_* keys. Provide safe defaults for minimal
# deployments while preserving any values supplied by Django/Celery itself.
if getattr(app.conf, "worker_log_format", None) is None:
    app.conf.worker_log_format = getattr(app.conf, "log_format", None)
if getattr(app.conf, "worker_log_datefmt", None) is None:
    app.conf.worker_log_datefmt = getattr(app.conf, "log_datefmt", None)
if getattr(app.conf, "worker_task_log_format", None) is None:
    app.conf.worker_task_log_format = getattr(app.conf, "task_log_format", None)
if getattr(app.conf, "worker_task_log_datefmt", None) is None:
    app.conf.worker_task_log_datefmt = getattr(app.conf, "task_log_datefmt", None)
if getattr(app.conf, "worker_state_db", None) is None:
    app.conf.worker_state_db = "/tmp/celery-worker-state"
if getattr(app.conf, "worker_pidfile", None) is None:
    app.conf.worker_pidfile = "/tmp/celery-worker.pid"
if getattr(app.conf, "worker_logfile", None) is None:
    app.conf.worker_logfile = None
if getattr(app.conf, "worker_prefetch_multiplier", None) is None:
    app.conf.worker_prefetch_multiplier = 1
if getattr(app.conf, "worker_concurrency", None) is None:
    app.conf.worker_concurrency = None
if getattr(app.conf, "worker_disable_prefetch", None) is None:
    app.conf.worker_disable_prefetch = False
if getattr(app.conf, "worker_pool", None) is None:
    app.conf.worker_pool = None
if getattr(app.conf, "worker_max_tasks_per_child", None) is None:
    app.conf.worker_max_tasks_per_child = None
if getattr(app.conf, "worker_max_memory_per_child", None) is None:
    app.conf.worker_max_memory_per_child = None
if getattr(app.conf, "beat_schedule_filename", None) is None:
    app.conf.beat_schedule_filename = "/tmp/celerybeat-schedule"
if getattr(app.conf, "beat_scheduler", None) is None:
    app.conf.beat_scheduler = "celery.beat:PersistentScheduler"
