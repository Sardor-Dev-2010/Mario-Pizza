"""Admin registration for audit app models."""

from django.contrib import admin

from apps.audit import models as audit_models
from common.admin import BranchScopedAdmin
from common.exceptions.domain import AuditLogImmutableError


@admin.register(audit_models.AuditLog)
class AuditLogAdmin(BranchScopedAdmin):
    """Audit log is append-only: no add, change or delete operations are exposed."""

    list_display = (
        "action",
        "entity_type",
        "entity_id",
        "actor",
        "branch",
        "created_at",
        "updated_at",
    )
    search_fields = ("action", "entity_type", "entity_id", "actor__username")
    # Append-only: the model guards mutation, the admin hides the actions.
    actions = ()

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False

    def save_model(self, request, obj, form, change):
        raise AuditLogImmutableError("AuditLog entries are append-only and cannot be updated.")

    def delete_model(self, request, obj):
        raise AuditLogImmutableError("AuditLog entries are append-only and cannot be deleted.")

    def get_queryset(self, request):
        return super().get_queryset(request)
