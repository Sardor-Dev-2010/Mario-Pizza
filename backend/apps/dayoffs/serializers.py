"""DayOff read/write serializers (explicit contracts, no mass assignment)."""

from rest_framework import serializers

from apps.dayoffs.models import DayOff


class DayOffSerializer(serializers.ModelSerializer):
    employee_name = serializers.CharField(source="employee.full_name", read_only=True)
    branch_name = serializers.CharField(source="branch.name", read_only=True)
    department_name = serializers.CharField(source="department.name", read_only=True, default=None)
    created_by_name = serializers.CharField(
        source="created_by.full_name", read_only=True, default=None
    )
    reviewed_by_name = serializers.CharField(
        source="reviewed_by.full_name", read_only=True, default=None
    )

    class Meta:
        model = DayOff
        fields = (
            "id",
            "employee",
            "employee_name",
            "branch",
            "branch_name",
            "department",
            "department_name",
            "start_date",
            "end_date",
            "day_off_type",
            "status",
            "reason",
            "created_by",
            "created_by_name",
            "reviewed_by",
            "reviewed_by_name",
            "reviewed_at",
            "created_at",
            "updated_at",
        )
        read_only_fields = (
            "id",
            "department",
            "status",
            "created_by",
            "reviewed_by",
            "reviewed_at",
            "created_at",
            "updated_at",
        )


class DayOffWriteSerializer(serializers.Serializer):
    """Create/update payload; status and reviewers are never client-writable."""

    employee = serializers.UUIDField(required=False)
    branch = serializers.UUIDField(required=False, allow_null=True, default=None)
    start_date = serializers.DateField()
    end_date = serializers.DateField()
    day_off_type = serializers.ChoiceField(
        choices=DayOff._meta.get_field("day_off_type").choices, required=False
    )
    reason = serializers.CharField(required=False, allow_blank=True, default="")
