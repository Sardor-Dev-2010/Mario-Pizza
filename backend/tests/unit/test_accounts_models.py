"""Group 1: identity and EmployeeProfile model tests."""

import uuid

import pytest
from django.contrib.auth import get_user_model
from django.db import IntegrityError, transaction

from apps.accounts.models import EmployeeProfile, Role

User = get_user_model()


@pytest.mark.django_db
def test_user_uses_uuid_primary_key() -> None:
    user = User.objects.create_user(username="uuid-user", full_name="UUID User")
    assert isinstance(user.pk, uuid.UUID)


@pytest.mark.django_db
def test_web_user_can_exist_without_telegram_id() -> None:
    user = User.objects.create_user(username="web-user", full_name="Web User")
    assert user.telegram_id is None
    assert user.username == "web-user"
    assert User.USERNAME_FIELD == "username"


@pytest.mark.django_db
def test_telegram_user_gets_deterministic_username() -> None:
    user = User.objects.create_telegram_user(
        telegram_id=123456789, full_name="Telegram User", telegram_username="tguser"
    )
    assert user.username == "tg_123456789"
    assert user.telegram_id == 123456789

    again = User.objects.create_telegram_user(telegram_id=987654321, full_name="Second")
    assert again.username == "tg_987654321"


@pytest.mark.django_db
def test_duplicate_telegram_id_is_rejected_by_database() -> None:
    User.objects.create_telegram_user(telegram_id=555000111, full_name="First")
    with pytest.raises(IntegrityError), transaction.atomic():
        User.objects.create(username="other", full_name="Other", telegram_id=555000111)


@pytest.mark.django_db
def test_multiple_users_without_telegram_id_are_allowed() -> None:
    User.objects.create_user(username="web-one", full_name="One")
    User.objects.create_user(username="web-two", full_name="Two")
    assert User.objects.filter(telegram_id__isnull=True).count() == 2


@pytest.mark.django_db
def test_invalid_role_is_rejected_by_check_constraint() -> None:
    with pytest.raises(IntegrityError), transaction.atomic():
        User.objects.create(username="bad-role", full_name="Bad", role="SUPERUSER")


@pytest.mark.django_db
def test_empty_username_is_rejected_by_check_constraint() -> None:
    with pytest.raises(IntegrityError), transaction.atomic():
        User.objects.create(username="", full_name="Empty")


@pytest.mark.django_db
def test_manager_requires_username() -> None:
    with pytest.raises(ValueError):
        User.objects.create_user(username="", full_name="No username")


@pytest.mark.django_db
def test_employee_profile_is_one_to_one() -> None:
    user = User.objects.create_user(username="emp", full_name="Employee")
    EmployeeProfile.objects.create(user=user, position="Pizza maker", hire_date="2026-01-01")
    assert user.employee_profile.position == "Pizza maker"
    with pytest.raises(IntegrityError), transaction.atomic():
        EmployeeProfile.objects.create(user=user, position="Duplicate", hire_date="2026-01-01")


def test_role_values_are_stable() -> None:
    # Exactly three business roles; no extra roles.
    assert list(Role.values) == ["EMPLOYEE", "MANAGER", "OWNER"]
