"""Serializers for attendance API endpoints."""

from datetime import UTC

from rest_framework import serializers

from apps.attendance.geo import verify_gps_against_policy
from apps.attendance.models import (
    ApprovalDecision,
    AttendanceEvent,
    AttendanceRecord,
    BreakRecord,
)
from apps.branches.selectors import get_active_policy
from common.exceptions.domain import ValidationError


class CheckInSerializer(serializers.Serializer):
    """Serializer for check-in request."""

    branch_id = serializers.UUIDField()
    latitude = serializers.DecimalField(max_digits=9, decimal_places=6, required=True)
    longitude = serializers.DecimalField(max_digits=9, decimal_places=6, required=True)
    gps_accuracy_meters = serializers.IntegerField(min_value=1, max_value=1000, required=True)
    idempotency_key = serializers.CharField(max_length=64, required=True)
    shift_id = serializers.UUIDField(required=False, allow_null=True)

    def validate(self, attrs):
        branch_id = attrs["branch_id"]
        latitude = float(attrs["latitude"])
        longitude = float(attrs["longitude"])
        accuracy = attrs["gps_accuracy_meters"]

        from apps.branches.models import Branch

        try:
            branch = Branch.objects.get(pk=branch_id)
        except Branch.DoesNotExist as exc:
            raise ValidationError("Branch not found.") from exc

        policy = get_active_policy(branch)
        if policy and policy.require_gps:
            verified, distance = verify_gps_against_policy(
                branch, latitude, longitude, accuracy, policy.require_gps
            )
            if not verified:
                raise ValidationError(
                    "GPS location is outside allowed geofence or accuracy insufficient."
                )
            attrs["_gps_verified"] = verified
            attrs["_distance_meters"] = distance
        else:
            attrs["_gps_verified"] = True
            attrs["_distance_meters"] = None

        attrs["_branch"] = branch
        return attrs


class CheckOutSerializer(serializers.Serializer):
    """Serializer for check-out request."""

    attendance_id = serializers.UUIDField()
    latitude = serializers.DecimalField(max_digits=9, decimal_places=6, required=True)
    longitude = serializers.DecimalField(max_digits=9, decimal_places=6, required=True)
    gps_accuracy_meters = serializers.IntegerField(min_value=1, max_value=1000, required=True)
    idempotency_key = serializers.CharField(max_length=64, required=True)

    def validate(self, attrs):
        attendance_id = attrs["attendance_id"]
        latitude = float(attrs["latitude"])
        longitude = float(attrs["longitude"])
        accuracy = attrs["gps_accuracy_meters"]

        try:
            record = AttendanceRecord.objects.select_related("branch").get(pk=attendance_id)
        except AttendanceRecord.DoesNotExist as exc:
            raise ValidationError("Attendance record not found.") from exc

        policy = get_active_policy(record.branch)
        if policy and policy.require_gps:
            verified, distance = verify_gps_against_policy(
                record.branch, latitude, longitude, accuracy, policy.require_gps
            )
            if not verified:
                raise ValidationError(
                    "GPS location is outside allowed geofence or accuracy insufficient."
                )
            attrs["_gps_verified"] = verified
            attrs["_distance_meters"] = distance
        else:
            attrs["_gps_verified"] = True
            attrs["_distance_meters"] = None

        attrs["_record"] = record
        return attrs


class AttendanceEventApprovalSerializer(serializers.Serializer):
    """Serializer for approving/rejecting an attendance event."""

    decision = serializers.ChoiceField(choices=ApprovalDecision.choices)
    note = serializers.CharField(required=False, allow_blank=True, default="")

    def validate_decision(self, value):
        if value not in ApprovalDecision.values:
            raise ValidationError(f"Invalid decision: {value}")
        return value


class BreakStartSerializer(serializers.Serializer):
    """Serializer for starting a break."""

    is_paid = serializers.BooleanField(default=False)
    notes = serializers.CharField(required=False, allow_blank=True, default="")
    start_at = serializers.DateTimeField(required=False, default_timezone=UTC)


class BreakEndSerializer(serializers.Serializer):
    """Serializer for ending a break."""

    end_at = serializers.DateTimeField(default_timezone=UTC)


class AttendanceRecordSerializer(serializers.ModelSerializer):
    """Serializer for attendance record with related data."""

    class Meta:
        model = AttendanceRecord
        fields = (
            "id",
            "employee",
            "branch",
            "shift",
            "work_date",
            "status",
            "idempotency_key",
            "created_at",
            "updated_at",
        )
        read_only_fields = fields


class AttendanceEventSerializer(serializers.ModelSerializer):
    """Serializer for attendance event."""

    class Meta:
        model = AttendanceEvent
        fields = (
            "id",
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
        read_only_fields = fields


class BreakRecordSerializer(serializers.ModelSerializer):
    """Serializer for break record."""

    class Meta:
        model = BreakRecord
        fields = (
            "id",
            "attendance",
            "start_at",
            "end_at",
            "is_paid",
            "recorded_by",
            "notes",
            "created_at",
            "updated_at",
        )
        read_only_fields = fields


class SessionCalculationsSerializer(serializers.Serializer):
    """Serializer for session calculations."""

    worked_minutes = serializers.DecimalField(max_digits=10, decimal_places=2)
    paid_break_minutes = serializers.DecimalField(max_digits=10, decimal_places=2)
    late_minutes = serializers.DecimalField(max_digits=10, decimal_places=2)
    cross_midnight_minutes = serializers.DecimalField(max_digits=10, decimal_places=2)
    scheduled_minutes = serializers.DecimalField(max_digits=10, decimal_places=2)


class CheckInResponseSerializer(serializers.Serializer):
    """Response serializer for check-in."""

    record = AttendanceRecordSerializer()
    event = AttendanceEventSerializer()


class CheckOutResponseSerializer(serializers.Serializer):
    """Response serializer for check-out."""

    record = AttendanceRecordSerializer()
    event = AttendanceEventSerializer()


class ApprovalResponseSerializer(serializers.Serializer):
    """Response serializer for approval."""

    approval = serializers.DictField()
    record = AttendanceRecordSerializer()
    event = AttendanceEventSerializer()
