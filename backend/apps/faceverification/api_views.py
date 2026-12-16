"""Face enrollment and verification API. Consent gates every operation."""

import base64
import binascii
from pathlib import Path

from django.conf import settings
from django.db import models
from django.shortcuts import get_object_or_404
from drf_spectacular.utils import extend_schema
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
from common.permissions.permissions import IsOwner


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


class FaceConsentView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: BiometricConsentSerializer})
    def get(self, request):
        return Response(BiometricConsentSerializer(_consent_payload(request.user)).data)

    @extend_schema(
        request=BiometricConsentGrantSerializer,
        responses={200: BiometricConsentSerializer},
    )
    def post(self, request):
        serializer = BiometricConsentGrantSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        grant_consent(employee=request.user, actor=request.user)
        return Response(BiometricConsentSerializer(_consent_payload(request.user)).data)


class FaceConsentWithdrawView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(request=None, responses={200: BiometricConsentSerializer})
    def post(self, request):
        withdraw_consent(employee=request.user, actor=request.user)
        return Response(BiometricConsentSerializer(_consent_payload(request.user)).data)


class FaceEnrollmentView(APIView):
    permission_classes = [IsAuthenticated]

    def _assert_scope(self, actor, employee: User) -> None:
        try:
            assert_employee_view(actor, employee)
        except Exception as exc:
            raise PermissionDenied("Bu xodimning yuz ma’lumotini ko‘ra olmaysiz.") from exc

    @extend_schema(responses={200: FaceEnrollmentSerializer})
    def get(self, request, employee_id=None):
        employee = request.user if employee_id is None else get_object_or_404(User, pk=employee_id)
        self._assert_scope(request.user, employee)
        enrollment = FaceEnrollment.objects.filter(employee=employee).first()
        if enrollment is None:
            return Response({"status": "NOT_ENROLLED", "has_template": False})
        return Response(FaceEnrollmentSerializer(enrollment).data)

    @extend_schema(request=FaceEnrollInputSerializer, responses={200: FaceEnrollmentSerializer})
    def post(self, request):
        serializer = FaceEnrollInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        enrollment = enroll_employee(
            employee=request.user, frame=_decode_frame(serializer.validated_data["frame"])
        )
        return Response(FaceEnrollmentSerializer(enrollment).data)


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
        result = verify_attendance_face(event, _decode_frame(serializer.validated_data["frame"]))
        return Response(FaceVerificationSerializer(result).data)


class FaceStatusView(APIView):
    """OWNER-only live Face ID monitoring snapshot. No biometric data is exposed."""

    permission_classes = [IsAuthenticated, IsOwner]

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
