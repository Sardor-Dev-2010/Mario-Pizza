"""Active-shift KPI filtering and branch scope."""

from datetime import timedelta

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import BranchMembership, BranchRole, Role, User
from apps.branches.models import Branch
from apps.scheduling.models import MonthlySchedule, Shift, ShiftStatus

pytestmark = pytest.mark.django_db


def api(user):
    client = APIClient()
    client.force_authenticate(user=user)
    return client


def test_active_shifts_returns_only_currently_running_scheduled_shifts():
    branch = Branch.objects.create(name="Active shifts", timezone="Asia/Tashkent")
    other = Branch.objects.create(name="Other branch", timezone="Asia/Tashkent")
    manager = User.objects.create_user(
        username="active_shift_mgr", full_name="M", role=Role.MANAGER
    )
    BranchMembership.objects.create(
        user=manager, branch=branch, role=BranchRole.MANAGER, is_active=True
    )
    employee = User.objects.create_user(
        username="active_shift_emp", full_name="E", role=Role.EMPLOYEE
    )
    cancelled_employee = User.objects.create_user(
        username="cancelled_shift_emp", full_name="C", role=Role.EMPLOYEE
    )
    other_employee = User.objects.create_user(
        username="other_shift_emp", full_name="O", role=Role.EMPLOYEE
    )
    now = timezone.now()
    month_start = now.date().replace(day=1)
    schedule = MonthlySchedule.objects.create(branch=branch, month=month_start, created_by=manager)
    other_schedule = MonthlySchedule.objects.create(
        branch=other, month=month_start, created_by=manager
    )

    def shift(
        name_schedule,
        start,
        end,
        *,
        status=ShiftStatus.SCHEDULED,
        shift_employee=employee,
    ):
        return Shift.objects.create(
            schedule=name_schedule,
            employee=shift_employee,
            start=start,
            end=end,
            status=status,
        )

    active = shift(schedule, now - timedelta(minutes=5), now + timedelta(minutes=5))
    shift(schedule, now + timedelta(minutes=5), now + timedelta(minutes=10))
    shift(schedule, now - timedelta(minutes=10), now - timedelta(minutes=5))
    shift(
        schedule,
        now - timedelta(minutes=5),
        now + timedelta(minutes=5),
        status=ShiftStatus.CANCELLED,
        shift_employee=cancelled_employee,
    )
    shift(
        other_schedule,
        now - timedelta(minutes=5),
        now + timedelta(minutes=5),
        shift_employee=other_employee,
    )

    response = api(manager).get("/api/v1/shifts/", {"active": "true"})
    assert response.status_code == 200
    ids = {row["id"] for row in response.data["results"]}
    assert ids == {str(active.pk)}
    assert response.data["count"] == 1
