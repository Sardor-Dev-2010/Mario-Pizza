"""Analytics API routes (mounted under /api/v1/analytics/)."""

from django.urls import path

from apps.analytics.phase22_views import (
    AdvancesAnalyticsView,
    DayOffsAnalyticsView,
    DepartmentsAnalyticsView,
)
from apps.analytics.views import (
    AttendanceView,
    BranchComparisonView,
    CompensationView,
    EmployeeAnalyticsView,
    FinanceXlsxView,
    OverviewView,
    ProductivityView,
    SendFinanceReportView,
    TasksView,
    TrendsView,
    WorkforceView,
)

urlpatterns = [
    path("finance/xlsx/", FinanceXlsxView.as_view(), name="finance-xlsx"),
    path("finance/send-telegram/", SendFinanceReportView.as_view(), name="finance-send-telegram"),
    path("", OverviewView.as_view(), name="analytics-overview"),
    path("overview/", OverviewView.as_view(), name="analytics-overview-explicit"),
    path("workforce/", WorkforceView.as_view(), name="analytics-workforce"),
    path("attendance/", AttendanceView.as_view(), name="analytics-attendance"),
    path("productivity/", ProductivityView.as_view(), name="analytics-productivity"),
    path("tasks/", TasksView.as_view(), name="analytics-tasks"),
    path("compensation/", CompensationView.as_view(), name="analytics-compensation"),
    path("branches/comparison/", BranchComparisonView.as_view(), name="analytics-branches"),
    path(
        "employees/<uuid:employee_id>/", EmployeeAnalyticsView.as_view(), name="analytics-employee"
    ),
    path("trends/", TrendsView.as_view(), name="analytics-trends"),
    path("departments/", DepartmentsAnalyticsView.as_view(), name="analytics-departments"),
    path("day-offs/", DayOffsAnalyticsView.as_view(), name="analytics-day-offs"),
    path("advances/", AdvancesAnalyticsView.as_view(), name="analytics-advances"),
]
