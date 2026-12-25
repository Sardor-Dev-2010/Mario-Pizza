"""Start command handler for the bot."""

from aiogram import Router
from aiogram.filters import CommandStart
from aiogram.types import Message
from asgiref.sync import sync_to_async

from apps.accounts.models import User
from bot.keyboards.inline import mini_app_keyboard, role_aware_menu
from bot.middlewares.access import _start_link_token
from common.exceptions.domain import DomainError

router = Router(name="start")


@router.message(CommandStart())
async def handle_start(message: Message) -> None:
    """Handle /start: link via a one-time token, or show the role-aware menu."""
    if message.from_user is None:
        return

    telegram_id = message.from_user.id
    telegram_username = message.from_user.username or ""
    token = _start_link_token(message)
    if token:
        from apps.accounts.services.invitations import link_telegram_identity

        try:
            user = await sync_to_async(link_telegram_identity)(
                raw_token=token,
                telegram_id=telegram_id,
                telegram_username=telegram_username,
            )
        except DomainError as exc:
            await message.answer(
                f"Havola noto‘g‘ri yoki muddati tugagan: {exc}\nVeb ilovada yangi havola oling."
            )
            return
        await message.answer(
            f"✅ Telegram hisobi {user.full_name} ga ulandi.\n\n"
            "Endi bildirishnomalar ham shu botga keladi.",
            reply_markup=role_aware_menu(user.role),
        )
        return

    # Unknown Telegram IDs never become accounts: show a safe notice with the
    # Mini App button so the user can sign in with the credentials an admin gave.
    exists = await sync_to_async(User.objects.filter(telegram_id=telegram_id).exists)()
    if not exists:
        await message.answer(
            "Siz Mario Pizza WorkTime tizimida ro‘yxatdan o‘tmagan Telegram hisobisiz.\n"
            "Mini App orqali admin bergan telefon va parol bilan kiring; "
            "keyin Profil bo‘limida Telegram hisobingizni bog‘lang.",
            reply_markup=mini_app_keyboard("EMPLOYEE"),
        )
        return

    user = await sync_to_async(User.objects.get)(telegram_id=telegram_id)
    if not user.is_active:
        await message.answer("Hisobingiz faol emas. Administrator bilan bog‘laning.")
        return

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
