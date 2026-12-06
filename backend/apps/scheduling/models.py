"""Monthly schedules, reusable shift templates and concrete shifts."""

from django.contrib.postgres.constraints import ExclusionConstraint
from django.contrib.postgres.fields import RangeOperators
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import models
from django.db.models import F, Func, Q

from common.models.base import BaseModel
from common.validators.dates import validate_month_start


class ShiftTemplate(BaseModel):
    branch = models.ForeignKey(
        "branches.Branch", on_delete=models.CASCADE, related_name="shift_templates"
    )
    name = models.CharField(max_length=120)
    start_time = models.TimeField()
    end_time = models.TimeField()
    crosses_midnight = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = "scheduling_shift_template"
        ordering = ["branch__name", "name"]
        constraints = [
            models.UniqueConstraint(
                fields=["branch", "name"], name="sched_template_branch_name_uniq"
            ),
            models.CheckConstraint(
                condition=~Q(start_time=F("end_time")),
                name="sched_template_times_differ",
            ),
        ]
        indexes = [models.Index(fields=["branch", "is_active"], name="sched_template_active_idx")]

    def clean(self) -> None:
        super().clean()
        if self.crosses_midnight != (self.end_time <= self.start_time):
            raise DjangoValidationError(
                {"crosses_midnight": "Must match whether end time is before start time."}
            )

    def __str__(self) -> str:
        return f"{self.name} ({self.start_time}–{self.end_time})"


class MonthlyScheduleStatus(models.TextChoices):
    DRAFT = "DRAFT", "Qoralama"
    PUBLISHED = "PUBLISHED", "E'lon qilingan"
    CLOSED = "CLOSED", "Yopilgan"


class MonthlySchedule(BaseModel):
    branch = models.ForeignKey(
        "branches.Branch", on_delete=models.PROTECT, related_name="monthly_schedules"
    )
    month = models.DateField(validators=[validate_month_start])
    status = models.CharField(
        max_length=16,
        choices=MonthlyScheduleStatus.choices,
        default=MonthlyScheduleStatus.DRAFT,
    )
    published_at = models.DateTimeField(null=True, blank=True)
    created_by = models.ForeignKey(
        "accounts.User", on_delete=models.PROTECT, related_name="created_schedules"
    )

    class Meta:
        db_table = "scheduling_monthly_schedule"
        ordering = ["-month", "branch__name"]
        constraints = [
            models.UniqueConstraint(
                fields=["branch", "month"], name="sched_one_schedule_per_branch_month"
            ),
            models.CheckConstraint(
                condition=Q(status=MonthlyScheduleStatus.DRAFT) | Q(published_at__isnull=False),
                name="sched_published_has_timestamp",
            ),
            models.CheckConstraint(
                condition=Q(status__in=MonthlyScheduleStatus.values),
                name="sched_schedule_status_valid",
            ),
        ]
        indexes = [models.Index(fields=["status"], name="sched_schedule_status_idx")]

    def __str__(self) -> str:
        return f"{self.branch.name} — {self.month:%Y-%m} ({self.status})"


class ShiftStatus(models.TextChoices):
    SCHEDULED = "SCHEDULED", "Rejalashtirilgan"
    CANCELLED = "CANCELLED", "Bekor qilingan"


class Shift(BaseModel):
    schedule = models.ForeignKey(
        "scheduling.MonthlySchedule", on_delete=models.CASCADE, related_name="shifts"
    )
    employee = models.ForeignKey("accounts.User", on_delete=models.PROTECT, related_name="shifts")
    template = models.ForeignKey(
        "scheduling.ShiftTemplate",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="shifts",
    )
    start = models.DateTimeField()
    end = models.DateTimeField()
    status = models.CharField(
        max_length=16, choices=ShiftStatus.choices, default=ShiftStatus.SCHEDULED
    )
    notes = models.TextField(blank=True)

    class Meta:
        db_table = "scheduling_shift"
        ordering = ["employee__full_name", "start"]
        constraints = [
            models.CheckConstraint(
                condition=Q(end__gt=F("start")), name="sched_shift_end_after_start"
            ),
            models.CheckConstraint(
                condition=Q(status__in=ShiftStatus.values), name="sched_shift_status_valid"
            ),
            models.UniqueConstraint(
                fields=["employee", "start", "end"], name="sched_shift_employee_time_uniq"
            ),
            ExclusionConstraint(
                name="sched_shift_no_overlap",
                expressions=[
                    ("employee", RangeOperators.EQUAL),
                    (
                        Func("start", "end", function="tstzrange"),
                        RangeOperators.OVERLAPS,
                    ),
                ],
                condition=Q(status=ShiftStatus.SCHEDULED),
            ),
        ]
        indexes = [
            models.Index(fields=["employee", "start"], name="sched_shift_employee_start_idx"),
            models.Index(fields=["schedule", "start"], name="sched_shift_schedule_idx"),
        ]

    def clean(self) -> None:
        super().clean()
        if self.end <= self.start:
            raise DjangoValidationError({"end": "Shift end must be after start."})

    def __str__(self) -> str:
        return f"{self.employee.full_name}: {self.start:%Y-%m-%d %H:%M}–{self.end:%H:%M}"
