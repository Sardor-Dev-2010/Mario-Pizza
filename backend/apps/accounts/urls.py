"""Accounts API routes (mounted under /api/v1/auth/)."""

from django.urls import path

from apps.accounts.api_views import EmployeeDetailView, EmployeeListView, EmployeeUpdateView
from apps.accounts.dev_login_views import DevLoginView
from apps.accounts.password_auth_views import (
    ChangePasswordView,
    FirstLoginPasswordView,
    PasswordLoginView,
    PasswordResetView,
)
from apps.accounts.views import TelegramAuthView, TelegramLinkTokenView

urlpatterns = [
    path("telegram/", TelegramAuthView.as_view(), name="telegram-auth"),
    path("telegram/link-token/", TelegramLinkTokenView.as_view(), name="telegram-link-token"),
    path("password/login/", PasswordLoginView.as_view(), name="password-login"),
    path(
        "password/first-login-change/",
        FirstLoginPasswordView.as_view(),
        name="first-login-change",
    ),
    path("password/reset/<uuid:employee_id>/", PasswordResetView.as_view(), name="password-reset"),
    path("password/change/", ChangePasswordView.as_view(), name="password-change"),
    path("dev-login/", DevLoginView.as_view(), name="dev-login"),
    path("employees/", EmployeeListView.as_view(), name="employee-list"),
    path("employees/<uuid:employee_id>/", EmployeeDetailView.as_view(), name="employee-detail"),
    path(
        "employees/<uuid:employee_id>/update/",
        EmployeeUpdateView.as_view(),
        name="employee-update",
    ),
]
