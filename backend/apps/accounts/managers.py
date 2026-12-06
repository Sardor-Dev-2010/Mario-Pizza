"""Custom user manager for the dual Telegram/web identity model."""

from typing import TYPE_CHECKING, Any

from django.contrib.auth.base_user import BaseUserManager
from django.utils.translation import gettext_lazy as _

if TYPE_CHECKING:
    from apps.accounts.models import User


class UserManager(BaseUserManager):
    def create_user(
        self,
        username: str,
        full_name: str,
        password: str | None = None,
        telegram_id: int | None = None,
        email: str | None = None,
        **extra_fields: Any,
    ) -> "User":
        if not username:
            raise ValueError(_("A username is required."))
        if not full_name:
            raise ValueError(_("A full name is required."))
        user = self.model(
            username=username,
            full_name=full_name,
            telegram_id=telegram_id,
            email=email,
            **extra_fields,
        )
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_telegram_user(
        self,
        telegram_id: int,
        full_name: str,
        telegram_username: str = "",
        **extra_fields: Any,
    ) -> "User":
        """Telegram-first users always receive a deterministic, stable username."""
        if telegram_id is None:
            raise ValueError(_("A Telegram ID is required."))
        return self.create_user(
            username=f"tg_{telegram_id}",
            full_name=full_name,
            telegram_id=telegram_id,
            telegram_username=telegram_username,
            **extra_fields,
        )

    def create_superuser(
        self,
        username: str,
        full_name: str,
        password: str | None = None,
        **extra_fields: Any,
    ) -> "User":
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)
        extra_fields.setdefault("role", "OWNER")
        if not extra_fields.get("is_staff") or not extra_fields.get("is_superuser"):
            raise ValueError(_("Superuser must have is_staff and is_superuser set."))
        return self.create_user(username, full_name, password, **extra_fields)
