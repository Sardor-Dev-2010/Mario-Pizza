"""Employee 360 API routes (mounted under /api/v1/employees/)."""

from django.urls import path

from apps.accounts.employee_views import (
    EmployeeActivityView,
    EmployeeAttendanceView,
    EmployeeAvatarView,
    EmployeeBreaksView,
    EmployeeDeactivateView,
    EmployeeDirectoryView,
    EmployeeOverviewView,
    EmployeeProductivityView,
    EmployeeProfileView,
    EmployeeRoleView,
    EmployeeShiftsView,
    EmployeeStatusView,
    EmployeeUpdateView360,
)
from apps.accounts.invitation_views import EmployeeInvitationView, InvitationStatusView

urlpatterns = [
    path("", EmployeeDirectoryView.as_view(), name="employee360-list"),
    path("<uuid:employee_id>/", EmployeeProfileView.as_view(), name="employee360-detail"),
    path(
        "<uuid:employee_id>/overview/", EmployeeOverviewView.as_view(), name="employee360-overview"
    ),
    path(
        "<uuid:employee_id>/attendance/",
        EmployeeAttendanceView.as_view(),
        name="employee360-attendance",
    ),
    path("<uuid:employee_id>/shifts/", EmployeeShiftsView.as_view(), name="employee360-shifts"),
    path("<uuid:employee_id>/breaks/", EmployeeBreaksView.as_view(), name="employee360-breaks"),
    path(
        "<uuid:employee_id>/productivity/",
        EmployeeProductivityView.as_view(),
        name="employee360-productivity",
    ),
    path(
        "<uuid:employee_id>/activity/", EmployeeActivityView.as_view(), name="employee360-activity"
    ),
    path("<uuid:employee_id>/update/", EmployeeUpdateView360.as_view(), name="employee360-update"),
    path(
        "<uuid:employee_id>/deactivate/",
        EmployeeDeactivateView.as_view(),
        name="employee360-deactivate",
    ),
    path("<uuid:employee_id>/status/", EmployeeStatusView.as_view(), name="employee360-status"),
    path("<uuid:employee_id>/avatar/", EmployeeAvatarView.as_view(), name="employee360-avatar"),
    path("<uuid:employee_id>/role/", EmployeeRoleView.as_view(), name="employee360-role"),
    path(
        "<uuid:employee_id>/invitation/",
        EmployeeInvitationView.as_view(),
        name="employee-invitation",
    ),
    path(
        "<uuid:employee_id>/invitation/status/",
        InvitationStatusView.as_view(),
        name="employee-invitation-status",
    ),
]
