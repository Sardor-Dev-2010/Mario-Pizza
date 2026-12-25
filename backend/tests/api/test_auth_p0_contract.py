"""P0 characterization of the current JWT contract before HttpOnly migration.

These tests pin today's behaviour: tokens in the JSON body, Bearer header,
no auth cookies. When P1 dual-write lands, the cookie assertions are
intentionally flipped - do not delete this file.
"""

import pytest
from rest_framework import status
from rest_framework.test import APIClient

from tests.api.test_auth_jwt_flow import _obtain_tokens

pytestmark = pytest.mark.django_db


@pytest.fixture
def client() -> APIClient:
    return APIClient()


def _auth_cookie_names(client: APIClient) -> list[str]:
    return [name for name in client.cookies.keys() if "token" in name.lower() or "mpwt" in name]


def test_login_returns_tokens_in_body_and_no_auth_cookie(client, settings) -> None:
    tokens = _obtain_tokens(client, telegram_id=616_401, first_name="P0 Login", settings=settings)
    assert {"access", "refresh", "user", "branch_ids"} <= set(tokens)
    assert _auth_cookie_names(client) == []


def test_refresh_reads_body_and_sets_no_auth_cookie(client, settings) -> None:
    tokens = _obtain_tokens(client, telegram_id=616_402, first_name="P0 Refresh", settings=settings)
    response = client.post("/api/v1/auth/refresh/", {"refresh": tokens["refresh"]}, format="json")
    assert response.status_code == status.HTTP_200_OK
    rotated = response.json()
    assert rotated["access"] and rotated["refresh"]
    assert _auth_cookie_names(client) == []


def test_refresh_without_body_is_rejected(client) -> None:
    response = client.post("/api/v1/auth/refresh/", {}, format="json")
    assert response.status_code == status.HTTP_400_BAD_REQUEST


def test_me_requires_bearer_header(client, settings) -> None:
    assert client.get("/api/v1/auth/me/").status_code == status.HTTP_401_UNAUTHORIZED
    tokens = _obtain_tokens(client, telegram_id=616_404, first_name="P0 Me", settings=settings)
    response = client.get("/api/v1/auth/me/", HTTP_AUTHORIZATION=f"Bearer {tokens['access']}")
    assert response.status_code == status.HTTP_200_OK
    assert response.json()["user"]["role"]


def test_logout_accepts_body_refresh_and_sets_no_cookie(client, settings) -> None:
    tokens = _obtain_tokens(client, telegram_id=616_405, first_name="P0 Logout", settings=settings)
    response = client.post("/api/v1/auth/logout/", {"refresh": tokens["refresh"]}, format="json")
    assert response.status_code == status.HTTP_200_OK
    assert _auth_cookie_names(client) == []
    reused = client.post("/api/v1/auth/refresh/", {"refresh": tokens["refresh"]}, format="json")
    assert reused.status_code == status.HTTP_401_UNAUTHORIZED
