"""Admin registration for scheduling app models."""

from django.contrib import admin

from apps.scheduling import models as scheduling_models
from common.admin import BranchScopedAdmin


@admin.register(scheduling_models.ShiftTemplate)
class ShiftTemplateAdmin(BranchScopedAdmin):
    list_display = ("branch", "name", "start_time", "end_time", "crosses_midnight", "is_active")
    search_fields = ("branch__name", "name")


@admin.register(scheduling_models.MonthlySchedule)
class MonthlyScheduleAdmin(BranchScopedAdmin):
    list_display = (
        "branch",
        "month",
        "status",
        "published_at",
        "created_by",
        "created_at",
        "updated_at",
    )
    readonly_fields = ("created_by", "created_at", "updated_at")
    list_filter = ("status", "branch")


@admin.register(scheduling_models.Shift)
class ShiftAdmin(BranchScopedAdmin):
    branch_lookup = "schedule__branch"
    list_display = (
        "employee",
        "schedule",
        "template",
        "start",
        "end",
        "status",
        "notes",
    )
    list_filter = ("status", "schedule")
    readonly_fields = ("created_at", "updated_at")
