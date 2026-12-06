"""Serializers for productivity read endpoints."""

from rest_framework import serializers

from apps.productivity.models import (
    ProductivityMetric,
    ProductivityResult,
    ProductivitySnapshot,
)


class ProductivityMetricSerializer(serializers.ModelSerializer):
    branch_name = serializers.CharField(source="branch.name", read_only=True)

    class Meta:
        model = ProductivityMetric
        fields = (
            "id",
            "branch",
            "branch_name",
            "code",
            "name",
            "metric_type",
            "description",
            "is_active",
        )
        read_only_fields = fields


class ProductivityResultSerializer(serializers.ModelSerializer):
    metric_name = serializers.CharField(source="metric.name", read_only=True)
    metric_code = serializers.CharField(source="metric.code", read_only=True)
    employee_name = serializers.CharField(source="employee.full_name", read_only=True)

    class Meta:
        model = ProductivityResult
        fields = (
            "id",
            "metric",
            "metric_name",
            "metric_code",
            "employee",
            "employee_name",
            "shift",
            "period_start",
            "period_end",
            "value",
            "source",
            "created_at",
        )
        read_only_fields = fields


class ProductivitySnapshotSerializer(serializers.ModelSerializer):
    metric_name = serializers.CharField(source="metric.name", read_only=True)
    employee_name = serializers.CharField(source="employee.full_name", read_only=True)

    class Meta:
        model = ProductivitySnapshot
        fields = (
            "id",
            "branch",
            "employee",
            "employee_name",
            "metric",
            "metric_name",
            "period_start",
            "period_end",
            "value",
            "calculated_at",
        )
        read_only_fields = fields
