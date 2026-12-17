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
    frame = serializers.CharField(write_only=True, required=False, allow_blank=True)
    # Real providers: the frame comes from a completed AWS liveness session and
    # is read from server-side cache; the client never sends it a second time.
    liveness_session_id = serializers.UUIDField(write_only=True, required=False)


class FaceLivenessSessionSerializer(serializers.Serializer):
    session_id = serializers.CharField()
    authorization_token = serializers.CharField()
    region = serializers.CharField()


class FaceLivenessCredentialsInputSerializer(serializers.Serializer):
    session_id = serializers.UUIDField()


class FaceLivenessCredentialsSerializer(serializers.Serializer):
    access_key_id = serializers.CharField()
    secret_access_key = serializers.CharField()
    session_token = serializers.CharField()
    expiration = serializers.DateTimeField()


class FaceLivenessResultInputSerializer(serializers.Serializer):
    session_id = serializers.UUIDField()


class FaceLivenessResultSerializer(serializers.Serializer):
    session_id = serializers.UUIDField()
    real = serializers.BooleanField()
    liveness_decision = serializers.CharField()


class BiometricConsentGrantSerializer(serializers.Serializer):
    consent_given = serializers.BooleanField(required=True)

    def validate_consent_given(self, value: bool) -> bool:
        if not value:
            raise serializers.ValidationError(
                "Biometrik ma’lumotlar bo‘yicha alohida rozilik shart."
            )
        return value


class BiometricConsentSerializer(serializers.Serializer):
    employee_id = serializers.UUIDField()
    consent_version = serializers.CharField(allow_blank=True)
    consent_status = serializers.CharField()
    consent_text_hash = serializers.CharField(allow_blank=True)
    consented_at = serializers.DateTimeField(allow_null=True)
    withdrawn_at = serializers.DateTimeField(allow_null=True)
    consent_method = serializers.CharField(allow_blank=True)
    created_at = serializers.DateTimeField(allow_null=True)
    updated_at = serializers.DateTimeField(allow_null=True)
    consent_active = serializers.BooleanField()
    has_template = serializers.BooleanField()
    consent_text = serializers.CharField()
    retention_text = serializers.CharField(allow_blank=True)
    refusal_text = serializers.CharField(allow_blank=True)
    manual_fallback = serializers.CharField()
    deletion_explanation = serializers.CharField()
