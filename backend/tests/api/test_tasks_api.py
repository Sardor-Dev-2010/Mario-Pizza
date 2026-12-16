"""Phase 6 Module 3 — Task API / RBAC / IDOR tests."""

from datetime import timedelta

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import BranchMembership, BranchRole, Role, User
from apps.branches.models import Branch
from apps.tasks.models import Task
from apps.tasks.services.task_assignment import assign_employee
from apps.tasks.services.task_creation import create_task

pytestmark = pytest.mark.django_db


@pytest.fixture
def branch() -> Branch:
    return Branch.objects.create(name="Task API Branch", timezone="Asia/Tashkent")


@pytest.fixture
def other_branch() -> Branch:
    return Branch.objects.create(name="Other Task API Branch", timezone="Asia/Tashkent")


@pytest.fixture
def manager(branch) -> User:
    user = User.objects.create_user(username="tap_mgr", full_name="API Manager", role=Role.MANAGER)
    BranchMembership.objects.create(
        user=user, branch=branch, role=BranchRole.MANAGER, is_active=True
    )
    return user


@pytest.fixture
def verifier(branch) -> User:
    user = User.objects.create_user(username="tap_ver", full_name="API Verifier", role=Role.MANAGER)
    BranchMembership.objects.create(
        user=user, branch=branch, role=BranchRole.MANAGER, is_active=True
    )
    return user


@pytest.fixture
def employee(branch) -> User:
    user = User.objects.create_user(
        username="tap_emp", full_name="API Employee", role=Role.EMPLOYEE
    )
    BranchMembership.objects.create(
        user=user, branch=branch, role=BranchRole.MEMBER, is_active=True
    )
    return user


@pytest.fixture
def outsider(other_branch) -> User:
    user = User.objects.create_user(
        username="tap_out", full_name="API Outsider", role=Role.EMPLOYEE
    )
    BranchMembership.objects.create(
        user=user, branch=other_branch, role=BranchRole.MEMBER, is_active=True
    )
    return user


@pytest.fixture
def task(branch, manager) -> Task:
    return create_task(
        actor=manager,
        branch=branch,
        title="API task",
        start_at=timezone.now(),
        due_at=timezone.now() + timedelta(days=1),
    )


def api(user):
    client = APIClient()
    client.force_authenticate(user=user)
    return client


def test_create_task_with_assignee_and_checklist(branch, manager, employee) -> None:
    response = api(manager).post(
        "/api/v1/tasks/",
        {
            "branch_id": str(branch.pk),
            "title": "Yangi vazifa",
            "priority": "HIGH",
            "start_at": timezone.now().isoformat(),
            "due_at": (timezone.now() + timedelta(days=2)).isoformat(),
            "assignees": [str(employee.pk)],
            "checklist": ["Birinchi", "Ikkinchi"],
        },
        format="json",
    )
    assert response.status_code == 201, response.content
    assert len(response.data["assignments"]) == 1
    assert len(response.data["checklist"]) == 2


def test_employee_cannot_create_task(branch, employee) -> None:
    response = api(employee).post(
        "/api/v1/tasks/",
        {
            "branch_id": str(branch.pk),
            "title": "No",
            "start_at": timezone.now().isoformat(),
            "due_at": (timezone.now() + timedelta(days=1)).isoformat(),
        },
        format="json",
    )
    assert response.status_code == 403


def test_task_list_scope_and_filters(task, manager, employee, outsider) -> None:
    manager_view = api(manager).get("/api/v1/tasks/", {"search": "API", "status": "DRAFT"})
    assert manager_view.status_code == 200
    assert manager_view.data["count"] == 1
    assert api(outsider).get("/api/v1/tasks/").data["count"] == 0
    assert api(employee).get("/api/v1/tasks/").data["count"] == 0
    assign_employee(actor=manager, task=task, employee=employee)
    assert api(employee).get("/api/v1/tasks/").data["count"] == 1


def test_detail_idor(task, manager, employee, outsider) -> None:
    assert api(outsider).get(f"/api/v1/tasks/{task.pk}/").status_code == 404
    assert api(employee).get(f"/api/v1/tasks/{task.pk}/").status_code == 404
    assign_employee(actor=manager, task=task, employee=employee)
    assert api(employee).get(f"/api/v1/tasks/{task.pk}/").status_code == 200


def test_workflow_api(task, manager, verifier, employee) -> None:
    assign_employee(actor=manager, task=task, employee=employee)
    assert api(manager).post(f"/api/v1/tasks/{task.pk}/publish/").status_code == 200
    assert api(employee).post(f"/api/v1/tasks/{task.pk}/start/").status_code == 200
    assert api(employee).post(f"/api/v1/tasks/{task.pk}/submit/").status_code == 200
    assert api(employee).post(f"/api/v1/tasks/{task.pk}/verify/").status_code == 403
    assert (
        api(verifier)
        .post(f"/api/v1/tasks/{task.pk}/reject/", {"reason": "Again"}, format="json")
        .status_code
        == 200
    )
    assert api(manager).post(f"/api/v1/tasks/{task.pk}/cancel/").status_code == 200


def test_checklist_required_via_api(task, manager, employee) -> None:
    assign_employee(actor=manager, task=task, employee=employee)
    item = api(manager).post(
        f"/api/v1/tasks/{task.pk}/checklist/",
        {"title": "Required", "is_required": True},
        format="json",
    )
    assert item.status_code == 201
    api(manager).post(f"/api/v1/tasks/{task.pk}/publish/")
    api(employee).post(f"/api/v1/tasks/{task.pk}/start/")
    assert api(employee).post(f"/api/v1/tasks/{task.pk}/submit/").status_code == 400
    assert (
        api(employee)
        .post(f"/api/v1/tasks/{task.pk}/checklist/{item.data['id']}/complete/")
        .status_code
        == 200
    )
    assert api(employee).post(f"/api/v1/tasks/{task.pk}/submit/").status_code == 200


def test_comments_and_history(task, manager, employee) -> None:
    assign_employee(actor=manager, task=task, employee=employee)
    response = api(employee).post(
        f"/api/v1/tasks/{task.pk}/comments/", {"message": "Started"}, format="json"
    )
    assert response.status_code == 201
    assert api(manager).get(f"/api/v1/tasks/{task.pk}/comments/").data
    assert api(manager).get(f"/api/v1/tasks/{task.pk}/history/").status_code == 200


def test_dashboard_and_reports(task, manager, employee) -> None:
    dashboard = api(manager).get("/api/v1/tasks/dashboard/")
    assert dashboard.status_code == 200
    assert dashboard.data["total"] == 1
    assert api(manager).get("/api/v1/tasks/reports/summary/").status_code == 200
    assert api(employee).get("/api/v1/tasks/reports/branches/").status_code == 403


def test_my_tasks(task, manager, employee, other_branch) -> None:
    assert api(employee).get("/api/v1/me/tasks/").data["count"] == 0
    assign_employee(actor=manager, task=task, employee=employee)
    response = api(employee).get("/api/v1/me/tasks/")
    assert response.data["count"] == 1
    assert api(employee).get(f"/api/v1/me/tasks/{task.pk}/").status_code == 200
    # The employee page sends the same filters as the manager list.
    branch_filter = {"branch_id": str(task.branch_id)}
    assert api(employee).get("/api/v1/me/tasks/", branch_filter).data["count"] == 1
    other_filter = {"branch_id": str(other_branch.pk)}
    assert api(employee).get("/api/v1/me/tasks/", other_filter).data["count"] == 0
    assert api(employee).get("/api/v1/me/tasks/", {"priority": task.priority}).data["count"] == 1
    assert api(employee).get("/api/v1/me/tasks/", {"priority": "URGENT"}).data["count"] == 0
    # The employee page renders the same search box as the manager list.
    assert api(employee).get("/api/v1/me/tasks/", {"search": task.title}).data["count"] == 1
    assert (
        api(employee).get("/api/v1/me/tasks/", {"search": "topilmaydigan-matn"}).data["count"] == 0
    )


def test_unauthenticated(task) -> None:
    assert APIClient().get("/api/v1/tasks/").status_code == 401
