"""Additional serializers for attendance read endpoints and dashboard summary."""

from rest_framework import serializers

from apps.attendance.models import (
    AttendanceApproval,
)
from apps.attendance.serializers import (
    AttendanceEventSerializer,
    AttendanceRecordSerializer,
    BreakRecordSerializer,
)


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
    branch_name = serializers.CharField(source="branch.name", read_only=True)

    class Meta(AttendanceRecordSerializer.Meta):
        fields = AttendanceRecordSerializer.Meta.fields + (
            "events",
            "breaks",
            "employee_name",
            "branch_name",
        )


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
    active_break = BreakRecordSerializer(allow_null=True)
    branch_id = serializers.UUIDField(allow_null=True)
    branch_name = serializers.CharField(allow_null=True)
    unread_notifications = serializers.IntegerField()
    upcoming_shifts = serializers.IntegerField()
    recent_attendance = AttendanceRecordSerializer(many=True)


class AttendanceRejectSerializer(serializers.Serializer):
    note = serializers.CharField(required=False, allow_blank=True, default="")
