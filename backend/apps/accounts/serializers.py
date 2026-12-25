"""Serializers for the accounts and Telegram authentication flows."""

from typing import Any

from django.conf import settings
from django.contrib.auth import get_user_model
from rest_framework import serializers
from rest_framework.exceptions import AuthenticationFailed

from apps.accounts.services.telegram_auth import (
    TelegramAuthError,
    verify_telegram_init_data,
)

User = get_user_model()


class TelegramAuthSerializer(serializers.Serializer):
    """Validates Telegram WebApp ``initData`` and resolves the Telegram identity."""

    init_data = serializers.CharField(help_text="Signed Telegram WebApp initData query string.")
    invitation_token = serializers.CharField(required=False, allow_blank=True, write_only=True)

    def validate_init_data(self, value: str) -> dict[str, Any]:
        try:
            return verify_telegram_init_data(
                value,
                bot_token=settings.TELEGRAM_BOT_TOKEN,
                max_age_seconds=settings.TELEGRAM_AUTH_MAX_AGE_SECONDS,
            )
        except TelegramAuthError as exc:
            raise AuthenticationFailed(str(exc)) from exc


class UserProfileSerializer(serializers.ModelSerializer):
    """Read-only profile representation shared by auth and employee surfaces."""

    department_id = serializers.SerializerMethodField()
    department_name = serializers.SerializerMethodField()
    branch_id = serializers.SerializerMethodField()
    branch_name = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = (
            "id",
            "username",
            "telegram_id",
            "telegram_username",
            "full_name",
            "email",
            "role",
            "is_active",
            "must_change_password",
            "date_joined",
            "department_id",
            "department_name",
            "branch_id",
            "branch_name",
        )
        read_only_fields = fields

    def _primary_membership(self, obj):
        for membership in obj.branch_memberships.all():
            if membership.is_active:
                return membership
        return None

    def get_department_id(self, obj) -> str | None:
        profile = getattr(obj, "employee_profile", None)
        department = profile.department if profile else None
        return str(department.pk) if department else None

    def get_department_name(self, obj) -> str | None:
        profile = getattr(obj, "employee_profile", None)
        department = profile.department if profile else None
        return department.name if department else None

    def get_branch_id(self, obj) -> str | None:
        membership = self._primary_membership(obj)
        return str(membership.branch_id) if membership else None

    def get_branch_name(self, obj) -> str | None:
        membership = self._primary_membership(obj)
        return membership.branch.name if membership else None


class TelegramAuthTokenResponseSerializer(serializers.Serializer):
    """Response envelope for the Telegram authentication endpoint."""

    access = serializers.CharField()
    refresh = serializers.CharField()
    user = UserProfileSerializer()
    branch_ids = serializers.ListField(child=serializers.UUIDField(), required=False)
