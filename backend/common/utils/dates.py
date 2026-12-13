"""Branch-local date helpers.

Business dates (attendance day, cross-midnight boundary) must follow the
branch timezone, not the server's UTC clock. A branch in Asia/Tashkent is
UTC+5, so UTC "today" and the local work day differ between 00:00 and 05:00
UTC.
"""

from datetime import date, datetime, time
from zoneinfo import ZoneInfo

from django.utils import timezone


def branch_timezone(branch):
    return ZoneInfo(branch.timezone or "UTC")


def branch_local_date(branch, at: datetime | None = None) -> date:
    """Return the branch-local calendar date for a timestamp (default: now)."""
    value = at or timezone.now()
    return timezone.localtime(value, branch_timezone(branch)).date()


def branch_local_midnight(branch, day: date) -> datetime:
    """Return an aware datetime for 00:00 of `day` in the branch timezone."""
    return datetime.combine(day, time.min).replace(tzinfo=branch_timezone(branch))
