"""Checklist and comment services with per-assignment progress."""

from django.db import transaction

from apps.accounts.models import User
from apps.audit.services import record_audit_event
from apps.tasks.models import (
    AssignmentStatus,
    Task,
    TaskChecklistItem,
    TaskChecklistProgress,
    TaskComment,
)
from apps.tasks.selectors import assert_task_manage, assert_task_view
from common.exceptions.domain import ConflictError, PermissionDeniedError, ValidationError


@transaction.atomic
def add_checklist_item(
    *,
    actor: User,
    task: Task,
    title: str,
    description: str = "",
    position: int = 0,
    is_required: bool = True,
) -> TaskChecklistItem:
    assert_task_manage(actor, task)
    if task.status in ("COMPLETED", "CANCELLED"):
        raise ConflictError("Checklist cannot be changed after completion or cancellation.")
    if not title or not title.strip():
        raise ValidationError("Checklist title is required.")
    item = TaskChecklistItem.objects.create(
        task=task,
        title=title.strip(),
        description=description,
        position=position,
        is_required=is_required,
        created_by=actor,
    )
    record_audit_event(
        actor=actor,
        action="task.checklist.added",
        entity_type="TaskChecklistItem",
        entity_id=str(item.pk),
        payload={"title": item.title, "required": is_required},
        branch=task.branch,
    )
    return item


@transaction.atomic
def complete_checklist_item(
    *, actor: User, task: Task, item: TaskChecklistItem
) -> TaskChecklistProgress:
    assignment = task.assignments.filter(
        employee=actor,
        status__in=(
            AssignmentStatus.ASSIGNED,
            AssignmentStatus.ACCEPTED,
            AssignmentStatus.REJECTED,
        ),
    ).first()
    if assignment is None:
        raise PermissionDeniedError("Only an assigned employee can complete checklist items.")
    if item.task_id != task.pk:
        raise ValidationError("Checklist item does not belong to this task.")
    progress, created = TaskChecklistProgress.objects.get_or_create(
        item=item, assignment=assignment
    )
    if created:
        record_audit_event(
            actor=actor,
            action="task.checklist.completed",
            entity_type="TaskChecklistItem",
            entity_id=str(item.pk),
            payload={"assignment_id": str(assignment.pk)},
            branch=task.branch,
        )
    return progress


@transaction.atomic
def add_comment(*, actor: User, task: Task, message: str) -> TaskComment:
    assert_task_view(actor, task)
    if not message or not message.strip():
        raise ValidationError("Comment cannot be empty.")
    if len(message) > 5000:
        raise ValidationError("Comment is too long.")
    comment = TaskComment.objects.create(task=task, author=actor, message=message.strip())
    record_audit_event(
        actor=actor,
        action="task.commented",
        entity_type="Task",
        entity_id=str(task.pk),
        payload={"comment_id": str(comment.pk)},
        branch=task.branch,
    )
    return comment
