"""Branch management API views: read-only, branch-scoped."""

from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import status
from rest_framework.exceptions import NotFound, PermissionDenied
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.audit.services import record_audit_event
from apps.branches.api_serializers import (
    AttendancePolicySerializer,
    BranchDetailSerializer,
    BranchListSerializer,
    BranchWriteSerializer,
    GeofenceSerializer,
)
from apps.branches.models import Branch
from apps.branches.selectors import get_active_branch_ids
from common.api import paginated_response
from common.permissions.roles import is_business_owner


class BranchListView(APIView):
    """Branches visible to the caller (admin: all, manager: assigned, employee: memberships)."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        parameters=[OpenApiParameter("is_active", bool, location=OpenApiParameter.QUERY)],
        responses={200: BranchListSerializer(many=True)},
        description="Returns branches in the caller's authorization scope.",
    )
    def get(self, request):
        queryset = Branch.objects.all().order_by("name")
        if not is_business_owner(request.user):
            ids = get_active_branch_ids(request.user)
            queryset = queryset.filter(pk__in=ids)
        is_active = request.query_params.get("is_active", "").strip().lower()
        if is_active in ("true", "1"):
            queryset = queryset.filter(is_active=True)
        elif is_active in ("false", "0"):
            queryset = queryset.filter(is_active=False)
        return paginated_response(request, queryset, BranchListSerializer)

    @extend_schema(
        request=BranchWriteSerializer,
        responses={201: BranchListSerializer, 400: None, 403: None},
        description="Create a branch (OWNER only).",
    )
    def post(self, request):
        if not is_business_owner(request.user):
            raise PermissionDenied("Only OWNER can create branches.")
        serializer = BranchWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        branch = serializer.save()
        record_audit_event(
            actor=request.user,
            action="branch.created",
            entity_type="Branch",
            entity_id=str(branch.pk),
            payload={"name": branch.name},
            branch=branch,
        )
        return Response(BranchListSerializer(branch).data, status=status.HTTP_201_CREATED)


class BranchDetailView(APIView):
    """Branch detail with geofences and attendance policies."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        responses={200: BranchDetailSerializer, 404: None},
        description=(
            "Returns branch detail, geofences and policy history (authorized branches only)."
        ),
    )
    def get(self, request, branch_id):
        branch = Branch.objects.filter(pk=branch_id).first()
        if branch is None:
            raise NotFound("Branch not found.")
        if not is_business_owner(request.user):
            if branch_id not in get_active_branch_ids(request.user):
                raise NotFound("Branch not found.")
        return Response(BranchDetailSerializer(branch).data)

    @extend_schema(
        request=BranchWriteSerializer,
        responses={200: BranchDetailSerializer, 400: None, 403: None},
        description="Update or activate/deactivate a branch (OWNER only).",
    )
    def patch(self, request, branch_id):
        if not is_business_owner(request.user):
            raise PermissionDenied("Only OWNER can update branches.")
        branch = Branch.objects.filter(pk=branch_id).first()
        if branch is None:
            raise NotFound("Branch not found.")
        serializer = BranchWriteSerializer(branch, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        branch = serializer.save()
        record_audit_event(
            actor=request.user,
            action="branch.updated",
            entity_type="Branch",
            entity_id=str(branch.pk),
            payload={"is_active": branch.is_active},
            branch=branch,
        )
        return Response(BranchDetailSerializer(branch).data)


class GeofenceListView(APIView):
    """Active geofences of an authorized branch."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        responses={200: GeofenceSerializer(many=True), 404: None},
        description="Returns active geofences for an authorized branch.",
    )
    def get(self, request, branch_id):
        branch = Branch.objects.filter(pk=branch_id).first()
        if branch is None:
            raise NotFound("Branch not found.")
        if not is_business_owner(request.user):
            if branch_id not in get_active_branch_ids(request.user):
                raise NotFound("Branch not found.")
        geofences = branch.geofences.filter(is_active=True).order_by("name")
        return Response(GeofenceSerializer(geofences, many=True).data)


class AttendancePolicyListView(APIView):
    """Policy history of an authorized branch."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        responses={200: AttendancePolicySerializer(many=True), 404: None},
        description="Returns attendance policy history for an authorized branch.",
    )
    def get(self, request, branch_id):
        branch = Branch.objects.filter(pk=branch_id).first()
        if branch is None:
            raise NotFound("Branch not found.")
        if not is_business_owner(request.user):
            if branch_id not in get_active_branch_ids(request.user):
                raise NotFound("Branch not found.")
        policies = branch.attendance_policies.all().order_by("-effective_from")[:50]
        return Response(AttendancePolicySerializer(policies, many=True).data)
