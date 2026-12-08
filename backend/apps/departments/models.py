"""Departments: soft-deletable org units bound to one branch or company-wide.

Departments are never hard-deleted through the API. Existing employees are
never auto-assigned; assignment happens explicitly through the employee update
endpoint with server-side validation.
"""

from django.db import models
from django.db.models import Q

from common.models.base import BaseModel


class Department(BaseModel):
    name = models.CharField(max_length=120)
    description = models.TextField(blank=True)
    # NULL = company-wide department visible across branches.
    branch = models.ForeignKey(
        "branches.Branch",
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="departments",
    )
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = "departments_department"
        ordering = ["name"]
        constraints = [
            models.UniqueConstraint(
                fields=["branch", "name"],
                condition=Q(is_active=True) & Q(branch__isnull=False),
                name="dept_active_name_per_branch",
            ),
            models.UniqueConstraint(
                fields=["name"],
                condition=Q(is_active=True) & Q(branch__isnull=True),
                name="dept_active_global_name_unique",
            ),
            models.CheckConstraint(condition=~Q(name=""), name="dept_name_required"),
        ]
        indexes = [
            models.Index(fields=["branch", "is_active"], name="dept_branch_active_idx"),
        ]

    def __str__(self) -> str:
        scope = self.branch.name if self.branch_id else "Butun kompaniya"
        return f"{self.name} ({scope})"
