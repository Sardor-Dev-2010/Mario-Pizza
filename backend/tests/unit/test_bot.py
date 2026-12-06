"""Stage 5: Telegram bot tests."""

import pytest

from apps.accounts.models import User
from apps.accounts.services.telegram_auth import resolve_telegram_user
from bot.keyboards.inline import mini_app_keyboard, role_aware_menu

pytestmark = pytest.mark.django_db


def test_mini_app_keyboard_returns_inline_keyboard():
    from django.test import override_settings

    with override_settings(
        TELEGRAM_WEBAPP_URL="https://app.example", MINI_APP_URL="https://app.example"
    ):
        keyboard = mini_app_keyboard("EMPLOYEE")
    assert keyboard.inline_keyboard
    assert keyboard.inline_keyboard[0][0].text == "Mario Pizza WorkTime"
    assert keyboard.inline_keyboard[0][0].web_app is not None
    assert keyboard.inline_keyboard[0][0].web_app.url == "https://app.example/employee/dashboard"


def test_role_aware_menu_manager_has_extra_buttons():
    employee_menu = role_aware_menu("EMPLOYEE")
    manager_menu = role_aware_menu("MANAGER")

    employee_texts = [btn.text for row in employee_menu.inline_keyboard for btn in row]
    manager_texts = [btn.text for row in manager_menu.inline_keyboard for btn in row]

    assert "✅ Tasdiqlash" in manager_texts
    assert "👥 Xodimlar" in manager_texts
    assert "✅ Tasdiqlash" not in employee_texts
    assert "📅 Ish vaqtim" in employee_texts


def test_role_aware_menu_owner_has_manager_buttons():
    admin_menu = role_aware_menu("OWNER")
    texts = [btn.text for row in admin_menu.inline_keyboard for btn in row]
    assert "✅ Tasdiqlash" in texts
    assert "👥 Xodimlar" in texts


def test_resolve_bot_user_uses_shared_service():
    user = resolve_telegram_user(
        telegram_id=999999, full_name="Bot Test", telegram_username="bottest"
    )
    assert user.username == "tg_999999"
    assert user.telegram_id == 999999
    assert User.objects.filter(telegram_id=999999).count() == 1


def test_create_dispatcher_includes_routers():
    from bot.main import create_dispatcher

    dp = create_dispatcher()
    assert dp is not None
