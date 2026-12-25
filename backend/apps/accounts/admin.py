"""Admin registration for accounts app models.

Django ``is_staff``/``is_superuser`` are technical admin flags, separate from
the business OWNER/MANAGER/EMPLOYEE roles. Staff users never escape branch
scoping, and technical/identity fields are only shown to Django superusers.
"""

from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as DjangoUserAdmin
from django.db.models import Q

from apps.accounts import models as accounts_models
from apps.branches.selectors import get_active_branch_ids
from common.admin import BranchScopedAdmin


@admin.register(accounts_models.User)
class UserAdmin(DjangoUserAdmin):
    model = accounts_models.User
    list_display = (
        "username",
        "full_name",
        "role",
        "is_active",
        "is_staff",
        "date_joined",
    )
    list_filter = ("role", "is_active", "is_staff")

    def get_search_fields(self, request):
        fields = ("username", "full_name", "email")
        # Telegram ID is PII; only a superuser may search by it.
        return fields + ("telegram_id",) if request.user.is_superuser else fields

    def get_queryset(self, request):
        queryset = super().get_queryset(request)
        if request.user.is_superuser:
            return queryset
        branch_ids = get_active_branch_ids(request.user)
        if not branch_ids:
            return queryset.none()
        return queryset.filter(
            Q(branch_memberships__branch_id__in=list(branch_ids)) | Q(pk=request.user.pk)
        ).distinct()

    def get_fieldsets(self, request, obj=None):
        if obj is None:
            return self.add_fieldsets
        fieldsets = (
            (None, {"fields": ("username", "password")}),
            (
                "Profile",
                {"fields": ("full_name", "email", "role", "is_active")},
            ),
            ("Dates", {"fields": ("last_login", "date_joined")}),
        )
        if request.user.is_superuser:
            fieldsets += (
                (
                    "Technical access",
                    {
                        "fields": (
                            "telegram_id",
                            "is_staff",
                            "is_superuser",
                            "groups",
                            "user_permissions",
                        )
                    },
                ),
            )
        return fieldsets

    def get_readonly_fields(self, request, obj=None):
        readonly = list(super().get_readonly_fields(request, obj))
        if not request.user.is_superuser:
            # Business role and activation are managed by the app, not by staff
            # in the technical admin (prevents privilege escalation).
            readonly += ["role", "is_active"]
        return readonly


@admin.register(accounts_models.EmployeeProfile)
class EmployeeProfileAdmin(BranchScopedAdmin):
    branch_lookup = "user__branch_memberships__branch"
    list_display = ("user", "position", "hire_date", "notes", "created_at", "updated_at")
    search_fields = ("user__username", "user__full_name")


@admin.register(accounts_models.BranchMembership)
class BranchMembershipAdmin(BranchScopedAdmin):
    list_display = ("user", "branch", "role", "is_active", "created_at", "updated_at")
    list_filter = ("branch", "role", "is_active")
