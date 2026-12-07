# Celery & Redis
App `config.celery`; worker command `celery -A config worker`, beat `celery -A config beat --schedule=/tmp/...`. Railway services celery-worker/celery-beat created (IDs recorded in Phase-13). Redis URL/broker env set; PING PASS on Railway backend via SSH.
GAP: real safe test task execution on worker and harmless Beat schedule not verified — Celery status PARTIAL/BLOCKED. No migrations on worker/beat.
