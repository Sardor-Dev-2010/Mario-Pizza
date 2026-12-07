# Notification System
Status: PARTIAL. In-app model/API (list, unread, read, read-all, preferences), ownership-scoped, Celery dedup+retry. Telegram delivery chain (on_commit→Celery→aiogram→status) not implemented; bot service Railway BLOCKED by free plan.
