"""Celery tasks for scheduling reminders and notifications."""

import logging
from datetime import timedelta

from celery import shared_task
from django.utils import timezone

from apps.attendance.models import (
    AttendanceEvent,
    AttendanceEventStatus,
    AttendanceEventType,
    AttendanceRecord,
    AttendanceRecordStatus,
    GPSStatus,
)
from apps.notifications.models import Notification, NotificationType
from apps.notifications.services import create_notification
from apps.scheduling.models import Shift, ShiftStatus

logger = logging.getLogger(__name__)


def _notification_exists(
    recipient, branch, notification_type, title, body, created_since=None
) -> bool:
    """Check if a notification already exists to prevent duplicates."""
    qs = Notification.objects.filter(
        recipient=recipient,
        branch=branch,
        type=notification_type,
        title=title,
        body=body,
    )
    if created_since is not None:
        qs = qs.filter(created_at__gte=created_since)
    return qs.exists()


@shared_task(bind=True, max_retries=3, default_retry_delay=60)
def send_shift_reminders(self):
    """Send shift reminders to employees scheduled for upcoming shifts.

    Runs periodically. Reminds employees about shifts starting soon.
    Idempotent: does not duplicate notifications for the same shift.
    """
    try:
        now = timezone.now()
        reminder_window = timedelta(minutes=30)
        upcoming = Shift.objects.filter(
            start__gte=now,
            start__lt=now + reminder_window,
            status=ShiftStatus.SCHEDULED,
        ).select_related("employee", "schedule__branch")

        for shift in upcoming:
            user = shift.employee
            if not user.is_active:
                continue

            # Check notification preference
            if not _user_wants_notification(user, "PUSH"):
                continue

            title = "Ish vaqti tez orada boshlanadi"
            body = f"{shift.start.strftime('%H:%M')} da ish boshlanadi. {shift.notes or ''}".strip()
            branch = shift.schedule.branch

            if _notification_exists(
                user,
                branch,
                NotificationType.SHIFT_REMINDER,
                title,
                body,
                created_since=now - timedelta(hours=1),
            ):
                continue

            create_notification(
                recipient=user,
                branch=branch,
                type=NotificationType.SHIFT_REMINDER,
                title=title,
                body=body,
                channel="PUSH",
                send_telegram=True,
            )
            logger.info(f"Sent shift reminder to {user.username} for shift {shift.pk}")

        return {"reminders_sent": len(upcoming)}
    except Exception as exc:
        logger.exception("send_shift_reminders failed")
        raise self.retry(exc=exc) from exc


@shared_task(bind=True, max_retries=3, default_retry_delay=60)
def send_pending_approval_notifications(self):
    """Notify managers of pending attendance events needing approval.

    Runs periodically. Idempotent: doesn't spam duplicate notifications.
    """
    try:
        pending_events = AttendanceEvent.objects.filter(
            status=AttendanceEventStatus.PENDING,
        ).select_related("record__employee", "record__branch")

        from apps.accounts.models import BranchMembership, BranchRole, Role, User

        owners = list(User.objects.filter(role=Role.OWNER, is_active=True))

        for event in pending_events:
            record = event.record
            branch = record.branch
            employee = record.employee

            if not employee.is_active:
                continue

            # Branch managers plus every business owner; the employee never
            # gets a review request for their own event.
            managers = BranchMembership.objects.filter(
                branch=branch,
                is_active=True,
                role__in=(BranchRole.MANAGER,),
            ).select_related("user")
            reviewers = {user.pk: user for user in owners}
            for membership in managers:
                reviewers.setdefault(membership.user.pk, membership.user)
            reviewers.pop(employee.pk, None)

            title = "Tasdiqlash kutilmoqda"
            event_label = "Kelish" if event.event_type == AttendanceEventType.CHECK_IN else "Ketish"
            gps_label = (
                GPSStatus(event.gps_status).label
                if event.gps_status in GPSStatus.values
                else event.gps_status
            )
            when = timezone.localtime(event.occurred_at).strftime("%d.%m.%Y %H:%M")
            body = f"{employee.full_name} · {when} · {event_label}: {gps_label}."

            for reviewer in reviewers.values():
                if not reviewer.is_active:
                    continue

                if not _user_wants_notification(reviewer, "PUSH"):
                    continue

                if _notification_exists(
                    reviewer,
                    branch,
                    NotificationType.SYSTEM,
                    title,
                    body,
                    created_since=timezone.now() - timedelta(hours=4),
                ):
                    continue

                create_notification(
                    recipient=reviewer,
                    branch=branch,
                    type=NotificationType.SYSTEM,
                    title=title,
                    body=body,
                    channel="PUSH",
                    send_telegram=True,
                    action_type="ATTENDANCE_EVENT",
                    action_object_id=str(event.pk),
                )

        return {"notifications_sent": len(pending_events)}
    except Exception as exc:
        logger.exception("send_pending_approval_notifications failed")
        raise self.retry(exc=exc) from exc


@shared_task(bind=True, max_retries=3, default_retry_delay=60)
def send_attendance_status_notifications(self):
    """Notify employees of attendance status changes (approved/rejected).

    Runs periodically. Notifies about newly closed or rejected sessions.
    """
    try:
        # Find recently changed attendance records
        recent = AttendanceRecord.objects.filter(
            updated_at__gte=timezone.now() - timedelta(minutes=5),
            status__in=(AttendanceRecordStatus.CLOSED, AttendanceRecordStatus.REJECTED),
        ).select_related("employee", "branch")

        for record in recent:
            user = record.employee
            if not user.is_active:
                continue

            if not _user_wants_notification(user, "PUSH"):
                continue

            work_date = record.work_date.strftime("%d.%m.%Y")
            if record.status == AttendanceRecordStatus.CLOSED:
                notification_type = NotificationType.ATTENDANCE_APPROVED
                title = "Davomat tasdiqlandi"
                body = f"{work_date} kunidagi davomatingiz tasdiqlandi."
            else:
                notification_type = NotificationType.ATTENDANCE_REJECTED
                title = "Davomat rad etildi"
                body = f"{work_date} kunidagi davomatingiz rad etildi. Menejerga murojaat qiling."

            if _notification_exists(
                user,
                record.branch,
                notification_type,
                title,
                body,
                created_since=timezone.now() - timedelta(hours=4),
            ):
                continue

            create_notification(
                recipient=user,
                branch=record.branch,
                type=notification_type,
                title=title,
                body=body,
                channel="PUSH",
                send_telegram=True,
            )

        return {"notifications_sent": len(recent)}
    except Exception as exc:
        logger.exception("send_attendance_status_notifications failed")
        raise self.retry(exc=exc) from exc


@shared_task(bind=True, max_retries=3, default_retry_delay=60)
def send_daily_attendance_digest(self):
    """Send an automatic 'keldi / kelmadi / kech qoldi' digest to admins.

    Runs once after the morning shift starts so owners and managers see the
    daily picture in Telegram without opening the Mini App or pressing refresh.
    Idempotent per branch and calendar day.
    """
    try:
        from apps.accounts.models import BranchMembership, BranchRole, Role, User
        from apps.attendance.models import AttendanceRecord
        from apps.attendance.services import calculate_late_minutes
        from apps.branches.models import Branch
        from apps.dayoffs.models import DayOff

        today = timezone.localdate()
        title = f"Bugungi davomat · {today:%d.%m.%Y}"
        branches = Branch.objects.filter(is_active=True)
        sent = 0
        for branch in branches:
            memberships = list(
                BranchMembership.objects.filter(branch=branch, is_active=True).select_related(
                    "user"
                )
            )
            staff = [
                m.user for m in memberships if m.user.is_active and m.user.role == Role.EMPLOYEE
            ]
            if not staff:
                continue
            records = {
                r.employee_id: r
                for r in AttendanceRecord.objects.filter(
                    branch=branch, work_date=today
                ).select_related("shift")
            }
            on_leave = set(
                DayOff.objects.filter(
                    branch=branch,
                    start_date__lte=today,
                    end_date__gte=today,
                    status="APPROVED",
                ).values_list("employee_id", flat=True)
            )
            lines = [f"📋 {branch.name}", ""]
            for employee in staff:
                if employee.pk in on_leave:
                    lines.append(f"• {employee.full_name}: dam olishda")
                    continue
                record = records.get(employee.pk)
                if record is None:
                    lines.append(f"• {employee.full_name}: kelmadi")
                    continue
                late = int(calculate_late_minutes(record))
                if late > 0:
                    lines.append(f"• {employee.full_name}: keldi ({late} daqiqa kech)")
                else:
                    lines.append(f"• {employee.full_name}: keldi")
            body = "\n".join(lines)
            reviewers = {u.pk: u for u in User.objects.filter(role=Role.OWNER, is_active=True)}
            for m in memberships:
                if m.role == BranchRole.MANAGER and m.user.is_active:
                    reviewers.setdefault(m.user.pk, m.user)
            for reviewer in reviewers.values():
                if not _user_wants_notification(reviewer, "PUSH"):
                    continue
                if _notification_exists(
                    reviewer,
                    branch,
                    NotificationType.SYSTEM,
                    title,
                    body,
                    created_since=timezone.now() - timedelta(hours=20),
                ):
                    continue
                create_notification(
                    recipient=reviewer,
                    branch=branch,
                    type=NotificationType.SYSTEM,
                    title=title,
                    body=body,
                    channel="PUSH",
                    send_telegram=True,
                )
                sent += 1
        return {"digests_sent": sent}
    except Exception as exc:
        logger.exception("send_daily_attendance_digest failed")
        raise self.retry(exc=exc) from exc


def _user_wants_notification(user, channel: str) -> bool:
    """Check if user has notifications enabled for a channel."""
    from apps.notifications.models import NotificationPreference

    pref = NotificationPreference.objects.filter(user=user, channel=channel).first()
    if pref is None:
        return True  # Default enabled
    return pref.is_enabled
