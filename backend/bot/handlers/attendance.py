"""Today's attendance state for the linked staff user."""

from aiogram import Router
from aiogram.filters import Command
from aiogram.types import Message
from asgiref.sync import sync_to_async
from django.utils import timezone

from apps.attendance.models import AttendanceRecord, AttendanceRecordStatus
from apps.attendance.selectors import get_approved_check_in, get_approved_check_out
from apps.branches.models import Branch
from apps.branches.selectors import get_active_branch_ids
from apps.scheduling.models import Shift, ShiftStatus
from bot.services.telegram import get_bot_user
from common.utils.dates import branch_local_date

router = Router(name="attendance")


@router.message(Command("attendance"))
async def handle_attendance(message: Message) -> None:
    if message.from_user is None:
        return
    text = await sync_to_async(_attendance_text)(message.from_user.id)
    if text:
        await message.answer(text)


def _attendance_text(telegram_id: int) -> str:
    user = get_bot_user(telegram_id)
    if user is None:
        return ""
    local = timezone.localtime
    fallback = Branch.objects.filter(id__in=get_active_branch_ids(user)).order_by("name").first()
    today = branch_local_date(fallback) if fallback else timezone.localdate()
    record = (
        AttendanceRecord.objects.filter(employee=user, work_date=today)
        .exclude(status=AttendanceRecordStatus.REJECTED)
        .order_by("-created_at")
        .select_related("branch", "shift")
        .first()
    )
    if record is None:
        return (
            f"📍 Bugungi davomat\n\n{today:%d.%m.%Y}: yozuv yo‘q.\n"
            "Mini App orqali davomatni boshlang."
        )
    check_in = get_approved_check_in(record)
    check_out = get_approved_check_out(record)
    lines = [
        "📍 Bugungi davomat",
        "",
        f"Filial: {record.branch.name if record.branch else '—'}",
        f"Holat: {record.get_status_display()}",
        f"Kelgan: {local(check_in).strftime('%H:%M') if check_in else '—'}",
        f"Ketgan: {local(check_out).strftime('%H:%M') if check_out else '—'}",
    ]
    if record.shift_id:
        shift = record.shift
        lines.append(f"Smena: {local(shift.start):%H:%M} – {local(shift.end):%H:%M}")
    else:
        upcoming = (
            Shift.objects.filter(
                employee=user, start__gte=timezone.now(), status=ShiftStatus.SCHEDULED
            )
            .order_by("start")
            .first()
        )
        if upcoming is not None:
            lines.append(f"Keyingi smena: {local(upcoming.start):%d.%m %H:%M}")
    return "\n".join(lines)
