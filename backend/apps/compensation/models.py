"""Compensation domain models.

Financial values use Decimal exclusively. Historical salary, adjustment and payroll
records are immutable after approval/closing; corrections use compensating entries.
"""

from django.db import models
from django.db.models import Q
from django.utils import timezone

from common.exceptions.domain import ConflictError
from common.models.base import BaseModel


class CurrencyPolicy(models.TextChoices):
    """No default currency is assumed — the policy must declare one explicitly."""

    UZS = "UZS", "O‘zbek so‘mi"
    USD = "USD", "AQSh dollari"


class SalaryType(models.TextChoices):
    MONTHLY = "MONTHLY", "Oylik"
    HOURLY = "HOURLY", "Soatlik"


class ProrationMethod(models.TextChoices):
    FULL_PERIOD = "FULL_PERIOD", "To‘liq davr"
    CALENDAR_DAYS = "CALENDAR_DAYS", "Kalendar kunlari"
    SCHEDULED_DAYS = "SCHEDULED_DAYS", "Rejalashtirilgan ish kunlari"


class SalaryStatus(models.TextChoices):
    DRAFT = "DRAFT", "Qoralama"
    ACTIVE = "ACTIVE", "Faol"
    EXPIRED = "EXPIRED", "Tugagan"


class AdjustmentType(models.TextChoices):
    BONUS = "BONUS", "Mukofot"
    DEDUCTION = "DEDUCTION", "Chegirma"


class AdjustmentStatus(models.TextChoices):
    DRAFT = "DRAFT", "Qoralama"
    PENDING = "PENDING", "Kutilmoqda"
    APPROVED = "APPROVED", "Tasdiqlangan"
    REJECTED = "REJECTED", "Rad etilgan"
    CANCELLED = "CANCELLED", "Bekor qilingan"
    PAID = "PAID", "To'langan"


class PayrollStatus(models.TextChoices):
    DRAFT = "DRAFT", "Qoralama"
    CALCULATED = "CALCULATED", "Hisoblangan"
    PENDING_APPROVAL = "PENDING_APPROVAL", "Tasdiqlash kutilmoqda"
    APPROVED = "APPROVED", "Tasdiqlangan"
    CLOSED = "CLOSED", "Yopilgan"


class RoundingMode(models.TextChoices):
    HALF_UP = "ROUND_HALF_UP", "Yarimga qarab yuqoriga"


class CompensationPolicy(BaseModel):
    """Branch-level explicit financial configuration. Nothing is inferred."""

    branch = models.OneToOneField(
        "branches.Branch", on_delete=models.PROTECT, related_name="compensation_policy"
    )
    currency = models.CharField(max_length=8, blank=True)
    monthly_proration = models.CharField(max_length=24, blank=True, choices=ProrationMethod.choices)
    minutes_per_hour = models.PositiveSmallIntegerField(default=60)
    working_days_per_month = models.PositiveSmallIntegerField(default=27)
    hours_per_day = models.PositiveSmallIntegerField(default=8)
    rounding_decimal_places = models.PositiveSmallIntegerField(default=2)
    rounding_mode = models.CharField(
        max_length=24, default=RoundingMode.HALF_UP, choices=RoundingMode.choices
    )
    overtime_enabled = models.BooleanField(default=False)
    overtime_multiplier = models.DecimalField(max_digits=8, decimal_places=4, null=True, blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = "compensation_policy"
        constraints = [
            models.CheckConstraint(
                condition=Q(minutes_per_hour__gt=0), name="comp_policy_minutes_per_hour_positive"
            ),
            models.CheckConstraint(
                condition=Q(rounding_decimal_places__lte=4), name="comp_policy_rounding_max"
            ),
            models.CheckConstraint(
                condition=~Q(overtime_enabled=True) | Q(overtime_multiplier__isnull=False),
                name="comp_policy_overtime_needs_multiplier",
            ),
        ]

    def is_complete(self) -> bool:
        """Payroll cannot be finalized until every financial rule is explicit."""
        return bool(
            self.is_active
            and self.currency in CurrencyPolicy.values
            and self.monthly_proration in ProrationMethod.values
            and self.minutes_per_hour > 0
            and (not self.overtime_enabled or self.overtime_multiplier is not None)
        )

    def __str__(self) -> str:
        return f"Compensation policy — {self.branch.name}"


class SalaryProfile(BaseModel):
    """Effective-dated compensation agreement. Historical rows are never overwritten."""

    employee = models.ForeignKey(
        "accounts.User", on_delete=models.PROTECT, related_name="salary_profiles"
    )
    branch = models.ForeignKey(
        "branches.Branch", on_delete=models.PROTECT, related_name="salary_profiles"
    )
    salary_type = models.CharField(max_length=16, choices=SalaryType.choices)
    base_salary = models.DecimalField(max_digits=14, decimal_places=2, null=True, blank=True)
    hourly_rate = models.DecimalField(max_digits=14, decimal_places=2, null=True, blank=True)
    currency = models.CharField(max_length=8, blank=True)
    effective_from = models.DateField()
    effective_until = models.DateField(null=True, blank=True)
    status = models.CharField(
        max_length=16, choices=SalaryStatus.choices, default=SalaryStatus.DRAFT
    )
    created_by = models.ForeignKey(
        "accounts.User", on_delete=models.PROTECT, related_name="salaries_created"
    )
    updated_by = models.ForeignKey(
        "accounts.User", on_delete=models.PROTECT, related_name="salaries_updated"
    )

    class Meta:
        db_table = "compensation_salary"
        ordering = ["employee__full_name", "-effective_from"]
        constraints = [
            models.CheckConstraint(
                condition=Q(status__in=SalaryStatus.values), name="comp_salary_status_valid"
            ),
            models.CheckConstraint(
                condition=Q(salary_type__in=SalaryType.values), name="comp_salary_type_valid"
            ),
            models.CheckConstraint(
                condition=Q(base_salary__isnull=True) | Q(base_salary__gte=0),
                name="comp_salary_base_nonnegative",
            ),
            models.CheckConstraint(
                condition=Q(hourly_rate__isnull=True) | Q(hourly_rate__gte=0),
                name="comp_salary_rate_nonnegative",
            ),
            models.CheckConstraint(
                condition=Q(effective_until__isnull=True)
                | Q(effective_until__gt=models.F("effective_from")),
                name="comp_salary_effective_range",
            ),
            models.CheckConstraint(condition=~Q(currency=""), name="comp_salary_currency_required"),
        ]
        indexes = [
            models.Index(
                fields=["employee", "effective_from", "status"], name="comp_salary_lookup_idx"
            ),
            models.Index(fields=["branch", "status"], name="comp_salary_branch_idx"),
        ]

    def __str__(self) -> str:
        return f"{self.employee.full_name} — {self.salary_type} ({self.effective_from})"


class CompensationAdjustment(BaseModel):
    """Approved-only bonus/deduction entry; corrections use reversal entries."""

    employee = models.ForeignKey(
        "accounts.User", on_delete=models.PROTECT, related_name="compensation_adjustments"
    )
    branch = models.ForeignKey(
        "branches.Branch", on_delete=models.PROTECT, related_name="compensation_adjustments"
    )
    adjustment_type = models.CharField(max_length=16, choices=AdjustmentType.choices)
    amount = models.DecimalField(max_digits=14, decimal_places=2)
    currency = models.CharField(max_length=8, blank=True)
    reason = models.TextField()
    reason_code = models.CharField(max_length=32, blank=True, default="")
    source_attendance = models.ForeignKey(
        "attendance.AttendanceRecord",
        null=True,
        blank=True,
        editable=False,
        on_delete=models.PROTECT,
        related_name="proposals",
    )
    effective_date = models.DateField()
    payroll_period = models.ForeignKey(
        "compensation.PayrollPeriod",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="adjustments",
    )
    status = models.CharField(
        max_length=16, choices=AdjustmentStatus.choices, default=AdjustmentStatus.DRAFT
    )
    created_by = models.ForeignKey(
        "accounts.User", on_delete=models.PROTECT, related_name="adjustments_created"
    )
    approved_by = models.ForeignKey(
        "accounts.User",
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="adjustments_approved",
    )
    approved_at = models.DateTimeField(null=True, blank=True)
    reverses = models.ForeignKey(
        "self", null=True, blank=True, on_delete=models.PROTECT, related_name="reversals"
    )

    class Meta:
        db_table = "compensation_adjustment"
        ordering = ["-effective_date", "-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["source_attendance", "reason_code"], name="comp_unique_shift_proposal"
            ),
            models.CheckConstraint(
                condition=Q(amount__gt=0), name="comp_adjustment_amount_positive"
            ),
            models.CheckConstraint(condition=~Q(reason=""), name="comp_adjustment_reason_required"),
            models.CheckConstraint(
                condition=Q(status__in=AdjustmentStatus.values), name="comp_adjustment_status_valid"
            ),
            models.CheckConstraint(
                condition=Q(adjustment_type__in=AdjustmentType.values),
                name="comp_adjustment_type_valid",
            ),
            models.CheckConstraint(
                condition=~Q(currency=""), name="comp_adjustment_currency_required"
            ),
        ]
        indexes = [
            models.Index(
                fields=["employee", "status", "effective_date"],
                name="comp_adjustment_lookup_idx",
            ),
            models.Index(fields=["branch", "status"], name="comp_adjustment_branch_idx"),
        ]

    def __str__(self) -> str:
        return f"{self.adjustment_type} {self.amount} {self.currency} — {self.employee.full_name}"


class PayrollPeriod(BaseModel):
    branch = models.ForeignKey(
        "branches.Branch", on_delete=models.PROTECT, related_name="payroll_periods"
    )
    period_start = models.DateField()
    period_end = models.DateField()
    status = models.CharField(
        max_length=24, choices=PayrollStatus.choices, default=PayrollStatus.DRAFT
    )
    currency = models.CharField(max_length=8, blank=True)
    created_by = models.ForeignKey(
        "accounts.User", on_delete=models.PROTECT, related_name="payroll_periods_created"
    )
    approved_by = models.ForeignKey(
        "accounts.User",
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="payroll_periods_approved",
    )
    approved_at = models.DateTimeField(null=True, blank=True)
    closed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "compensation_payroll_period"
        ordering = ["-period_start", "branch__name"]
        constraints = [
            models.UniqueConstraint(
                fields=["branch", "period_start", "period_end"],
                name="comp_one_period_per_branch_range",
            ),
            models.CheckConstraint(
                condition=Q(period_end__gt=models.F("period_start")),
                name="comp_period_range_valid",
            ),
            models.CheckConstraint(
                condition=Q(status__in=PayrollStatus.values), name="comp_period_status_valid"
            ),
        ]
        indexes = [models.Index(fields=["branch", "status"], name="comp_period_branch_idx")]

    def __str__(self) -> str:
        return f"{self.branch.name}: {self.period_start} — {self.period_end} ({self.status})"


class PayrollRecord(BaseModel):
    """Immutable snapshot of one employee's payroll result for a period."""

    payroll_period = models.ForeignKey(
        "compensation.PayrollPeriod", on_delete=models.PROTECT, related_name="records"
    )
    employee = models.ForeignKey(
        "accounts.User", on_delete=models.PROTECT, related_name="payroll_records"
    )
    branch = models.ForeignKey(
        "branches.Branch", on_delete=models.PROTECT, related_name="payroll_records"
    )
    salary_profile = models.ForeignKey(
        "compensation.SalaryProfile",
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="payroll_records",
    )
    salary_snapshot = models.JSONField(default=dict, blank=True)
    worked_minutes = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    overtime_minutes = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    bonus_total = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    deduction_total = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    gross_amount = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    net_amount = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    currency = models.CharField(max_length=8, blank=True)
    calculation_details = models.JSONField(default=dict, blank=True)
    calculation_version = models.CharField(max_length=16, default="v1")
    status = models.CharField(
        max_length=16, choices=PayrollStatus.choices, default=PayrollStatus.CALCULATED
    )
    calculated_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "compensation_payroll_record"
        ordering = ["employee__full_name"]
        constraints = [
            models.UniqueConstraint(
                fields=["payroll_period", "employee"], name="comp_one_record_per_employee_period"
            ),
            models.CheckConstraint(
                condition=Q(gross_amount__gte=0) & Q(net_amount__gte=0),
                name="comp_payroll_amounts_nonnegative",
            ),
            models.CheckConstraint(
                condition=~Q(currency=""), name="comp_payroll_currency_required"
            ),
            models.CheckConstraint(
                condition=Q(status__in=PayrollStatus.values), name="comp_record_status_valid"
            ),
        ]
        indexes = [
            models.Index(fields=["payroll_period", "status"], name="comp_record_period_idx"),
            models.Index(fields=["employee", "-created_at"], name="comp_record_employee_idx"),
        ]

    def __str__(self) -> str:
        return f"{self.employee.full_name} — {self.payroll_period_id} ({self.net_amount})"


class PenaltyRule(BaseModel):
    """Configurable fine template per branch and reason.

    A LATE rule with ``per_minute_amount`` replaces the salary-derived late
    fine; without an active rule the salary formula stays in force.
    """

    branch = models.ForeignKey(
        "branches.Branch", on_delete=models.CASCADE, related_name="penalty_rules"
    )
    reason_code = models.CharField(max_length=32)
    name = models.CharField(max_length=120)
    per_minute_amount = models.DecimalField(max_digits=14, decimal_places=2, null=True, blank=True)
    fixed_amount = models.DecimalField(max_digits=14, decimal_places=2, null=True, blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = "compensation_penalty_rule"
        ordering = ["branch__name", "reason_code"]
        constraints = [
            models.CheckConstraint(
                condition=Q(per_minute_amount__isnull=False) | Q(fixed_amount__isnull=False),
                name="comp_penalty_rule_has_amount",
            ),
            models.CheckConstraint(
                condition=Q(per_minute_amount__isnull=True) | Q(per_minute_amount__gte=0),
                name="comp_penalty_rule_per_minute_nonnegative",
            ),
            models.CheckConstraint(
                condition=Q(fixed_amount__isnull=True) | Q(fixed_amount__gte=0),
                name="comp_penalty_rule_fixed_nonnegative",
            ),
            models.UniqueConstraint(
                fields=["branch", "reason_code"],
                condition=Q(is_active=True),
                name="comp_one_active_penalty_rule_per_reason",
            ),
        ]
        indexes = [
            models.Index(fields=["branch", "is_active"], name="comp_penalty_rule_branch_idx")
        ]

    def __str__(self) -> str:
        return f"{self.name} ({self.reason_code})"


class CompensationLedgerQuerySet(models.QuerySet):
    def delete(self):
        raise ConflictError("Compensation ledger entries are append-only and cannot be deleted.")

    def update(self, **kwargs):
        raise ConflictError("Compensation ledger entries are append-only and cannot be updated.")


class CompensationLedgerManager(models.Manager.from_queryset(CompensationLedgerQuerySet)):
    pass


class CompensationLedgerEntry(BaseModel):
    """Append-only compensation event ledger. Corrections are new reversal events."""

    employee = models.ForeignKey(
        "accounts.User", on_delete=models.PROTECT, related_name="compensation_ledger_entries"
    )
    branch = models.ForeignKey(
        "branches.Branch", on_delete=models.PROTECT, related_name="compensation_ledger_entries"
    )
    transaction_type = models.CharField(max_length=32)
    event_type = models.CharField(max_length=32)
    amount = models.DecimalField(max_digits=14, decimal_places=2)
    currency = models.CharField(max_length=8)
    occurred_at = models.DateTimeField(default=timezone.now)
    effective_date = models.DateField()
    source_type = models.CharField(max_length=64)
    source_id = models.UUIDField()
    related_source_id = models.UUIDField(null=True, blank=True)
    status = models.CharField(max_length=24, blank=True, default="")
    created_by = models.ForeignKey(
        "accounts.User",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="compensation_ledger_created",
    )
    approved_by = models.ForeignKey(
        "accounts.User",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="compensation_ledger_approved",
    )
    approved_at = models.DateTimeField(null=True, blank=True)
    payroll_period = models.ForeignKey(
        PayrollPeriod,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="ledger_entries",
    )
    note = models.TextField(blank=True, default="")

    objects = CompensationLedgerManager()

    class Meta:
        db_table = "compensation_ledger_entry"
        ordering = ["occurred_at", "pk"]
        constraints = [
            models.CheckConstraint(condition=Q(amount__gt=0), name="comp_ledger_amount_positive"),
            models.CheckConstraint(condition=~Q(currency=""), name="comp_ledger_currency_required"),
        ]
        indexes = [
            models.Index(fields=["employee", "occurred_at"], name="comp_ledger_emp_time_idx"),
            models.Index(fields=["branch", "event_type"], name="comp_ledger_branch_evt_idx"),
            models.Index(
                fields=["transaction_type", "occurred_at"], name="comp_ledger_type_time_idx"
            ),
        ]

    def save(self, *args, **kwargs):
        if not self._state.adding and self.pk is not None:
            raise ConflictError(
                "Compensation ledger entries are append-only and cannot be updated."
            )
        super().save(*args, **kwargs)

    def delete(self, *args, **kwargs):
        raise ConflictError("Compensation ledger entries are append-only and cannot be deleted.")
