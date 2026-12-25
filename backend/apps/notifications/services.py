"""Domain operations for user notifications and delivery preferences."""

import logging

from django.db import transaction
from django.utils import timezone

from apps.accounts.models import User
from apps.branches.models import Branch
from apps.notifications.models import (
    Notification,
    NotificationChannel,
    NotificationPreference,
    NotificationType,
)

logger = logging.getLogger(__name__)


def _enqueue_delivery(notification_id: str) -> None:
    """Best-effort enqueue; never roll back or break an already committed event."""
    try:
        from apps.notifications.delivery import deliver_notification

        deliver_notification.delay(notification_id)
    except Exception:  # noqa: BLE001 - safe log, no payload/user data
        logger.warning("Notification enqueue failed")


def _enqueue_read_sync(notification_id: str) -> None:
    """Best-effort: reflect the in-app read state on the Telegram message too."""
    try:
        from apps.notifications.delivery import sync_telegram_read

        sync_telegram_read.delay(notification_id)
    except Exception:  # noqa: BLE001
        logger.warning("Read-state sync enqueue failed")


def mark_notification_read(*, recipient, notification_id):
    """Mark one notification read for its recipient; return None when not found.

    Read state is owned by the backend, so both the mini app and the Telegram
    callback button use this single function and stay consistent.
    """
    notification = Notification.objects.filter(pk=notification_id, recipient=recipient).first()
    if notification is None:
        return None
    if notification.read_at is None:
        notification.read_at = timezone.now()
        notification.save(update_fields=["read_at", "updated_at"])
        if notification.telegram_message_id:
            _enqueue_read_sync(str(notification.pk))
    return notification


def create_notification(
    *,
    recipient: User,
    branch: Branch,
    type: str = NotificationType.SYSTEM,
    title: str,
    body: str = "",
    channel: str = NotificationChannel.IN_APP,
    send_telegram: bool = False,
    action_type: str = "",
    action_object_id: str = "",
) -> Notification:
    """Create a notification; optionally enqueue Telegram delivery after commit.

    Delivery is never attempted inside the business transaction, so a rolled-back
    business event cannot produce a Telegram message.
    """
    notification = Notification(
        recipient=recipient,
        branch=branch,
        type=type,
        title=title,
        body=body,
        channel=channel,
        status="PENDING",
        action_type=action_type,
        action_object_id=str(action_object_id or ""),
    )
    notification.full_clean()
    notification.save()

    if send_telegram and recipient.telegram_id:
        # Respect per-user channel preference before enqueueing.
        pref = NotificationPreference.objects.filter(user=recipient, channel="PUSH").first()
        if pref is None or pref.is_enabled:
            nid = str(notification.pk)
            transaction.on_commit(lambda: _enqueue_delivery(nid))
    return notification


def get_user_notifications(user, status=None, unread_only: bool = False):
    queryset = Notification.objects.filter(recipient=user)
    if status is not None:
        queryset = queryset.filter(status=status)
    if unread_only:
        queryset = queryset.filter(read_at__isnull=True)
    return queryset.order_by("-created_at")


def set_preference(*, user: User, channel: str, is_enabled: bool) -> None:
    preference, created = NotificationPreference.objects.get_or_create(
        user=user,
        channel=channel,
        defaults={"is_enabled": is_enabled},
    )
    if not created:
        preference.is_enabled = is_enabled
        preference.save()
