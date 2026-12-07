"""Accounts API routes (mounted under /api/v1/auth/)."""

from django.urls import path

from apps.accounts.api_views import EmployeeDetailView, EmployeeListView, EmployeeUpdateView
from apps.accounts.dev_login_views import DevLoginView
from apps.accounts.password_auth_views import (
    FirstLoginPasswordView,
    PasswordLoginView,
    PasswordResetView,
)
from apps.accounts.phone_auth_views import PhoneRequestOTPView, PhoneVerifyOTPView
from apps.accounts.views import TelegramAuthView

urlpatterns = [
    path("telegram/", TelegramAuthView.as_view(), name="telegram-auth"),
    path("phone/request-otp/", PhoneRequestOTPView.as_view(), name="phone-request-otp"),
    path("phone/verify-otp/", PhoneVerifyOTPView.as_view(), name="phone-verify-otp"),
    path("password/login/", PasswordLoginView.as_view(), name="password-login"),
    path(
        "password/first-login-change/",
        FirstLoginPasswordView.as_view(),
        name="first-login-change",
    ),
    path("password/reset/<uuid:employee_id>/", PasswordResetView.as_view(), name="password-reset"),
    path("dev-login/", DevLoginView.as_view(), name="dev-login"),
    path("employees/", EmployeeListView.as_view(), name="employee-list"),
    path("employees/<uuid:employee_id>/", EmployeeDetailView.as_view(), name="employee-detail"),
    path(
        "employees/<uuid:employee_id>/update/",
        EmployeeUpdateView.as_view(),
        name="employee-update",
    ),
]
