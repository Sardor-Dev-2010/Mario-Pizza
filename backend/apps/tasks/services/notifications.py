"""Reuse the existing notification engine for task events (idempotent, on_commit)."""

from datetime import timedelta

from django.utils import timezone

from apps.accounts.models import User
from apps.branches.models import Branch
from apps.notifications.models import Notification
from apps.notifications.services import create_notification


def notify_task_event(
    *,
    recipient: User,
    branch: Branch,
    notification_type: str,
    title: str,
    body: str,
) -> None:
    """Create one notification per event; called via transaction.on_commit."""

    recent = Notification.objects.filter(
        recipient=recipient,
        branch=branch,
        type=notification_type,
        title=title,
        body=body,
        created_at__gte=timezone.now() - timedelta(hours=24),
    ).exists()
    if recent:
        return
    create_notification(
        recipient=recipient,
        branch=branch,
        type=notification_type,
        title=title,
        body=body,
        send_telegram=True,
    )
