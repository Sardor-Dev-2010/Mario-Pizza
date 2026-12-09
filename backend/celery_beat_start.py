"""Explicit Celery Beat launcher, avoiding version-specific CLI fallbacks."""

from config.celery import app

app.conf.worker_log_format = "[%(asctime)s: %(levelname)s] %(message)s"
app.conf.worker_log_datefmt = None
app.conf.worker_task_log_format = None
app.conf.worker_task_log_datefmt = None

app.Beat(
    app=app,
    loglevel="INFO",
    schedule="/tmp/celerybeat-schedule",
    scheduler="celery.beat:PersistentScheduler",
    pidfile="/tmp/celerybeat.pid",
).run()
