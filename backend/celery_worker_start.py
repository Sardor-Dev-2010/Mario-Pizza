"""Explicit Celery worker launcher for environments with reduced CLI defaults."""

from config.celery import app

app.conf.worker_log_format = "[%(asctime)s: %(levelname)s] %(message)s"
app.conf.worker_log_datefmt = None
app.conf.worker_task_log_format = None
app.conf.worker_task_log_datefmt = None

worker = app.Worker(
    app=app,
    loglevel="INFO",
    pool="prefork",
    concurrency=4,
    prefetch_multiplier=1,
    statedb="/tmp/celery-worker-state",
    pidfile="/tmp/celery-worker.pid",
)
worker.start()
