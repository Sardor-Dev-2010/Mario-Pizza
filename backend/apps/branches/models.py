"""Branch, geofence and attendance policy models."""

from django.db import models
from django.db.models import F, Q
from django.utils import timezone

from common.models.base import BaseModel
from common.validators.geo import (
    validate_latitude,
    validate_longitude,
    validate_positive_meters,
)
from common.validators.timezone import validate_branch_timezone


class Branch(BaseModel):
    name = models.CharField(max_length=120, unique=True)
    timezone = models.CharField(
        max_length=64,
        default="Asia/Tashkent",
        validators=[validate_branch_timezone],
    )
    address = models.TextField(blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = "branches_branch"
        ordering = ["name"]
        constraints = [
            models.CheckConstraint(
                condition=~Q(timezone=""), name="branches_branch_timezone_nonempty"
            )
        ]
        indexes = [models.Index(fields=["is_active"], name="branches_branch_active_idx")]

    def __str__(self) -> str:
        return self.name


class Geofence(BaseModel):
    branch = models.ForeignKey(
        "branches.Branch", on_delete=models.CASCADE, related_name="geofences"
    )
    name = models.CharField(max_length=120)
    latitude = models.DecimalField(max_digits=9, decimal_places=6, validators=[validate_latitude])
    longitude = models.DecimalField(max_digits=9, decimal_places=6, validators=[validate_longitude])
    radius_meters = models.PositiveIntegerField(validators=[validate_positive_meters])
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = "branches_geofence"
        ordering = ["branch__name", "name"]
        constraints = [
            models.UniqueConstraint(
                fields=["branch", "name"], name="branches_geofence_branch_name_uniq"
            ),
            models.CheckConstraint(
                condition=Q(latitude__gte=-90, latitude__lte=90),
                name="branches_geofence_latitude_range",
            ),
            models.CheckConstraint(
                condition=Q(longitude__gte=-180, longitude__lte=180),
                name="branches_geofence_longitude_range",
            ),
            models.CheckConstraint(
                condition=Q(radius_meters__gt=0), name="branches_geofence_radius_positive"
            ),
        ]
        indexes = [
            models.Index(fields=["branch", "is_active"], name="branches_geofence_active_idx")
        ]

    def __str__(self) -> str:
        return f"{self.branch.name} — {self.name}"


class AttendancePolicy(BaseModel):
    branch = models.ForeignKey(
        "branches.Branch", on_delete=models.CASCADE, related_name="attendance_policies"
    )
    grace_period_minutes = models.PositiveIntegerField(default=10)
    require_gps = models.BooleanField(default=True)
    max_gps_accuracy_meters = models.PositiveIntegerField(default=100)
    effective_from = models.DateTimeField(default=timezone.now)
    effective_to = models.DateTimeField(null=True, blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = "branches_attendance_policy"
        ordering = ["branch__name", "-effective_from"]
        constraints = [
            models.UniqueConstraint(
                fields=["branch"],
                condition=Q(is_active=True),
                name="branches_policy_one_active_per_branch",
            ),
            models.CheckConstraint(
                condition=Q(grace_period_minutes__lte=240),
                name="branches_policy_grace_max",
            ),
            models.CheckConstraint(
                condition=Q(effective_to__isnull=True) | Q(effective_to__gt=F("effective_from")),
                name="branches_policy_effective_range",
            ),
        ]
        indexes = [
            models.Index(fields=["branch", "effective_from"], name="branches_policy_effective_idx")
        ]

    def __str__(self) -> str:
        return f"{self.branch.name} policy ({self.grace_period_minutes} min grace)"
