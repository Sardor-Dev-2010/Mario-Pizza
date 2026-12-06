"""Admin registration for branches app models."""

from django.contrib import admin

from apps.branches import models as branches_models
from common.admin import BranchScopedAdmin


@admin.register(branches_models.Branch)
class BranchAdmin(admin.ModelAdmin):
    list_display = ("name", "timezone", "address", "is_active", "created_at", "updated_at")
    search_fields = ("name",)
    readonly_fields = ("created_at", "updated_at")


@admin.register(branches_models.Geofence)
class GeofenceAdmin(BranchScopedAdmin):
    list_display = ("branch", "name", "latitude", "longitude", "radius_meters", "is_active")
    search_fields = ("branch__name", "name")


@admin.register(branches_models.AttendancePolicy)
class AttendancePolicyAdmin(BranchScopedAdmin):
    list_display = (
        "branch",
        "grace_period_minutes",
        "require_gps",
        "max_gps_accuracy_meters",
        "effective_from",
        "effective_to",
        "is_active",
    )
