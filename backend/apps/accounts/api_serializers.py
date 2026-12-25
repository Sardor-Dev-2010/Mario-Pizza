"""Serializers for employee management endpoints."""

from rest_framework import serializers

from apps.accounts.models import BranchMembership, User


class BranchMembershipSerializer(serializers.ModelSerializer):
    branch_name = serializers.CharField(source="branch.name", read_only=True)
    branch_timezone = serializers.CharField(source="branch.timezone", read_only=True)

    class Meta:
        model = BranchMembership
        fields = ("id", "branch", "branch_name", "branch_timezone", "role", "is_active")
        read_only_fields = fields


class EmployeeListSerializer(serializers.ModelSerializer):
    branch_ids = serializers.SerializerMethodField()
    membership_count = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = (
            "id",
            "username",
            "full_name",
            "telegram_username",
            "email",
            "role",
            "is_active",
            "date_joined",
            "branch_ids",
            "membership_count",
        )
        read_only_fields = fields

    def get_branch_ids(self, obj) -> list[str]:
        from apps.branches.selectors import get_active_branch_ids

        return sorted(get_active_branch_ids(obj))

    def get_membership_count(self, obj) -> int:
        return obj.branch_memberships.filter(is_active=True).count()


class EmployeeDetailSerializer(serializers.ModelSerializer):
    memberships = BranchMembershipSerializer(many=True, read_only=True)
    branch_ids = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = (
            "id",
            "username",
            "full_name",
            "telegram_id",
            "telegram_username",
            "email",
            "role",
            "is_active",
            "is_staff",
            "date_joined",
            "last_login",
            "branch_ids",
            "memberships",
        )
        read_only_fields = fields

    def get_branch_ids(self, obj) -> list[str]:
        from apps.branches.selectors import get_active_branch_ids

        return sorted(get_active_branch_ids(obj))


class EmployeeUpdateSerializer(serializers.ModelSerializer):
    """Admin-only self-service-safe update (no privileged fields)."""

    class Meta:
        model = User
        fields = ("full_name", "email", "is_active")
        extra_kwargs = {
            "full_name": {"required": False},
            "email": {"required": False},
            "is_active": {"required": False},
        }
