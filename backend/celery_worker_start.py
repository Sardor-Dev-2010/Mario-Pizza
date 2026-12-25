"""Explicit Celery worker launcher for environments with reduced CLI defaults."""

import os

from config.celery import app

app.conf.worker_log_format = "[%(asctime)s: %(levelname)s] %(message)s"
app.conf.worker_log_datefmt = None
app.conf.worker_task_log_format = None
app.conf.worker_task_log_datefmt = None

# Single-node deployments (Railway) run Beat inside the worker to save a
# service; docker-compose keeps Beat separate, so this stays opt-in.
embed_beat = os.environ.get("EMBED_CELERY_BEAT", "").strip().lower() in {"1", "true", "yes"}

worker = app.Worker(
    app=app,
    loglevel="INFO",
    pool="prefork",
    concurrency=4,
    prefetch_multiplier=1,
    statedb="/tmp/celery-worker-state",
    pidfile="/tmp/celery-worker.pid",
    beat=embed_beat,
)
worker.start()
