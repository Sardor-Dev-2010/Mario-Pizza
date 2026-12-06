"""Group 5: productivity metrics, rules, results and snapshots."""

from datetime import UTC, date, datetime
from decimal import Decimal

import pytest
from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError as DjangoValidationError

from apps.accounts.models import BranchMembership, BranchRole, Role
from apps.branches.models import Branch
from apps.branches.services import set_attendance_policy
from apps.productivity.models import (
    ProductivityMetric,
    ProductivityMetricType,
    ProductivityResultSource,
    ProductivityRule,
    ProductivityRuleType,
)
from apps.productivity.services import (
    record_productivity_result,
    record_productivity_snapshot,
)
from apps.scheduling.services import create_monthly_schedule
from common.exceptions.domain import ConflictError
from common.exceptions.domain import ValidationError as DomainValidationError

User = get_user_model()
UTC = UTC


@pytest.fixture
def productivity_setup():
    branch = Branch.objects.create(name="Productivity Branch")
    manager = User.objects.create_user(
        username="prod-manager", full_name="Prod Manager", role=Role.MANAGER
    )
    employee = User.objects.create_user(
        username="prod-employee", full_name="Prod Employee", role=Role.EMPLOYEE
    )
    BranchMembership.objects.create(user=manager, branch=branch, role=BranchRole.MANAGER)
    BranchMembership.objects.create(user=employee, branch=branch)
    set_attendance_policy(
        actor=manager,
        branch=branch,
        grace_period_minutes=10,
        require_gps=True,
        max_gps_accuracy_meters=100,
        effective_from=datetime(2026, 1, 1, tzinfo=UTC),
    )
    create_monthly_schedule(actor=manager, branch=branch, month=date(2026, 1, 1))
    return branch, manager, employee


def _metric(branch, code: str = "OUTPUT_PER_HOUR") -> ProductivityMetric:
    metric = ProductivityMetric(
        branch=branch,
        code=code,
        name=f"Output per hour {code}",
        metric_type=ProductivityMetricType.OUTPUT_PER_HOUR,
        description="Measured output per worked hour",
    )
    metric.full_clean()
    metric.save()
    return metric


@pytest.mark.django_db
def test_productivity_metric_requires_valid_type(productivity_setup) -> None:
    branch, manager, employee = productivity_setup
    metric = _metric(branch)
    assert metric.pk is not None
    bad = ProductivityMetric(branch=branch, code="BAD", name="Bad", metric_type="NOT_A_TYPE")
    with pytest.raises(DjangoValidationError):
        bad.full_clean()
    assert employee.pk is not None


@pytest.mark.django_db
def test_productivity_rule_thresholds(productivity_setup) -> None:
    branch, manager, employee = productivity_setup
    metric = _metric(branch)
    rule = ProductivityRule(
        metric=metric,
        name="Min output",
        rule_type=ProductivityRuleType.MINIMUM,
        threshold=Decimal("2.50"),
    )
    rule.full_clean()
    rule.save()
    assert rule.threshold > 0


@pytest.mark.django_db
def test_productivity_result_recorded_with_valid_period(productivity_setup) -> None:
    branch, manager, employee = productivity_setup
    metric = _metric(branch)
    result = record_productivity_result(
        actor=manager,
        metric=metric,
        employee=employee,
        period_start=datetime(2026, 1, 1, 9, 0, tzinfo=UTC),
        period_end=datetime(2026, 1, 1, 17, 0, tzinfo=UTC),
        value=4,
        source=ProductivityResultSource.COMPUTED,
    )
    assert result.pk is not None
    assert result.value == 4


@pytest.mark.django_db
def test_productivity_result_rejects_invalid_period(productivity_setup) -> None:
    branch, manager, employee = productivity_setup
    metric = _metric(branch)
    with pytest.raises(DomainValidationError):
        record_productivity_result(
            actor=manager,
            metric=metric,
            employee=employee,
            period_start=datetime(2026, 1, 2, 9, 0, tzinfo=UTC),
            period_end=datetime(2026, 1, 2, 9, 0, tzinfo=UTC),
            value=4,
        )


@pytest.mark.django_db
def test_productivity_result_rejects_negative_value(productivity_setup) -> None:
    branch, manager, employee = productivity_setup
    metric = _metric(branch)
    with pytest.raises(DomainValidationError):
        record_productivity_result(
            actor=manager,
            metric=metric,
            employee=employee,
            period_start=datetime(2026, 1, 2, 9, 0, tzinfo=UTC),
            period_end=datetime(2026, 1, 2, 17, 0, tzinfo=UTC),
            value=-1,
        )


@pytest.mark.django_db
def test_productivity_snapshot_recorded_once_per_period(productivity_setup) -> None:
    branch, manager, employee = productivity_setup
    metric = _metric(branch)
    period_start = datetime(2026, 1, 1, 9, 0, tzinfo=UTC)
    period_end = datetime(2026, 1, 1, 17, 0, tzinfo=UTC)
    snapshot = record_productivity_snapshot(
        actor=manager,
        branch=branch,
        employee=employee,
        metric=metric,
        period_start=period_start,
        period_end=period_end,
        value=4,
    )
    assert snapshot.pk is not None
    with pytest.raises(ConflictError):
        record_productivity_snapshot(
            actor=manager,
            branch=branch,
            employee=employee,
            metric=metric,
            period_start=period_start,
            period_end=period_end,
            value=4,
        )
