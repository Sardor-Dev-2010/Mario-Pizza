"""Start command handler for the bot."""

from aiogram import Router
from aiogram.filters import CommandStart
from aiogram.types import Message
from asgiref.sync import sync_to_async

from apps.accounts.services.telegram_auth import resolve_telegram_user
from bot.keyboards.inline import role_aware_menu

router = Router(name="start")


@router.message(CommandStart())
async def handle_start(message: Message) -> None:
    """Handle /start command. Creates/finds Telegram user and shows onboarding."""
    if message.from_user is None:
        return

    telegram_id = message.from_user.id
    first_name = message.from_user.first_name or ""
    last_name = message.from_user.last_name or ""
    full_name = (
        f"{first_name} {last_name}".strip() or message.from_user.username or f"tg_{telegram_id}"
    )
    telegram_username = message.from_user.username or ""

    # Use the shared backend service to resolve/create Telegram user
    user = await sync_to_async(resolve_telegram_user)(
        telegram_id=telegram_id,
        full_name=full_name,
        telegram_username=telegram_username,
    )

    # Role-aware welcome
    role = user.role
    role_text = {"OWNER": "Biznes egasi", "MANAGER": "Menejer", "EMPLOYEE": "Xodim"}.get(
        role, "Xodim"
    )

    welcome_text = (
        f"Salom, {user.full_name}! 👋\n\n"
        f"Mario Pizza WorkTime botiga xush kelibsiz.\n"
        f"Sizning roliyingiz: {role_text}\n\n"
        f'Davom etish uchun "Mario Pizza WorkTime" tugmasi orqali Mini App ni oching:'
    )

    await message.answer(
        welcome_text,
        reply_markup=role_aware_menu(role),
    )
