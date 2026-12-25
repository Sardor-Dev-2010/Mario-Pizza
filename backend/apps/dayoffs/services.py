"""Day-off review domain service shared by the API and the Telegram bot."""

from django.db import transaction
from django.db.models import Q
from django.utils import timezone

from apps.audit.services import record_audit_event
from apps.dayoffs.models import DayOff, DayOffStatus
from apps.notifications.integrations import safe_create_notification
from apps.notifications.models import NotificationType
from common.exceptions.domain import ConflictError, PermissionDeniedError, ValidationError


def _is_reviewer(actor, branch_id) -> bool:
    from apps.accounts.selectors import get_manager_branch_ids, is_business_owner

    if is_business_owner(actor):
        return True
    if actor.role == "MANAGER":
        return branch_id in get_manager_branch_ids(actor)
    return False


@transaction.atomic
def review_day_off(*, day_off: DayOff, actor, decision: str) -> DayOff:
    """Approve or reject a pending day-off; shift conflicts block approval."""
    if decision not in ("APPROVED", "REJECTED"):
        raise ValidationError("Noto‘g‘ri qaror.")
    if not _is_reviewer(actor, day_off.branch_id):
        raise PermissionDeniedError("Only the branch manager or owner can review requests.")
    if actor.pk == day_off.employee_id:
        raise PermissionDeniedError("You cannot review your own request.")
    if day_off.status != DayOffStatus.PENDING:
        raise ConflictError("Only pending requests can be decided.")

    if decision == "APPROVED":
        from apps.scheduling.models import Shift, ShiftStatus

        shift_conflict = (
            Shift.objects.filter(employee_id=day_off.employee_id, status=ShiftStatus.SCHEDULED)
            .filter(Q(start__date__lte=day_off.end_date) & Q(end__date__gte=day_off.start_date))
            .exists()
        )
        if shift_conflict:
            raise ConflictError(
                "Dam olish davomida xodim smenada rejalashtirilgan. "
                "Avval jadvalni tuzating yoki smenani bekor qiling."
            )

    day_off.status = decision
    day_off.reviewed_by = actor
    day_off.reviewed_at = timezone.now()
    day_off.full_clean()
    day_off.save(update_fields=["status", "reviewed_by", "reviewed_at", "updated_at"])
    safe_create_notification(
        recipient=day_off.employee,
        branch=day_off.branch,
        type=NotificationType.DAY_OFF,
        title="Dam olish tasdiqlandi" if decision == "APPROVED" else "Dam olish rad etildi",
        body=f"{day_off.start_date} — {day_off.end_date}",
    )
    record_audit_event(
        actor=actor,
        action=f"dayoff.{decision.lower()}",
        entity_type="DayOff",
        entity_id=str(day_off.pk),
        payload={"employee_id": str(day_off.employee_id)},
        branch=day_off.branch,
    )
    return day_off


def notify_reviewers_of_day_off(day_off: DayOff) -> None:
    """Notify branch managers and owners with inline approve/reject buttons."""
    from apps.accounts.models import BranchMembership, BranchRole, Role, User
    from apps.notifications.models import NotificationPreference

    reviewers = {u.pk: u for u in User.objects.filter(role=Role.OWNER, is_active=True)}
    for membership in BranchMembership.objects.filter(
        branch=day_off.branch, is_active=True, role=BranchRole.MANAGER
    ).select_related("user"):
        reviewers.setdefault(membership.user.pk, membership.user)
    disabled = set(
        NotificationPreference.objects.filter(
            user__in=reviewers.values(), channel="PUSH", is_enabled=False
        ).values_list("user_id", flat=True)
    )
    pay_label = (
        "Ishxona hisobidan"
        if day_off.day_off_type == "PAID_LEAVE"
        else "O‘z oyligidan"
        if day_off.day_off_type == "UNPAID_LEAVE"
        else "Oddiy dam olish"
    )
    title = "Dam olish so‘rovi kutilmoqda"
    body = (
        f"{day_off.employee.full_name} · {day_off.start_date} — {day_off.end_date} · "
        f"{pay_label}. {day_off.reason[:120]}"
    ).strip()
    for reviewer in reviewers.values():
        if reviewer.pk in disabled:
            continue
        safe_create_notification(
            recipient=reviewer,
            branch=day_off.branch,
            type=NotificationType.DAY_OFF,
            title=title,
            body=body,
            action_type="DAY_OFF",
            action_object_id=str(day_off.pk),
        )
