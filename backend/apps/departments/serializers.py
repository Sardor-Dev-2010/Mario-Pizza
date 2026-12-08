"""Department read/write serializers (explicit contracts)."""

from rest_framework import serializers

from apps.departments.models import Department


class DepartmentSerializer(serializers.ModelSerializer):
    branch_name = serializers.CharField(source="branch.name", read_only=True, default=None)
    employee_count = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = Department
        fields = (
            "id",
            "name",
            "description",
            "branch",
            "branch_name",
            "is_active",
            "employee_count",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("id", "created_at", "updated_at")


class DepartmentWriteSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=120, allow_blank=False)
    description = serializers.CharField(required=False, allow_blank=True, default="")
    branch = serializers.UUIDField(required=False, allow_null=True, default=None)
    is_active = serializers.BooleanField(required=False, default=True)
