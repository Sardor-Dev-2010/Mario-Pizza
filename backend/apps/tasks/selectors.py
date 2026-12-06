"""Read selectors and branch-scoped authorization for tasks."""

from django.db.models import QuerySet

from apps.accounts.models import Role, User
from apps.branches.selectors import get_manager_branch_ids
from apps.tasks.models import (
    Task,
    TaskAssignment,
    TaskChecklistItem,
    TaskComment,
)
from common.exceptions.domain import PermissionDeniedError
from common.permissions.roles import is_business_owner


def assert_task_view(user: User, task: Task) -> None:
    """View permission: admin, manager of branch, or assignee."""
    if is_business_owner(user):
        return
    if TaskAssignment.objects.filter(task=task, employee=user).exists():
        return
    if user.role == Role.MANAGER and task.branch_id in get_manager_branch_ids(user):
        return
    raise PermissionDeniedError("You cannot view this task.")


def assert_task_manage(user: User, task: Task, *, require_manager: bool = False) -> None:
    """Manage permission: manager of the task branch or admin."""
    if is_business_owner(user):
        return
    if user.role == Role.MANAGER and task.branch_id in get_manager_branch_ids(user):
        return
    raise PermissionDeniedError("You cannot manage this task.")


def assert_branch_manage(user: User, branch) -> None:
    if is_business_owner(user):
        return
    if user.role == Role.MANAGER and branch.pk in get_manager_branch_ids(user):
        return
    raise PermissionDeniedError("You cannot manage tasks in this branch.")


def visible_tasks(user: User) -> QuerySet[Task]:
    qs = Task.objects.select_related("branch", "created_by", "verified_by")
    if is_business_owner(user):
        return qs
    if user.role == Role.MANAGER:
        return qs.filter(branch_id__in=get_manager_branch_ids(user))
    return qs.filter(assignments__employee=user).distinct()


def my_assignments(user: User) -> QuerySet[TaskAssignment]:
    return TaskAssignment.objects.filter(employee=user).select_related("task", "task__branch")


def task_assignments(task: Task) -> QuerySet[TaskAssignment]:
    return task.assignments.select_related("employee", "assigned_by").order_by("-assigned_at")


def task_checklist(task: Task) -> QuerySet[TaskChecklistItem]:
    return task.checklist.select_related("created_by").order_by("position", "created_at")


def task_comments(task: Task) -> QuerySet[TaskComment]:
    return task.comments.select_related("author").order_by("created_at")


def task_for_user(user: User, task_id) -> Task | None:
    task = visible_tasks(user).filter(pk=task_id).first()
    if task is not None:
        assert_task_view(user, task)
    return task
