"""Admin registration for attendance app models."""

from django.contrib import admin

from apps.attendance import models as attendance_models
from common.admin import BranchScopedAdmin


@admin.register(attendance_models.AttendanceRecord)
class AttendanceRecordAdmin(BranchScopedAdmin):
    branch_lookup = "branch"
    list_display = (
        "employee",
        "branch",
        "shift",
        "work_date",
        "status",
        "idempotency_key",
        "created_at",
        "updated_at",
    )
    list_filter = ("status", "branch", "work_date")
    readonly_fields = ("created_at", "updated_at")


@admin.register(attendance_models.AttendanceEvent)
class AttendanceEventAdmin(BranchScopedAdmin):
    """Attendance events are append-only; status transitions happen through approvals."""

    branch_lookup = "record__branch"

    list_display = (
        "record",
        "event_type",
        "status",
        "occurred_at",
        "gps_verified",
        "created_at",
        "updated_at",
    )
    readonly_fields = (
        "record",
        "event_type",
        "status",
        "occurred_at",
        "latitude",
        "longitude",
        "gps_accuracy_meters",
        "gps_verified",
        "distance_meters",
        "idempotency_key",
        "created_at",
        "updated_at",
    )
    list_filter = ("event_type", "status", "record")


@admin.register(attendance_models.AttendanceApproval)
class AttendanceApprovalAdmin(BranchScopedAdmin):
    branch_lookup = "event__record__branch"
    list_display = ("event", "approver", "decision", "note", "created_at", "updated_at")
    readonly_fields = ("created_at", "updated_at")


@admin.register(attendance_models.BreakRecord)
class BreakRecordAdmin(BranchScopedAdmin):
    branch_lookup = "attendance__branch"
    list_display = (
        "attendance",
        "start_at",
        "end_at",
        "is_paid",
        "recorded_by",
        "created_at",
        "updated_at",
    )
    readonly_fields = ("created_at", "updated_at")
