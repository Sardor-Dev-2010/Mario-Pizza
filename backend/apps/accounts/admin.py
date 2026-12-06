"""Admin registration for accounts app models."""

from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as DjangoUserAdmin

from apps.accounts import models as accounts_models


@admin.register(accounts_models.User)
class UserAdmin(DjangoUserAdmin):
    model = accounts_models.User
    list_display = (
        "username",
        "telegram_id",
        "full_name",
        "role",
        "is_active",
        "is_staff",
        "date_joined",
    )
    list_filter = ("role", "is_active", "is_staff")
    search_fields = ("username", "telegram_id", "full_name", "email")
    fieldsets = (
        (None, {"fields": ("username", "password")}),
        (
            "Profile",
            {
                "fields": (
                    "full_name",
                    "telegram_id",
                    "email",
                    "role",
                    "is_active",
                    "is_staff",
                    "is_superuser",
                    "groups",
                    "user_permissions",
                )
            },
        ),
        ("Dates", {"fields": ("last_login", "date_joined")}),
    )


@admin.register(accounts_models.EmployeeProfile)
class EmployeeProfileAdmin(admin.ModelAdmin):
    list_display = ("user", "position", "hire_date", "notes", "created_at", "updated_at")
    search_fields = ("user__username", "user__full_name")


@admin.register(accounts_models.BranchMembership)
class BranchMembershipAdmin(admin.ModelAdmin):
    list_display = ("user", "branch", "role", "is_active", "created_at", "updated_at")
    list_filter = ("branch", "role", "is_active")
