"""Notification API routes (mounted under /api/v1/notifications/)."""

from django.urls import path

from apps.notifications.api_views import (
    MarkAllReadView,
    MarkReadView,
    NotificationListView,
    PreferenceListView,
    PreferenceUpdateView,
    SendFileToTelegramView,
    UnreadCountView,
)

urlpatterns = [
    path("", NotificationListView.as_view(), name="notification-list"),
    path("unread-count/", UnreadCountView.as_view(), name="notification-unread-count"),
    path("read-all/", MarkAllReadView.as_view(), name="notification-read-all"),
    path("send-file/", SendFileToTelegramView.as_view(), name="notification-send-file"),
    path("preferences/", PreferenceListView.as_view(), name="notification-preference-list"),
    path(
        "preferences/<str:channel>/",
        PreferenceUpdateView.as_view(),
        name="notification-preference-update",
    ),
    path("<uuid:notification_id>/read/", MarkReadView.as_view(), name="notification-read"),
]
