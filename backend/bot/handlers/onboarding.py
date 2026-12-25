"""Onboarding flow handlers."""

from aiogram import Router
from aiogram.filters import Command
from aiogram.types import CallbackQuery, Message

from bot.keyboards.inline import mini_app_keyboard

router = Router(name="onboarding")


@router.message(Command("onboarding"))
async def handle_onboarding(message: Message) -> None:
    """Show onboarding steps."""
    text = (
        "📋 Onboarding\n\n"
        "1. Mini App ni oching va Telegram orqali kiring\n"
        "2. Filialingizni tanlang\n"
        "3. Davomatni boshlang (check-in)\n\n"
        "Menejerlar uchun:\n"
        "• Jadvalni ko'ring\n"
        "• Davomatni tasdiqlang\n"
        "• Hisobot oling"
    )
    await message.answer(text, reply_markup=mini_app_keyboard())


@router.callback_query(lambda c: c.data == "menu_employees")
async def callback_employees(callback: CallbackQuery) -> None:
    await callback.answer("👥 Xodimlar bo'limi Mini App da ochiladi")
    if isinstance(callback.message, Message):
        await callback.message.answer(
            "👥 Xodimlarni boshqarish uchun Mini App ni oching:",
            reply_markup=mini_app_keyboard("MANAGER"),
        )


@router.callback_query(lambda c: c.data == "menu_approvals")
async def callback_approvals(callback: CallbackQuery) -> None:
    from bot.handlers.approvals import send_approvals_overview

    await callback.answer("✅ Tasdiqlash bo'limi")
    await send_approvals_overview(callback, callback.from_user.id)


@router.callback_query(lambda c: c.data == "menu_report")
async def callback_report(callback: CallbackQuery) -> None:
    await callback.answer("📊 Hisobot bo'limi")
    if isinstance(callback.message, Message):
        await callback.message.answer(
            "📊 Hisobotlarni Mini App da ko'ring:", reply_markup=mini_app_keyboard("MANAGER")
        )


@router.callback_query(lambda c: c.data == "menu_schedule")
async def callback_schedule(callback: CallbackQuery) -> None:
    await callback.answer("📅 Ish vaqti")
    if isinstance(callback.message, Message):
        await callback.message.answer(
            "📅 Ish vaqtingizni Mini App da ko'ring:", reply_markup=mini_app_keyboard("EMPLOYEE")
        )


@router.callback_query(lambda c: c.data == "menu_attendance")
async def callback_attendance(callback: CallbackQuery) -> None:
    await callback.answer("✅ Davomat")
    if isinstance(callback.message, Message):
        await callback.message.answer(
            "✅ Davomatni Mini App da boshlang:", reply_markup=mini_app_keyboard("EMPLOYEE")
        )


@router.callback_query(lambda c: c.data == "menu_notifications")
async def callback_notifications(callback: CallbackQuery) -> None:
    await callback.answer("🔔 Bildirishnomalar")
    if isinstance(callback.message, Message):
        await callback.message.answer(
            "🔔 Bildirishnomalar Mini App da ko'rsatiladi:",
            reply_markup=mini_app_keyboard("EMPLOYEE"),
        )
