"""Backend-enforced task state machine.

Transitions:
DRAFT → OPEN → IN_PROGRESS → SUBMITTED → COMPLETED
SUBMITTED → REJECTED → IN_PROGRESS
DRAFT/OPEN/IN_PROGRESS/REJECTED → CANCELLED

Employees act only on their own assignments. Managers verify/reject/cancel in authorized branches.
"""

from django.db import transaction
from django.utils import timezone

from apps.accounts.models import User
from apps.audit.services import record_audit_event
from apps.notifications.models import NotificationType
from apps.tasks.models import AssignmentStatus, Task, TaskAssignment, TaskStatus
from apps.tasks.selectors import assert_task_manage
from apps.tasks.services.notifications import notify_task_event
from common.exceptions.domain import ConflictError, PermissionDeniedError, ValidationError

ALLOWED = {
    TaskStatus.DRAFT: {TaskStatus.OPEN, TaskStatus.CANCELLED},
    TaskStatus.OPEN: {TaskStatus.IN_PROGRESS, TaskStatus.CANCELLED},
    TaskStatus.IN_PROGRESS: {TaskStatus.SUBMITTED, TaskStatus.CANCELLED},
    TaskStatus.SUBMITTED: {TaskStatus.COMPLETED, TaskStatus.REJECTED, TaskStatus.CANCELLED},
    TaskStatus.REJECTED: {TaskStatus.IN_PROGRESS, TaskStatus.CANCELLED},
    TaskStatus.COMPLETED: set(),
    TaskStatus.CANCELLED: set(),
}


def _assignment_for(task: Task, user: User) -> TaskAssignment:
    assignment = task.assignments.select_for_update().filter(employee=user).first()
    if assignment is None:
        raise PermissionDeniedError("You are not assigned to this task.")
    return assignment


def _transition(
    task: Task, target: str, actor: User, action: str, payload: dict | None = None
) -> None:
    if target not in ALLOWED.get(task.status, set()):
        raise ConflictError(f"Cannot transition task from {task.status} to {target}.")
    previous = task.status
    task.status = target
    if target == TaskStatus.COMPLETED:
        task.completed_at = timezone.now()
        task.verified_by = actor
        task.verified_at = timezone.now()
    task.save(update_fields=["status", "completed_at", "verified_by", "verified_at", "updated_at"])
    record_audit_event(
        actor=actor,
        action=action,
        entity_type="Task",
        entity_id=str(task.pk),
        payload={"from": previous, "to": target, **(payload or {})},
        branch=task.branch,
    )


@transaction.atomic
def publish_task(*, actor: User, task: Task) -> Task:
    assert_task_manage(actor, task)
    locked = Task.objects.select_for_update().get(pk=task.pk)
    if not locked.assignments.exists():
        raise ValidationError("Assign at least one employee before publishing.")
    _transition(locked, TaskStatus.OPEN, actor, "task.published")
    for assignment in locked.assignments.select_related("employee"):
        notify_task_event(
            recipient=assignment.employee,
            branch=locked.branch,
            notification_type=NotificationType.TASK_ASSIGNED,
            title="Yangi vazifa",
            body=locked.title,
        )
    return locked


@transaction.atomic
def start_task(*, actor: User, task: Task) -> Task:
    locked = Task.objects.select_for_update().get(pk=task.pk)
    assignment = _assignment_for(locked, actor)
    if locked.status not in (TaskStatus.OPEN, TaskStatus.REJECTED):
        raise ConflictError("Task cannot be started in this state.")
    assignment.status = AssignmentStatus.ACCEPTED
    assignment.accepted_at = timezone.now()
    assignment.save(update_fields=["status", "accepted_at", "updated_at"])
    _transition(locked, TaskStatus.IN_PROGRESS, actor, "task.started")
    return locked


def _required_complete(task: Task, assignment: TaskAssignment) -> bool:
    required_ids = set(task.checklist.filter(is_required=True).values_list("id", flat=True))
    done_ids = set(assignment.checklist_progress.values_list("item_id", flat=True))
    return required_ids.issubset(done_ids)


@transaction.atomic
def submit_task(*, actor: User, task: Task) -> Task:
    locked = Task.objects.select_for_update().get(pk=task.pk)
    assignment = _assignment_for(locked, actor)
    if locked.status not in (TaskStatus.IN_PROGRESS, TaskStatus.REJECTED):
        raise ConflictError("Only an in-progress or rejected task can be submitted.")
    if not _required_complete(locked, assignment):
        raise ValidationError("Complete all required checklist items before submitting.")
    assignment.status = AssignmentStatus.SUBMITTED
    assignment.submitted_at = timezone.now()
    assignment.save(update_fields=["status", "submitted_at", "updated_at"])
    _transition(locked, TaskStatus.SUBMITTED, actor, "task.submitted")
    for manager in locked.branch.memberships.filter(
        is_active=True, role__in=("MANAGER",)
    ).select_related("user"):
        notify_task_event(
            recipient=manager.user,
            branch=locked.branch,
            notification_type=NotificationType.TASK_SUBMITTED,
            title="Vazifa tekshirishga yuborildi",
            body=locked.title,
        )
    return locked


@transaction.atomic
def verify_task(*, actor: User, task: Task) -> Task:
    assert_task_manage(actor, task, require_manager=True)
    locked = Task.objects.select_for_update().get(pk=task.pk)
    if locked.status != TaskStatus.SUBMITTED:
        raise ConflictError("Only submitted tasks can be verified.")
    if locked.created_by_id == actor.pk:
        raise ValidationError("You cannot verify a task you created.")
    assignment = (
        locked.assignments.filter(status=AssignmentStatus.SUBMITTED).select_for_update().first()
    )
    if assignment is None:
        raise ConflictError("No submitted assignment to verify.")
    assignment.status = AssignmentStatus.COMPLETED
    assignment.completed_at = timezone.now()
    assignment.save(update_fields=["status", "completed_at", "updated_at"])
    all_done = not locked.assignments.exclude(status=AssignmentStatus.COMPLETED).exists()
    if all_done:
        _transition(locked, TaskStatus.COMPLETED, actor, "task.completed")
    else:
        locked.status = TaskStatus.IN_PROGRESS
        locked.save(update_fields=["status", "updated_at"])
    notify_task_event(
        recipient=assignment.employee,
        branch=locked.branch,
        notification_type=NotificationType.TASK_COMPLETED,
        title="Vazifa tasdiqlandi",
        body=locked.title,
    )
    return locked


@transaction.atomic
def reject_task(*, actor: User, task: Task, reason: str) -> Task:
    assert_task_manage(actor, task, require_manager=True)
    if not reason or not reason.strip():
        raise ValidationError("Rejection reason is required.")
    locked = Task.objects.select_for_update().get(pk=task.pk)
    if locked.status != TaskStatus.SUBMITTED:
        raise ConflictError("Only submitted tasks can be rejected.")
    assignment = (
        locked.assignments.filter(status=AssignmentStatus.SUBMITTED).select_for_update().first()
    )
    if assignment is None:
        raise ConflictError("No submitted assignment to reject.")
    assignment.status = AssignmentStatus.REJECTED
    assignment.save(update_fields=["status", "updated_at"])
    locked.rejection_reason = reason.strip()
    locked.save(update_fields=["rejection_reason", "updated_at"])
    _transition(locked, TaskStatus.REJECTED, actor, "task.rejected", {"reason": reason[:500]})
    notify_task_event(
        recipient=assignment.employee,
        branch=locked.branch,
        notification_type=NotificationType.TASK_REJECTED,
        title="Vazifa rad etildi",
        body=f"{locked.title}: {reason[:200]}",
    )
    return locked


@transaction.atomic
def cancel_task(*, actor: User, task: Task) -> Task:
    assert_task_manage(actor, task)
    locked = Task.objects.select_for_update().get(pk=task.pk)
    if locked.status in (TaskStatus.COMPLETED, TaskStatus.CANCELLED):
        raise ConflictError("This task cannot be cancelled.")
    _transition(locked, TaskStatus.CANCELLED, actor, "task.cancelled")
    for assignment in locked.assignments.select_related("employee"):
        assignment.status = AssignmentStatus.CANCELLED
        assignment.save(update_fields=["status", "updated_at"])
        notify_task_event(
            recipient=assignment.employee,
            branch=locked.branch,
            notification_type=NotificationType.TASK_CANCELLED,
            title="Vazifa bekor qilindi",
            body=locked.title,
        )
    return locked
