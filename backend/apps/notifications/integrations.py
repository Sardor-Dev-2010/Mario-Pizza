"""Safe notification producers. Failures never roll back core business changes."""

import logging

from django.db import transaction

from apps.notifications.services import create_notification

logger = logging.getLogger(__name__)


def safe_create_notification(
    *,
    recipient,
    branch,
    type: str,
    title: str,
    body: str = "",
    send_telegram: bool = True,
    action_type: str = "",
    action_object_id: str = "",
):
    try:
        # An inner savepoint protects callers that are already in a business transaction.
        # A failed notification insert must not leave PostgreSQL in an aborted transaction.
        with transaction.atomic():
            return create_notification(
                recipient=recipient,
                branch=branch,
                type=type,
                title=title[:255],
                body=body[:2000],
                channel="PUSH",
                send_telegram=send_telegram,
                action_type=action_type,
                action_object_id=action_object_id,
            )
    except Exception:  # noqa: BLE001 - safe log, no payload/user data
        logger.warning("Notification create failed", exc_info=False)
        return None
