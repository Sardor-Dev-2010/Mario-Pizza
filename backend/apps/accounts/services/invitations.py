"""Secure one-time employee invitations and Telegram identity linking."""

import hashlib
import secrets
from datetime import timedelta

from django.db import transaction
from django.utils import timezone

from apps.accounts.models import (
    EmployeeInvitation,
    InvitationStatus,
    Role,
    User,
)
from apps.audit.services import record_audit_event
from apps.branches.models import Branch
from apps.branches.selectors import get_active_branch_ids
from common.exceptions.domain import PermissionDeniedError, ValidationError

INVITATION_TTL = timedelta(hours=72)


def hash_token(raw: str) -> str:
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


@transaction.atomic
def issue_invitation(*, actor: User, employee: User, branch_id) -> tuple[EmployeeInvitation, str]:
    """Create or replace an invitation. Returns (record, raw_token) — raw only once."""
    from apps.branches.models import Branch
    from apps.branches.selectors import get_manager_branch_ids

    if not actor.is_authenticated or not actor.is_active:
        raise PermissionDeniedError("Inactive actor.")
    if not (actor.role == Role.OWNER or actor.role == Role.MANAGER):
        raise PermissionDeniedError("Only OWNER or MANAGER can invite employees.")
    if employee.role != Role.EMPLOYEE:
        raise ValidationError("Invitations are only for EMPLOYEE accounts.")
    if employee.telegram_id:
        raise ValidationError("Employee already has a linked Telegram account.")
    branch = Branch.objects.filter(pk=branch_id, is_active=True).first()
    if branch is None:
        raise ValidationError("Invalid or inactive branch.")
    if actor.role == Role.MANAGER and branch.pk not in get_manager_branch_ids(actor):
        raise PermissionDeniedError("Branch is outside manager scope.")

    raw = secrets.token_urlsafe(32)
    record, _ = EmployeeInvitation.objects.update_or_create(
        employee=employee,
        defaults={
            "token_hash": hash_token(raw),
            "branch": branch,
            "created_by": actor,
            "expires_at": timezone.now() + INVITATION_TTL,
            "used_at": None,
            "revoked_at": None,
        },
    )
    record_audit_event(
        actor=actor,
        action="employee.invitation.issued",
        entity_type="User",
        entity_id=str(employee.pk),
        payload={"branch_id": str(branch.pk), "expires_at": record.expires_at.isoformat()},
        branch=branch,
    )
    return record, raw


@transaction.atomic
def issue_self_link_token(*, user: User) -> tuple[EmployeeInvitation, str]:
    """Issue a one-time token so a signed-in user can link their own Telegram ID."""
    if not user.is_active:
        raise PermissionDeniedError("Inactive account cannot link Telegram.")
    if user.telegram_id:
        raise ValidationError("Hisob allaqachon Telegram'ga ulangan.")
    branch = Branch.objects.filter(id__in=get_active_branch_ids(user)).order_by("name").first()
    if branch is None:
        raise ValidationError("Faol filial topilmadi.")

    raw = secrets.token_urlsafe(24)
    record, _ = EmployeeInvitation.objects.update_or_create(
        employee=user,
        defaults={
            "token_hash": hash_token(raw),
            "branch": branch,
            "created_by": user,
            "expires_at": timezone.now() + INVITATION_TTL,
            "used_at": None,
            "revoked_at": None,
        },
    )
    record_audit_event(
        actor=user,
        action="employee.telegram.self_link_issued",
        entity_type="User",
        entity_id=str(user.pk),
        payload={"expires_at": record.expires_at.isoformat()},
        branch=branch,
    )
    return record, raw


def validate_invitation(raw: str) -> EmployeeInvitation:
    if not raw or len(raw) > 256:
        raise ValidationError("Invalid invitation token.")
    record = (
        EmployeeInvitation.objects.select_related("employee", "branch")
        .filter(token_hash=hash_token(raw))
        .first()
    )
    if record is None:
        raise ValidationError("Invalid invitation token.")
    if record.status != InvitationStatus.INVITED:
        raise ValidationError("Invitation cannot be used.")
    return record


@transaction.atomic
def link_telegram_identity(
    *, raw_token: str, telegram_id: int, telegram_username: str = ""
) -> User:
    """Consume invitation and link Telegram ID to the *existing* employee account."""
    if not isinstance(telegram_id, int) or telegram_id <= 0:
        raise ValidationError("Invalid Telegram identity.")
    record = (
        EmployeeInvitation.objects.select_for_update()
        .select_related("employee")
        .filter(token_hash=hash_token(raw_token))
        .first()
    )
    if record is None:
        raise ValidationError("Invalid invitation token.")
    if record.status != InvitationStatus.INVITED:
        raise ValidationError("Invitation already used, expired or revoked.")

    # Never silently reassign an identity to another employee.
    owner = User.objects.filter(telegram_id=telegram_id).exclude(pk=record.employee_id).first()
    if owner is not None:
        raise PermissionDeniedError("Telegram identity is linked to another account.")

    employee = record.employee
    if employee.telegram_id and employee.telegram_id != telegram_id:
        raise PermissionDeniedError("Employee already has a linked Telegram account.")

    employee.telegram_id = telegram_id
    if telegram_username:
        employee.telegram_username = telegram_username
    employee.save(update_fields=["telegram_id", "telegram_username"])

    record.used_at = timezone.now()
    record.save(update_fields=["used_at", "updated_at"])

    record_audit_event(
        actor=employee,
        action="employee.telegram.linked",
        entity_type="User",
        entity_id=str(employee.pk),
        payload={"telegram_id": telegram_id},
        branch=record.branch,
    )
    return employee


@transaction.atomic
def revoke_invitation(*, actor: User, employee: User) -> None:
    if not (actor.role == Role.OWNER or actor.role == Role.MANAGER):
        raise PermissionDeniedError("Only OWNER or MANAGER can revoke invitations.")
    record = EmployeeInvitation.objects.filter(employee=employee).first()
    if record is None or record.revoked_at:
        return
    record.revoked_at = timezone.now()
    record.save(update_fields=["revoked_at", "updated_at"])
    record_audit_event(
        actor=actor,
        action="employee.invitation.revoked",
        entity_type="User",
        entity_id=str(employee.pk),
        payload={},
        branch=record.branch,
    )
