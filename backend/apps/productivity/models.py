"""Configurable productivity metrics, evaluation rules and computed results."""

from django.db import models
from django.db.models import F, Q

from common.models.base import BaseModel


class ProductivityMetricType(models.TextChoices):
    PRODUCTIVITY_SCORE = "PRODUCTIVITY_SCORE", "Productivity score"
    OUTPUT_PER_HOUR = "OUTPUT_PER_HOUR", "Output per hour"
    WORK_TIME_RATIO = "WORK_TIME_RATIO", "Work time ratio"


class ProductivityMetric(BaseModel):
    branch = models.ForeignKey(
        "branches.Branch", on_delete=models.PROTECT, related_name="productivity_metrics"
    )
    code = models.CharField(max_length=64)
    name = models.CharField(max_length=120)
    metric_type = models.CharField(max_length=32, choices=ProductivityMetricType.choices)
    description = models.TextField(blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = "productivity_metric"
        ordering = ["branch__name", "code"]
        constraints = [
            models.UniqueConstraint(
                fields=["branch", "code"], name="productivity_metric_branch_code_uniq"
            ),
            models.CheckConstraint(
                condition=Q(metric_type__in=ProductivityMetricType.values),
                name="productivity_metric_type_valid",
            ),
        ]
        indexes = [
            models.Index(fields=["branch", "is_active"], name="productivity_metric_branch_idx")
        ]

    def __str__(self) -> str:
        return f"{self.branch.name} — {self.code}"


class ProductivityRuleType(models.TextChoices):
    MINIMUM = "MINIMUM", "Minimum"
    MAXIMUM = "MAXIMUM", "Maximum"


class ProductivityRule(BaseModel):
    metric = models.ForeignKey(
        "productivity.ProductivityMetric",
        on_delete=models.PROTECT,
        related_name="rules",
    )
    name = models.CharField(max_length=120)
    rule_type = models.CharField(max_length=16, choices=ProductivityRuleType.choices)
    threshold = models.DecimalField(max_digits=12, decimal_places=4, default=0)
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = "productivity_rule"
        ordering = ["metric__code", "name"]
        constraints = [
            models.UniqueConstraint(
                fields=["metric", "rule_type"],
                condition=Q(is_active=True),
                name="productivity_rule_one_active",
            ),
            models.CheckConstraint(
                condition=Q(rule_type__in=ProductivityRuleType.values),
                name="productivity_rule_type_valid",
            ),
        ]
        indexes = [
            models.Index(fields=["metric", "is_active"], name="productivity_rule_metric_idx")
        ]

    def __str__(self) -> str:
        return f"{self.metric.code}: {self.rule_type} {self.threshold}"


class ProductivityResultSource(models.TextChoices):
    MANUAL = "MANUAL", "Manual"
    COMPUTED = "COMPUTED", "Computed"


class ProductivityResult(BaseModel):
    metric = models.ForeignKey(
        "productivity.ProductivityMetric",
        on_delete=models.PROTECT,
        related_name="results",
    )
    employee = models.ForeignKey(
        "accounts.User", on_delete=models.PROTECT, related_name="productivity_results"
    )
    shift = models.ForeignKey(
        "scheduling.Shift",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="productivity_results",
    )
    period_start = models.DateTimeField()
    period_end = models.DateTimeField()
    value = models.DecimalField(max_digits=12, decimal_places=4, default=0)
    source = models.CharField(
        max_length=16,
        choices=ProductivityResultSource.choices,
        default=ProductivityResultSource.COMPUTED,
    )

    class Meta:
        db_table = "productivity_result"
        ordering = ["-period_start", "metric__code"]
        constraints = [
            models.CheckConstraint(
                condition=Q(period_end__gt=F("period_start")),
                name="productivity_result_period_valid",
            ),
            models.CheckConstraint(condition=Q(value__gte=0), name="productivity_result_value_ok"),
        ]
        indexes = [
            models.Index(
                fields=["metric", "employee", "period_start"],
                name="productivity_result_lookup_idx",
            )
        ]

    def __str__(self) -> str:
        return f"{self.metric.code} — {self.employee.full_name} ({self.value})"


class ProductivitySnapshot(BaseModel):
    branch = models.ForeignKey(
        "branches.Branch", on_delete=models.PROTECT, related_name="productivity_snapshots"
    )
    employee = models.ForeignKey(
        "accounts.User", on_delete=models.PROTECT, related_name="productivity_snapshots"
    )
    metric = models.ForeignKey(
        "productivity.ProductivityMetric",
        on_delete=models.PROTECT,
        related_name="snapshots",
    )
    period_start = models.DateTimeField()
    period_end = models.DateTimeField()
    value = models.DecimalField(max_digits=12, decimal_places=4, default=0)
    calculated_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "productivity_snapshot"
        ordering = ["-calculated_at", "employee__full_name"]
        constraints = [
            models.CheckConstraint(
                condition=Q(period_end__gt=F("period_start")),
                name="productivity_snapshot_period_valid",
            ),
            models.CheckConstraint(
                condition=Q(value__gte=0), name="productivity_snapshot_value_ok"
            ),
            models.UniqueConstraint(
                fields=["employee", "metric", "period_start"],
                name="productivity_snapshot_employee_metric_period_uniq",
            ),
        ]
        indexes = [
            models.Index(
                fields=["branch", "employee", "metric", "period_start"],
                name="productivity_snapshot_idx",
            )
        ]

    def __str__(self) -> str:
        return f"{self.metric.code} snapshot {self.period_start:%Y-%m-%d %H:%M}"
