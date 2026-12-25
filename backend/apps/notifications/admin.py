"""Admin registration for notifications app models."""

from django.contrib import admin

from apps.notifications import models as notifications_models
from common.admin import BranchScopedAdmin


@admin.register(notifications_models.Notification)
class NotificationAdmin(BranchScopedAdmin):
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
class NotificationPreferenceAdmin(BranchScopedAdmin):
    branch_lookup = "user__branch_memberships__branch"
    list_display = ("user", "channel", "is_enabled")
    list_filter = ("channel", "is_enabled")
