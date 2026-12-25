"""Immutable attendance events, sessions, approvals and manager-recorded breaks."""

from django.db import models
from django.db.models import Q

from common.models.base import BaseModel
from common.validators.geo import validate_latitude, validate_longitude


class AttendanceRecordStatus(models.TextChoices):
    PENDING = "PENDING", "Kutilmoqda"
    OPEN = "OPEN", "Ochiq"
    CLOSED = "CLOSED", "Yopilgan"
    REJECTED = "REJECTED", "Rad etilgan"
    REVIEW = "REVIEW", "Tekshiruvda"


class AttendanceEventType(models.TextChoices):
    CHECK_IN = "CHECK_IN", "Kelish"
    CHECK_OUT = "CHECK_OUT", "Ketish"


class AttendanceEventStatus(models.TextChoices):
    PENDING = "PENDING", "Kutilmoqda"
    APPROVED = "APPROVED", "Tasdiqlangan"
    REJECTED = "REJECTED", "Rad etilgan"


class GPSStatus(models.TextChoices):
    VERIFIED_INSIDE = "VERIFIED_INSIDE", "Geofence ichida"
    OUTSIDE_GEOFENCE = "OUTSIDE_GEOFENCE", "Geofence tashqarisida"
    LOW_ACCURACY = "LOW_ACCURACY", "Past aniqlik"
    LOCATION_PERMISSION_DENIED = "LOCATION_PERMISSION_DENIED", "Joylashuv ruxsati yo'q"
    LOCATION_UNAVAILABLE = "LOCATION_UNAVAILABLE", "Joylashuv mavjud emas"
    LOCATION_REVIEW_REQUIRED = "LOCATION_REVIEW_REQUIRED", "Tekshiruv kerak"


class VerificationStatus(models.TextChoices):
    FACE_VERIFIED = "FACE_VERIFIED", "Yuz tasdiqlangan"
    FACE_FAILED = "FACE_FAILED", "Yuz tasdiqlanmadi"
    LIVENESS_FAILED = "LIVENESS_FAILED", "Liveness xatosi"
    LOCATION_VERIFIED = "LOCATION_VERIFIED", "Joylashuv tasdiqlangan"
    LOCATION_FAILED = "LOCATION_FAILED", "Joylashuv tasdiqlanmadi"
    MANUAL_REVIEW = "MANUAL_REVIEW", "Manual tekshiruv"
    VERIFIED = "VERIFIED", "Tasdiqlangan"


class VerificationMethod(models.TextChoices):
    GPS = "GPS", "GPS"
    FACE_GPS = "FACE_GPS", "Face + GPS"
    MANUAL = "MANUAL", "Manual"
    TELEGRAM = "TELEGRAM", "Telegram"


class ApprovalDecision(models.TextChoices):
    APPROVED = "APPROVED", "Tasdiqlash"
    REJECTED = "REJECTED", "Rad etish"
    REVIEW = "REVIEW", "Tekshiruvga yuborish"


class AttendanceRecord(BaseModel):
    employee = models.ForeignKey(
        "accounts.User", on_delete=models.PROTECT, related_name="attendance_records"
    )
    branch = models.ForeignKey(
        "branches.Branch", on_delete=models.PROTECT, related_name="attendance_records"
    )
    shift = models.ForeignKey(
        "scheduling.Shift",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="attendance_records",
    )
    work_date = models.DateField()
    status = models.CharField(
        max_length=16,
        choices=AttendanceRecordStatus.choices,
        default=AttendanceRecordStatus.PENDING,
    )
    idempotency_key = models.CharField(max_length=64, unique=True)
    # Manager-granted excuse for this day: these minutes are removed from the
    # lateness that fines are calculated on (grace period still applies first).
    excused_minutes = models.PositiveIntegerField(default=0)
    # When the granted excuse window ends. Minutes worked after it are fined.
    excused_until = models.DateTimeField(null=True, blank=True)
    excuse_reason = models.TextField(blank=True)
    excused_by = models.ForeignKey(
        "accounts.User",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="attendance_excuses",
    )
    excused_at = models.DateTimeField(null=True, blank=True)
    # Live location sharing while the employee is checked in. The employee turns
    # it on from the mini app; managers only see fresh pings on the online page.
    location_sharing = models.BooleanField(default=False)
    last_latitude = models.DecimalField(
        max_digits=9, decimal_places=6, null=True, blank=True, validators=[validate_latitude]
    )
    last_longitude = models.DecimalField(
        max_digits=9, decimal_places=6, null=True, blank=True, validators=[validate_longitude]
    )
    last_accuracy_meters = models.PositiveIntegerField(null=True, blank=True)
    last_location_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "attendance_record"
        ordering = ["-work_date", "employee__full_name"]
        constraints = [
            models.UniqueConstraint(
                fields=["employee", "work_date"],
                condition=Q(
                    status__in=[
                        AttendanceRecordStatus.PENDING,
                        AttendanceRecordStatus.OPEN,
                        AttendanceRecordStatus.REVIEW,
                    ]
                ),
                name="attendance_one_active_per_day",
            ),
            models.CheckConstraint(
                condition=Q(status__in=AttendanceRecordStatus.values),
                name="attendance_record_status_valid",
            ),
            models.CheckConstraint(
                condition=Q(excused_minutes__lte=240),
                name="attendance_excused_minutes_max",
            ),
        ]
        indexes = [
            models.Index(fields=["employee", "work_date"], name="attendance_emp_date_idx"),
            models.Index(fields=["branch", "work_date"], name="attendance_branch_date_idx"),
            models.Index(fields=["status"], name="attendance_record_status_idx"),
        ]

    def __str__(self) -> str:
        return f"{self.employee.full_name} — {self.work_date} ({self.status})"


class AttendanceEvent(BaseModel):
    record = models.ForeignKey(
        "attendance.AttendanceRecord", on_delete=models.CASCADE, related_name="events"
    )
    event_type = models.CharField(max_length=16, choices=AttendanceEventType.choices)
    status = models.CharField(
        max_length=16,
        choices=AttendanceEventStatus.choices,
        default=AttendanceEventStatus.PENDING,
    )
    occurred_at = models.DateTimeField()
    latitude = models.DecimalField(
        max_digits=9, decimal_places=6, null=True, blank=True, validators=[validate_latitude]
    )
    longitude = models.DecimalField(
        max_digits=9, decimal_places=6, null=True, blank=True, validators=[validate_longitude]
    )
    gps_accuracy_meters = models.PositiveIntegerField(null=True, blank=True)
    gps_verified = models.BooleanField(default=False)
    gps_status = models.CharField(
        max_length=32,
        choices=GPSStatus.choices,
        default=GPSStatus.LOCATION_UNAVAILABLE,
    )
    distance_meters = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    idempotency_key = models.CharField(max_length=64, unique=True)

    class Meta:
        db_table = "attendance_event"
        ordering = ["record", "occurred_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["record", "event_type"],
                condition=Q(status=AttendanceEventStatus.PENDING),
                name="attendance_one_pending_event_per_type",
            ),
            models.CheckConstraint(
                condition=Q(event_type__in=AttendanceEventType.values),
                name="attendance_event_type_valid",
            ),
            models.CheckConstraint(
                condition=Q(status__in=AttendanceEventStatus.values),
                name="attendance_event_status_valid",
            ),
            models.CheckConstraint(
                condition=Q(gps_status__in=GPSStatus.values),
                name="attendance_gps_status_valid",
            ),
            models.CheckConstraint(
                condition=Q(gps_verified=False)
                | Q(
                    latitude__isnull=False,
                    longitude__isnull=False,
                    gps_accuracy_meters__isnull=False,
                ),
                name="attendance_verified_has_gps",
            ),
        ]
        indexes = [
            models.Index(
                fields=["record", "event_type", "status"], name="attendance_event_lookup_idx"
            ),
            models.Index(fields=["occurred_at"], name="attendance_event_time_idx"),
        ]

    def __str__(self) -> str:
        return f"{self.event_type} {self.record_id} ({self.status})"


class AttendanceApproval(BaseModel):
    event = models.ForeignKey(
        "attendance.AttendanceEvent", on_delete=models.CASCADE, related_name="approvals"
    )
    approver = models.ForeignKey(
        "accounts.User", on_delete=models.PROTECT, related_name="attendance_approvals"
    )
    decision = models.CharField(max_length=16, choices=ApprovalDecision.choices)
    note = models.TextField(blank=True)

    class Meta:
        db_table = "attendance_approval"
        ordering = ["-created_at"]
        constraints = [
            models.CheckConstraint(
                condition=Q(decision__in=ApprovalDecision.values),
                name="attendance_approval_decision_valid",
            )
        ]
        indexes = [
            models.Index(fields=["event", "decision"], name="attendance_approval_event_idx"),
            models.Index(fields=["approver", "created_at"], name="attendance_approval_user_idx"),
        ]

    def __str__(self) -> str:
        return f"{self.approver.full_name}: {self.decision} on {self.event_id}"


class AttendanceVerification(BaseModel):
    """Unified per-event verification record. Never holds face image/template data."""

    event = models.OneToOneField(
        AttendanceEvent, on_delete=models.CASCADE, related_name="verification_record"
    )
    employee = models.ForeignKey(
        "accounts.User", on_delete=models.PROTECT, related_name="attendance_verifications"
    )
    branch = models.ForeignKey(
        "branches.Branch", on_delete=models.PROTECT, related_name="attendance_verifications"
    )
    verification_status = models.CharField(
        max_length=32, choices=VerificationStatus.choices, default=VerificationStatus.MANUAL_REVIEW
    )
    verification_method = models.CharField(
        max_length=24, choices=VerificationMethod.choices, default=VerificationMethod.GPS
    )
    face_verification_status = models.CharField(max_length=32, blank=True, default="NOT_RUN")
    gps_verification_status = models.CharField(
        max_length=32, choices=GPSStatus.choices, default=GPSStatus.LOCATION_UNAVAILABLE
    )
    reviewed_by = models.ForeignKey(
        "accounts.User",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="attendance_verification_reviews",
    )
    reviewed_at = models.DateTimeField(null=True, blank=True)
    review_reason = models.TextField(blank=True)

    class Meta:
        db_table = "attendance_verification"
        ordering = ["-created_at"]
        constraints = [
            models.CheckConstraint(
                condition=Q(verification_status__in=VerificationStatus.values),
                name="attendance_verification_status_valid",
            ),
            models.CheckConstraint(
                condition=Q(gps_verification_status__in=GPSStatus.values),
                name="attendance_verification_gps_valid",
            ),
        ]
        indexes = [
            models.Index(fields=["employee", "created_at"], name="attendance_verif_emp_idx"),
            models.Index(fields=["branch", "verification_status"], name="attendance_verif_br_idx"),
        ]

    def __str__(self) -> str:
        return f"{self.employee.full_name} {self.verification_status}"


class ExcuseRequestStatus(models.TextChoices):
    PENDING = "PENDING", "Kutilmoqda"
    APPROVED = "APPROVED", "Tasdiqlangan"
    REJECTED = "REJECTED", "Rad etilgan"
    CANCELLED = "CANCELLED", "Bekor qilingan"


class ExcuseRequest(BaseModel):
    """Employee-initiated permission request for one work day.

    An approved request removes its minutes from the lateness that fines are
    calculated on; the manager never has to edit the attendance record by hand.
    """

    employee = models.ForeignKey(
        "accounts.User", on_delete=models.PROTECT, related_name="excuse_requests"
    )
    branch = models.ForeignKey(
        "branches.Branch", on_delete=models.PROTECT, related_name="excuse_requests"
    )
    work_date = models.DateField()
    minutes = models.PositiveIntegerField()
    reason = models.TextField()
    status = models.CharField(
        max_length=16, choices=ExcuseRequestStatus.choices, default=ExcuseRequestStatus.PENDING
    )
    reviewed_by = models.ForeignKey(
        "accounts.User",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="reviewed_excuse_requests",
    )
    reviewed_at = models.DateTimeField(null=True, blank=True)
    review_note = models.TextField(blank=True)

    class Meta:
        db_table = "attendance_excuse_request"
        ordering = ["-work_date", "-created_at"]
        constraints = [
            models.CheckConstraint(
                condition=Q(minutes__gt=0) & Q(minutes__lte=240),
                name="attendance_excuse_minutes_range",
            ),
            models.CheckConstraint(
                condition=Q(status__in=ExcuseRequestStatus.values),
                name="attendance_excuse_status_valid",
            ),
            models.CheckConstraint(
                condition=~Q(reason=""), name="attendance_excuse_reason_required"
            ),
            # At most one live request per employee and day (pending or approved).
            models.UniqueConstraint(
                fields=["employee", "work_date"],
                condition=Q(status__in=["PENDING", "APPROVED"]),
                name="attendance_one_active_excuse_per_day",
            ),
        ]
        indexes = [
            models.Index(fields=["branch", "status"], name="attendance_excuse_branch_idx"),
            models.Index(fields=["employee", "work_date"], name="attendance_excuse_emp_idx"),
        ]

    def __str__(self) -> str:
        return f"{self.employee_id} {self.work_date}: {self.minutes} min [{self.status}]"


class BreakRecord(BaseModel):
    attendance = models.ForeignKey(
        "attendance.AttendanceRecord", on_delete=models.CASCADE, related_name="breaks"
    )
    start_at = models.DateTimeField()
    end_at = models.DateTimeField(null=True, blank=True)
    is_paid = models.BooleanField(default=False)
    recorded_by = models.ForeignKey(
        "accounts.User", on_delete=models.PROTECT, related_name="recorded_breaks"
    )
    notes = models.TextField(blank=True)

    class Meta:
        db_table = "attendance_break"
        ordering = ["attendance", "start_at"]
        constraints = [
            models.CheckConstraint(
                condition=Q(end_at__isnull=True) | Q(end_at__gt=models.F("start_at")),
                name="attendance_break_end_after_start",
            ),
            models.UniqueConstraint(
                fields=["attendance"],
                condition=Q(end_at__isnull=True),
                name="attendance_one_active_break_per_session",
            ),
        ]
        indexes = [
            models.Index(fields=["attendance", "start_at"], name="attendance_break_session_idx")
        ]

    def __str__(self) -> str:
        return f"Break {self.start_at:%Y-%m-%d %H:%M} ({'paid' if self.is_paid else 'unpaid'})"
