"""Serializers for branch management read endpoints."""

from rest_framework import serializers

from apps.branches.models import AttendancePolicy, Branch, Geofence


class GeofenceSerializer(serializers.ModelSerializer):
    class Meta:
        model = Geofence
        fields = ("id", "name", "latitude", "longitude", "radius_meters", "is_active")
        read_only_fields = fields


class AttendancePolicySerializer(serializers.ModelSerializer):
    class Meta:
        model = AttendancePolicy
        fields = (
            "id",
            "grace_period_minutes",
            "require_gps",
            "max_gps_accuracy_meters",
            "effective_from",
            "effective_to",
            "is_active",
        )
        read_only_fields = fields


class BranchListSerializer(serializers.ModelSerializer):
    employee_count = serializers.SerializerMethodField()
    geofence_count = serializers.SerializerMethodField()

    class Meta:
        model = Branch
        fields = (
            "id",
            "name",
            "timezone",
            "address",
            "is_active",
            "employee_count",
            "geofence_count",
        )
        read_only_fields = fields

    def get_employee_count(self, obj):
        return obj.memberships.filter(is_active=True).count()

    def get_geofence_count(self, obj):
        return obj.geofences.filter(is_active=True).count()


class BranchDetailSerializer(serializers.ModelSerializer):
    geofences = GeofenceSerializer(many=True, read_only=True)
    policies = AttendancePolicySerializer(many=True, read_only=True)
    employee_count = serializers.SerializerMethodField()

    class Meta:
        model = Branch
        fields = (
            "id",
            "name",
            "timezone",
            "address",
            "is_active",
            "employee_count",
            "geofences",
            "policies",
            "created_at",
            "updated_at",
        )
        read_only_fields = fields

    def get_employee_count(self, obj):
        return obj.memberships.filter(is_active=True).count()


class BranchWriteSerializer(serializers.ModelSerializer):
    class Meta:
        model = Branch
        fields = ("name", "timezone", "address", "is_active")
        extra_kwargs = {
            "name": {"required": True},
            "timezone": {"required": False},
            "address": {"required": False},
            "is_active": {"required": False},
        }
