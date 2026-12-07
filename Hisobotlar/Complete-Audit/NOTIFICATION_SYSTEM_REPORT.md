# Notification System
DB model Notification + Preference; types SHIFT_REMINDER, ATTENDANCE_*, TASK_*, SYSTEM; channels IN_APP/EMAIL/SMS/PUSH; status PENDING/SENT/FAILED; read_at. API: list, unread-count, read, read-all, preferences (GET/PUT). Scoped to `request.user` (IDOR-safe, tests PASS).
Celery tasks with dedup (`_notification_exists`) + preferences + max_retries=3. Task assignment notifications via apps/tasks/services/notifications.py.
GAP/HIGH: Telegram Bot delivery (DB record → Celery → aiogram → status) not implemented; tasks only create DB records. `transaction.on_commit()` not applied for external delivery. BLOCKED until bot hosting + explicit flow. Fields retry_count/error_category absent.
Frontend bell/unread/list/mark-read implemented; real-time polling not measured.
