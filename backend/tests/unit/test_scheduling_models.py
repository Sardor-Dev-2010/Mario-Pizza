"""Group 3: scheduling models, constraints and domain services."""

import uuid
from datetime import UTC, date, datetime, timedelta

import pytest
from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction

from apps.accounts.models import BranchMembership, BranchRole, Role
from apps.branches.models import Branch
from apps.scheduling.models import (
    MonthlySchedule,
    MonthlyScheduleStatus,
    Shift,
    ShiftStatus,
    ShiftTemplate,
)
from apps.scheduling.services import (
    cancel_shift,
    create_monthly_schedule,
    create_shift,
    publish_schedule,
)
from common.exceptions.domain import ConflictError, PermissionDeniedError
from common.exceptions.domain import ValidationError as DomainValidationError

User = get_user_model()
UTC = UTC


def dt(day: int, hour: int, minute: int = 0) -> datetime:
    return datetime(2026, 1, day, hour, minute, tzinfo=UTC)


def make_user(username: str, role: str = Role.EMPLOYEE) -> User:
    return User.objects.create_user(username=username, full_name=username, role=role)


@pytest.fixture
def scheduling_setup():
    branch = Branch.objects.create(name="Schedule Branch")
    admin = make_user("sched-admin", Role.OWNER)
    manager = make_user("sched-manager", Role.MANAGER)
    employee = make_user("sched-employee", Role.EMPLOYEE)
    BranchMembership.objects.create(user=manager, branch=branch, role=BranchRole.MANAGER)
    BranchMembership.objects.create(user=employee, branch=branch)
    schedule = create_monthly_schedule(actor=manager, branch=branch, month=date(2026, 1, 1))
    return branch, admin, manager, employee, schedule


@pytest.mark.django_db
def test_schedule_uuid_and_month_validation(scheduling_setup) -> None:
    _, _, _, _, schedule = scheduling_setup
    assert isinstance(schedule.pk, uuid.UUID)
    bad = MonthlySchedule(
        branch=schedule.branch, month=date(2026, 1, 15), created_by=schedule.created_by
    )
    with pytest.raises(ValidationError):
        bad.full_clean()


@pytest.mark.django_db
def test_one_schedule_per_branch_month(scheduling_setup) -> None:
    _, _, manager, _, schedule = scheduling_setup
    with pytest.raises(IntegrityError), transaction.atomic():
        MonthlySchedule.objects.create(
            branch=schedule.branch, month=schedule.month, created_by=manager
        )


@pytest.mark.django_db
def test_publish_requires_timestamp_and_service_sets_it(scheduling_setup) -> None:
    _, _, manager, _, schedule = scheduling_setup
    with pytest.raises(IntegrityError), transaction.atomic():
        MonthlySchedule.objects.filter(pk=schedule.pk).update(
            status=MonthlyScheduleStatus.PUBLISHED, published_at=None
        )
    published = publish_schedule(actor=manager, schedule=schedule)
    assert published.status == MonthlyScheduleStatus.PUBLISHED
    assert published.published_at is not None


@pytest.mark.django_db
def test_shift_template_cross_midnight_validation(scheduling_setup) -> None:
    branch, _, _, _, _ = scheduling_setup
    template = ShiftTemplate(
        branch=branch,
        name="Night",
        start_time=datetime(2026, 1, 1, 23, 0).time(),
        end_time=datetime(2026, 1, 2, 1, 0).time(),
        crosses_midnight=True,
    )
    template.full_clean()
    template.save()
    assert isinstance(template.pk, uuid.UUID)

    template.crosses_midnight = False
    with pytest.raises(ValidationError):
        template.full_clean()


@pytest.mark.django_db
def test_cross_midnight_shift_is_allowed(scheduling_setup) -> None:
    _, _, manager, employee, schedule = scheduling_setup
    shift = create_shift(
        actor=manager,
        schedule=schedule,
        employee=employee,
        start=dt(5, 23, 0),
        end=dt(6, 1, 0),
    )
    assert shift.end > shift.start
    assert shift.end.date() == shift.start.date() + timedelta(days=1)


@pytest.mark.django_db
def test_invalid_shift_duration_is_rejected(scheduling_setup) -> None:
    _, _, manager, employee, schedule = scheduling_setup
    with pytest.raises(DomainValidationError):
        create_shift(
            actor=manager,
            schedule=schedule,
            employee=employee,
            start=dt(5, 10, 0),
            end=dt(5, 9, 0),
        )
    with pytest.raises(IntegrityError), transaction.atomic():
        Shift.objects.create(
            schedule=schedule, employee=employee, start=dt(7, 10, 0), end=dt(7, 10, 0)
        )


@pytest.mark.django_db
def test_overlapping_shift_rejected_by_service_and_database(scheduling_setup) -> None:
    _, _, manager, employee, schedule = scheduling_setup
    create_shift(
        actor=manager, schedule=schedule, employee=employee, start=dt(5, 9, 0), end=dt(5, 17, 0)
    )
    with pytest.raises(ConflictError):
        create_shift(
            actor=manager,
            schedule=schedule,
            employee=employee,
            start=dt(5, 16, 0),
            end=dt(5, 20, 0),
        )
    with pytest.raises(IntegrityError), transaction.atomic():
        Shift.objects.create(
            schedule=schedule, employee=employee, start=dt(5, 12, 0), end=dt(5, 13, 0)
        )


@pytest.mark.django_db
def test_adjacent_shifts_are_allowed(scheduling_setup) -> None:
    _, _, manager, employee, schedule = scheduling_setup
    create_shift(
        actor=manager, schedule=schedule, employee=employee, start=dt(5, 9, 0), end=dt(5, 13, 0)
    )
    second = create_shift(
        actor=manager, schedule=schedule, employee=employee, start=dt(5, 13, 0), end=dt(5, 17, 0)
    )
    assert second.pk is not None


@pytest.mark.django_db
def test_unauthorized_manager_and_unassigned_employee_are_rejected(scheduling_setup) -> None:
    branch, _, manager, employee, schedule = scheduling_setup
    other_branch = Branch.objects.create(name="Other Schedule Branch")
    outsider = make_user("outsider-manager", Role.MANAGER)
    with pytest.raises(PermissionDeniedError):
        create_shift(
            actor=outsider,
            schedule=schedule,
            employee=employee,
            start=dt(5, 9, 0),
            end=dt(5, 17, 0),
        )

    BranchMembership.objects.filter(user=employee, branch=branch).update(is_active=False)
    with pytest.raises(DomainValidationError):
        create_shift(
            actor=manager, schedule=schedule, employee=employee, start=dt(5, 9, 0), end=dt(5, 17, 0)
        )
    assert other_branch.pk != branch.pk


@pytest.mark.django_db
def test_template_must_belong_to_schedule_branch(scheduling_setup) -> None:
    branch, _, manager, employee, schedule = scheduling_setup
    other = Branch.objects.create(name="Template Other Branch")
    template = ShiftTemplate.objects.create(
        branch=other,
        name="Other template",
        start_time=datetime(2026, 1, 1, 9).time(),
        end_time=datetime(2026, 1, 1, 17).time(),
    )
    with pytest.raises(DomainValidationError):
        create_shift(
            actor=manager,
            schedule=schedule,
            employee=employee,
            start=dt(5, 9, 0),
            end=dt(5, 17, 0),
            template=template,
        )
    assert branch.pk == schedule.branch_id


@pytest.mark.django_db
def test_cancel_shift_preserves_history(scheduling_setup) -> None:
    _, _, manager, employee, schedule = scheduling_setup
    shift = create_shift(
        actor=manager, schedule=schedule, employee=employee, start=dt(5, 9, 0), end=dt(5, 17, 0)
    )
    cancelled = cancel_shift(actor=manager, shift=shift)
    assert cancelled.status == ShiftStatus.CANCELLED
    assert Shift.objects.filter(pk=shift.pk).count() == 1
