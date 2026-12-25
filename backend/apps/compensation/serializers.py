"""Serializers for the compensation API."""

from rest_framework import serializers

from apps.compensation.models import (
    CompensationAdjustment,
    CompensationLedgerEntry,
    CompensationPolicy,
    PayrollPeriod,
    PayrollRecord,
    PenaltyRule,
    SalaryProfile,
)


class CompensationPolicySerializer(serializers.ModelSerializer):
    branch_name = serializers.CharField(source="branch.name", read_only=True)
    is_complete = serializers.BooleanField(read_only=True)

    class Meta:
        model = CompensationPolicy
        fields = (
            "id",
            "branch",
            "branch_name",
            "currency",
            "monthly_proration",
            "minutes_per_hour",
            "working_days_per_month",
            "hours_per_day",
            "rounding_decimal_places",
            "rounding_mode",
            "overtime_enabled",
            "overtime_multiplier",
            "is_active",
            "is_complete",
        )
        read_only_fields = fields


class PolicyUpdateSerializer(serializers.Serializer):
    currency = serializers.ChoiceField(choices=("UZS", "USD"))
    monthly_proration = serializers.ChoiceField(
        choices=("FULL_PERIOD", "CALENDAR_DAYS", "SCHEDULED_DAYS")
    )
    minutes_per_hour = serializers.IntegerField(min_value=1, required=False)
    working_days_per_month = serializers.IntegerField(min_value=1, required=False)
    hours_per_day = serializers.IntegerField(min_value=1, required=False)
    rounding_decimal_places = serializers.IntegerField(min_value=0, max_value=4, required=False)
    overtime_enabled = serializers.BooleanField(required=False)
    overtime_multiplier = serializers.DecimalField(
        max_digits=8, decimal_places=4, required=False, allow_null=True
    )

    def validate(self, attrs):
        overtime_enabled = attrs.get("overtime_enabled")
        multiplier = attrs.get("overtime_multiplier")
        if overtime_enabled and multiplier is None:
            raise serializers.ValidationError(
                {
                    "overtime_multiplier": (
                        "Qo‘shimcha ish vaqti yoqilganda koeffitsiyent kiritilishi shart."
                    )
                }
            )
        if multiplier is not None and multiplier <= 0:
            raise serializers.ValidationError(
                {"overtime_multiplier": "Koeffitsiyent noldan katta bo‘lishi kerak."}
            )
        return attrs


class SalaryListSerializer(serializers.ModelSerializer):
    employee_name = serializers.CharField(source="employee.full_name", read_only=True)
    branch_name = serializers.CharField(source="branch.name", read_only=True)

    class Meta:
        model = SalaryProfile
        fields = (
            "id",
            "employee",
            "employee_name",
            "branch",
            "branch_name",
            "salary_type",
            "base_salary",
            "hourly_rate",
            "currency",
            "effective_from",
            "effective_until",
            "status",
        )
        read_only_fields = fields


class SalaryDetailSerializer(SalaryListSerializer):
    class Meta(SalaryListSerializer.Meta):
        fields = SalaryListSerializer.Meta.fields + ("created_at", "updated_at")


class SalaryCreateSerializer(serializers.Serializer):
    employee_id = serializers.UUIDField()
    branch_id = serializers.UUIDField()
    salary_type = serializers.ChoiceField(choices=("MONTHLY", "HOURLY"))
    base_salary = serializers.DecimalField(
        max_digits=14, decimal_places=2, required=False, allow_null=True
    )
    hourly_rate = serializers.DecimalField(
        max_digits=14, decimal_places=2, required=False, allow_null=True
    )
    currency = serializers.CharField(max_length=8, required=False, allow_blank=True, default="")
    effective_from = serializers.DateField()
    effective_until = serializers.DateField(required=False, allow_null=True)


class SalaryUpdateSerializer(serializers.Serializer):
    base_salary = serializers.DecimalField(max_digits=14, decimal_places=2, required=False)
    hourly_rate = serializers.DecimalField(max_digits=14, decimal_places=2, required=False)
    effective_from = serializers.DateField(required=False)
    effective_until = serializers.DateField(required=False, allow_null=True)


class AdjustmentSerializer(serializers.ModelSerializer):
    employee_name = serializers.CharField(source="employee.full_name", read_only=True)
    branch_name = serializers.CharField(source="branch.name", read_only=True)
    created_by_name = serializers.CharField(source="created_by.full_name", read_only=True)
    approved_by_name = serializers.CharField(
        source="approved_by.full_name", read_only=True, allow_null=True
    )

    class Meta:
        model = CompensationAdjustment
        fields = (
            "id",
            "employee",
            "employee_name",
            "branch",
            "branch_name",
            "adjustment_type",
            "amount",
            "currency",
            "reason",
            "reason_code",
            "effective_date",
            "payroll_period",
            "status",
            "created_by",
            "created_by_name",
            "approved_by",
            "approved_by_name",
            "approved_at",
            "reverses",
            "created_at",
            "updated_at",
        )
        read_only_fields = fields


class AdjustmentCreateSerializer(serializers.Serializer):
    employee_id = serializers.UUIDField()
    branch_id = serializers.UUIDField()
    adjustment_type = serializers.ChoiceField(choices=("BONUS", "DEDUCTION"))
    amount = serializers.DecimalField(max_digits=14, decimal_places=2)
    currency = serializers.CharField(max_length=8, required=False, allow_blank=True, default="")
    reason = serializers.CharField(max_length=2000)
    reason_code = serializers.CharField(max_length=32, required=False, allow_blank=True, default="")
    effective_date = serializers.DateField()
    payroll_period_id = serializers.UUIDField(required=False, allow_null=True)


class NoteSerializer(serializers.Serializer):
    note = serializers.CharField(required=False, allow_blank=True, default="")
    reason = serializers.CharField(required=False, allow_blank=True, default="")


class PayrollPeriodSerializer(serializers.ModelSerializer):
    branch_name = serializers.CharField(source="branch.name", read_only=True)
    record_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = PayrollPeriod
        fields = (
            "id",
            "branch",
            "branch_name",
            "period_start",
            "period_end",
            "status",
            "currency",
            "created_by",
            "approved_by",
            "approved_at",
            "closed_at",
            "record_count",
            "created_at",
            "updated_at",
        )
        read_only_fields = fields


class PayrollPeriodCreateSerializer(serializers.Serializer):
    branch_id = serializers.UUIDField()
    period_start = serializers.DateField()
    period_end = serializers.DateField()


class PayrollRecordSerializer(serializers.ModelSerializer):
    status = serializers.CharField(source="payroll_period.status", read_only=True)
    employee_name = serializers.CharField(source="employee.full_name", read_only=True)
    branch_name = serializers.CharField(source="branch.name", read_only=True)

    class Meta:
        model = PayrollRecord
        fields = (
            "id",
            "payroll_period",
            "employee",
            "employee_name",
            "branch",
            "branch_name",
            "salary_profile",
            "salary_snapshot",
            "worked_minutes",
            "overtime_minutes",
            "bonus_total",
            "deduction_total",
            "gross_amount",
            "net_amount",
            "currency",
            "calculation_details",
            "calculation_version",
            "status",
            "calculated_at",
            "created_at",
            "updated_at",
        )
        read_only_fields = fields


class EmployeeCompensationSerializer(serializers.Serializer):
    record_id = serializers.UUIDField()
    period_start = serializers.DateField()
    period_end = serializers.DateField()
    status = serializers.CharField()
    salary_type = serializers.CharField()
    worked_minutes = serializers.DecimalField(max_digits=12, decimal_places=2)
    gross_amount = serializers.DecimalField(max_digits=14, decimal_places=2)
    net_amount = serializers.DecimalField(max_digits=14, decimal_places=2)
    currency = serializers.CharField()


class EmployeeCompensationSummarySerializer(serializers.Serializer):
    count = serializers.IntegerField()
    gross_amount = serializers.DecimalField(max_digits=14, decimal_places=2)
    net_amount = serializers.DecimalField(max_digits=14, decimal_places=2)
    bonus_total = serializers.DecimalField(max_digits=14, decimal_places=2)
    deduction_total = serializers.DecimalField(max_digits=14, decimal_places=2)


class CompensationLedgerSerializer(serializers.ModelSerializer):
    employee_name = serializers.CharField(source="employee.full_name", read_only=True)
    branch_name = serializers.CharField(source="branch.name", read_only=True)
    created_by_name = serializers.CharField(
        source="created_by.full_name", read_only=True, allow_null=True
    )
    approved_by_name = serializers.CharField(
        source="approved_by.full_name", read_only=True, allow_null=True
    )

    class Meta:
        model = CompensationLedgerEntry
        fields = (
            "id",
            "employee",
            "employee_name",
            "branch",
            "branch_name",
            "transaction_type",
            "event_type",
            "amount",
            "currency",
            "occurred_at",
            "effective_date",
            "source_type",
            "source_id",
            "related_source_id",
            "status",
            "created_by",
            "created_by_name",
            "approved_by",
            "approved_by_name",
            "approved_at",
            "payroll_period",
            "note",
            "created_at",
            "updated_at",
        )
        read_only_fields = fields


class PenaltyRuleSerializer(serializers.ModelSerializer):
    branch_name = serializers.CharField(source="branch.name", read_only=True)

    class Meta:
        model = PenaltyRule
        fields = (
            "id",
            "branch",
            "branch_name",
            "reason_code",
            "name",
            "per_minute_amount",
            "fixed_amount",
            "is_active",
            "created_at",
            "updated_at",
        )
        read_only_fields = fields


class PenaltyRuleWriteSerializer(serializers.Serializer):
    """Explicit fine template. At least one amount is required."""

    reason_code = serializers.ChoiceField(
        choices=("LATE", "EARLY_LEAVE", "ABSENCE", "OUTSIDE", "OTHER")
    )
    name = serializers.CharField(max_length=120)
    per_minute_amount = serializers.DecimalField(
        max_digits=14, decimal_places=2, min_value=0, required=False, allow_null=True
    )
    fixed_amount = serializers.DecimalField(
        max_digits=14, decimal_places=2, min_value=0, required=False, allow_null=True
    )
    is_active = serializers.BooleanField(required=False, default=True)

    def validate(self, attrs):
        if attrs.get("per_minute_amount") is None and attrs.get("fixed_amount") is None:
            raise serializers.ValidationError(
                "Kamida bitta summa kiriting: daqiqa uchun yoki qat'iy summa."
            )
        if not attrs["name"].strip():
            raise serializers.ValidationError({"name": "Nomi bo‘sh bo‘lishi mumkin emas."})
        return attrs
