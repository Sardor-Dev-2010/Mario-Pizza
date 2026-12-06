"""Accounts API routes (mounted under /api/v1/auth/)."""

from django.urls import path

from apps.accounts.api_views import EmployeeDetailView, EmployeeListView, EmployeeUpdateView
from apps.accounts.dev_login_views import DevLoginView
from apps.accounts.views import TelegramAuthView

urlpatterns = [
    path("telegram/", TelegramAuthView.as_view(), name="telegram-auth"),
    path("dev-login/", DevLoginView.as_view(), name="dev-login"),
    path("employees/", EmployeeListView.as_view(), name="employee-list"),
    path("employees/<uuid:employee_id>/", EmployeeDetailView.as_view(), name="employee-detail"),
    path(
        "employees/<uuid:employee_id>/update/",
        EmployeeUpdateView.as_view(),
        name="employee-update",
    ),
]
