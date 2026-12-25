"""Stage 5: Telegram bot tests."""

import pytest
from django.utils import timezone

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


def test_bot_approval_reuses_domain_rbac():
    from apps.accounts.models import BranchMembership, BranchRole, Role
    from apps.attendance.services import create_excuse_request
    from apps.branches.models import Branch
    from bot.handlers.approvals import _apply_decision, _pending_overview, _reviewer
    from common.exceptions.domain import DomainError

    branch = Branch.objects.create(name="Approval Branch", timezone="Asia/Tashkent")
    employee = User.objects.create_user(
        username="bot_emp", full_name="Bot Employee", role=Role.EMPLOYEE
    )
    manager = User.objects.create_user(
        username="bot_mgr", full_name="Bot Manager", role=Role.MANAGER, telegram_id=555001
    )
    other_manager = User.objects.create_user(
        username="bot_other_mgr", full_name="Other Manager", role=Role.MANAGER, telegram_id=555002
    )
    BranchMembership.objects.create(
        user=employee, branch=branch, role=BranchRole.MEMBER, is_active=True
    )
    BranchMembership.objects.create(
        user=manager, branch=branch, role=BranchRole.MANAGER, is_active=True
    )
    excuse = create_excuse_request(
        employee=employee,
        branch=branch,
        work_date=timezone.localdate(),
        minutes=20,
        reason="Yo‘l tiqilishi",
    )

    assert _reviewer(555001).pk == manager.pk
    with pytest.raises(DomainError):
        _reviewer(999999)

    text, keyboard = _pending_overview(manager)
    assert "Ruxsat" in text
    callbacks = [btn.callback_data for row in keyboard.inline_keyboard for btn in row]
    assert f"appr:excuse:{excuse.pk}:APPROVED" in callbacks

    # Outsider manager cannot decide; assigned manager can.
    with pytest.raises(DomainError):
        _apply_decision(
            kind="excuse", object_id=str(excuse.pk), decision="APPROVED", actor=other_manager
        )
    result = _apply_decision(
        kind="excuse", object_id=str(excuse.pk), decision="APPROVED", actor=manager
    )
    excuse.refresh_from_db()
    assert excuse.status == "APPROVED" and "Tasdiqlandi" in result
    assert "Kutilayotgan tasdiqlar yo‘q" in _pending_overview(manager)[0]


def test_bot_dayoff_approval_uses_shared_service():
    from apps.accounts.models import BranchMembership, BranchRole, Role
    from apps.branches.models import Branch
    from apps.dayoffs.models import DayOff
    from apps.dayoffs.services import review_day_off
    from bot.handlers.approvals import _apply_decision
    from common.exceptions.domain import DomainError

    branch = Branch.objects.create(name="Bot DayOff Branch", timezone="Asia/Tashkent")
    employee = User.objects.create_user(
        username="bo_emp", full_name="Bot Waiter", role=Role.EMPLOYEE
    )
    owner = User.objects.create_user(
        username="bo_owner", full_name="Bot Owner", role=Role.OWNER, telegram_id=777001
    )
    BranchMembership.objects.create(
        user=employee, branch=branch, role=BranchRole.MEMBER, is_active=True
    )
    day_off = DayOff.objects.create(
        employee=employee,
        branch=branch,
        start_date=timezone.localdate(),
        end_date=timezone.localdate(),
        day_off_type="PAID_LEAVE",
        reason="Oila ishi",
    )
    result = _apply_decision(
        kind="dayoff", object_id=str(day_off.pk), decision="APPROVED", actor=owner
    )
    day_off.refresh_from_db()
    assert day_off.status == "APPROVED" and "Tasdiqlandi" in result
    with pytest.raises(DomainError):
        review_day_off(day_off=day_off, actor=owner, decision="REJECTED")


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


def _run_middleware(event):
    """Drive the access middleware with one fake update; returns the handler result."""
    import asyncio
    from unittest.mock import AsyncMock

    from bot.middlewares.access import RegisteredStaffMiddleware

    handler = AsyncMock(return_value="handled")
    result = asyncio.run(RegisteredStaffMiddleware()(handler, event, {}))
    return result, handler


def _real_message(telegram_id: int, text: str):
    from datetime import datetime

    from aiogram.types import Chat, Message
    from aiogram.types import User as TelegramUser

    return Message(
        message_id=1,
        date=datetime.now(),
        chat=Chat(id=telegram_id, type="private"),
        from_user=TelegramUser(id=telegram_id, is_bot=False, first_name="Test"),
        text=text,
    )


def _fake_identity(telegram_id: int):
    from types import SimpleNamespace

    return SimpleNamespace(from_user=SimpleNamespace(id=telegram_id))


def _fake_user(telegram_id: int, *, is_active: bool = True):
    from types import SimpleNamespace

    return SimpleNamespace(telegram_id=telegram_id, is_active=is_active)


def test_unregistered_user_is_not_created_and_gets_no_menu(monkeypatch):
    from unittest.mock import AsyncMock, patch

    from aiogram.types import Message

    answer = AsyncMock()
    monkeypatch.setattr(Message, "answer", answer)
    message = _real_message(777001, "/start")
    with patch("bot.middlewares.access._lookup", return_value=None):
        result, handler = _run_middleware(message)

    assert result == "handled"
    handler.assert_awaited_once()
    # The middleware never creates an identity; the handler sends a safe notice.
    assert not User.objects.filter(telegram_id=777001).exists()


def test_unregistered_non_start_message_is_ignored_silently(monkeypatch):
    from unittest.mock import AsyncMock, patch

    from aiogram.types import Message

    answer = AsyncMock()
    monkeypatch.setattr(Message, "answer", answer)
    message = _real_message(777002, "salom")
    with patch("bot.middlewares.access._lookup", return_value=None):
        result, handler = _run_middleware(message)

    assert result is None
    handler.assert_not_awaited()
    answer.assert_not_awaited()


def test_registered_staff_passes_through():
    from unittest.mock import patch

    message = _fake_identity(777003)
    with patch("bot.middlewares.access._lookup", return_value=_fake_user(777003)):
        result, handler = _run_middleware(message)

    assert result == "handled"
    handler.assert_awaited_once()


def test_inactive_user_is_rejected_without_menu(monkeypatch):
    from unittest.mock import AsyncMock, patch

    from aiogram.types import Message

    answer = AsyncMock()
    monkeypatch.setattr(Message, "answer", answer)
    message = _real_message(777004, "/start")
    with patch("bot.middlewares.access._lookup", return_value=_fake_user(777004, is_active=False)):
        result, handler = _run_middleware(message)

    assert result == "handled"
    handler.assert_awaited_once()


def test_callback_from_unregistered_user_is_ignored():
    from unittest.mock import patch

    callback = _fake_identity(777005)
    with patch("bot.middlewares.access._lookup", return_value=None):
        result, handler = _run_middleware(callback)

    assert result is None
    handler.assert_not_awaited()


def test_notifications_command_lists_recent_items():
    from apps.branches.models import Branch
    from apps.notifications.models import Notification, NotificationType
    from bot.handlers.notifications import _recent_notifications

    branch = Branch.objects.create(name="Bot-Branch", timezone="Asia/Tashkent")
    user = User.objects.create_user(username="tg_777006", full_name="Bot Notif", telegram_id=777006)
    Notification.objects.create(
        recipient=user,
        branch=branch,
        type=NotificationType.SYSTEM,
        title="Tasdiqlash kutilmoqda",
        body="CHECK_IN event",
    )
    text = _recent_notifications(777006)

    assert "o‘qilmagan: 1" in text
    assert "Tasdiqlash kutilmoqda" in text
    assert "CHECK_IN event" in text


def test_notifications_command_empty_state():
    from bot.handlers.notifications import _recent_notifications

    user = User.objects.create_user(username="tg_777007", full_name="Bot Empty", telegram_id=777007)
    assert "yo‘q" in _recent_notifications(user.telegram_id)


def test_attendance_command_without_record_guides_to_app():
    from bot.handlers.attendance import _attendance_text

    user = User.objects.create_user(username="tg_777008", full_name="Bot Att", telegram_id=777008)
    text = _attendance_text(user.telegram_id)

    assert "Bugungi davomat" in text
    assert "yozuv yo‘q" in text


def test_bot_commands_ignore_unknown_telegram_ids():
    from bot.handlers.attendance import _attendance_text
    from bot.handlers.notifications import _recent_notifications

    assert _attendance_text(999999999) == ""
    assert _recent_notifications(999999999) == ""


def test_start_with_link_token_links_telegram_identity(monkeypatch):
    """A one-time token links an existing web user; no new account is created."""
    from types import SimpleNamespace
    from unittest.mock import AsyncMock, patch

    from aiogram.types import Message

    from apps.accounts.models import Role
    from bot.handlers.start import handle_start

    answer = AsyncMock()
    monkeypatch.setattr(Message, "answer", answer)
    message = _real_message(777020, "/start ValidToken1234567890")
    user = SimpleNamespace(full_name="Web User", role=Role.EMPLOYEE)

    with patch(
        "apps.accounts.services.invitations.link_telegram_identity", return_value=user
    ) as link:
        import asyncio

        asyncio.run(handle_start(message))

    link.assert_called_once()
    assert link.call_args.kwargs["telegram_id"] == 777020
    answer.assert_awaited_once()
    assert "ulandi" in answer.await_args.args[0]


def test_start_with_invalid_token_does_not_create_account(monkeypatch):
    from unittest.mock import AsyncMock, patch

    from aiogram.types import Message

    from bot.handlers.start import handle_start
    from common.exceptions.domain import ValidationError

    answer = AsyncMock()
    monkeypatch.setattr(Message, "answer", answer)
    message = _real_message(777021, "/start BadToken1234567890")

    with patch(
        "apps.accounts.services.invitations.link_telegram_identity",
        side_effect=ValidationError("Invalid invitation token."),
    ):
        import asyncio

        asyncio.run(handle_start(message))

    assert "Havola noto‘g‘ri" in answer.await_args.args[0]


def test_access_middleware_allows_start_with_link_token():
    from unittest.mock import patch

    message = _real_message(777022, "/start ValidToken1234567890")
    with patch("bot.middlewares.access._lookup", return_value=None):
        result, handler = _run_middleware(message)
    assert result == "handled"
    handler.assert_awaited_once()


def test_start_from_unknown_telegram_id_never_creates_account(monkeypatch):
    from unittest.mock import AsyncMock

    from aiogram.types import Message

    from bot.handlers.start import handle_start

    answer = AsyncMock()
    monkeypatch.setattr(Message, "answer", answer)
    message = _real_message(777030, "/start")

    import asyncio

    asyncio.run(handle_start(message))

    assert not User.objects.filter(telegram_id=777030).exists()
    text = answer.await_args.args[0]
    assert "ro‘yxatdan o‘tmagan" in text
    assert answer.await_args.kwargs.get("reply_markup") is not None
