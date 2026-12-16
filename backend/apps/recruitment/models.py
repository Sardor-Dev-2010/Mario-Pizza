"""Recruitment candidates (branch-scoped). No conversion to User without onboarding."""

from django.db import models
from django.db.models import Q

from common.models.base import BaseModel


class CandidateStatus(models.TextChoices):
    NEW = "NEW", "Yangi"
    REVIEWING = "REVIEWING", "Ko‘rib chiqilmoqda"
    INTERVIEW = "INTERVIEW", "Suhbat"
    APPROVED = "APPROVED", "Tasdiqlangan"
    REJECTED = "REJECTED", "Rad etilgan"
    HIRED = "HIRED", "Ishga olingan"


class Candidate(BaseModel):
    full_name = models.CharField(max_length=255)
    phone = models.CharField(max_length=32)
    position = models.CharField(max_length=120)
    branch = models.ForeignKey(
        "branches.Branch", on_delete=models.PROTECT, related_name="candidates"
    )
    status = models.CharField(
        max_length=16, choices=CandidateStatus.choices, default=CandidateStatus.NEW
    )
    notes = models.TextField(blank=True)
    created_by = models.ForeignKey(
        "accounts.User", on_delete=models.PROTECT, related_name="candidates_created"
    )
    converted_employee = models.OneToOneField(
        "accounts.User",
        on_delete=models.SET_NULL,
        related_name="converted_candidate",
        null=True,
        blank=True,
    )

    class Meta:
        db_table = "recruitment_candidate"
        ordering = ["-created_at"]
        constraints = [
            models.CheckConstraint(
                condition=Q(status__in=CandidateStatus.values), name="candidate_status_valid"
            )
        ]
        indexes = [models.Index(fields=["branch", "status"], name="candidate_branch_status_idx")]
