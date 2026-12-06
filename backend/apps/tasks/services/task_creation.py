"""Task creation and manager-editing services."""

from django.db import transaction

from apps.accounts.models import User
from apps.audit.services import record_audit_event
from apps.branches.models import Branch
from apps.notifications.models import NotificationType
from apps.tasks.models import Task, TaskPriority
from apps.tasks.selectors import assert_branch_manage, assert_task_manage
from apps.tasks.services.notifications import notify_task_event
from common.exceptions.domain import ValidationError


@transaction.atomic
def create_task(
    *,
    actor: User,
    branch: Branch,
    title: str,
    description: str = "",
    category: str = "DAILY_OPERATIONS",
    priority: str = TaskPriority.NORMAL,
    start_at,
    due_at,
) -> Task:
    assert_branch_manage(actor, branch)
    if not title or not title.strip():
        raise ValidationError("Task title is required.")
    if due_at <= start_at:
        raise ValidationError("Deadline must be after the start time.")
    if priority not in TaskPriority.values:
        raise ValidationError("Invalid task priority.")

    task = Task.objects.create(
        title=title.strip(),
        description=description,
        branch=branch,
        created_by=actor,
        category=category,
        priority=priority,
        start_at=start_at,
        due_at=due_at,
    )
    record_audit_event(
        actor=actor,
        action="task.created",
        entity_type="Task",
        entity_id=str(task.pk),
        payload={"title": task.title, "priority": priority, "branch_id": str(branch.pk)},
        branch=branch,
    )
    return task


@transaction.atomic
def update_task(
    *,
    actor: User,
    task: Task,
    title: str | None = None,
    description: str | None = None,
    priority: str | None = None,
    category: str | None = None,
    start_at=None,
    due_at=None,
) -> Task:
    assert_task_manage(actor, task)
    if task.status in ("COMPLETED", "CANCELLED"):
        raise ValidationError("Completed or cancelled tasks cannot be edited.")
    changed = []
    if title is not None:
        if not title.strip():
            raise ValidationError("Task title is required.")
        task.title = title.strip()
        changed.append("title")
    if description is not None:
        task.description = description
        changed.append("description")
    if priority is not None:
        if priority not in TaskPriority.values:
            raise ValidationError("Invalid task priority.")
        task.priority = priority
        changed.append("priority")
    if category is not None:
        task.category = category
        changed.append("category")
    if start_at is not None:
        task.start_at = start_at
        changed.append("start_at")
    if due_at is not None:
        task.due_at = due_at
        changed.append("due_at")
    if start_at is not None or due_at is not None:
        if task.due_at <= task.start_at:
            raise ValidationError("Deadline must be after the start time.")
    if changed:
        task.full_clean()
        task.save()
        record_audit_event(
            actor=actor,
            action="task.updated",
            entity_type="Task",
            entity_id=str(task.pk),
            payload={"fields": changed},
            branch=task.branch,
        )
        if "due_at" in changed or "priority" in changed:
            for assignment in task.assignments.select_related("employee"):
                notify_task_event(
                    recipient=assignment.employee,
                    branch=task.branch,
                    notification_type=NotificationType.TASK_ASSIGNED,
                    title="Vazifa yangilandi",
                    body=f"{task.title} — {task.due_at:%Y-%m-%d %H:%M}",
                )
    return task
