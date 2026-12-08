"""Day off / leave requests (Phase 22).

A DayOff row is a request workflow only: approving it never writes to
attendance or schedule history. Conflicts are prevented at the source
(shift creation is blocked while an approved day-off covers the shift), so
no calculation ever has to rewrite attendance retroactively.
"""

from django.db import models
from django.db.models import F, Q

from common.models.base import BaseModel


class DayOffType(models.TextChoices):
    # Business policy for each type is unconfirmed (Phase 22 assumption:
    # types classify requests only, they do not alter payroll formulas).
    REGULAR = "REGULAR", "Oddiy dam olish"
    PAID_LEAVE = "PAID_LEAVE", "Pullik ta'til"
    UNPAID_LEAVE = "UNPAID_LEAVE", "Pulliksiz ta'til"
    SICK_LEAVE = "SICK_LEAVE", "Kasallik varaqasi"


class DayOffStatus(models.TextChoices):
    PENDING = "PENDING", "Kutilmoqda"
    APPROVED = "APPROVED", "Tasdiqlangan"
    REJECTED = "REJECTED", "Rad etilgan"
    CANCELLED = "CANCELLED", "Bekor qilingan"


class DayOff(BaseModel):
    employee = models.ForeignKey("accounts.User", on_delete=models.PROTECT, related_name="day_offs")
    branch = models.ForeignKey("branches.Branch", on_delete=models.PROTECT, related_name="day_offs")
    # Snapshot of the employee's department at request time; cleared if the
    # department row disappears. Never used to infer attendance.
    department = models.ForeignKey(
        "departments.Department",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="day_offs",
    )
    start_date = models.DateField()
    end_date = models.DateField()
    day_off_type = models.CharField(
        max_length=16, choices=DayOffType.choices, default=DayOffType.REGULAR
    )
    status = models.CharField(
        max_length=16, choices=DayOffStatus.choices, default=DayOffStatus.PENDING
    )
    reason = models.TextField(blank=True)
    created_by = models.ForeignKey(
        "accounts.User",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="created_day_offs",
    )
    reviewed_by = models.ForeignKey(
        "accounts.User",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="reviewed_day_offs",
    )
    reviewed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "dayoffs_dayoff"
        ordering = ["-start_date", "-created_at"]
        constraints = [
            models.CheckConstraint(
                condition=Q(end_date__gte=F("start_date")), name="dayoff_end_after_start"
            ),
            models.CheckConstraint(
                condition=Q(status__in=DayOffStatus.values), name="dayoff_status_valid"
            ),
            models.CheckConstraint(
                condition=Q(day_off_type__in=DayOffType.values), name="dayoff_type_valid"
            ),
        ]
        indexes = [
            models.Index(fields=["employee", "start_date"], name="dayoff_emp_start_idx"),
            models.Index(fields=["branch", "status"], name="dayoff_branch_status_idx"),
        ]

    def __str__(self) -> str:
        return f"{self.employee_id} {self.start_date}..{self.end_date} [{self.status}]"
