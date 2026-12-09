"""Face enrollment and verification API. Consent gates every operation."""

import base64
import binascii

from django.shortcuts import get_object_or_404
from drf_spectacular.utils import extend_schema
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import User
from apps.accounts.services.employee import assert_employee_view
from apps.attendance.models import AttendanceEvent
from apps.faceverification.models import FaceEnrollment
from apps.faceverification.serializers import (
    FaceEnrollInputSerializer,
    FaceEnrollmentSerializer,
    FaceVerificationSerializer,
    FaceVerifyInputSerializer,
)
from apps.faceverification.services import enroll_employee, verify_attendance_face


def _decode_frame(value: str) -> bytes:
    try:
        return base64.b64decode(value, validate=True)
    except (binascii.Error, ValueError) as exc:
        raise ValidationError("Kadr noto‘g‘ri kodlangan.") from exc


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
