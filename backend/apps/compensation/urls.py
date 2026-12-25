"""Compensation API routes (mounted under /api/v1/compensation/)."""

from django.urls import path

from apps.compensation.views import (
    AdjustmentActionView,
    AdjustmentDetailView,
    AdjustmentListView,
    CompensationLedgerView,
    CompensationReportView,
    EmployeeCompensationSummaryView,
    EmployeeCompensationView,
    PayrollPeriodActionView,
    PayrollPeriodDetailView,
    PayrollPeriodListView,
    PayrollRecordDetailView,
    PayrollRecordListView,
    PenaltyRuleDetailView,
    PenaltyRuleListView,
    PolicyView,
    SalaryActivateView,
    SalaryDetailView,
    SalaryListView,
)

urlpatterns = [
    path("policy/", PolicyView.as_view(), name="compensation-policy"),
    path("penalty-rules/", PenaltyRuleListView.as_view(), name="compensation-penalty-rules"),
    path(
        "penalty-rules/<uuid:rule_id>/",
        PenaltyRuleDetailView.as_view(),
        name="compensation-penalty-rule-detail",
    ),
    path("salaries/", SalaryListView.as_view(), name="compensation-salary-list"),
    path(
        "salaries/<uuid:salary_id>/", SalaryDetailView.as_view(), name="compensation-salary-detail"
    ),
    path(
        "salaries/<uuid:salary_id>/activate/",
        SalaryActivateView.as_view(),
        name="compensation-salary-activate",
    ),
    path("adjustments/", AdjustmentListView.as_view(), name="compensation-adjustment-list"),
    path(
        "adjustments/<uuid:adjustment_id>/",
        AdjustmentDetailView.as_view(),
        name="compensation-adjustment-detail",
    ),
    path(
        "adjustments/<uuid:adjustment_id>/<str:action>/",
        AdjustmentActionView.as_view(),
        name="compensation-adjustment-action",
    ),
    path("ledger/", CompensationLedgerView.as_view(), name="compensation-ledger"),
    path("payroll-periods/", PayrollPeriodListView.as_view(), name="compensation-period-list"),
    path(
        "payroll-periods/<uuid:period_id>/",
        PayrollPeriodDetailView.as_view(),
        name="compensation-period-detail",
    ),
    path(
        "payroll-periods/<uuid:period_id>/<str:action>/",
        PayrollPeriodActionView.as_view(),
        name="compensation-period-action",
    ),
    path("payroll-records/", PayrollRecordListView.as_view(), name="compensation-record-list"),
    path(
        "payroll-records/<uuid:record_id>/",
        PayrollRecordDetailView.as_view(),
        name="compensation-record-detail",
    ),
    path(
        "employees/<uuid:employee_id>/history/",
        EmployeeCompensationView.as_view(),
        name="compensation-employee-history",
    ),
    path(
        "employees/<uuid:employee_id>/summary/",
        EmployeeCompensationSummaryView.as_view(),
        name="compensation-employee-summary",
    ),
    path("reports/<str:report>/", CompensationReportView.as_view(), name="compensation-report"),
]
