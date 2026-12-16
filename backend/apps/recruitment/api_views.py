"""Recruitment API: branch-scoped candidate management for OWNER/MANAGER."""

from django.db import transaction
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import serializers, status
from rest_framework.exceptions import NotFound, PermissionDenied
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import Role
from apps.accounts.services.employee import create_employee_with_temporary_password
from apps.audit.services import record_audit_event
from apps.branches.selectors import get_manager_branch_ids
from apps.recruitment.models import Candidate, CandidateStatus
from common.api import paginated_response
from common.exceptions.domain import ValidationError
from common.permissions.roles import is_business_owner


class CandidateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Candidate
        fields = (
            "id",
            "full_name",
            "phone",
            "position",
            "branch",
            "status",
            "notes",
            "created_by",
            "created_at",
            "converted_employee",
        )
        read_only_fields = ("created_by", "created_at", "converted_employee")


class CandidateWriteSerializer(serializers.ModelSerializer):
    class Meta:
        model = Candidate
        fields = ("full_name", "phone", "position", "branch", "status", "notes")
        extra_kwargs = {"status": {"required": False}}


class CandidateConvertSerializer(serializers.Serializer):
    """Optional username override for the employee account created from a candidate."""

    username = serializers.CharField(max_length=150, required=False, allow_blank=False)


class CandidateConvertResultSerializer(serializers.Serializer):
    employee_id = serializers.UUIDField()
    full_name = serializers.CharField()
    temporary_password = serializers.CharField()
    detail = serializers.CharField()


def _visible(user):
    if is_business_owner(user):
        return Candidate.objects.all()
    if user.role == Role.MANAGER:
        return Candidate.objects.filter(branch_id__in=get_manager_branch_ids(user))
    return Candidate.objects.none()


def _assert_branch(user, branch_id):
    if is_business_owner(user):
        return
    if user.role != Role.MANAGER or branch_id not in get_manager_branch_ids(user):
        raise PermissionDenied("Branch is outside manager scope.")


class CandidateListView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        parameters=[
            OpenApiParameter("status", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("search", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("branch_id", str, location=OpenApiParameter.QUERY),
        ],
        responses={200: CandidateSerializer(many=True)},
    )
    def get(self, request):
        qs = _visible(request.user).select_related("branch", "created_by")
        if request.query_params.get("status"):
            qs = qs.filter(status=request.query_params["status"])
        if request.query_params.get("branch_id"):
            qs = qs.filter(branch_id=request.query_params["branch_id"])
        if request.query_params.get("search"):
            qs = qs.filter(full_name__icontains=request.query_params["search"])
        return paginated_response(request, qs, CandidateSerializer)

    @extend_schema(request=CandidateWriteSerializer, responses={201: CandidateSerializer})
    def post(self, request):
        serializer = CandidateWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        _assert_branch(request.user, serializer.validated_data["branch"].pk)
        candidate = serializer.save(created_by=request.user)
        record_audit_event(
            actor=request.user,
            action="candidate.created",
            entity_type="Candidate",
            entity_id=str(candidate.pk),
            payload={"status": candidate.status},
            branch=candidate.branch,
        )
        return Response(CandidateSerializer(candidate).data, status=status.HTTP_201_CREATED)


class CandidateDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get_object(self, user, pk):
        obj = _visible(user).filter(pk=pk).first()
        if obj is None:
            raise NotFound("Candidate not found.")
        return obj

    @extend_schema(responses={200: CandidateSerializer})
    def get(self, request, pk):
        return Response(CandidateSerializer(self.get_object(request.user, pk)).data)

    @extend_schema(request=CandidateWriteSerializer, responses={200: CandidateSerializer})
    def patch(self, request, pk):
        candidate = self.get_object(request.user, pk)
        serializer = CandidateWriteSerializer(candidate, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        if "branch" in serializer.validated_data:
            _assert_branch(request.user, serializer.validated_data["branch"].pk)
        candidate = serializer.save()
        record_audit_event(
            actor=request.user,
            action="candidate.updated",
            entity_type="Candidate",
            entity_id=str(candidate.pk),
            payload={"status": candidate.status},
            branch=candidate.branch,
        )
        return Response(CandidateSerializer(candidate).data)


def _default_username(candidate: Candidate) -> str:
    """Phone-derived username, same convention as the employee onboarding dialog."""
    digits = "".join(char for char in candidate.phone if char.isdigit())
    return digits[-12:] if digits else f"cand_{candidate.pk.hex[:8]}"


class CandidateConvertView(APIView):
    """Turn a HIRED candidate into an EMPLOYEE through the protected onboarding service."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        request=CandidateConvertSerializer,
        responses={201: CandidateConvertResultSerializer, 400: None, 404: None},
        description=(
            "Create an EMPLOYEE account for a HIRED candidate and return a one-time "
            "temporary password. A candidate can be converted only once."
        ),
    )
    def post(self, request, pk):
        candidate = _visible(request.user).filter(pk=pk).first()
        if candidate is None:
            raise NotFound("Candidate not found.")
        if candidate.status != CandidateStatus.HIRED:
            raise ValidationError("Faqat HIRED holatidagi nomzodni xodimga o‘tkazish mumkin.")
        if candidate.converted_employee_id:
            raise ValidationError("Bu nomzod allaqachon xodimga o‘tkazilgan.")
        serializer = CandidateConvertSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        username = serializer.validated_data.get("username") or _default_username(candidate)
        with transaction.atomic():
            # Re-read under a row lock so two concurrent requests cannot both onboard.
            candidate = Candidate.objects.select_for_update().get(pk=candidate.pk)
            if candidate.converted_employee_id:
                raise ValidationError("Bu nomzod allaqachon xodimga o‘tkazilgan.")
            employee, temporary_password = create_employee_with_temporary_password(
                actor=request.user,
                full_name=candidate.full_name,
                username=username,
                branch_id=candidate.branch_id,
                phone=candidate.phone,
                position=candidate.position,
            )
            candidate.converted_employee = employee
            candidate.save(update_fields=["converted_employee", "updated_at"])
        record_audit_event(
            actor=request.user,
            action="candidate.converted",
            entity_type="Candidate",
            entity_id=str(candidate.pk),
            payload={"employee_id": str(employee.pk)},
            branch=candidate.branch,
        )
        return Response(
            {
                "employee_id": str(employee.pk),
                "full_name": employee.full_name,
                "temporary_password": temporary_password,
                "detail": "Vaqtinchalik parol bir marta ko‘rsatildi.",
            },
            status=status.HTTP_201_CREATED,
        )
