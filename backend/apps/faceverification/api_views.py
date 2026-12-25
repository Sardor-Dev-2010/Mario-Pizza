"""Face enrollment and verification API. Consent gates every operation."""

import base64
import binascii
import logging
from pathlib import Path

from django.conf import settings
from django.core.cache import cache
from django.core.exceptions import ImproperlyConfigured
from django.db import models
from django.shortcuts import get_object_or_404
from drf_spectacular.utils import extend_schema
from rest_framework import serializers
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import Role, User
from apps.accounts.services.employee import assert_employee_view
from apps.attendance.models import AttendanceEvent
from apps.faceverification.adapters import get_face_adapter
from apps.faceverification.consent import load_consent_text
from apps.faceverification.models import (
    BiometricConsent,
    ConsentStatus,
    EnrollmentStatus,
    FaceEnrollment,
    FaceVerificationResult,
    VerificationStatus,
)
from apps.faceverification.serializers import (
    BiometricConsentGrantSerializer,
    BiometricConsentSerializer,
    FaceEnrollInputSerializer,
    FaceEnrollmentSerializer,
    FaceLivenessCredentialsInputSerializer,
    FaceLivenessCredentialsSerializer,
    FaceLivenessResultInputSerializer,
    FaceLivenessResultSerializer,
    FaceLivenessSessionSerializer,
    FaceVerificationSerializer,
    FaceVerifyInputSerializer,
)
from apps.faceverification.services import (
    count_active_consents,
    enroll_employee,
    grant_consent,
    has_active_consent,
    verify_attendance_face,
    withdraw_consent,
)
from common.exceptions.domain import ConfigurationRequiredError
from common.permissions.permissions import IsOwner

logger = logging.getLogger(__name__)


def _decode_frame(value: str) -> bytes:
    try:
        return base64.b64decode(value, validate=True)
    except (binascii.Error, ValueError) as exc:
        raise ValidationError("Kadr noto‘g‘ri kodlangan.") from exc


def _read_legal_document(relative_path: str) -> str:
    path = Path(settings.BASE_DIR).parent / relative_path
    if not path.is_file():
        return ""
    return path.read_text(encoding="utf-8")


def _consent_payload(employee: User) -> dict:
    consent = BiometricConsent.objects.filter(employee=employee).first()
    enrollment = FaceEnrollment.objects.filter(employee=employee).first()
    status_value = consent.consent_status if consent else "NOT_GIVEN"
    return {
        "employee_id": employee.pk,
        "consent_version": consent.consent_version if consent else "",
        "consent_status": status_value,
        "consent_text_hash": consent.consent_text_hash if consent else "",
        "consented_at": consent.consented_at if consent else None,
        "withdrawn_at": consent.withdrawn_at if consent else None,
        "consent_method": consent.consent_method if consent else "",
        "created_at": consent.created_at if consent else None,
        "updated_at": consent.updated_at if consent else None,
        "consent_active": has_active_consent(employee),
        "has_template": bool(enrollment and enrollment.template_reference),
        "consent_text": load_consent_text(),
        "retention_text": _read_legal_document("docs/legal/BIOMETRIC_RETENTION_POLICY.md"),
        "refusal_text": _read_legal_document("docs/legal/BIOMETRIC_REFUSAL_PROCESS.md"),
        "manual_fallback": (
            "Biometrik rozilik bermagan taqdirda yoki yuz tekshiruvi muvaffaqiyatsiz bo‘lsa, "
            "vakolatli mas’ul shaxs tomonidan tekshiriladigan muqobil davomat tekshiruvi tartibi "
            "qo‘llanadi."
        ),
        "deletion_explanation": (
            "Rozilik qaytarib olinganda biometrik qayta ishlash to‘xtatiladi. Biometrik shablon, "
            "nusxalar va texnik artifactlar idempotent o‘chirish jarayoniga yuboriladi; davomat va "
            "maosh tarixi biometrik shablondan alohida saqlanadi. Taklif etilayotgan ichki texnik "
            "muddat rozilik qaytarib olingan kundan boshlab 3 kalendar kun; "
            "huquqiy tasdiq kutilmoqda."
        ),
    }


def _require_consent_config() -> None:
    """Fail closed with a client-safe error when the legal consent text is not configured."""
    try:
        load_consent_text()
    except ImproperlyConfigured as exc:
        logger.error("Biometric consent is not configured: %s", exc)
        raise ConfigurationRequiredError(
            "Biometric consent text is not configured on this server."
        ) from exc


def _consent_response(employee: User) -> Response:
    _require_consent_config()
    return Response(BiometricConsentSerializer(_consent_payload(employee)).data)


class FaceConsentView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: BiometricConsentSerializer})
    def get(self, request):
        return _consent_response(request.user)

    @extend_schema(
        request=BiometricConsentGrantSerializer,
        responses={200: BiometricConsentSerializer},
    )
    def post(self, request):
        serializer = BiometricConsentGrantSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        _require_consent_config()
        grant_consent(employee=request.user, actor=request.user)
        return _consent_response(request.user)


class FaceConsentWithdrawView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(request=None, responses={200: BiometricConsentSerializer})
    def post(self, request):
        _require_consent_config()
        withdraw_consent(employee=request.user, actor=request.user)
        return _consent_response(request.user)


def _assert_face_scope(actor, employee: User) -> None:
    try:
        assert_employee_view(actor, employee)
    except Exception as exc:
        raise PermissionDenied("Bu xodimning yuz ma’lumotini ko‘ra olmaysiz.") from exc


def _enrollment_response(employee: User):
    enrollment = FaceEnrollment.objects.filter(employee=employee).first()
    if enrollment is None:
        return Response({"status": "NOT_ENROLLED", "has_template": False})
    return Response(FaceEnrollmentSerializer(enrollment).data)


class FaceEnrollmentView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        operation_id="face_enrollment_self_retrieve",
        responses={200: FaceEnrollmentSerializer},
    )
    def get(self, request):
        _assert_face_scope(request.user, request.user)
        return _enrollment_response(request.user)

    @extend_schema(
        operation_id="face_enrollment_self_create",
        request=FaceEnrollInputSerializer,
        responses={200: FaceEnrollmentSerializer},
    )
    def post(self, request):
        serializer = FaceEnrollInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            enrollment = enroll_employee(
                employee=request.user, frame=_decode_frame(serializer.validated_data["frame"])
            )
        except ValueError as exc:
            # Real face adapters reject bad frames with a human-readable reason;
            # surface it as 400 instead of a server error.
            raise ValidationError(str(exc)) from exc
        return Response(FaceEnrollmentSerializer(enrollment).data)


class FaceEnrollmentDetailView(APIView):
    """Read-only enrollment status for another employee within the caller's scope."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        operation_id="face_enrollment_detail_retrieve",
        responses={200: FaceEnrollmentSerializer},
    )
    def get(self, request, employee_id):
        employee = get_object_or_404(User, pk=employee_id)
        _assert_face_scope(request.user, employee)
        return _enrollment_response(employee)


class FaceVerificationView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(request=FaceVerifyInputSerializer, responses={200: FaceVerificationSerializer})
    def post(self, request):
        serializer = FaceVerifyInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        event = get_object_or_404(AttendanceEvent, pk=serializer.validated_data["event_id"])
        try:
            assert_employee_view(request.user, event.record.employee)
        except Exception as exc:
            raise PermissionDenied("Bu hodisaning yuz tekshiruvini ko‘ra olmaysiz.") from exc
        session_id = serializer.validated_data.get("liveness_session_id")
        if session_id:
            sid = str(session_id)
            if cache.get(f"face:liveness:owner:{sid}") != str(request.user.pk):
                raise PermissionDenied("Bu liveness sessiyasi sizga tegishli emas.")
            if not cache.get(f"face:liveness:consumed:{sid}"):
                raise ValidationError("Liveness natijasi olinmagan yoki muddati tugagan.")
            frame = cache.get(f"face:liveness:frame:{sid}")
            cache.delete_many(
                [
                    f"face:liveness:frame:{sid}",
                    f"face:liveness:owner:{sid}",
                    f"face:liveness:consumed:{sid}",
                ]
            )
            if not frame:
                raise ValidationError("Liveness sessiyasi topilmadi yoki muddati tugagan.")
        else:
            raw_frame = serializer.validated_data.get("frame")
            if not raw_frame:
                raise ValidationError("Kadr yoki liveness sessiyasi talab qilinadi.")
            frame = _decode_frame(raw_frame)
        result = verify_attendance_face(event, frame, liveness_verified=bool(session_id))
        return Response(FaceVerificationSerializer(result).data)


class FaceStatusSerializer(serializers.Serializer):
    """Schema-only serializer for the OWNER monitoring snapshot."""

    service_online = serializers.BooleanField()
    adapter = serializers.CharField()
    checked_at = serializers.DateTimeField()
    total_employees = serializers.IntegerField()
    enrolled_count = serializers.IntegerField()
    consent_granted_count = serializers.IntegerField()
    consent_active_count = serializers.IntegerField()


class FaceLivenessSessionView(APIView):
    """Start an AWS Face Liveness session for an employee with active consent."""

    permission_classes = [IsAuthenticated]
    serializer_class = FaceLivenessSessionSerializer

    @extend_schema(responses={200: FaceLivenessSessionSerializer})
    def post(self, request):
        if not has_active_consent(request.user):
            raise PermissionDenied("Active biometric consent is required.")
        adapter = get_face_adapter()
        if not adapter.available or not hasattr(adapter, "create_liveness_session"):
            raise ConfigurationRequiredError(
                "Real liveness provider is not configured; biometric check-in is disabled."
            )
        session = adapter.create_liveness_session()
        cache.set(f"face:liveness:owner:{session['session_id']}", str(request.user.pk), timeout=600)
        return Response(session)


class FaceLivenessResultView(APIView):
    """Resolve a completed liveness session and cache its selfie for one verification."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        request=FaceLivenessResultInputSerializer,
        responses={200: FaceLivenessResultSerializer},
    )
    def post(self, request):
        serializer = FaceLivenessResultInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        session_id = str(serializer.validated_data["session_id"])
        owner_key = f"face:liveness:owner:{session_id}"
        if cache.get(owner_key) != str(request.user.pk):
            raise PermissionDenied("Bu liveness sessiyasi sizga tegishli emas.")
        if cache.get(f"face:liveness:consumed:{session_id}"):
            raise ValidationError("Liveness sessiyasi bir marta ishlatiladi.")
        adapter = get_face_adapter()
        if not adapter.available or not hasattr(adapter, "get_liveness_result"):
            raise ConfigurationRequiredError("Real liveness provider is not configured.")
        result = adapter.get_liveness_result(session_id)
        # Session IDs are single-use. Mark consumed even on SPOOF so a client
        # cannot replay the session to obtain a different decision.
        cache.set(f"face:liveness:consumed:{session_id}", True, timeout=300)
        if result["real"] and result["frame"]:
            cache.set(f"face:liveness:frame:{session_id}", result["frame"], timeout=300)
        return Response(
            {
                "session_id": session_id,
                "real": result["real"],
                "liveness_decision": result["liveness_decision"],
            }
        )


class FaceLivenessCredentialsView(APIView):
    """Short-lived, session-scoped AWS credentials for the liveness stream."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        request=FaceLivenessCredentialsInputSerializer,
        responses={200: FaceLivenessCredentialsSerializer},
    )
    def post(self, request):
        serializer = FaceLivenessCredentialsInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        session_id = str(serializer.validated_data["session_id"])
        if cache.get(f"face:liveness:owner:{session_id}") != str(request.user.pk):
            raise PermissionDenied("Bu liveness sessiyasi sizga tegishli emas.")
        if cache.get(f"face:liveness:consumed:{session_id}"):
            raise ValidationError("Liveness sessiyasi bir marta ishlatiladi.")
        role_arn = settings.FACE_LIVENESS_ROLE_ARN
        if not role_arn or not settings.FACE_REKOGNITION_REGION:
            raise ConfigurationRequiredError("Liveness credentials are not configured.")

        import json

        import boto3

        # StartFaceLivenessSession has no resource-level or session condition
        # keys in AWS. Ownership and single-use are enforced by this backend;
        # the STS trust policy must restrict who may assume the role.
        policy = {
            "Version": "2012-10-17",
            "Statement": [
                {
                    "Effect": "Allow",
                    "Action": "rekognition:StartFaceLivenessSession",
                    "Resource": "*",
                }
            ],
        }
        assume_kwargs = {
            "RoleArn": role_arn,
            "RoleSessionName": f"face-liveness-{request.user.pk.hex[:8]}",
            "Policy": json.dumps(policy),
            "DurationSeconds": 900,
        }
        if settings.FACE_LIVENESS_EXTERNAL_ID:
            assume_kwargs["ExternalId"] = settings.FACE_LIVENESS_EXTERNAL_ID
        try:
            creds = boto3.client("sts", region_name=settings.FACE_REKOGNITION_REGION).assume_role(
                **assume_kwargs
            )["Credentials"]
        except Exception as exc:  # noqa: BLE001 - never leak AWS errors to the client
            logger.error("Liveness STS assume_role failed")
            raise ConfigurationRequiredError("Liveness credentials unavailable.") from exc

        return Response(
            {
                "access_key_id": creds["AccessKeyId"],
                "secret_access_key": creds["SecretAccessKey"],
                "session_token": creds["SessionToken"],
                "expiration": creds["Expiration"],
            }
        )


class FaceStatusView(APIView):
    """OWNER-only live Face ID monitoring snapshot. No biometric data is exposed."""

    permission_classes = [IsAuthenticated, IsOwner]
    serializer_class = FaceStatusSerializer

    def get(self, request):
        from django.utils import timezone

        employees = User.objects.filter(role=Role.EMPLOYEE, is_active=True)
        employee_ids = list(employees.values_list("pk", flat=True))
        total_employees = len(employee_ids)

        verified_enrollments = FaceEnrollment.objects.filter(
            employee_id__in=employee_ids,
            status=EnrollmentStatus.VERIFIED,
        ).exclude(template_reference="")
        enrolled_count = verified_enrollments.count()

        consent_granted_qs = BiometricConsent.objects.filter(
            employee_id__in=employee_ids, consent_status=ConsentStatus.GRANTED
        )
        consent_granted_count = consent_granted_qs.count()
        consent_active_count = count_active_consents(employee_ids)

        try:
            consent_text_loaded = bool(load_consent_text())
        except Exception:  # noqa: BLE001 - monitoring must not fail closed silently
            consent_text_loaded = False

        now = timezone.now()
        today_start = timezone.localtime(now).replace(hour=0, minute=0, second=0, microsecond=0)
        results = FaceVerificationResult.objects.select_related(
            "event__record__employee", "enrollment"
        ).order_by("-created_at")
        results_today = results.filter(created_at__gte=today_start)

        def _status_counts(queryset) -> dict:
            counts = {value: 0 for value, _label in VerificationStatus.choices}
            rows = queryset.order_by().values("status").annotate(count=models.Count("pk"))
            for row in rows:
                counts[row["status"]] = row["count"]
            return counts

        today_counts = _status_counts(results_today)
        last = results.first()
        recent = [
            {
                "employee_name": result.event.record.employee.full_name,
                "status": result.status,
                "liveness_status": result.liveness_status,
                "reason": result.reason,
                "created_at": result.created_at,
            }
            for result in results[:8]
        ]

        adapter = get_face_adapter()
        return Response(
            {
                "service_online": adapter.available,
                "adapter": adapter.name,
                "consent_text_loaded": consent_text_loaded,
                "checked_at": now,
                "total_employees": total_employees,
                "enrolled_count": enrolled_count,
                "consent_granted_count": consent_granted_count,
                "consent_active_count": consent_active_count,
                "today": today_counts,
                "total_results": results.count(),
                "last_verification_at": last.created_at if last else None,
                "recent": recent,
            }
        )
