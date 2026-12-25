"""Help command."""

from aiogram import Router
from aiogram.filters import Command
from aiogram.types import Message

router = Router(name="help")

HELP_TEXT = (
    "Mario Pizza WorkTime bot\n\n"
    "/start — kirish va Mini App tugmasi\n"
    "/help — ushbu ko‘rsatma\n"
    "/profile — shaxsiy profil va rol\n"
    "/attendance — bugungi davomat holati\n"
    "/notifications — oxirgi bildirishnomalar\n\n"
    "Mini App orqali davomat, smena, vazifalar, unumdorlik va xabarnomalarni boshqaring."
)


@router.message(Command("help"))
async def handle_help(message: Message) -> None:
    await message.answer(HELP_TEXT)
