"""Group 6: notification creation, retrieval and preferences."""

from datetime import UTC

import pytest
from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError as DjangoValidationError

from apps.accounts.models import BranchMembership, Role
from apps.branches.models import Branch
from apps.notifications.models import (
    Notification,
    NotificationChannel,
    NotificationPreference,
    NotificationStatus,
    NotificationType,
)
from apps.notifications.services import create_notification, set_preference

User = get_user_model()
UTC = UTC


@pytest.fixture
def notification_setup():
    branch = Branch.objects.create(name="Notification Branch")
    user = User.objects.create_user(
        username="notif-user", full_name="Notif User", role=Role.EMPLOYEE
    )
    BranchMembership.objects.create(user=user, branch=branch)
    return branch, user


@pytest.mark.django_db
def test_notification_created_with_pending_status(notification_setup) -> None:
    branch, user = notification_setup
    notification = create_notification(
        recipient=user,
        branch=branch,
        type=NotificationType.SHIFT_REMINDER,
        title="Shift reminder",
        body="You have a shift tomorrow",
        channel=NotificationChannel.IN_APP,
    )
    assert notification.pk is not None
    assert notification.status == NotificationStatus.PENDING
    assert notification.type == NotificationType.SHIFT_REMINDER


@pytest.mark.django_db
def test_user_notifications_are_scoped(notification_setup) -> None:
    branch, user = notification_setup
    create_notification(
        recipient=user, branch=branch, type=NotificationType.SYSTEM, title="Hello", body=""
    )
    assert Notification.objects.filter(recipient=user).count() == 1
    assert Notification.objects.filter(recipient__username="notif-other").count() == 0


@pytest.mark.django_db
def test_preferences_are_unique_per_user_and_channel(notification_setup) -> None:
    branch, user = notification_setup
    preference = NotificationPreference(
        user=user, channel=NotificationChannel.EMAIL, is_enabled=True
    )
    preference.full_clean()
    preference.save()
    duplicate = NotificationPreference(
        user=user, channel=NotificationChannel.EMAIL, is_enabled=False
    )
    with pytest.raises(DjangoValidationError):
        duplicate.full_clean()


@pytest.mark.django_db
def test_preference_update_via_service(notification_setup) -> None:
    branch, user = notification_setup
    set_preference(user=user, channel=NotificationChannel.EMAIL, is_enabled=False)
    preference = NotificationPreference.objects.get(user=user, channel=NotificationChannel.EMAIL)
    assert preference.is_enabled is False
