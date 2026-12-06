"""Idempotent Celery reminder for approaching task deadlines."""

import logging
import os
from datetime import timedelta

from celery import shared_task
from django.utils import timezone

from apps.notifications.models import Notification, NotificationPreference, NotificationType
from apps.notifications.services import create_notification
from apps.tasks.models import Task, TaskStatus

logger = logging.getLogger(__name__)


@shared_task(bind=True, max_retries=3, default_retry_delay=60)
def send_task_deadline_reminders(self):
    """Notify assignees about tasks due within the configured reminder window."""
    try:
        hours = int(os.environ.get("TASK_REMINDER_HOURS", "24"))
        now = timezone.now()
        window_end = now + timedelta(hours=hours)
        tasks = (
            Task.objects.filter(
                due_at__gte=now,
                due_at__lte=window_end,
                status__in=(TaskStatus.OPEN, TaskStatus.IN_PROGRESS, TaskStatus.REJECTED),
            )
            .select_related("branch")
            .prefetch_related("assignments__employee")
        )
        sent = 0
        for task in tasks:
            for assignment in task.assignments.select_related("employee"):
                user = assignment.employee
                if not user.is_active:
                    continue
                enabled = NotificationPreference.objects.filter(
                    user=user, channel="IN_APP", is_enabled=True
                ).exists()
                if not enabled and NotificationPreference.objects.filter(user=user).exists():
                    continue
                title = "Vazifa muddati yaqinlashmoqda"
                body = f"{task.title} — {task.due_at:%Y-%m-%d %H:%M}"
                duplicate = Notification.objects.filter(
                    recipient=user,
                    branch=task.branch,
                    type=NotificationType.TASK_ASSIGNED,
                    title=title,
                    body=body,
                    created_at__gte=now - timedelta(hours=hours),
                ).exists()
                if duplicate:
                    continue
                create_notification(
                    recipient=user,
                    branch=task.branch,
                    type=NotificationType.TASK_ASSIGNED,
                    title=title,
                    body=body,
                )
                sent += 1
        return {"reminders_sent": sent}
    except Exception as exc:
        logger.exception("Task deadline reminder failed")
        raise self.retry(exc=exc) from exc
