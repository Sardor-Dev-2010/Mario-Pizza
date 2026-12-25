"""Profile command — only own safe data."""

from aiogram import Router
from aiogram.filters import Command
from aiogram.types import Message
from asgiref.sync import sync_to_async

from apps.accounts.services.telegram_auth import resolve_telegram_user

router = Router(name="profile")


@router.message(Command("profile"))
async def handle_profile(message: Message) -> None:
    if message.from_user is None:
        return
    full_name = f"{message.from_user.first_name or ''} {message.from_user.last_name or ''}".strip()
    user = await sync_to_async(resolve_telegram_user)(
        telegram_id=message.from_user.id,
        full_name=full_name,
        telegram_username=message.from_user.username or "",
    )
    role_text = {"OWNER": "Biznes egasi", "MANAGER": "Menejer", "EMPLOYEE": "Xodim"}.get(
        user.role, "Xodim"
    )
    await message.answer(
        f"Profil\n\n"
        f"Ism: {user.full_name}\n"
        f"Rol: {role_text}\n"
        f"Faol: {'ha' if user.is_active else 'yo‘q'}"
    )
