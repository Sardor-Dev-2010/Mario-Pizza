"""Attendance API routes."""

from django.urls import path

from apps.attendance.api_views import (
    AttendanceLocationView,
    AttendanceRecordDetailView,
    AttendanceRecordListView,
    AttendanceRejectView,
    AttendanceSummaryView,
    ExcuseRequestCancelView,
    ExcuseRequestListView,
    ExcuseRequestReviewView,
    OnlineTrackingView,
    PendingEventsListView,
)
from apps.attendance.reports import (
    AttendanceReportView,
    LatenessReportView,
    ProductivityReportView,
    ShiftCoverageReportView,
    WorkedTimeReportView,
)
from apps.attendance.views import (
    AttendanceEventApprovalView,
    BreakEndView,
    BreakStartView,
    CheckInView,
    CheckOutView,
    SessionCalculationsView,
)

urlpatterns = [
    path("attendance/summary/", AttendanceSummaryView.as_view(), name="attendance_summary"),
    path("attendance/online/", OnlineTrackingView.as_view(), name="attendance_online"),
    path("attendance/records/", AttendanceRecordListView.as_view(), name="attendance_record_list"),
    path(
        "attendance/records/<uuid:record_id>/",
        AttendanceRecordDetailView.as_view(),
        name="attendance_record_detail",
    ),
    path(
        "attendance/events/pending/",
        PendingEventsListView.as_view(),
        name="attendance_pending_events",
    ),
    path("attendance/check-in/", CheckInView.as_view(), name="attendance_check_in"),
    path("attendance/check-out/", CheckOutView.as_view(), name="attendance_check_out"),
    path(
        "attendance/events/<uuid:event_id>/approve/",
        AttendanceEventApprovalView.as_view(),
        name="attendance_event_approve",
    ),
    path(
        "attendance/events/<uuid:event_id>/reject/",
        AttendanceRejectView.as_view(),
        name="attendance_event_reject",
    ),
    path(
        "attendance/<uuid:attendance_id>/breaks/start/",
        BreakStartView.as_view(),
        name="attendance_break_start",
    ),
    path(
        "attendance/<uuid:attendance_id>/breaks/end/",
        BreakEndView.as_view(),
        name="attendance_break_end",
    ),
    path(
        "attendance/<uuid:attendance_id>/calculations/",
        SessionCalculationsView.as_view(),
        name="attendance_calculations",
    ),
    path(
        "attendance/<uuid:attendance_id>/location/",
        AttendanceLocationView.as_view(),
        name="attendance_location",
    ),
    path(
        "attendance/excuse-requests/",
        ExcuseRequestListView.as_view(),
        name="attendance_excuse_list",
    ),
    path(
        "attendance/excuse-requests/<uuid:pk>/cancel/",
        ExcuseRequestCancelView.as_view(),
        name="attendance_excuse_cancel",
    ),
    path(
        "attendance/excuse-requests/<uuid:pk>/review/",
        ExcuseRequestReviewView.as_view(),
        name="attendance_excuse_review",
    ),
    path("reports/attendance/", AttendanceReportView.as_view(), name="report_attendance"),
    path("reports/lateness/", LatenessReportView.as_view(), name="report_lateness"),
    path("reports/worked-time/", WorkedTimeReportView.as_view(), name="report_worked_time"),
    path(
        "reports/shift-coverage/", ShiftCoverageReportView.as_view(), name="report_shift_coverage"
    ),
    path("reports/productivity/", ProductivityReportView.as_view(), name="report_productivity"),
]
