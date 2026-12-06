"""Analytics API: thin views, services own all calculations."""

from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework.exceptions import NotFound
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import User
from apps.analytics import services
from apps.analytics.serializers import (
    AttendanceSerializer,
    BranchComparisonRowSerializer,
    CompensationAnalyticsSerializer,
    EmployeeAnalyticsSerializer,
    OverviewSerializer,
    ProductivitySerializer,
    TaskAnalyticsSerializer,
    TrendRowSerializer,
    WorkforceSerializer,
)

FILTERS = [
    OpenApiParameter("date_from", str, location=OpenApiParameter.QUERY),
    OpenApiParameter("date_to", str, location=OpenApiParameter.QUERY),
    OpenApiParameter("branch_id", str, location=OpenApiParameter.QUERY),
]


class AnalyticsBase(APIView):
    permission_classes = [IsAuthenticated]

    def context(self, request):
        start, end = services.parse_period(request.query_params)
        branches = services.scoped_branch_ids(request.user, request.query_params.get("branch_id"))
        return start, end, branches


@extend_schema(parameters=FILTERS, responses={200: OverviewSerializer})
class OverviewView(AnalyticsBase):
    def get(self, request):
        start, end, branches = self.context(request)
        return Response(
            OverviewSerializer(services.overview(request.user, start, end, branches)).data
        )


@extend_schema(parameters=FILTERS, responses={200: WorkforceSerializer})
class WorkforceView(AnalyticsBase):
    def get(self, request):
        start, end, branches = self.context(request)
        return Response(
            WorkforceSerializer(services.workforce(request.user, start, end, branches)).data
        )


@extend_schema(parameters=FILTERS, responses={200: AttendanceSerializer})
class AttendanceView(AnalyticsBase):
    def get(self, request):
        start, end, branches = self.context(request)
        return Response(
            AttendanceSerializer(services.attendance(request.user, start, end, branches)).data
        )


@extend_schema(parameters=FILTERS, responses={200: ProductivitySerializer})
class ProductivityView(AnalyticsBase):
    def get(self, request):
        start, end, branches = self.context(request)
        return Response(
            ProductivitySerializer(services.productivity(request.user, start, end, branches)).data
        )


@extend_schema(parameters=FILTERS, responses={200: TaskAnalyticsSerializer})
class TasksView(AnalyticsBase):
    def get(self, request):
        start, end, branches = self.context(request)
        return Response(
            TaskAnalyticsSerializer(services.tasks(request.user, start, end, branches)).data
        )


@extend_schema(parameters=FILTERS, responses={200: CompensationAnalyticsSerializer})
class CompensationView(AnalyticsBase):
    def get(self, request):
        start, end, branches = self.context(request)
        return Response(
            CompensationAnalyticsSerializer(
                services.compensation(request.user, start, end, branches)
            ).data
        )


@extend_schema(parameters=FILTERS, responses={200: BranchComparisonRowSerializer(many=True)})
class BranchComparisonView(AnalyticsBase):
    def get(self, request):
        start, end, branches = self.context(request)
        data = services.branch_comparison(request.user, start, end, branches)
        return Response(BranchComparisonRowSerializer(data["rows"], many=True).data)


@extend_schema(parameters=FILTERS, responses={200: EmployeeAnalyticsSerializer})
class EmployeeAnalyticsView(AnalyticsBase):
    def get(self, request, employee_id):
        start, end, branches = self.context(request)
        employee = User.objects.filter(pk=employee_id).first()
        if employee is None:
            raise NotFound("Employee not found.")
        return Response(
            EmployeeAnalyticsSerializer(
                services.employee_detail(request.user, employee, start, end, branches)
            ).data
        )


@extend_schema(
    parameters=FILTERS + [OpenApiParameter("metric", str, location=OpenApiParameter.QUERY)],
    responses={200: TrendRowSerializer(many=True)},
)
class TrendsView(AnalyticsBase):
    def get(self, request):
        start, end, branches = self.context(request)
        metric = request.query_params.get("metric", "attendance")
        data = services.trends(request.user, start, end, branches, metric)
        return Response(TrendRowSerializer(data["rows"], many=True).data)
