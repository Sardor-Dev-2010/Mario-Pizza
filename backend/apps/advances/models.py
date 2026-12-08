"""Advance (employee cash advance) requests (Phase 22).

Business rules kept deliberately conservative:
- An advance never enters payroll by itself. Only a PAID advance that is
  explicitly linked to an open payroll period produces exactly one
  `CompensationAdjustment` (DEDUCTION / APPROVED) through the existing payroll
  engine, which already sums approved deductions inside the period. No payroll
  formula is changed by this module.
- The link is stored on the unique `payroll_adjustment` FK, so a repeated
  mark-paid can never deduct twice.
"""

from django.db import models
from django.db.models import Q

from common.models.base import BaseModel


class AdvanceStatus(models.TextChoices):
    PENDING = "PENDING", "Kutilmoqda"
    APPROVED = "APPROVED", "Tasdiqlangan"
    REJECTED = "REJECTED", "Rad etilgan"
    PAID = "PAID", "To'langan"
    CANCELLED = "CANCELLED", "Bekor qilingan"


class Advance(BaseModel):
    employee = models.ForeignKey("accounts.User", on_delete=models.PROTECT, related_name="advances")
    branch = models.ForeignKey("branches.Branch", on_delete=models.PROTECT, related_name="advances")
    # Snapshot of the employee's department at request time (SET_NULL).
    department = models.ForeignKey(
        "departments.Department",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="advances",
    )
    amount = models.DecimalField(max_digits=14, decimal_places=2)
    currency = models.CharField(max_length=8)
    advance_date = models.DateField()
    description = models.TextField(blank=True)
    status = models.CharField(
        max_length=16, choices=AdvanceStatus.choices, default=AdvanceStatus.PENDING
    )
    created_by = models.ForeignKey(
        "accounts.User",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="created_advances",
    )
    approved_by = models.ForeignKey(
        "accounts.User",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="approved_advances",
    )
    approved_at = models.DateTimeField(null=True, blank=True)
    payroll_period = models.ForeignKey(
        "compensation.PayrollPeriod",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="advances",
    )
    # Unique: at most one deduction adjustment per advance → no double deduction.
    payroll_adjustment = models.OneToOneField(
        "compensation.CompensationAdjustment",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="advance",
    )
    paid_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "advances_advance"
        ordering = ["-advance_date", "-created_at"]
        constraints = [
            models.CheckConstraint(condition=Q(amount__gt=0), name="advance_amount_positive"),
            models.CheckConstraint(condition=~Q(currency=""), name="advance_currency_required"),
            models.CheckConstraint(
                condition=Q(status__in=AdvanceStatus.values), name="advance_status_valid"
            ),
        ]
        indexes = [
            models.Index(fields=["employee", "advance_date"], name="advance_emp_date_idx"),
            models.Index(fields=["branch", "status"], name="advance_branch_status_idx"),
        ]

    def __str__(self) -> str:
        return f"{self.employee_id} {self.advance_date} {self.amount} [{self.status}]"
