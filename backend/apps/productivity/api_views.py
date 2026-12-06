"""Productivity API views: read-only metrics, results and snapshots."""

from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import Role
from apps.branches.selectors import get_active_branch_ids
from apps.productivity.api_serializers import (
    ProductivityMetricSerializer,
    ProductivityResultSerializer,
    ProductivitySnapshotSerializer,
)
from apps.productivity.models import ProductivityMetric, ProductivityResult, ProductivitySnapshot
from common.api import paginated_response
from common.permissions.roles import is_business_owner


class ProductivityMetricListView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        parameters=[OpenApiParameter("branch_id", str, location=OpenApiParameter.QUERY)],
        responses={200: ProductivityMetricSerializer(many=True)},
        description="Returns active productivity metrics for authorized branches.",
    )
    def get(self, request):
        qs = ProductivityMetric.objects.filter(is_active=True).select_related("branch")
        if not is_business_owner(request.user):
            qs = qs.filter(branch_id__in=get_active_branch_ids(request.user))
        branch_id = request.query_params.get("branch_id", "").strip()
        if branch_id:
            qs = qs.filter(branch_id=branch_id)
        return Response(ProductivityMetricSerializer(qs.order_by("code"), many=True).data)


class ProductivityResultListView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        parameters=[
            OpenApiParameter("branch_id", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("employee_id", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("metric_id", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("date_from", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("date_to", str, location=OpenApiParameter.QUERY),
        ],
        responses={200: ProductivityResultSerializer(many=True)},
        description="Returns productivity results. Employees see own results only.",
    )
    def get(self, request):
        qs = ProductivityResult.objects.select_related("metric", "employee")
        if not is_business_owner(request.user):
            if request.user.role == Role.MANAGER:
                from apps.branches.selectors import get_manager_branch_ids

                qs = qs.filter(metric__branch_id__in=get_manager_branch_ids(request.user))
            else:
                qs = qs.filter(employee=request.user)
        branch_id = request.query_params.get("branch_id", "").strip()
        if branch_id:
            qs = qs.filter(metric__branch_id=branch_id)
        employee_id = request.query_params.get("employee_id", "").strip()
        if employee_id:
            qs = qs.filter(employee_id=employee_id)
        metric_id = request.query_params.get("metric_id", "").strip()
        if metric_id:
            qs = qs.filter(metric_id=metric_id)
        date_from = request.query_params.get("date_from", "").strip()
        date_to = request.query_params.get("date_to", "").strip()
        if date_from:
            qs = qs.filter(period_start__date__gte=date_from)
        if date_to:
            qs = qs.filter(period_start__date__lte=date_to)
        return paginated_response(
            request, qs.order_by("-period_start"), ProductivityResultSerializer
        )


class ProductivitySnapshotListView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        parameters=[
            OpenApiParameter("branch_id", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("employee_id", str, location=OpenApiParameter.QUERY),
        ],
        responses={200: ProductivitySnapshotSerializer(many=True)},
        description="Returns computed productivity snapshots in the caller's scope.",
    )
    def get(self, request):
        qs = ProductivitySnapshot.objects.select_related("metric", "employee")
        if not is_business_owner(request.user):
            if request.user.role == Role.MANAGER:
                from apps.branches.selectors import get_manager_branch_ids

                qs = qs.filter(branch_id__in=get_manager_branch_ids(request.user))
            else:
                qs = qs.filter(employee=request.user)
        branch_id = request.query_params.get("branch_id", "").strip()
        if branch_id:
            qs = qs.filter(branch_id=branch_id)
        employee_id = request.query_params.get("employee_id", "").strip()
        if employee_id:
            qs = qs.filter(employee_id=employee_id)
        return paginated_response(
            request, qs.order_by("-calculated_at"), ProductivitySnapshotSerializer
        )
