"""Serializers for Employee 360 endpoints."""

from rest_framework import serializers

from apps.accounts.models import EmploymentStatus, Role, User
from apps.attendance.models import AttendanceRecord, BreakRecord
from apps.attendance.selectors import (
    get_approved_check_in,
    get_approved_check_out,
)
from apps.attendance.services import calculate_late_minutes, calculate_worked_minutes
from apps.productivity.models import ProductivityResult
from apps.scheduling.models import Shift


class EmployeeDirectorySerializer(serializers.ModelSerializer):
    employee_id = serializers.UUIDField(source="id", read_only=True)
    invitation_status = serializers.SerializerMethodField()
    telegram_connected = serializers.BooleanField(source="telegram_id", read_only=True)

    def get_invitation_status(self, obj):
        from apps.accounts.models import InvitationStatus

        invite = getattr(obj, "invitation", None)
        return invite.status if invite else InvitationStatus.PENDING_INVITATION

    branches = serializers.SerializerMethodField()
    position = serializers.SerializerMethodField()
    employment_status = serializers.SerializerMethodField()
    latest_attendance_status = serializers.SerializerMethodField()
    worked_minutes = serializers.SerializerMethodField()
    check_in = serializers.SerializerMethodField()
    check_out = serializers.SerializerMethodField()
    schedule_start = serializers.SerializerMethodField()
    schedule_end = serializers.SerializerMethodField()
    attendance = serializers.SerializerMethodField()
    branch = serializers.SerializerMethodField()
    department = serializers.SerializerMethodField()
    department_id = serializers.SerializerMethodField()
    department_name = serializers.SerializerMethodField()
    branch_id = serializers.SerializerMethodField()
    branch_name = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = (
            "employee_id",
            "username",
            "full_name",
            "telegram_username",
            "telegram_connected",
            "invitation_status",
            "email",
            "role",
            "is_active",
            "date_joined",
            "branches",
            "position",
            "employment_status",
            "latest_attendance_status",
            "worked_minutes",
            "check_in",
            "check_out",
            "schedule_start",
            "schedule_end",
            "attendance",
            "branch",
            "branch_id",
            "branch_name",
            "department",
            "department_id",
            "department_name",
        )
        read_only_fields = fields

    def get_branches(self, obj):
        return [
            {"id": str(m.branch_id), "name": m.branch.name, "role": m.role}
            for m in obj.branch_memberships.all()
            if m.is_active
        ]

    def get_position(self, obj):
        profile = getattr(obj, "employee_profile", None)
        return profile.position if profile else ""

    def get_employment_status(self, obj):
        profile = getattr(obj, "employee_profile", None)
        return profile.employment_status if profile else EmploymentStatus.ACTIVE

    def get_latest_attendance_status(self, obj):
        records = getattr(obj, "_phase6_records", [])
        return records[0].status if records else None

    def get_worked_minutes(self, obj):
        records = getattr(obj, "_phase6_records", [])
        total = sum((calculate_worked_minutes(record) for record in records), 0)
        return str(total)

    def _first_record(self, obj):
        records = getattr(obj, "_phase6_records", [])
        return records[0] if records else None

    def get_check_in(self, obj):
        record = self._first_record(obj)
        value = get_approved_check_in(record) if record else None
        return value.isoformat() if value else None

    def get_check_out(self, obj):
        record = self._first_record(obj)
        value = get_approved_check_out(record) if record else None
        return value.isoformat() if value else None

    def get_schedule_start(self, obj):
        record = self._first_record(obj)
        return record.shift.start.isoformat() if record and record.shift else None

    def get_schedule_end(self, obj):
        record = self._first_record(obj)
        return record.shift.end.isoformat() if record and record.shift else None

    def get_attendance(self, obj):
        record = self._first_record(obj)
        return record.status if record else None

    def _primary_membership(self, obj):
        # Uses the prefetched membership cache when present (no per-row query).
        for membership in obj.branch_memberships.all():
            if membership.is_active:
                return membership
        return None

    def _department(self, obj):
        profile = getattr(obj, "employee_profile", None)
        return profile.department if profile else None

    def get_branch(self, obj):
        membership = self._primary_membership(obj)
        return membership.branch.name if membership else None

    def get_branch_id(self, obj):
        membership = self._primary_membership(obj)
        return str(membership.branch_id) if membership else None

    def get_branch_name(self, obj):
        return self.get_branch(obj)

    def get_department(self, obj):
        # Real Department relation only; never inferred from title or branch.
        department = self._department(obj)
        return department.name if department else None

    def get_department_id(self, obj):
        department = self._department(obj)
        return str(department.pk) if department else None

    def get_department_name(self, obj):
        return self.get_department(obj)


class EmployeeProfile360Serializer(serializers.ModelSerializer):
    employee_id = serializers.UUIDField(source="id", read_only=True)
    telegram_connected = serializers.BooleanField(source="telegram_id", read_only=True)
    profile = serializers.SerializerMethodField()
    memberships = serializers.SerializerMethodField()
    department_id = serializers.SerializerMethodField()
    department_name = serializers.SerializerMethodField()
    branch_id = serializers.SerializerMethodField()
    branch_name = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = (
            "employee_id",
            "username",
            "full_name",
            "telegram_id",
            "telegram_username",
            "telegram_connected",
            "email",
            "role",
            "is_active",
            "date_joined",
            "profile",
            "memberships",
            "department_id",
            "department_name",
            "branch_id",
            "branch_name",
        )
        read_only_fields = fields

    def _department(self, obj):
        profile = getattr(obj, "employee_profile", None)
        return profile.department if profile else None

    def _primary_membership(self, obj):
        for membership in obj.branch_memberships.all():
            if membership.is_active:
                return membership
        return None

    def get_department_id(self, obj):
        department = self._department(obj)
        return str(department.pk) if department else None

    def get_department_name(self, obj):
        department = self._department(obj)
        return department.name if department else None

    def get_branch_id(self, obj):
        membership = self._primary_membership(obj)
        return str(membership.branch_id) if membership else None

    def get_branch_name(self, obj):
        membership = self._primary_membership(obj)
        return membership.branch.name if membership else None

    def get_profile(self, obj):
        profile = getattr(obj, "employee_profile", None)
        if not profile:
            return {
                "position": "",
                "hire_date": None,
                "notes": "",
                "phone": "",
                "additional_phone": "",
                "birth_date": None,
                "employment_status": EmploymentStatus.ACTIVE,
            }
        return {
            "position": profile.position,
            "hire_date": profile.hire_date,
            "notes": profile.notes,
            "phone": profile.phone,
            "additional_phone": profile.additional_phone,
            "birth_date": profile.birth_date,
            "employment_status": profile.employment_status,
        }

    def get_memberships(self, obj):
        return [
            {
                "id": str(m.id),
                "branch_id": str(m.branch_id),
                "branch_name": m.branch.name,
                "role": m.role,
                "is_active": m.is_active,
            }
            for m in obj.branch_memberships.select_related("branch").all()
        ]


class EmployeeUpdate360Serializer(serializers.Serializer):
    full_name = serializers.CharField(max_length=255, required=False, allow_blank=False)
    email = serializers.EmailField(required=False, allow_null=True, allow_blank=True)
    phone = serializers.CharField(max_length=32, required=False, allow_blank=True)
    position = serializers.CharField(max_length=120, required=False, allow_blank=False)
    notes = serializers.CharField(required=False, allow_blank=True)
    # Explicit department assignment; null clears it. Never backfilled.
    department_id = serializers.UUIDField(required=False, allow_null=True)


class EmployeeStatusSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=EmploymentStatus.choices)
    reason = serializers.CharField(max_length=500, required=False, allow_blank=True, default="")


class EmployeeSalaryInputSerializer(serializers.Serializer):
    base_salary = serializers.DecimalField(max_digits=14, decimal_places=2)
    currency = serializers.CharField(max_length=8, required=False, allow_blank=True)
    salary_type = serializers.CharField(max_length=16, required=False, allow_blank=True)
    effective_from = serializers.DateField(required=False)


class EmployeeScheduleInputSerializer(serializers.Serializer):
    start = serializers.TimeField()
    end = serializers.TimeField()
    weekdays = serializers.ListField(
        child=serializers.IntegerField(min_value=1, max_value=7), allow_empty=False
    )


class EmployeeBonusInputSerializer(serializers.Serializer):
    amount = serializers.DecimalField(max_digits=14, decimal_places=2)
    reason = serializers.CharField(max_length=255, required=False, allow_blank=True)


class EmployeeCreateSerializer(serializers.Serializer):
    username = serializers.CharField(max_length=64)
    full_name = serializers.CharField(max_length=255)
    email = serializers.EmailField(required=False, allow_null=True, allow_blank=True)
    branch_id = serializers.UUIDField()
    password = serializers.CharField(
        required=False, allow_blank=True, write_only=True, min_length=8
    )
    # Any 'role' field sent by a client is ignored; created users are always EMPLOYEE.
    role = serializers.CharField(required=False, allow_blank=True)
    position = serializers.CharField(max_length=120, required=False, allow_blank=True)
    phone = serializers.CharField(max_length=32, required=False, allow_blank=True)
    additional_phone = serializers.CharField(max_length=32, required=False, allow_blank=True)
    birth_date = serializers.DateField(required=False, allow_null=True)
    hire_date = serializers.DateField(required=False)
    notes = serializers.CharField(required=False, allow_blank=True)
    # Optional onboarding terms, created atomically with the employee.
    salary = EmployeeSalaryInputSerializer(required=False)
    schedule = EmployeeScheduleInputSerializer(required=False)
    bonus = EmployeeBonusInputSerializer(required=False)

    def validate(self, attrs):
        schedule = attrs.get("schedule")
        if schedule and schedule["start"] == schedule["end"]:
            raise serializers.ValidationError(
                {"schedule": "Ish vaqti boshlanishi va tugashi farq qilishi kerak."}
            )
        salary = attrs.get("salary")
        if salary and salary["base_salary"] <= 0:
            raise serializers.ValidationError({"salary": "Maosh noldan katta bo‘lishi kerak."})
        bonus = attrs.get("bonus")
        if bonus and bonus["amount"] <= 0:
            raise serializers.ValidationError({"bonus": "Bonus noldan katta bo‘lishi kerak."})
        return attrs


class EmployeeRoleSerializer(serializers.Serializer):
    role = serializers.ChoiceField(choices=Role.choices)


class EmployeeOverviewSerializer(serializers.Serializer):
    date_from = serializers.DateField()
    date_to = serializers.DateField()
    worked_minutes = serializers.DecimalField(max_digits=14, decimal_places=2)
    worked_hours = serializers.DecimalField(max_digits=14, decimal_places=2)
    attendance_days = serializers.IntegerField()
    late_arrivals = serializers.IntegerField()
    late_minutes = serializers.DecimalField(max_digits=14, decimal_places=2)
    absence_count = serializers.IntegerField()
    completed_shifts = serializers.IntegerField()
    break_minutes = serializers.DecimalField(max_digits=14, decimal_places=2)
    average_worked_minutes = serializers.DecimalField(max_digits=14, decimal_places=2)
    has_data = serializers.BooleanField()


class EmployeeAttendanceSerializer(serializers.ModelSerializer):
    branch_name = serializers.CharField(source="branch.name", read_only=True)
    check_in = serializers.SerializerMethodField()
    check_out = serializers.SerializerMethodField()
    worked_minutes = serializers.SerializerMethodField()
    break_minutes = serializers.SerializerMethodField()
    late_minutes = serializers.SerializerMethodField()
    shift_start = serializers.SerializerMethodField()
    shift_end = serializers.SerializerMethodField()

    class Meta:
        model = AttendanceRecord
        fields = (
            "id",
            "work_date",
            "branch",
            "branch_name",
            "shift",
            "shift_start",
            "shift_end",
            "status",
            "check_in",
            "check_out",
            "worked_minutes",
            "break_minutes",
            "late_minutes",
        )
        read_only_fields = fields

    def get_check_in(self, obj):
        return get_approved_check_in(obj)

    def get_check_out(self, obj):
        return get_approved_check_out(obj)

    def get_worked_minutes(self, obj):
        return calculate_worked_minutes(obj)

    def get_late_minutes(self, obj):
        return calculate_late_minutes(obj)

    def get_break_minutes(self, obj):
        total = 0
        for item in obj.breaks.all():
            if item.end_at:
                total += (item.end_at - item.start_at).total_seconds() / 60
        return str(round(total, 2))

    def get_shift_start(self, obj):
        return obj.shift.start if obj.shift_id else None

    def get_shift_end(self, obj):
        return obj.shift.end if obj.shift_id else None


class EmployeeShiftSerializer(serializers.ModelSerializer):
    branch_name = serializers.CharField(source="schedule.branch.name", read_only=True)
    template_name = serializers.CharField(source="template.name", read_only=True, allow_null=True)

    class Meta:
        model = Shift
        fields = (
            "id",
            "start",
            "end",
            "branch_name",
            "template_name",
            "status",
            "notes",
        )
        read_only_fields = fields


class EmployeeBreakSerializer(serializers.ModelSerializer):
    branch_name = serializers.CharField(source="attendance.branch.name", read_only=True)
    duration_minutes = serializers.SerializerMethodField()

    class Meta:
        model = BreakRecord
        fields = (
            "id",
            "attendance",
            "start_at",
            "end_at",
            "is_paid",
            "recorded_by",
            "branch_name",
            "duration_minutes",
        )
        read_only_fields = fields

    def get_duration_minutes(self, obj):
        if not obj.end_at:
            return None
        return str(round((obj.end_at - obj.start_at).total_seconds() / 60, 2))


class EmployeeProductivitySerializer(serializers.ModelSerializer):
    metric_name = serializers.CharField(source="metric.name", read_only=True)
    metric_code = serializers.CharField(source="metric.code", read_only=True)

    class Meta:
        model = ProductivityResult
        fields = (
            "id",
            "metric_name",
            "metric_code",
            "period_start",
            "period_end",
            "value",
            "source",
        )
        read_only_fields = fields


class EmployeeActivitySerializer(serializers.Serializer):
    at = serializers.DateTimeField()
    type = serializers.CharField()
    label = serializers.CharField()
    detail = serializers.DictField()
    source = serializers.CharField()
