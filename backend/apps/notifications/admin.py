"""Admin registration for notifications app models."""

from django.contrib import admin

from apps.notifications import models as notifications_models


@admin.register(notifications_models.Notification)
class NotificationAdmin(admin.ModelAdmin):
    list_display = (
        "recipient",
        "branch",
        "type",
        "title",
        "channel",
        "status",
        "read_at",
        "created_at",
        "updated_at",
    )
    list_filter = ("status", "type", "channel", "branch")
    readonly_fields = ("created_at", "updated_at")


@admin.register(notifications_models.NotificationPreference)
class NotificationPreferenceAdmin(admin.ModelAdmin):
    list_display = ("user", "channel", "is_enabled")
    list_filter = ("channel", "is_enabled")
