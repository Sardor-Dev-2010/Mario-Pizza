import pytest
from rest_framework.test import APIClient

from apps.accounts.models import Role, User

pytestmark = pytest.mark.django_db


@pytest.fixture
def api_client() -> APIClient:
    return APIClient()


@pytest.fixture
def employee() -> User:
    return User.objects.create_user(
        username="face_emp_api", full_name="Face Employee", role=Role.EMPLOYEE
    )


@pytest.fixture
def other_employee() -> User:
    return User.objects.create_user(
        username="face_other_api", full_name="Other Employee", role=Role.EMPLOYEE
    )


def test_employee_cannot_enroll_or_view_other_face(api_client, employee, other_employee):
    api_client.force_authenticate(employee)
    response = api_client.get(f"/api/v1/face/enrollment/{other_employee.pk}/")
    assert response.status_code == 403
