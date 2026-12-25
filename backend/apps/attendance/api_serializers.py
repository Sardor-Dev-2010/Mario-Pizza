"""Additional serializers for attendance read endpoints and dashboard summary."""

from rest_framework import serializers

from apps.attendance.models import (
    AttendanceApproval,
    ExcuseRequest,
)
from apps.attendance.serializers import (
    AttendanceEventSerializer,
    AttendanceRecordSerializer,
    BreakRecordSerializer,
)
from common.validators.geo import validate_latitude, validate_longitude


class AttendanceLocationSerializer(serializers.Serializer):
    """Employee toggle for live location sharing; coordinates are optional on enable."""

    sharing = serializers.BooleanField()
    latitude = serializers.DecimalField(
        max_digits=9,
        decimal_places=6,
        required=False,
        allow_null=True,
        validators=[validate_latitude],
    )
    longitude = serializers.DecimalField(
        max_digits=9,
        decimal_places=6,
        required=False,
        allow_null=True,
        validators=[validate_longitude],
    )
    accuracy_meters = serializers.IntegerField(required=False, allow_null=True, min_value=0)

    def validate(self, attrs):
        latitude = attrs.get("latitude")
        longitude = attrs.get("longitude")
        if (latitude is None) != (longitude is None):
            raise serializers.ValidationError("Kenglik va uzunlik birga yuborilishi kerak.")
        if attrs["sharing"] and latitude is not None and attrs.get("accuracy_meters") is None:
            attrs["accuracy_meters"] = None
        return attrs


class AttendanceApprovalSerializer(serializers.ModelSerializer):
    approver_name = serializers.CharField(source="approver.full_name", read_only=True)

    class Meta:
        model = AttendanceApproval
        fields = ("id", "event", "approver", "approver_name", "decision", "note", "created_at")
        read_only_fields = fields


class AttendanceEventDetailSerializer(AttendanceEventSerializer):
    approvals = AttendanceApprovalSerializer(many=True, read_only=True)
    employee_name = serializers.CharField(source="record.employee.full_name", read_only=True)
    branch_name = serializers.CharField(source="record.branch.name", read_only=True)

    class Meta(AttendanceEventSerializer.Meta):
        fields = AttendanceEventSerializer.Meta.fields + (
            "approvals",
            "employee_name",
            "branch_name",
        )


class AttendanceRecordDetailSerializer(AttendanceRecordSerializer):
    events = AttendanceEventSerializer(many=True, read_only=True)
    breaks = BreakRecordSerializer(many=True, read_only=True)
    employee_name = serializers.CharField(source="employee.full_name", read_only=True)

    class Meta(AttendanceRecordSerializer.Meta):
        fields = AttendanceRecordSerializer.Meta.fields + (
            "events",
            "breaks",
            "employee_name",
        )


class ExcuseRequestSerializer(serializers.ModelSerializer):
    """Read representation of an employee permission request."""

    employee_name = serializers.CharField(source="employee.full_name", read_only=True)
    branch_name = serializers.CharField(source="branch.name", read_only=True)
    reviewed_by_name = serializers.CharField(source="reviewed_by.full_name", read_only=True)

    class Meta:
        model = ExcuseRequest
        fields = (
            "id",
            "employee",
            "employee_name",
            "branch",
            "branch_name",
            "work_date",
            "minutes",
            "reason",
            "status",
            "reviewed_by_name",
            "reviewed_at",
            "review_note",
            "created_at",
        )
        read_only_fields = fields


class ExcuseRequestCreateSerializer(serializers.Serializer):
    branch_id = serializers.UUIDField()
    work_date = serializers.DateField()
    minutes = serializers.IntegerField(min_value=1, max_value=240)
    reason = serializers.CharField(max_length=2000)


class ExcuseReviewSerializer(serializers.Serializer):
    decision = serializers.ChoiceField(choices=["APPROVED", "REJECTED"])
    note = serializers.CharField(required=False, allow_blank=True, default="")


class AttendanceSummarySerializer(serializers.Serializer):
    has_record = serializers.BooleanField()
    record_id = serializers.UUIDField(allow_null=True)
    status = serializers.CharField()
    work_date = serializers.DateField(allow_null=True)
    shift_id = serializers.UUIDField(allow_null=True)
    shift_start = serializers.DateTimeField(allow_null=True)
    shift_end = serializers.DateTimeField(allow_null=True)
    check_in = serializers.DateTimeField(allow_null=True)
    check_out = serializers.DateTimeField(allow_null=True)
    check_in_pending = serializers.BooleanField()
    check_out_pending = serializers.BooleanField()
    worked_minutes = serializers.DecimalField(max_digits=10, decimal_places=2)
    late_minutes = serializers.DecimalField(max_digits=10, decimal_places=2)
    excused_minutes = serializers.DecimalField(max_digits=10, decimal_places=2)
    excused_until = serializers.DateTimeField(allow_null=True)
    fined_late_minutes = serializers.DecimalField(max_digits=10, decimal_places=2)
    active_break = BreakRecordSerializer(allow_null=True)
    branch_id = serializers.UUIDField(allow_null=True)
    branch_name = serializers.CharField(allow_null=True)
    unread_notifications = serializers.IntegerField()
    upcoming_shifts = serializers.IntegerField()
    recent_attendance = AttendanceRecordSerializer(many=True)


class AttendanceRejectSerializer(serializers.Serializer):
    note = serializers.CharField(required=False, allow_blank=True, default="")
