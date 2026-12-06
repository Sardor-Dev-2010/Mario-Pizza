"""Shared Django admin behaviour for branch-scoped business models."""

from django.contrib import admin

from apps.branches.selectors import get_active_branch_ids


class BranchScopedAdmin(admin.ModelAdmin):
    """Limit admin changelist querysets to branches the requesting user can access."""

    def get_queryset(self, request):
        queryset = super().get_queryset(request)
        if not hasattr(self.model, "branch"):
            return queryset
        if request.user.is_superuser or request.user.is_staff:
            return queryset
        branch_ids = get_active_branch_ids(request.user)
        if not branch_ids:
            return queryset.none()
        return queryset.filter(branch_id__in=list(branch_ids))
