"""Admin registration for attendance app models."""

from django.contrib import admin

from apps.attendance import models as attendance_models


@admin.register(attendance_models.AttendanceRecord)
class AttendanceRecordAdmin(admin.ModelAdmin):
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
class AttendanceEventAdmin(admin.ModelAdmin):
    """Attendance events are append-only; status transitions happen through approvals."""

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
class AttendanceApprovalAdmin(admin.ModelAdmin):
    list_display = ("event", "approver", "decision", "note", "created_at", "updated_at")
    readonly_fields = ("created_at", "updated_at")


@admin.register(attendance_models.BreakRecord)
class BreakRecordAdmin(admin.ModelAdmin):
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
