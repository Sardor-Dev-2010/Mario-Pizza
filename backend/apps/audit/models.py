"""Append-only audit log with immutable updates and deletes."""

from django.db import models

from common.exceptions.domain import AuditLogImmutableError
from common.models.base import BaseModel


class AuditLogQuerySet(models.QuerySet):
    def delete(self):
        raise AuditLogImmutableError("AuditLog entries are append-only and cannot be deleted.")


class AuditLogManager(models.Manager.from_queryset(AuditLogQuerySet)):
    pass


class AuditLog(BaseModel):
    actor = models.ForeignKey(
        "accounts.User",
        on_delete=models.PROTECT,
        related_name="audit_logs",
        null=True,
        blank=True,
    )
    action = models.CharField(max_length=128)
    entity_type = models.CharField(max_length=64)
    entity_id = models.CharField(max_length=64)
    payload = models.JSONField(default=dict, blank=True)
    branch = models.ForeignKey(
        "branches.Branch",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="audit_logs",
    )

    objects = AuditLogManager()

    class Meta:
        db_table = "audit_audit_log"
        ordering = ["-created_at"]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(action__isnull=False) & models.Q(entity_type__isnull=False),
                name="audit_log_action_entity_valid",
            )
        ]

    def save(self, *args, **kwargs):
        if not self._state.adding and self.pk is not None:
            raise AuditLogImmutableError("AuditLog entries are append-only and cannot be updated.")
        super().save(*args, **kwargs)

    def delete(self, *args, **kwargs):
        raise AuditLogImmutableError("AuditLog entries are append-only and cannot be deleted.")

    def __str__(self) -> str:
        return f"{self.action} {self.entity_type}:{self.entity_id}"
