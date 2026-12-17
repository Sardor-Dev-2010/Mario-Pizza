"""Analytics API: thin views, services own all calculations."""

from drf_spectacular.utils import OpenApiParameter, OpenApiResponse, extend_schema
from rest_framework import serializers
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
from common.permissions.permissions import IsManagerOrAbove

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


class FinanceXlsxView(APIView):
    """Download the unified finance report as a real .xlsx file."""

    permission_classes = [IsAuthenticated, IsManagerOrAbove]

    @extend_schema(parameters=FILTERS, responses={200: OpenApiResponse(description="XLSX file")})
    def get(self, request):
        from django.http import HttpResponse

        from apps.analytics.finance_export import build_finance_xlsx

        date_from = request.query_params.get("date_from")
        date_to = request.query_params.get("date_to")
        content = build_finance_xlsx(user=request.user, date_from=date_from, date_to=date_to)
        response = HttpResponse(
            content,
            content_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        )
        response["Content-Disposition"] = 'attachment; filename="moliya-hisoboti.xlsx"'
        return response


class FinanceReportResultSerializer(serializers.Serializer):
    status = serializers.CharField()


class SendFinanceReportView(APIView):
    """Enqueue Telegram delivery of the XLSX report to the caller's private chat."""

    permission_classes = [IsAuthenticated, IsManagerOrAbove]
    serializer_class = FinanceReportResultSerializer

    def post(self, request):
        if not request.user.telegram_id:
            return Response(
                {"detail": "Bu foydalanuvchining Telegram chat ID si yo‘q."}, status=400
            )
        from apps.analytics.finance_export import finance_date_bounds
        from apps.analytics.tasks import send_finance_report_to_telegram

        date_from = request.data.get("date_from")
        date_to = request.data.get("date_to")
        finance_date_bounds(date_from, date_to)
        send_finance_report_to_telegram.delay(str(request.user.pk), date_from, date_to)
        return Response({"status": "QUEUED"}, status=202)
