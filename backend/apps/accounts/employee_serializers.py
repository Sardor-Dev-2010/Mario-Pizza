"""Serializers for Employee 360 endpoints."""

from datetime import datetime
from decimal import Decimal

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

    def get_invitation_status(self, obj) -> str:
        from apps.accounts.models import InvitationStatus

        invite = getattr(obj, "invitation", None)
        return invite.status if invite else InvitationStatus.PENDING_INVITATION

    branches = serializers.SerializerMethodField()
    position = serializers.SerializerMethodField()
    employment_status = serializers.SerializerMethodField()
    latest_attendance_status = serializers.SerializerMethodField()
    worked_minutes = serializers.SerializerMethodField()
    late_minutes = serializers.SerializerMethodField()
    check_in = serializers.SerializerMethodField()
    check_out = serializers.SerializerMethodField()
    schedule_start = serializers.SerializerMethodField()
    schedule_end = serializers.SerializerMethodField()
    work_start = serializers.SerializerMethodField()
    work_end = serializers.SerializerMethodField()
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
            "late_minutes",
            "check_in",
            "check_out",
            "schedule_start",
            "schedule_end",
            "work_start",
            "work_end",
            "attendance",
            "branch",
            "branch_id",
            "branch_name",
            "department",
            "department_id",
            "department_name",
        )
        read_only_fields = fields

    def get_branches(self, obj) -> list[dict]:
        return [
            {"id": str(m.branch_id), "name": m.branch.name, "role": m.role}
            for m in obj.branch_memberships.all()
            if m.is_active
        ]

    def get_position(self, obj) -> str:
        profile = getattr(obj, "employee_profile", None)
        return profile.position if profile else ""

    def get_employment_status(self, obj) -> str:
        profile = getattr(obj, "employee_profile", None)
        return profile.employment_status if profile else EmploymentStatus.ACTIVE

    def get_latest_attendance_status(self, obj) -> str | None:
        records = getattr(obj, "_phase6_records", [])
        return records[0].status if records else None

    def get_worked_minutes(self, obj) -> str:
        records = getattr(obj, "_phase6_records", [])
        total = sum((calculate_worked_minutes(record) for record in records), 0)
        return str(total)

    def get_late_minutes(self, obj) -> str:
        records = getattr(obj, "_phase6_records", [])
        total = sum((calculate_late_minutes(record) for record in records), 0)
        return str(total)

    def get_work_start(self, obj) -> str | None:
        profile = getattr(obj, "employee_profile", None)
        return profile.work_start.strftime("%H:%M") if profile and profile.work_start else None

    def get_work_end(self, obj) -> str | None:
        profile = getattr(obj, "employee_profile", None)
        return profile.work_end.strftime("%H:%M") if profile and profile.work_end else None

    def _first_record(self, obj):
        records = getattr(obj, "_phase6_records", [])
        return records[0] if records else None

    def get_check_in(self, obj) -> str | None:
        record = self._first_record(obj)
        value = get_approved_check_in(record) if record else None
        return value.isoformat() if value else None

    def get_check_out(self, obj) -> str | None:
        record = self._first_record(obj)
        value = get_approved_check_out(record) if record else None
        return value.isoformat() if value else None

    def get_schedule_start(self, obj) -> str | None:
        record = self._first_record(obj)
        return record.shift.start.isoformat() if record and record.shift else None

    def get_schedule_end(self, obj) -> str | None:
        record = self._first_record(obj)
        return record.shift.end.isoformat() if record and record.shift else None

    def get_attendance(self, obj) -> str | None:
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

    def get_branch(self, obj) -> str | None:
        membership = self._primary_membership(obj)
        return membership.branch.name if membership else None

    def get_branch_id(self, obj) -> str | None:
        membership = self._primary_membership(obj)
        return str(membership.branch_id) if membership else None

    def get_branch_name(self, obj) -> str | None:
        return self.get_branch(obj)

    def get_department(self, obj) -> str | None:
        # Real Department relation only; never inferred from title or branch.
        department = self._department(obj)
        return department.name if department else None

    def get_department_id(self, obj) -> str | None:
        department = self._department(obj)
        return str(department.pk) if department else None

    def get_department_name(self, obj) -> str | None:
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

    def get_department_id(self, obj) -> str | None:
        department = self._department(obj)
        return str(department.pk) if department else None

    def get_department_name(self, obj) -> str | None:
        department = self._department(obj)
        return department.name if department else None

    def get_branch_id(self, obj) -> str | None:
        membership = self._primary_membership(obj)
        return str(membership.branch_id) if membership else None

    def get_branch_name(self, obj) -> str | None:
        membership = self._primary_membership(obj)
        return membership.branch.name if membership else None

    def get_profile(self, obj) -> dict:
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
                "avatar_preset": "",
                "employee_id_number": "",
                "workplace": "",
                "work_schedule_type": "STANDARD",
                "lunch_break": "",
                "penalty_bonus_template": "",
                "rest_day_pay_enabled": False,
                "commission_percent": None,
                "is_courier": False,
                "avatar_data": "",
                "work_start": None,
                "work_end": None,
                "work_days": "",
            }
        return {
            "position": profile.position,
            "hire_date": profile.hire_date,
            "notes": profile.notes,
            "phone": profile.phone,
            "additional_phone": profile.additional_phone,
            "birth_date": profile.birth_date,
            "employment_status": profile.employment_status,
            "avatar_preset": profile.avatar_preset,
            "employee_id_number": profile.employee_id_number,
            "workplace": profile.workplace,
            "work_schedule_type": profile.work_schedule_type,
            "lunch_break": profile.lunch_break,
            "penalty_bonus_template": profile.penalty_bonus_template,
            "rest_day_pay_enabled": profile.rest_day_pay_enabled,
            "commission_percent": (
                str(profile.commission_percent) if profile.commission_percent is not None else None
            ),
            "is_courier": profile.is_courier,
            "avatar_data": profile.avatar_data,
            "work_start": profile.work_start.isoformat() if profile.work_start else None,
            "work_end": profile.work_end.isoformat() if profile.work_end else None,
            "work_days": profile.work_days,
        }

    def get_memberships(self, obj) -> list[dict]:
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
    # The onboarding dialog sends one amount in `base_salary` for both MONTHLY
    # and HOURLY (paired with `salary_type`). Accept `hourly_rate` as an explicit
    # alias too so API clients can use the compensation service's field name.
    base_salary = serializers.DecimalField(max_digits=14, decimal_places=2, required=False)
    hourly_rate = serializers.DecimalField(max_digits=14, decimal_places=2, required=False)
    currency = serializers.CharField(max_length=8, required=False, allow_blank=True)
    salary_type = serializers.CharField(max_length=16, required=False, allow_blank=True)
    effective_from = serializers.DateField(required=False)

    def validate(self, attrs):
        if attrs.get("base_salary") is None and attrs.get("hourly_rate") is None:
            raise serializers.ValidationError("Salary amount is required.")
        return attrs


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
    avatar_preset = serializers.CharField(max_length=24, required=False, allow_blank=True)
    employee_id_number = serializers.CharField(max_length=64, required=False, allow_blank=True)
    workplace = serializers.CharField(max_length=255, required=False, allow_blank=True)
    work_schedule_type = serializers.ChoiceField(
        choices=[
            "STANDARD",
            "SPECIAL",
            "FLEXIBLE",
            "SHIFT",
            "CYCLE",
        ],
        required=False,
    )
    lunch_break = serializers.CharField(max_length=16, required=False, allow_blank=True)
    penalty_bonus_template = serializers.CharField(max_length=32, required=False, allow_blank=True)
    rest_day_pay_enabled = serializers.BooleanField(required=False, default=False)
    commission_percent = serializers.DecimalField(
        max_digits=5, decimal_places=2, required=False, allow_null=True
    )
    is_courier = serializers.BooleanField(required=False, default=False)
    department_id = serializers.UUIDField(required=False, allow_null=True)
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
        if salary and (salary.get("base_salary") or salary.get("hourly_rate")) <= 0:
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

    def get_check_in(self, obj) -> datetime | None:
        return get_approved_check_in(obj)

    def get_check_out(self, obj) -> datetime | None:
        return get_approved_check_out(obj)

    def get_worked_minutes(self, obj) -> Decimal:
        return calculate_worked_minutes(obj)

    def get_late_minutes(self, obj) -> Decimal:
        return calculate_late_minutes(obj)

    def get_break_minutes(self, obj) -> str:
        total = 0
        for item in obj.breaks.all():
            if item.end_at:
                total += (item.end_at - item.start_at).total_seconds() / 60
        return str(round(total, 2))

    def get_shift_start(self, obj) -> datetime | None:
        return obj.shift.start if obj.shift_id else None

    def get_shift_end(self, obj) -> datetime | None:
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

    def get_duration_minutes(self, obj) -> str | None:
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
