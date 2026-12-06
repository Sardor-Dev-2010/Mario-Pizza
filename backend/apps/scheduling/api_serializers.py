"""Serializers for scheduling read/write endpoints."""

from rest_framework import serializers

from apps.scheduling.models import MonthlySchedule, Shift, ShiftTemplate
from common.exceptions.domain import ValidationError


class ShiftTemplateSerializer(serializers.ModelSerializer):
    class Meta:
        model = ShiftTemplate
        fields = ("id", "name", "start_time", "end_time", "crosses_midnight", "is_active")
        read_only_fields = fields


class MonthlyScheduleSerializer(serializers.ModelSerializer):
    branch_name = serializers.CharField(source="branch.name", read_only=True)

    class Meta:
        model = MonthlySchedule
        fields = (
            "id",
            "branch",
            "branch_name",
            "month",
            "status",
            "published_at",
            "created_at",
        )
        read_only_fields = fields


class ShiftSerializer(serializers.ModelSerializer):
    employee_name = serializers.CharField(source="employee.full_name", read_only=True)
    template_name = serializers.CharField(source="template.name", read_only=True, allow_null=True)
    branch_id = serializers.UUIDField(source="schedule.branch_id", read_only=True)
    crosses_midnight = serializers.BooleanField(
        source="template.crosses_midnight", read_only=True, default=False
    )

    class Meta:
        model = Shift
        fields = (
            "id",
            "schedule",
            "employee",
            "employee_name",
            "template",
            "template_name",
            "branch_id",
            "start",
            "end",
            "status",
            "crosses_midnight",
            "notes",
            "created_at",
        )
        read_only_fields = fields


class ShiftCreateSerializer(serializers.Serializer):
    branch_id = serializers.UUIDField()
    employee_id = serializers.UUIDField()
    template_id = serializers.UUIDField(required=False, allow_null=True)
    start = serializers.DateTimeField()
    end = serializers.DateTimeField()
    notes = serializers.CharField(required=False, allow_blank=True, default="")

    def validate(self, attrs):
        if attrs["end"] <= attrs["start"]:
            raise ValidationError("Shift end must be after start.")
        return attrs
