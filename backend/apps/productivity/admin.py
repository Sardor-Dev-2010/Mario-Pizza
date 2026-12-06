"""Admin registration for productivity app models."""

from django.contrib import admin

from apps.productivity import models as productivity_models


@admin.register(productivity_models.ProductivityMetric)
class ProductivityMetricAdmin(admin.ModelAdmin):
    list_display = (
        "branch",
        "code",
        "name",
        "metric_type",
        "is_active",
        "created_at",
        "updated_at",
    )
    search_fields = ("branch__name", "code", "name")
    readonly_fields = ("created_at", "updated_at")


@admin.register(productivity_models.ProductivityRule)
class ProductivityRuleAdmin(admin.ModelAdmin):
    list_display = ("metric", "name", "rule_type", "threshold", "is_active")
    readonly_fields = ("created_at", "updated_at")


@admin.register(productivity_models.ProductivityResult)
class ProductivityResultAdmin(admin.ModelAdmin):
    list_display = (
        "metric",
        "employee",
        "shift",
        "period_start",
        "period_end",
        "value",
        "source",
        "created_at",
        "updated_at",
    )
    readonly_fields = ("created_at", "updated_at")


@admin.register(productivity_models.ProductivitySnapshot)
class ProductivitySnapshotAdmin(admin.ModelAdmin):
    list_display = (
        "branch",
        "employee",
        "metric",
        "period_start",
        "period_end",
        "value",
        "calculated_at",
        "created_at",
        "updated_at",
    )
    readonly_fields = ("calculated_at", "created_at", "updated_at")
