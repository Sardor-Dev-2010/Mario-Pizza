"""Assignment services: multiple assignees with unique constraint and audit."""

from django.db import IntegrityError, transaction

from apps.accounts.models import BranchMembership, User
from apps.audit.services import record_audit_event
from apps.notifications.models import NotificationType
from apps.tasks.models import AssignmentStatus, Task, TaskAssignment, TaskStatus
from apps.tasks.selectors import assert_task_manage
from apps.tasks.services.notifications import notify_task_event
from common.exceptions.domain import ConflictError, ValidationError


def _eligible(employee: User, task: Task) -> bool:
    if not employee.is_active:
        return False
    return BranchMembership.objects.filter(
        user=employee, branch=task.branch, is_active=True
    ).exists()


@transaction.atomic
def assign_employee(*, actor: User, task: Task, employee: User) -> TaskAssignment:
    assert_task_manage(actor, task)
    if task.status in (TaskStatus.COMPLETED, TaskStatus.CANCELLED):
        raise ConflictError("Completed or cancelled tasks cannot be reassigned.")
    if not _eligible(employee, task):
        raise ValidationError("Employee is not an active member of this branch.")
    try:
        assignment = TaskAssignment.objects.create(
            task=task, employee=employee, assigned_by=actor, status=AssignmentStatus.ASSIGNED
        )
    except IntegrityError as exc:
        raise ConflictError("Employee is already assigned to this task.") from exc
    record_audit_event(
        actor=actor,
        action="task.assigned",
        entity_type="TaskAssignment",
        entity_id=str(assignment.pk),
        payload={"task_id": str(task.pk), "employee_id": str(employee.pk)},
        branch=task.branch,
    )
    notify_task_event(
        recipient=employee,
        branch=task.branch,
        notification_type=NotificationType.TASK_ASSIGNED,
        title="Sizga vazifa tayinlandi",
        body=task.title,
    )
    return assignment


@transaction.atomic
def reassign(*, actor: User, task: Task, from_employee: User, to_employee: User) -> TaskAssignment:
    assert_task_manage(actor, task)
    old = (
        TaskAssignment.objects.select_for_update().filter(task=task, employee=from_employee).first()
    )
    if old is None:
        raise ValidationError("Source employee is not assigned to this task.")
    if not _eligible(to_employee, task):
        raise ValidationError("New assignee is not an active member of this branch.")
    if TaskAssignment.objects.filter(task=task, employee=to_employee).exists():
        raise ConflictError("Employee is already assigned to this task.")
    old.status = AssignmentStatus.CANCELLED
    old.save(update_fields=["status", "updated_at"])
    new = TaskAssignment.objects.create(
        task=task, employee=to_employee, assigned_by=actor, status=AssignmentStatus.ASSIGNED
    )
    record_audit_event(
        actor=actor,
        action="task.reassigned",
        entity_type="TaskAssignment",
        entity_id=str(new.pk),
        payload={"from": str(from_employee.pk), "to": str(to_employee.pk)},
        branch=task.branch,
    )
    notify_task_event(
        recipient=to_employee,
        branch=task.branch,
        notification_type=NotificationType.TASK_ASSIGNED,
        title="Sizga vazifa tayinlandi",
        body=task.title,
    )
    return new
