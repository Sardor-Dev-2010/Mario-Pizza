"""Domain operations for user notifications and delivery preferences."""

from apps.accounts.models import User
from apps.branches.models import Branch
from apps.notifications.models import (
    Notification,
    NotificationChannel,
    NotificationPreference,
    NotificationType,
)


def create_notification(
    *,
    recipient: User,
    branch: Branch,
    type: str = NotificationType.SYSTEM,
    title: str,
    body: str = "",
    channel: str = NotificationChannel.IN_APP,
) -> Notification:
    notification = Notification(
        recipient=recipient,
        branch=branch,
        type=type,
        title=title,
        body=body,
        channel=channel,
        status="PENDING",
    )
    notification.full_clean()
    notification.save()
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
