"""Shared Django admin behaviour for branch-scoped business models."""

from django.contrib import admin

from apps.branches.selectors import get_active_branch_ids


class BranchScopedAdmin(admin.ModelAdmin):
    """Limit admin changelists to branches the requesting user can access.

    Django's technical ``is_staff`` flag only grants access to the admin site;
    it must never bypass business branch scoping. Only an explicit Django
    superuser (a separate technical identity, not a business OWNER role) sees
    all branches. ``branch_lookup`` supports related paths such as
    ``record__branch`` for models without a direct branch field.
    """

    branch_lookup = "branch"

    def get_queryset(self, request):
        queryset = super().get_queryset(request)
        if request.user.is_superuser:
            return queryset
        branch_ids = get_active_branch_ids(request.user)
        if not branch_ids:
            return queryset.none()
        # distinct() is required because branch_lookup may traverse a to-many
        # relation (e.g. user__branch_memberships__branch).
        return queryset.filter(**{f"{self.branch_lookup}__in": list(branch_ids)}).distinct()
