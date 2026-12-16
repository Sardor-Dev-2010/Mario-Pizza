"""Employee management API views (read-only plus admin-safe update)."""

from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import status
from rest_framework.exceptions import NotFound
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.api_serializers import (
    EmployeeDetailSerializer,
    EmployeeListSerializer,
    EmployeeUpdateSerializer,
)
from apps.accounts.models import Role, User
from apps.branches.selectors import get_active_branch_ids, get_manager_branch_ids
from common.api import paginated_response
from common.permissions.permissions import IsOwner
from common.permissions.roles import is_business_owner


def _visible_employees(user):
    """Admin/superuser sees all; manager sees employees in managed branches; employee sees self."""
    if is_business_owner(user):
        return User.objects.all()
    if user.role == Role.MANAGER:
        branch_ids = get_manager_branch_ids(user)
        if not branch_ids:
            return User.objects.filter(pk=user.pk)
        return User.objects.filter(
            branch_memberships__branch_id__in=branch_ids,
            branch_memberships__is_active=True,
        ).distinct()
    return User.objects.filter(pk=user.pk)


class EmployeeListView(APIView):
    """List employees visible to the authenticated user."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        parameters=[
            OpenApiParameter("search", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("branch_id", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("role", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("is_active", bool, location=OpenApiParameter.QUERY),
        ],
        responses={200: EmployeeListSerializer(many=True)},
        description="Returns employees visible in the caller's authorization scope.",
    )
    def get(self, request):
        queryset = _visible_employees(request.user).order_by("full_name")
        search = request.query_params.get("search", "").strip()
        if search:
            from django.db.models import Q

            queryset = queryset.filter(
                Q(full_name__icontains=search)
                | Q(username__icontains=search)
                | Q(telegram_username__icontains=search)
            )
        branch_id = request.query_params.get("branch_id", "").strip()
        if branch_id:
            allowed = get_active_branch_ids(request.user)
            if is_business_owner(request.user):
                allowed = None
            if allowed is not None and branch_id not in {str(b) for b in allowed}:
                return Response([], status=status.HTTP_200_OK)
            queryset = queryset.filter(branch_memberships__branch_id=branch_id)
        role = request.query_params.get("role", "").strip()
        if role in Role.values:
            queryset = queryset.filter(role=role)
        is_active = request.query_params.get("is_active", "").strip().lower()
        if is_active in ("true", "1"):
            queryset = queryset.filter(is_active=True)
        elif is_active in ("false", "0"):
            queryset = queryset.filter(is_active=False)
        return paginated_response(request, queryset.distinct(), EmployeeListSerializer)


class EmployeeDetailView(APIView):
    """Employee detail, scoped to the caller's authorization."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        responses={200: EmployeeDetailSerializer, 404: None},
        description="Returns employee profile and branch memberships.",
    )
    def get(self, request, employee_id):
        queryset = _visible_employees(request.user)
        employee = queryset.filter(pk=employee_id).first()
        if employee is None:
            raise NotFound("Employee not found.")
        return Response(EmployeeDetailSerializer(employee).data)


class EmployeeUpdateView(APIView):
    """Admin-only update of non-privileged profile fields."""

    permission_classes = [IsAuthenticated, IsOwner]

    @extend_schema(
        request=EmployeeUpdateSerializer,
        responses={200: EmployeeDetailSerializer, 400: None, 403: None, 404: None},
        description=(
            "Updates safe employee profile fields. "
            "Role and branch permissions remain backend-controlled."
        ),
    )
    def patch(self, request, employee_id):
        employee = User.objects.filter(pk=employee_id).first()
        if employee is None:
            raise NotFound("Employee not found.")
        serializer = EmployeeUpdateSerializer(employee, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(EmployeeDetailSerializer(employee).data)
