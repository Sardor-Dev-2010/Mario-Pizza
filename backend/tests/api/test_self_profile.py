"""Self-service profile update: the caller may change only their own name/email."""

import pytest
from rest_framework import status
from rest_framework.test import APIClient

from apps.accounts.models import User
from tests.api.test_auth_jwt_flow import _obtain_tokens

pytestmark = pytest.mark.django_db


@pytest.fixture
def client() -> APIClient:
    return APIClient()


def _auth(client: APIClient, settings, telegram_id: int = 616_501) -> dict:
    tokens = _obtain_tokens(
        client, telegram_id=telegram_id, first_name="Self Profile", settings=settings
    )
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {tokens['access']}")
    return tokens


def test_me_patch_requires_authentication(client) -> None:
    response = client.patch("/api/v1/auth/me/", {"full_name": "X"}, format="json")
    assert response.status_code == status.HTTP_401_UNAUTHORIZED


def test_me_patch_updates_own_name_and_email(client, settings) -> None:
    _auth(client, settings)
    response = client.patch(
        "/api/v1/auth/me/", {"full_name": "Yangi Ism", "email": "yangi@example.com"}, format="json"
    )
    assert response.status_code == status.HTTP_200_OK
    payload = response.json()
    assert payload["user"]["full_name"] == "Yangi Ism"
    assert payload["user"]["email"] == "yangi@example.com"
    assert "branch_ids" in payload
    user = User.objects.get(pk=payload["user"]["id"])
    assert user.full_name == "Yangi Ism"
    assert user.email == "yangi@example.com"


def test_me_patch_cannot_change_privileged_fields(client, settings) -> None:
    _auth(client, settings, telegram_id=616_502)
    before = User.objects.get(telegram_id=616_502)
    response = client.patch(
        "/api/v1/auth/me/",
        {
            "full_name": "Oddiy Xodim",
            "role": "OWNER",
            "is_active": False,
            "phone": "+998900000777",
            "username": "hacked",
        },
        format="json",
    )
    assert response.status_code == status.HTTP_200_OK
    after = User.objects.get(pk=before.pk)
    assert after.full_name == "Oddiy Xodim"
    assert after.role == before.role != "OWNER"
    assert after.is_active is True
    assert after.phone == before.phone
    assert after.username == before.username


def test_me_patch_rejects_blank_name(client, settings) -> None:
    _auth(client, settings, telegram_id=616_503)
    response = client.patch("/api/v1/auth/me/", {"full_name": "   "}, format="json")
    assert response.status_code == status.HTTP_400_BAD_REQUEST


def test_deactivate_is_owner_only_and_cannot_target_self(client, settings) -> None:
    from apps.accounts.models import User

    # A non-owner (manager) cannot deactivate anyone.
    _auth(client, settings, telegram_id=616_601)
    manager = User.objects.get(telegram_id=616_601)
    manager.role = "MANAGER"
    manager.save(update_fields=["role"])
    victim = User.objects.create_user(
        username="victim", full_name="Victim", role="EMPLOYEE", password="pass"
    )
    response = client.post(f"/api/v1/employees/{victim.pk}/deactivate/", {}, format="json")
    assert response.status_code == 403
    victim.refresh_from_db()
    assert victim.is_active is True

    # Owner cannot deactivate themselves.
    manager.role = "OWNER"
    manager.save(update_fields=["role"])
    response = client.post(f"/api/v1/employees/{manager.pk}/deactivate/", {}, format="json")
    assert response.status_code == 400
    manager.refresh_from_db()
    assert manager.is_active is True

    # Owner can deactivate another account; history stays.
    response = client.post(f"/api/v1/employees/{victim.pk}/deactivate/", {}, format="json")
    assert response.status_code == 200
    victim.refresh_from_db()
    assert victim.is_active is False
    assert User.objects.filter(pk=victim.pk).exists()
