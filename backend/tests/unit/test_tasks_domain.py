"""Phase 6 Module 3 — Task domain/state machine tests."""

from datetime import timedelta

import pytest
from django.utils import timezone

from apps.accounts.models import BranchMembership, BranchRole, Role, User
from apps.audit.models import AuditLog
from apps.branches.models import Branch
from apps.notifications.models import Notification
from apps.tasks.models import AssignmentStatus, Task, TaskAssignment, TaskStatus
from apps.tasks.services.checklist import add_checklist_item, add_comment, complete_checklist_item
from apps.tasks.services.task_assignment import assign_employee, reassign
from apps.tasks.services.task_creation import create_task, update_task
from apps.tasks.services.task_workflow import (
    cancel_task,
    publish_task,
    reject_task,
    start_task,
    submit_task,
    verify_task,
)
from common.exceptions.domain import ConflictError, PermissionDeniedError, ValidationError

pytestmark = pytest.mark.django_db


@pytest.fixture
def branch() -> Branch:
    return Branch.objects.create(name="Task Branch", timezone="Asia/Tashkent")


@pytest.fixture
def other_branch() -> Branch:
    return Branch.objects.create(name="Other Task Branch", timezone="Asia/Tashkent")


@pytest.fixture
def manager(branch) -> User:
    user = User.objects.create_user(
        username="task_mgr", full_name="Task Manager", role=Role.MANAGER
    )
    BranchMembership.objects.create(
        user=user, branch=branch, role=BranchRole.MANAGER, is_active=True
    )
    return user


@pytest.fixture
def employee(branch) -> User:
    user = User.objects.create_user(
        username="task_emp", full_name="Task Employee", role=Role.EMPLOYEE
    )
    BranchMembership.objects.create(
        user=user, branch=branch, role=BranchRole.MEMBER, is_active=True
    )
    return user


@pytest.fixture
def second_employee(branch) -> User:
    user = User.objects.create_user(
        username="task_emp2", full_name="Second Employee", role=Role.EMPLOYEE
    )
    BranchMembership.objects.create(
        user=user, branch=branch, role=BranchRole.MEMBER, is_active=True
    )
    return user


@pytest.fixture
def outsider(other_branch) -> User:
    user = User.objects.create_user(username="task_out", full_name="Outsider", role=Role.EMPLOYEE)
    BranchMembership.objects.create(
        user=user, branch=other_branch, role=BranchRole.MEMBER, is_active=True
    )
    return user


@pytest.fixture
def verifier(branch) -> User:
    user = User.objects.create_user(
        username="task_ver", full_name="Task Verifier", role=Role.MANAGER
    )
    BranchMembership.objects.create(
        user=user, branch=branch, role=BranchRole.MANAGER, is_active=True
    )
    return user


@pytest.fixture
def admin_user() -> User:
    return User.objects.create_superuser(
        username="task_admin", full_name="Task Admin", password="x"
    )


@pytest.fixture
def task(branch, manager) -> Task:
    return create_task(
        actor=manager,
        branch=branch,
        title="Clean the kitchen",
        description="Deep clean",
        start_at=timezone.now(),
        due_at=timezone.now() + timedelta(days=1),
        priority="HIGH",
    )


def test_create_task_validation(branch, manager) -> None:
    with pytest.raises(ValidationError):
        create_task(
            actor=manager,
            branch=branch,
            title="",
            start_at=timezone.now(),
            due_at=timezone.now() + timedelta(hours=1),
        )
    moment = timezone.now()
    with pytest.raises(ValidationError):
        create_task(actor=manager, branch=branch, title="Bad", start_at=moment, due_at=moment)


def test_manager_other_branch_cannot_create(manager, other_branch) -> None:
    with pytest.raises(PermissionDeniedError):
        create_task(
            actor=manager,
            branch=other_branch,
            title="Nope",
            start_at=timezone.now(),
            due_at=timezone.now() + timedelta(hours=1),
        )


def test_assignment_duplicate_and_eligibility(task, manager, employee, outsider) -> None:
    assign_employee(actor=manager, task=task, employee=employee)
    with pytest.raises(ConflictError):
        assign_employee(actor=manager, task=task, employee=employee)
    with pytest.raises(ValidationError):
        assign_employee(actor=manager, task=task, employee=outsider)


def test_reassign_preserves_history(task, manager, employee, second_employee) -> None:
    assign_employee(actor=manager, task=task, employee=employee)
    reassign(actor=manager, task=task, from_employee=employee, to_employee=second_employee)
    old = TaskAssignment.objects.get(task=task, employee=employee)
    assert old.status == AssignmentStatus.CANCELLED
    assert (
        TaskAssignment.objects.get(task=task, employee=second_employee).status
        == AssignmentStatus.ASSIGNED
    )


def test_update_task_manager_only_and_immutable(task, manager, employee) -> None:
    assert update_task(actor=manager, task=task, priority="URGENT").priority == "URGENT"
    with pytest.raises(PermissionDeniedError):
        update_task(actor=employee, task=task, priority="LOW")
    task.status = TaskStatus.COMPLETED
    task.save(update_fields=["status"])
    with pytest.raises(ValidationError):
        update_task(actor=manager, task=task, title="Changed")


def test_required_checklist_enforced(task, manager, employee) -> None:
    assign_employee(actor=manager, task=task, employee=employee)
    item = add_checklist_item(actor=manager, task=task, title="Mop the floor", is_required=True)
    publish_task(actor=manager, task=task)
    start_task(actor=employee, task=task)
    with pytest.raises(ValidationError):
        submit_task(actor=employee, task=task)
    complete_checklist_item(actor=employee, task=task, item=item)
    submit_task(actor=employee, task=task)
    task.refresh_from_db()
    assert task.status == TaskStatus.SUBMITTED


def test_verify_reject_resubmit(task, manager, verifier, employee) -> None:
    assign_employee(actor=manager, task=task, employee=employee)
    publish_task(actor=manager, task=task)
    start_task(actor=employee, task=task)
    submit_task(actor=employee, task=task)
    rejected = reject_task(actor=manager, task=task, reason="Not clean enough")
    assert rejected.status == TaskStatus.REJECTED
    start_task(actor=employee, task=task)
    submit_task(actor=employee, task=task)
    completed = verify_task(actor=verifier, task=task)
    assert completed.status == TaskStatus.COMPLETED
    assert completed.verified_by_id == verifier.pk
    with pytest.raises(ConflictError):
        start_task(actor=employee, task=task)


def test_employee_cannot_verify_or_self_verify(task, manager, employee, admin_user) -> None:
    assign_employee(actor=manager, task=task, employee=employee)
    publish_task(actor=manager, task=task)
    start_task(actor=employee, task=task)
    submit_task(actor=employee, task=task)
    with pytest.raises(PermissionDeniedError):
        verify_task(actor=employee, task=task)
    creator_task = create_task(
        actor=manager,
        branch=task.branch,
        title="Creator task",
        start_at=timezone.now(),
        due_at=timezone.now() + timedelta(days=1),
    )
    assign_employee(actor=manager, task=creator_task, employee=employee)
    publish_task(actor=manager, task=creator_task)
    start_task(actor=employee, task=creator_task)
    submit_task(actor=employee, task=creator_task)
    with pytest.raises(ValidationError):
        verify_task(actor=manager, task=creator_task)


def test_employee_cannot_access_unassigned_task(task, manager, employee, second_employee) -> None:
    assign_employee(actor=manager, task=task, employee=second_employee)
    publish_task(actor=manager, task=task)
    with pytest.raises(PermissionDeniedError):
        start_task(actor=employee, task=task)


def test_cancel_task(task, manager, employee) -> None:
    assign_employee(actor=manager, task=task, employee=employee)
    cancelled = cancel_task(actor=manager, task=task)
    assert cancelled.status == TaskStatus.CANCELLED
    assert (
        TaskAssignment.objects.get(task=task, employee=employee).status
        == AssignmentStatus.CANCELLED
    )
    with pytest.raises(ConflictError):
        publish_task(actor=manager, task=task)


def test_comments_and_audit(task, manager, employee) -> None:
    assign_employee(actor=manager, task=task, employee=employee)
    comment = add_comment(actor=employee, task=task, message="Started work")
    assert comment.message == "Started work"
    assert AuditLog.objects.filter(entity_type="Task", entity_id=str(task.pk)).exists()
    with pytest.raises(ValidationError):
        add_comment(actor=employee, task=task, message="  ")


def test_notifications_created_on_assignment(task, manager, employee) -> None:
    assign_employee(actor=manager, task=task, employee=employee)
    notifications = Notification.objects.filter(recipient=employee, branch=task.branch)
    assert notifications.exists()


def test_publish_requires_assignee(task, manager) -> None:
    with pytest.raises(ValidationError):
        publish_task(actor=manager, task=task)
