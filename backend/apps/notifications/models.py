"""In-app and channel notifications with per-user delivery preferences."""

from django.db import models
from django.db.models import Q

from common.models.base import BaseModel


class NotificationType(models.TextChoices):
    SHIFT_REMINDER = "SHIFT_REMINDER", "Shift reminder"
    ATTENDANCE_APPROVED = "ATTENDANCE_APPROVED", "Attendance approved"
    ATTENDANCE_REJECTED = "ATTENDANCE_REJECTED", "Attendance rejected"
    TASK_ASSIGNED = "TASK_ASSIGNED", "Task assigned"
    TASK_SUBMITTED = "TASK_SUBMITTED", "Task submitted for review"
    TASK_REJECTED = "TASK_REJECTED", "Task rejected"
    TASK_COMPLETED = "TASK_COMPLETED", "Task completed"
    TASK_CANCELLED = "TASK_CANCELLED", "Task cancelled"
    DAY_OFF = "DAY_OFF", "Day-off"
    ADVANCE = "ADVANCE", "Advance"
    BONUS = "BONUS", "Bonus"
    PENALTY = "PENALTY", "Penalty"
    PAYROLL = "PAYROLL", "Payroll"
    VERIFICATION = "VERIFICATION", "Attendance verification"
    MANUAL_REVIEW = "MANUAL_REVIEW", "Manual review required"
    EMPLOYEE_CREATED = "EMPLOYEE_CREATED", "Employee created"
    TEMPORARY_PASSWORD = "TEMPORARY_PASSWORD", "Temporary password"
    FACE_ENROLLMENT = "FACE_ENROLLMENT", "Face enrollment"
    FACE_VERIFICATION = "FACE_VERIFICATION", "Face verification"
    SYSTEM = "SYSTEM", "System"


class NotificationChannel(models.TextChoices):
    IN_APP = "IN_APP", "In-app"
    EMAIL = "EMAIL", "Email"
    SMS = "SMS", "SMS"
    PUSH = "PUSH", "Push"


class NotificationStatus(models.TextChoices):
    PENDING = "PENDING", "Pending"
    SENT = "SENT", "Sent"
    FAILED = "FAILED", "Failed"


class Notification(BaseModel):
    recipient = models.ForeignKey(
        "accounts.User", on_delete=models.PROTECT, related_name="notifications"
    )
    branch = models.ForeignKey(
        "branches.Branch", on_delete=models.PROTECT, related_name="notifications"
    )
    type = models.CharField(max_length=32, choices=NotificationType.choices)
    title = models.CharField(max_length=255)
    body = models.TextField(blank=True)
    channel = models.CharField(
        max_length=16, choices=NotificationChannel.choices, default=NotificationChannel.IN_APP
    )
    status = models.CharField(
        max_length=16, choices=NotificationStatus.choices, default=NotificationStatus.PENDING
    )
    read_at = models.DateTimeField(null=True, blank=True)
    # Telegram delivery tracking (Phase 19). Kept separate from in-app read state.
    retry_count = models.PositiveIntegerField(default=0)
    error_category = models.CharField(max_length=32, blank=True)
    telegram_message_id = models.BigIntegerField(null=True, blank=True)
    delivered_at = models.DateTimeField(null=True, blank=True)
    # Optional action target so Telegram messages can carry approve/reject buttons.
    action_type = models.CharField(max_length=32, blank=True, default="")
    action_object_id = models.CharField(max_length=64, blank=True, default="")

    class Meta:
        db_table = "notifications_notification"
        ordering = ["-created_at"]
        constraints = [
            models.CheckConstraint(
                condition=Q(status__in=NotificationStatus.values),
                name="notifications_status_valid",
            )
        ]
        indexes = [
            models.Index(
                fields=["recipient", "status", "read_at"],
                name="notifications_recipient_idx",
            )
        ]

    def __str__(self) -> str:
        return f"{self.type}: {self.title} ({self.status})"


class NotificationPreference(BaseModel):
    user = models.ForeignKey(
        "accounts.User", on_delete=models.PROTECT, related_name="notification_preferences"
    )
    channel = models.CharField(max_length=16, choices=NotificationChannel.choices)
    is_enabled = models.BooleanField(default=True)

    class Meta:
        db_table = "notifications_preference"
        ordering = ["user__username", "channel"]
        constraints = [
            models.UniqueConstraint(
                fields=["user", "channel"],
                name="notifications_user_channel_uniq",
            ),
            models.CheckConstraint(
                condition=Q(channel__in=NotificationChannel.values),
                name="notifications_pref_channel_valid",
            ),
        ]
        indexes = [models.Index(fields=["user", "channel"], name="notifications_pref_user_idx")]
