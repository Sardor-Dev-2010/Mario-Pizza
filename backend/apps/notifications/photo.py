"""Role-scoped verification photo delivery. Raw images are sent only to authorized chats."""

import logging

from apps.accounts.models import Role, User

logger = logging.getLogger(__name__)


def verification_recipients(branch, *, exclude_employee=None):
    """OWNER (global) + active MANAGER of this branch with Telegram connected."""
    queryset = User.objects.filter(is_active=True, telegram_id__isnull=False)
    owners = queryset.filter(role=Role.OWNER)
    managers = queryset.filter(
        role=Role.MANAGER,
        branch_memberships__branch=branch,
        branch_memberships__is_active=True,
        branch_memberships__role="MANAGER",
    )
    seen = {}
    for user in list(owners) + list(managers):
        if exclude_employee is not None and user.pk == exclude_employee.pk:
            continue
        seen[str(user.pk)] = user
    return list(seen.values())


async def send_verification_photo_to_authorized(
    *, branch, photo, caption: str, exclude_employee=None
) -> int:
    """Send `photo` (bytes/file path/InputFile) to OWNER + branch MANAGER only.

    Never broadcasts raw verification frames. Returns the number of chats that
    accepted `send_photo`. Failures per recipient are logged without biometric
    content; nothing is persisted by this helper.
    """
    from bot.main import create_bot

    recipients = verification_recipients(branch, exclude_employee=exclude_employee)
    if not recipients:
        return 0
    bot = create_bot()
    sent = 0
    try:
        for user in recipients:
            try:
                await bot.send_photo(chat_id=user.telegram_id, photo=photo, caption=caption[:1024])
                sent += 1
            except Exception:
                logger.warning("Verification photo delivery failed")
        return sent
    finally:
        await bot.session.close()
