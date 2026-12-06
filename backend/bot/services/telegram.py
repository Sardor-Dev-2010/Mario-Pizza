"""Bot services that delegate to backend domain services.

The bot never duplicates business logic; it calls the same services used by the API.
"""

from apps.accounts.models import User
from apps.accounts.services.telegram_auth import resolve_telegram_user
from apps.accounts.services.tokens import issue_user_tokens


def resolve_bot_user(telegram_id: int, full_name: str, telegram_username: str = "") -> User:
    """Resolve a Telegram user via the shared backend service."""
    return resolve_telegram_user(
        telegram_id=telegram_id,
        full_name=full_name,
        telegram_username=telegram_username,
    )


def issue_bot_tokens(user: User) -> tuple[str, str]:
    """Issue JWT tokens for bot-initiated API calls."""
    return issue_user_tokens(user)
