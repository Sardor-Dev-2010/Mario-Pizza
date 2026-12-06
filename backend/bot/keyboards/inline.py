"""Telegram keyboards for the bot."""

from aiogram.types import InlineKeyboardButton, InlineKeyboardMarkup, WebAppInfo
from django.conf import settings


def mini_app_keyboard(user_role: str = "EMPLOYEE") -> InlineKeyboardMarkup:
    """Create a Mini App launch button with role-aware hints."""
    url = settings.TELEGRAM_WEBAPP_URL or settings.MINI_APP_URL
    if user_role == "OWNER":
        webapp_url = f"{url}/owner/dashboard"
    elif user_role == "MANAGER":
        webapp_url = f"{url}/manager/dashboard"
    else:
        webapp_url = f"{url}/employee/dashboard"

    if not webapp_url.startswith("https://"):
        # Telegram rejects non-HTTPS Web App URLs; don't send an invalid keyboard.
        return InlineKeyboardMarkup(inline_keyboard=[])
    button = InlineKeyboardButton(
        text="Mario Pizza WorkTime",
        web_app=WebAppInfo(url=webapp_url),
    )
    return InlineKeyboardMarkup(inline_keyboard=[[button]])


def role_aware_menu(user_role: str) -> InlineKeyboardMarkup:
    """Create role-aware navigation menu."""
    buttons = []

    # Everyone gets Mini App launch only when a real HTTPS URL is configured.
    app_url = _webapp_url(user_role)
    if app_url.startswith("https://"):
        buttons.append(
            InlineKeyboardButton(
                text="Mario Pizza WorkTime",
                web_app=WebAppInfo(url=app_url),
            )
        )

    if user_role in ("OWNER", "MANAGER"):
        buttons.append(InlineKeyboardButton(text="👥 Xodimlar", callback_data="menu_employees"))
        buttons.append(InlineKeyboardButton(text="✅ Tasdiqlash", callback_data="menu_approvals"))
        buttons.append(InlineKeyboardButton(text="📊 Hisobot", callback_data="menu_report"))
    else:
        buttons.append(InlineKeyboardButton(text="📅 Ish vaqtim", callback_data="menu_schedule"))
        buttons.append(InlineKeyboardButton(text="✅ Davomat", callback_data="menu_attendance"))
        buttons.append(
            InlineKeyboardButton(text="🔔 Bildirishnomalar", callback_data="menu_notifications")
        )

    # Layout in rows of 2
    keyboard = [buttons[i : i + 2] for i in range(0, len(buttons), 2)]
    return InlineKeyboardMarkup(inline_keyboard=keyboard)


def _webapp_url(user_role: str) -> str:
    url = settings.TELEGRAM_WEBAPP_URL or settings.MINI_APP_URL
    if user_role == "OWNER":
        return f"{url}/owner/dashboard"
    if user_role == "MANAGER":
        return f"{url}/manager/dashboard"
    return f"{url}/employee/dashboard"
