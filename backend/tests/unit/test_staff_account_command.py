"""create_staff_account: real accounts only, idempotent, password guarded."""

import pytest
from django.core.management import call_command
from django.core.management.base import CommandError

from apps.accounts.models import BranchMembership, User
from apps.branches.models import Branch

pytestmark = pytest.mark.django_db


def test_creates_and_updates_one_account():
    call_command(
        "create_staff_account",
        phone="+998990304151",
        full_name="Bahodir Nurboyev",
        role="OWNER",
        password="b4mario12",
    )
    call_command(
        "create_staff_account",
        phone="+998990304151",
        full_name="Bahodir Nurboyev",
        role="OWNER",
        password="b4mario12",
    )
    assert User.objects.filter(phone="+998990304151").count() == 1
    user = User.objects.get(phone="+998990304151")
    assert user.role == "OWNER"
    assert user.check_password("b4mario12")
    assert user.employee_profile.employment_status == "ACTIVE"


def test_manager_gets_manager_membership():
    branch = Branch.objects.create(name="Mario Pizza", timezone="Asia/Tashkent")
    call_command(
        "create_staff_account",
        phone="+998505037878",
        full_name="Hojakbar",
        role="MANAGER",
        password="b4mario12",
        branch="Mario Pizza",
    )
    user = User.objects.get(phone="+998505037878")
    membership = BranchMembership.objects.get(user=user, branch=branch)
    assert membership.role == "MANAGER"
    assert membership.is_active is True


def test_rejects_short_password_and_unknown_branch():
    with pytest.raises(CommandError):
        call_command(
            "create_staff_account",
            phone="+998505037878",
            full_name="X",
            role="MANAGER",
            password="short",
        )
    with pytest.raises(CommandError):
        call_command(
            "create_staff_account",
            phone="+998505037878",
            full_name="X",
            role="MANAGER",
            password="b4mario12",
            branch="Mavjud emas",
        )
    assert not User.objects.filter(phone="+998505037878").exists()
