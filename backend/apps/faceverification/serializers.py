"""Face API serializers. Raw frames are write-only and never returned."""

from rest_framework import serializers

from apps.faceverification.models import FaceEnrollment, FaceVerificationResult


class FaceEnrollmentSerializer(serializers.ModelSerializer):
    has_template = serializers.SerializerMethodField()

    class Meta:
        model = FaceEnrollment
        fields = ("status", "enrolled_at", "revoked_at", "has_template")
        read_only_fields = fields

    def get_has_template(self, obj: FaceEnrollment) -> bool:
        return bool(obj.template_reference)


class FaceEnrollInputSerializer(serializers.Serializer):
    frame = serializers.CharField(write_only=True)


class FaceVerificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = FaceVerificationResult
        fields = ("status", "liveness_status", "reason", "created_at")
        read_only_fields = fields


class FaceVerifyInputSerializer(serializers.Serializer):
    event_id = serializers.UUIDField()
    frame = serializers.CharField(write_only=True)
