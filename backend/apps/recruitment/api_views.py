"""Recruitment API: branch-scoped candidate management for OWNER/MANAGER."""

from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import serializers, status
from rest_framework.exceptions import NotFound, PermissionDenied
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import Role
from apps.audit.services import record_audit_event
from apps.branches.selectors import get_manager_branch_ids
from apps.recruitment.models import Candidate
from common.api import paginated_response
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
        )
        read_only_fields = ("created_by", "created_at")


class CandidateWriteSerializer(serializers.ModelSerializer):
    class Meta:
        model = Candidate
        fields = ("full_name", "phone", "position", "branch", "status", "notes")
        extra_kwargs = {"status": {"required": False}}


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
