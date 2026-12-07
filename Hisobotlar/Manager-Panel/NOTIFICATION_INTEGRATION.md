# Notification Integration — Manager
In-app: model + preferences + list/unread-count/read/read-all/preferences APIs, scoped to request.user (IDOR tests PASS). Celery tasks: shift reminders, pending approvals, attendance status; dedup via _notification_exists; preferences; max_retries=3.
Task assignment notifications via apps/tasks/services/notifications.py.
GAP/HIGH: Business event -> DB -> transaction.on_commit() -> Celery -> Telegram Bot -> delivery result/status is NOT implemented. Tasks only create DB records; no aiogram delivery, no retry_count/error_category fields. BLOCKED (needs bot hosting + explicit flow).
Frontend bell/unread/list/mark-read implemented; real-time polling not measured.
