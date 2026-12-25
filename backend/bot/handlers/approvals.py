"""Telegram-side approval actions.

Inline buttons reuse the exact same domain services as the Mini App API; the bot
never bypasses branch-scoped RBAC or self-approval checks.
"""

from aiogram import F, Router
from aiogram.filters import Command
from aiogram.types import CallbackQuery, InlineKeyboardButton, InlineKeyboardMarkup, Message
from asgiref.sync import sync_to_async

from apps.accounts.models import Role
from apps.attendance.models import (
    AttendanceEvent,
    AttendanceEventStatus,
    ExcuseRequest,
    ExcuseRequestStatus,
)
from apps.attendance.services import approve_event, review_excuse_request
from apps.branches.selectors import get_manager_branch_ids
from bot.services.telegram import get_bot_user
from common.exceptions.domain import DomainError

router = Router(name="approvals")


def _reviewer(telegram_id: int):
    user = get_bot_user(telegram_id)
    if user is None or not user.is_active:
        raise DomainError("Hisobingiz faol emas.")
    if user.role not in (Role.OWNER, Role.MANAGER):
        raise DomainError("Tasdiqlash huquqi faqat menejer va biznes egasida bor.")
    return user


def _decision_callback(kind: str, object_id: str, decision: str) -> str:
    return f"appr:{kind}:{object_id}:{decision}"


def _apply_decision(*, kind: str, object_id: str, decision: str, actor) -> str:
    if decision not in ("APPROVED", "REJECTED"):
        raise DomainError("Noto‘g‘ri qaror.")
    label = "✅ Tasdiqlandi" if decision == "APPROVED" else "❌ Rad etildi"
    if kind == "event":
        event = (
            AttendanceEvent.objects.select_related("record__employee", "record__branch")
            .filter(pk=object_id)
            .first()
        )
        if event is None:
            raise DomainError("Davomat yozuvi topilmadi.")
        approve_event(event=event, approver=actor, decision=decision)
        return f"{label}: {event.record.employee.full_name} · {event.record.branch.name}"
    if kind == "excuse":
        excuse = (
            ExcuseRequest.objects.select_related("employee", "branch").filter(pk=object_id).first()
        )
        if excuse is None:
            raise DomainError("Ruxsat so‘rovi topilmadi.")
        review_excuse_request(request_id=excuse.pk, actor=actor, decision=decision)
        return f"{label}: {excuse.employee.full_name} · {excuse.minutes} daqiqa"
    if kind == "dayoff":
        from apps.dayoffs.models import DayOff
        from apps.dayoffs.services import review_day_off

        day_off = DayOff.objects.select_related("employee", "branch").filter(pk=object_id).first()
        if day_off is None:
            raise DomainError("Dam olish so‘rovi topilmadi.")
        review_day_off(day_off=day_off, actor=actor, decision=decision)
        return f"{label}: {day_off.employee.full_name} · {day_off.start_date} — {day_off.end_date}"
    raise DomainError("Noma’lum tasdiqlash turi.")


def _pending_overview(actor) -> tuple[str, InlineKeyboardMarkup | None]:
    branch_ids = None if actor.role == Role.OWNER else set(get_manager_branch_ids(actor))
    events = AttendanceEvent.objects.filter(status=AttendanceEventStatus.PENDING).select_related(
        "record__employee", "record__branch"
    )
    excuses = ExcuseRequest.objects.filter(status=ExcuseRequestStatus.PENDING).select_related(
        "employee", "branch"
    )
    from apps.dayoffs.models import DayOff, DayOffStatus

    day_offs = DayOff.objects.filter(status=DayOffStatus.PENDING).select_related(
        "employee", "branch"
    )
    if branch_ids is not None:
        events = events.filter(record__branch_id__in=branch_ids)
        excuses = excuses.filter(branch_id__in=branch_ids)
        day_offs = day_offs.filter(branch_id__in=branch_ids)

    events = list(events.order_by("-occurred_at")[:5])
    excuses = list(excuses.order_by("-work_date", "-created_at")[:5])
    day_offs = list(day_offs.order_by("-start_date", "-created_at")[:5])
    if not events and not excuses and not day_offs:
        return "✅ Kutilayotgan tasdiqlar yo‘q.", None

    lines = ["✅ Kutilayotgan tasdiqlar", ""]
    buttons: list[list[InlineKeyboardButton]] = []
    for event in events:
        lines.append(
            f"• Davomat: {event.record.employee.full_name} · "
            f"{event.record.branch.name} · {event.get_event_type_display()}"
        )
        buttons.append(
            [
                InlineKeyboardButton(
                    text=f"✅ {event.record.employee.full_name.split()[0]}",
                    callback_data=_decision_callback("event", str(event.pk), "APPROVED"),
                ),
                InlineKeyboardButton(
                    text="❌ Rad etish",
                    callback_data=_decision_callback("event", str(event.pk), "REJECTED"),
                ),
            ]
        )
    for excuse in excuses:
        lines.append(
            f"• Ruxsat: {excuse.employee.full_name} · {excuse.work_date:%d.%m.%Y} · "
            f"{excuse.minutes} daqiqa"
        )
        buttons.append(
            [
                InlineKeyboardButton(
                    text=f"✅ {excuse.employee.full_name.split()[0]}",
                    callback_data=_decision_callback("excuse", str(excuse.pk), "APPROVED"),
                ),
                InlineKeyboardButton(
                    text="❌ Rad etish",
                    callback_data=_decision_callback("excuse", str(excuse.pk), "REJECTED"),
                ),
            ]
        )
    for day_off in day_offs:
        lines.append(
            f"• Dam olish: {day_off.employee.full_name} · {day_off.start_date} — {day_off.end_date}"
        )
        buttons.append(
            [
                InlineKeyboardButton(
                    text=f"✅ {day_off.employee.full_name.split()[0]}",
                    callback_data=_decision_callback("dayoff", str(day_off.pk), "APPROVED"),
                ),
                InlineKeyboardButton(
                    text="❌ Rad etish",
                    callback_data=_decision_callback("dayoff", str(day_off.pk), "REJECTED"),
                ),
            ]
        )
    return "\n".join(lines), InlineKeyboardMarkup(inline_keyboard=buttons)


@router.message(Command("tasdiqlash"))
async def handle_approvals_command(message: Message) -> None:
    if message.from_user is None:
        return
    await send_approvals_overview(message, message.from_user.id)


@router.callback_query(F.data.startswith("appr:"))
async def handle_approval_callback(callback: CallbackQuery) -> None:
    parts = (callback.data or "").split(":")
    if len(parts) != 4:
        await callback.answer("Noto‘g‘ri tugma.", show_alert=True)
        return
    _, kind, object_id, decision = parts
    try:
        actor = await sync_to_async(_reviewer)(callback.from_user.id)
        result = await sync_to_async(_apply_decision)(
            kind=kind, object_id=object_id, decision=decision, actor=actor
        )
    except DomainError as exc:
        await callback.answer(str(exc), show_alert=True)
        return

    if isinstance(callback.message, Message):
        existing = callback.message.text or ""
        item_prefix = f"appr:{kind}:{object_id}:"
        remaining_rows = [
            row
            for row in (
                callback.message.reply_markup.inline_keyboard
                if callback.message.reply_markup
                else []
            )
            if not any((btn.callback_data or "").startswith(item_prefix) for btn in row)
        ]
        next_markup = (
            InlineKeyboardMarkup(inline_keyboard=remaining_rows) if remaining_rows else None
        )
        await callback.message.edit_text(f"{existing}\n\n{result}", reply_markup=next_markup)
    await callback.answer("Qaror saqlandi")


async def send_approvals_overview(target: Message | CallbackQuery, telegram_id: int) -> None:
    """Shared entry point for the `/tasdiqlash` command and the menu button."""
    try:
        actor = await sync_to_async(_reviewer)(telegram_id)
    except DomainError as exc:
        message = target if isinstance(target, Message) else target.message
        if isinstance(message, Message):
            await message.answer(str(exc))
        return
    text, keyboard = await sync_to_async(_pending_overview)(actor)
    message = target if isinstance(target, Message) else target.message
    if isinstance(message, Message):
        await message.answer(text, reply_markup=keyboard)
