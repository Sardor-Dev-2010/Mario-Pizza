"""Advance read/write serializers (explicit contracts, no mass assignment)."""

from decimal import Decimal

from rest_framework import serializers

from apps.advances.models import Advance


class AdvanceSerializer(serializers.ModelSerializer):
    employee_name = serializers.CharField(source="employee.full_name", read_only=True)
    branch_name = serializers.CharField(source="branch.name", read_only=True)
    department_name = serializers.CharField(source="department.name", read_only=True, default=None)
    created_by_name = serializers.CharField(
        source="created_by.full_name", read_only=True, default=None
    )
    approved_by_name = serializers.CharField(
        source="approved_by.full_name", read_only=True, default=None
    )
    payroll_period_label = serializers.SerializerMethodField()
    has_payroll_deduction = serializers.SerializerMethodField()

    class Meta:
        model = Advance
        fields = (
            "id",
            "employee",
            "employee_name",
            "branch",
            "branch_name",
            "department",
            "department_name",
            "amount",
            "currency",
            "advance_date",
            "description",
            "status",
            "created_by",
            "created_by_name",
            "approved_by",
            "approved_by_name",
            "approved_at",
            "payroll_period",
            "payroll_period_label",
            "has_payroll_deduction",
            "paid_at",
            "created_at",
            "updated_at",
        )
        read_only_fields = (
            "id",
            "department",
            "status",
            "created_by",
            "approved_by",
            "approved_at",
            "payroll_period",
            "payroll_adjustment",
            "paid_at",
            "created_at",
            "updated_at",
        )

    def get_payroll_period_label(self, obj) -> str | None:
        period = obj.payroll_period
        if period is None:
            return None
        return f"{period.period_start} — {period.period_end}"

    def get_has_payroll_deduction(self, obj) -> bool:
        return obj.payroll_adjustment_id is not None


class AdvanceMarkPaidSerializer(serializers.Serializer):
    """Optional payroll link for mark-paid; omit for cash payout."""

    payroll_period_id = serializers.UUIDField(required=False, allow_null=True)


class AdvanceWriteSerializer(serializers.Serializer):
    """Create/update payload; status, reviewers and payroll links are never writable."""

    employee = serializers.UUIDField(required=False)
    branch = serializers.UUIDField(required=False, allow_null=True, default=None)
    amount = serializers.DecimalField(max_digits=14, decimal_places=2, min_value=Decimal("0.01"))
    advance_date = serializers.DateField()
    description = serializers.CharField(required=False, allow_blank=True, default="")
