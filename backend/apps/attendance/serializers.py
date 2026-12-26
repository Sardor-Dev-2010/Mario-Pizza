"""Serializers for attendance API endpoints."""

from datetime import UTC

from rest_framework import serializers

from apps.attendance.geo import verify_gps_against_policy
from apps.attendance.models import (
    ApprovalDecision,
    AttendanceEvent,
    AttendanceRecord,
    BreakRecord,
    GPSStatus,
)
from apps.branches.selectors import get_active_policy
from common.exceptions.domain import ValidationError


class CheckInSerializer(serializers.Serializer):
    """Serializer for check-in request."""

    branch_id = serializers.UUIDField()
    latitude = serializers.DecimalField(
        max_digits=9, decimal_places=6, required=False, allow_null=True
    )
    longitude = serializers.DecimalField(
        max_digits=9, decimal_places=6, required=False, allow_null=True
    )
    gps_accuracy_meters = serializers.IntegerField(min_value=1, max_value=1000, required=False)
    gps_status = serializers.ChoiceField(choices=GPSStatus.choices, required=False)
    idempotency_key = serializers.CharField(max_length=64, required=True)
    shift_id = serializers.UUIDField(required=False, allow_null=True)

    def validate(self, attrs):
        branch_id = attrs["branch_id"]

        from apps.branches.models import Branch

        try:
            branch = Branch.objects.get(pk=branch_id)
        except Branch.DoesNotExist as exc:
            raise ValidationError("Branch not found.") from exc

        policy = get_active_policy(branch)
        attrs["_branch"] = branch
        attrs.update(_verify_location(attrs, policy, branch))
        return attrs


class CheckOutSerializer(serializers.Serializer):
    """Serializer for check-out request."""

    attendance_id = serializers.UUIDField()
    latitude = serializers.DecimalField(
        max_digits=9, decimal_places=6, required=False, allow_null=True
    )
    longitude = serializers.DecimalField(
        max_digits=9, decimal_places=6, required=False, allow_null=True
    )
    gps_accuracy_meters = serializers.IntegerField(min_value=1, max_value=1000, required=False)
    gps_status = serializers.ChoiceField(choices=GPSStatus.choices, required=False)
    idempotency_key = serializers.CharField(max_length=64, required=True)

    def validate(self, attrs):
        attendance_id = attrs["attendance_id"]

        try:
            record = AttendanceRecord.objects.select_related("branch").get(pk=attendance_id)
        except AttendanceRecord.DoesNotExist as exc:
            raise ValidationError("Attendance record not found.") from exc

        policy = get_active_policy(record.branch)
        attrs["_record"] = record
        attrs.update(_verify_location(attrs, policy, record.branch))
        return attrs


def _verify_location(attrs, policy, branch) -> dict:
    """Server-side GPS decision; client booleans are never trusted."""
    requested_status = attrs.get("gps_status")
    latitude_value = attrs.get("latitude")
    longitude_value = attrs.get("longitude")
    accuracy = attrs.get("gps_accuracy_meters")
    has_coordinates = (
        latitude_value is not None and longitude_value is not None and accuracy is not None
    )

    if requested_status in (GPSStatus.LOCATION_PERMISSION_DENIED, GPSStatus.LOCATION_UNAVAILABLE):
        return {
            "_gps_verified": False,
            "_distance_meters": None,
            "_gps_status": requested_status,
        }

    require_gps = (
        policy.require_gps
        if policy is not None
        else branch.geofences.filter(is_active=True).exists()
    )
    max_accuracy = policy.max_gps_accuracy_meters if policy is not None else 150

    if require_gps:
        if not has_coordinates:
            return {
                "_gps_verified": False,
                "_distance_meters": None,
                "_gps_status": GPSStatus.LOCATION_UNAVAILABLE,
            }
        latitude = float(latitude_value)
        longitude = float(longitude_value)
        verified, distance = verify_gps_against_policy(
            branch, latitude, longitude, accuracy, policy
        )
        if verified:
            status = GPSStatus.VERIFIED_INSIDE
        elif accuracy > max_accuracy:
            status = GPSStatus.LOW_ACCURACY
        else:
            status = GPSStatus.OUTSIDE_GEOFENCE
        return {"_gps_verified": verified, "_distance_meters": distance, "_gps_status": status}

    return {
        "_gps_verified": True,
        "_distance_meters": None,
        "_gps_status": GPSStatus.VERIFIED_INSIDE,
    }


class AttendanceEventApprovalSerializer(serializers.Serializer):
    """Serializer for approving/rejecting an attendance event."""

    decision = serializers.ChoiceField(choices=ApprovalDecision.choices)
    note = serializers.CharField(required=False, allow_blank=True, default="")
    # Optional on an approval: minutes excused from lateness before fines run.
    excused_minutes = serializers.IntegerField(
        required=False, allow_null=True, min_value=0, max_value=240
    )
    excuse_reason = serializers.CharField(required=False, allow_blank=True, default="")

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

    branch_name = serializers.CharField(source="branch.name", read_only=True)
    late_minutes = serializers.SerializerMethodField()

    def get_late_minutes(self, obj) -> float:
        from apps.attendance.services import calculate_late_minutes

        return float(calculate_late_minutes(obj))

    class Meta:
        model = AttendanceRecord
        fields = (
            "id",
            "employee",
            "branch",
            "branch_name",
            "shift",
            "work_date",
            "status",
            "idempotency_key",
            "excused_minutes",
            "excuse_reason",
            "late_minutes",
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
            "gps_status",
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
    excused_minutes = serializers.DecimalField(max_digits=10, decimal_places=2, required=False)
    fined_late_minutes = serializers.DecimalField(max_digits=10, decimal_places=2, required=False)
    cross_midnight_minutes = serializers.DecimalField(max_digits=10, decimal_places=2)
    scheduled_minutes = serializers.DecimalField(max_digits=10, decimal_places=2)
    daily_base = serializers.DecimalField(
        max_digits=14, decimal_places=2, allow_null=True, required=False
    )
    bonus_total = serializers.DecimalField(max_digits=14, decimal_places=2, required=False)
    penalty_total = serializers.DecimalField(max_digits=14, decimal_places=2, required=False)
    advance_given = serializers.DecimalField(max_digits=14, decimal_places=2, required=False)
    total = serializers.DecimalField(
        max_digits=14, decimal_places=2, allow_null=True, required=False
    )
    remaining = serializers.DecimalField(
        max_digits=14, decimal_places=2, allow_null=True, required=False
    )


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
