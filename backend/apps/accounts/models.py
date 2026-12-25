"""Identity and employee domain models.

Identity decisions (Phase 2):
- `username` is the stable, always-present, unique authentication identifier and therefore
  `USERNAME_FIELD`. It allows web-only users to exist without a Telegram identity.
- `telegram_id` stays unique but nullable: PostgreSQL permits multiple NULLs, which is exactly
  what web-only accounts need. Telegram users are created through `create_telegram_user()`,
  which derives a deterministic username `tg_<telegram_id>`.
- `email` remains optional contact data for Telegram users and a credential for future web login.
- Role values are validated by both `Role` choices and a database CHECK constraint.
"""

import uuid

from django.contrib.auth.models import AbstractBaseUser, PermissionsMixin
from django.db import models
from django.db.models import Q

from apps.accounts.managers import UserManager
from common.models.base import BaseModel


class Role(models.TextChoices):
    """Exactly three business roles. No extra roles exist."""

    EMPLOYEE = "EMPLOYEE", "Xodim"
    MANAGER = "MANAGER", "Menejer"
    OWNER = "OWNER", "Biznes egasi"


# Only OWNER has global business authority.
BUSINESS_OWNER_ROLES = (Role.OWNER,)


class User(AbstractBaseUser, PermissionsMixin):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    username = models.CharField(max_length=64, unique=True)
    telegram_id = models.BigIntegerField(unique=True, null=True, blank=True)
    telegram_username = models.CharField(max_length=64, blank=True)
    full_name = models.CharField(max_length=255)
    email = models.EmailField(unique=True, null=True, blank=True)
    phone = models.CharField(max_length=20, unique=True, null=True, blank=True)
    role = models.CharField(max_length=16, choices=Role.choices, default=Role.EMPLOYEE)
    must_change_password = models.BooleanField(default=False)
    temporary_password_expires_at = models.DateTimeField(null=True, blank=True)
    password_version = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)
    date_joined = models.DateTimeField(auto_now_add=True)

    USERNAME_FIELD = "username"
    REQUIRED_FIELDS = ["full_name"]

    objects = UserManager()

    class Meta:
        db_table = "accounts_user"
        ordering = ["full_name"]
        constraints = [
            models.CheckConstraint(
                condition=Q(role__in=Role.values), name="accounts_user_role_valid"
            ),
            models.CheckConstraint(
                condition=~Q(username=""), name="accounts_user_username_nonempty"
            ),
        ]
        indexes = [models.Index(fields=["role", "is_active"], name="accounts_user_role_idx")]

    def __str__(self) -> str:
        return self.full_name or self.username


class EmploymentStatus(models.TextChoices):
    ACTIVE = "ACTIVE", "Faol"
    INACTIVE = "INACTIVE", "Faol emas"
    SUSPENDED = "SUSPENDED", "To‘xtatilgan"
    TERMINATED = "TERMINATED", "Ishdan chiqarilgan"


class WorkScheduleType(models.TextChoices):
    """Onboarding shift pattern (reference: Ish vaqti turlari)."""

    STANDARD = "STANDARD", "Oddatiy ish vaqti"
    SPECIAL = "SPECIAL", "Maxsus ish vaqti"
    FLEXIBLE = "FLEXIBLE", "Erkin ish vaqti"
    SHIFT = "SHIFT", "Smena asosida"
    CYCLE = "CYCLE", "Sikl asosida"


class EmployeeProfile(BaseModel):
    user = models.OneToOneField(
        "accounts.User",
        on_delete=models.PROTECT,
        related_name="employee_profile",
    )
    position = models.CharField(max_length=120)
    hire_date = models.DateField()
    notes = models.TextField(blank=True)
    phone = models.CharField(max_length=32, blank=True)
    additional_phone = models.CharField(max_length=32, blank=True)
    birth_date = models.DateField(null=True, blank=True)
    # Onboarding details from the reference employee-creation form.
    avatar_preset = models.CharField(max_length=24, blank=True)
    # 256px JPEG data URL (~15 KB): small enough to travel with the profile JSON,
    # so no media volume or nginx route is needed on any deployment.
    avatar_data = models.TextField(blank=True)
    employee_id_number = models.CharField(max_length=64, blank=True)
    workplace = models.CharField(max_length=255, blank=True)
    work_schedule_type = models.CharField(
        max_length=16, choices=WorkScheduleType.choices, default=WorkScheduleType.STANDARD
    )
    lunch_break = models.CharField(max_length=16, blank=True)
    penalty_bonus_template = models.CharField(max_length=32, blank=True)
    rest_day_pay_enabled = models.BooleanField(default=False)
    # Commission-based staff (e.g. waiters earning a share of branch revenue).
    # When set, no salary deductions/fines are applied for rest days or leaving
    # the premises. The percentage is recorded for payroll revenue-share output.
    commission_percent = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    # Couriers work on the road all day: their check-in/out is auto-approved
    # even when GPS is outside the branch geofence.
    is_courier = models.BooleanField(default=False)
    # Default working pattern captured at onboarding; scheduling builds shifts from it.
    work_start = models.TimeField(null=True, blank=True)
    work_end = models.TimeField(null=True, blank=True)
    work_days = models.CharField(max_length=20, blank=True)  # ISO weekdays: "1,2,3,4,5"
    employment_status = models.CharField(
        max_length=16,
        choices=EmploymentStatus.choices,
        default=EmploymentStatus.ACTIVE,
    )
    # Explicit assignment only: never backfilled, cleared when the department
    # row disappears. NULL means "no department", never inferred.
    department = models.ForeignKey(
        "departments.Department",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="employee_profiles",
    )

    class Meta:
        db_table = "accounts_employee_profile"
        ordering = ["user__full_name"]
        constraints = [
            models.CheckConstraint(
                condition=Q(employment_status__in=EmploymentStatus.values),
                name="accounts_profile_employment_status_valid",
            )
        ]
        indexes = [models.Index(fields=["employment_status"], name="acc_profile_status_idx")]

    def __str__(self) -> str:
        return f"{self.user.full_name} — {self.position}"


class BranchRole(models.TextChoices):
    """Branch membership level (not a user role). Only MEMBER / MANAGER."""

    MEMBER = "MEMBER", "Xodim"
    MANAGER = "MANAGER", "Menejer"


class BranchMembership(BaseModel):
    """Explicit branch assignment. Managers get branch-scoped authority only here."""

    user = models.ForeignKey(
        "accounts.User", on_delete=models.CASCADE, related_name="branch_memberships"
    )
    branch = models.ForeignKey(
        "branches.Branch", on_delete=models.CASCADE, related_name="memberships"
    )
    role = models.CharField(max_length=16, choices=BranchRole.choices, default=BranchRole.MEMBER)
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = "accounts_branch_membership"
        ordering = ["branch__name", "user__full_name"]
        constraints = [
            models.UniqueConstraint(
                fields=["user", "branch"],
                condition=Q(is_active=True),
                name="accounts_membership_one_active_per_branch",
            ),
            models.CheckConstraint(
                condition=Q(role__in=BranchRole.values), name="accounts_membership_role_valid"
            ),
        ]
        indexes = [
            models.Index(fields=["branch", "role"], name="acc_membership_branch_role_idx"),
            models.Index(fields=["user", "is_active"], name="accounts_membership_user_idx"),
        ]

    def __str__(self) -> str:
        return f"{self.user.full_name} @ {self.branch_id} ({self.role})"


class InvitationStatus(models.TextChoices):
    PENDING_INVITATION = "PENDING_INVITATION", "Kutmoqda"
    INVITED = "INVITED", "Taklif yuborildi"
    ACTIVE = "ACTIVE", "Faol"
    EXPIRED = "EXPIRED", "Muddati tugagan"
    REVOKED = "REVOKED", "Bekor qilingan"


class EmployeeInvitation(BaseModel):
    """One-time, hashed invitation linking a Telegram identity to an existing employee.

    Only the SHA-256 hash of the raw token is stored. Raw token is returned once at
    creation and never logged. Consumption is atomic and single-use.
    """

    employee = models.OneToOneField(
        "accounts.User",
        on_delete=models.CASCADE,
        related_name="invitation",
        limit_choices_to={"role": Role.EMPLOYEE},
    )
    token_hash = models.CharField(max_length=64, unique=True)
    branch = models.ForeignKey(
        "branches.Branch", on_delete=models.PROTECT, related_name="invitations"
    )
    created_by = models.ForeignKey(
        "accounts.User", on_delete=models.PROTECT, related_name="issued_invitations"
    )
    expires_at = models.DateTimeField()
    used_at = models.DateTimeField(null=True, blank=True)
    revoked_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "accounts_employee_invitation"
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"invite:{self.employee_id}"

    @property
    def status(self) -> str:
        from django.utils import timezone

        if self.revoked_at:
            return InvitationStatus.REVOKED
        if self.used_at:
            return InvitationStatus.ACTIVE
        if self.expires_at <= timezone.now():
            return InvitationStatus.EXPIRED
        return InvitationStatus.INVITED
