"""Automatic daily attendance digest for admins (no Mini App refresh needed)."""

import pytest

from apps.accounts.models import BranchMembership, BranchRole, Role, User
from apps.branches.models import Branch
from apps.notifications.models import Notification, NotificationType
from apps.notifications.tasks import send_daily_attendance_digest

pytestmark = pytest.mark.django_db


def test_daily_digest_reports_absent_employee_and_is_idempotent():
    branch = Branch.objects.create(name="Digest Branch", timezone="Asia/Tashkent")
    owner = User.objects.create_user(
        username="digest_owner",
        full_name="Digest Owner",
        role=Role.OWNER,
        telegram_id=887766,
    )
    employee = User.objects.create_user(
        username="digest_emp", full_name="Rasuljon Karimov", role=Role.EMPLOYEE
    )
    BranchMembership.objects.create(
        user=employee, branch=branch, role=BranchRole.MEMBER, is_active=True
    )

    first = send_daily_attendance_digest.run()
    assert first["digests_sent"] >= 1
    note = Notification.objects.filter(
        recipient=owner, branch=branch, type=NotificationType.SYSTEM
    ).last()
    assert note is not None
    assert "Rasuljon Karimov: kelmadi" in note.body

    second = send_daily_attendance_digest.run()
    assert second["digests_sent"] == 0
