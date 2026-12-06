"""Django project configuration and Celery application."""

from config.celery import app as celery_app

__all__ = ("celery_app",)
