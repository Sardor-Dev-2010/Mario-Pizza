"""Phase 20: secure employee invitation + Telegram linking tests."""

from datetime import timedelta

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import (
    BranchMembership,
    BranchRole,
    EmployeeInvitation,
    InvitationStatus,
    Role,
    User,
)
from apps.accounts.services.invitations import (
    issue_invitation,
    link_telegram_identity,
    revoke_invitation,
)
from apps.branches.models import Branch
from common.exceptions.domain import PermissionDeniedError, ValidationError

pytestmark = pytest.mark.django_db


@pytest.fixture
def branch():
    return Branch.objects.create(name="Inv-Branch", timezone="Asia/Tashkent")


@pytest.fixture
def other_branch():
    return Branch.objects.create(name="Other-Branch", timezone="Asia/Tashkent")


@pytest.fixture
def manager(branch):
    u = User.objects.create_user(username="inv_mgr", full_name="Mgr", role=Role.MANAGER)
    BranchMembership.objects.create(user=u, branch=branch, role=BranchRole.MANAGER, is_active=True)
    return u


@pytest.fixture
def employee(branch):
    u = User.objects.create_user(username="inv_emp", full_name="Emp", role=Role.EMPLOYEE)
    BranchMembership.objects.create(user=u, branch=branch, role=BranchRole.MEMBER, is_active=True)
    return u


def api(user):
    c = APIClient()
    c.force_authenticate(user=user)
    return c


def test_manager_issues_invitation_and_token_is_hashed(manager, employee, branch):
    record, raw = issue_invitation(actor=manager, employee=employee, branch_id=branch.pk)
    assert len(raw) >= 32
    assert record.token_hash != raw
    assert EmployeeInvitation.objects.filter(token_hash=record.token_hash).exists()
    assert record.status == InvitationStatus.INVITED


def test_manager_cannot_invite_outside_assigned_branch(manager, employee, other_branch):
    with pytest.raises(PermissionDeniedError):
        issue_invitation(actor=manager, employee=employee, branch_id=other_branch.pk)


def test_invitation_only_for_employee(manager, branch):
    owner = User.objects.create_user(username="inv_o", full_name="O", role=Role.OWNER)
    with pytest.raises(ValidationError):
        issue_invitation(actor=manager, employee=owner, branch_id=branch.pk)


def test_expired_invitation_rejected(manager, employee, branch):
    record, raw = issue_invitation(actor=manager, employee=employee, branch_id=branch.pk)
    record.expires_at = timezone.now() - timedelta(seconds=1)
    record.save(update_fields=["expires_at"])
    with pytest.raises(ValidationError):
        link_telegram_identity(raw_token=raw, telegram_id=111)


def test_revoked_invitation_rejected(manager, employee, branch):
    _, raw = issue_invitation(actor=manager, employee=employee, branch_id=branch.pk)
    revoke_invitation(actor=manager, employee=employee)
    with pytest.raises(ValidationError):
        link_telegram_identity(raw_token=raw, telegram_id=112)


def test_reused_invitation_rejected(manager, employee, branch):
    _, raw = issue_invitation(actor=manager, employee=employee, branch_id=branch.pk)
    linked = link_telegram_identity(raw_token=raw, telegram_id=113)
    assert linked.pk == employee.pk
    with pytest.raises(ValidationError):
        link_telegram_identity(raw_token=raw, telegram_id=114)


def test_no_duplicate_account_and_no_identity_reassignment(manager, employee, branch):
    before = User.objects.count()
    _, raw = issue_invitation(actor=manager, employee=employee, branch_id=branch.pk)
    linked = link_telegram_identity(raw_token=raw, telegram_id=115)
    assert User.objects.count() == before
    assert linked.pk == employee.pk
    other = User.objects.create_user(username="inv_emp2", full_name="Emp2", role=Role.EMPLOYEE)
    _, raw2 = issue_invitation(actor=manager, employee=other, branch_id=branch.pk)
    with pytest.raises(PermissionDeniedError):
        link_telegram_identity(raw_token=raw2, telegram_id=115)


def test_existing_telegram_link_not_overwritten(manager, employee, branch):
    employee.telegram_id = 117
    employee.save(update_fields=["telegram_id"])
    with pytest.raises(ValidationError):
        issue_invitation(actor=manager, employee=employee, branch_id=branch.pk)


def test_invitation_api_scoped(manager, employee, other_branch):
    # Manager cannot see employee outside assigned branch -> 404 from selector.
    outsider = User.objects.create_user(username="out_e", full_name="Out", role=Role.EMPLOYEE)
    BranchMembership.objects.create(
        user=outsider, branch=other_branch, role=BranchRole.MEMBER, is_active=True
    )
    response = api(manager).post(f"/api/v1/employees/{outsider.pk}/invitation/", {}, format="json")
    assert response.status_code == 404


def test_self_link_token_endpoint_returns_deep_link(employee, settings):
    settings.TELEGRAM_BOT_USERNAME = "MarioPizzaWorktimeBot"
    response = api(employee).post("/api/v1/auth/telegram/link-token/", {}, format="json")

    assert response.status_code == 200
    assert response.data["token"]
    assert response.data["link_url"].startswith("https://t.me/MarioPizzaWorktimeBot?start=")
    assert response.data["expires_at"]


def test_self_link_token_rejected_for_already_linked_user(employee):
    employee.telegram_id = 555001
    employee.save(update_fields=["telegram_id"])

    response = api(employee).post("/api/v1/auth/telegram/link-token/", {}, format="json")

    assert response.status_code == 400
    assert "ulangan" in response.data["detail"]


def test_self_link_token_requires_authentication():
    response = APIClient().post("/api/v1/auth/telegram/link-token/", {}, format="json")
    assert response.status_code == 401
