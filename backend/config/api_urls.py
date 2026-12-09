"""Version 1 API routes.

Endpoint groups are attached here in Phase 3/4 once their views exist. Keeping the
registry in one place prevents business apps from depending on each other's URLs.
"""

from django.urls import include, path

from apps.accounts.views import MeView
from apps.compensation.phase23_views import BonusListView, PenaltyListView
from config.api_views import RateLimitedTokenLogoutView, RateLimitedTokenRefreshView

urlpatterns: list = [
    path("auth/", include("apps.accounts.urls")),
    path("auth/refresh/", RateLimitedTokenRefreshView.as_view(), name="token_refresh"),
    path("auth/logout/", RateLimitedTokenLogoutView.as_view(), name="token_logout"),
    path("auth/me/", MeView.as_view(), name="auth_me"),
    path("employees/", include("apps.accounts.employee_urls")),
    path("", include("apps.attendance.urls")),
    path("branches/", include("apps.branches.urls")),
    path("shifts/", include("apps.scheduling.urls")),
    path("productivity/", include("apps.productivity.urls")),
    path("notifications/", include("apps.notifications.urls")),
    path("compensation/", include("apps.compensation.urls")),
    path("bonuses/", BonusListView.as_view(), name="bonus-list"),
    path("penalties/", PenaltyListView.as_view(), name="penalty-list"),
    path("", include("apps.tasks.urls")),
    path("analytics/", include("apps.analytics.urls")),
    path("departments/", include("apps.departments.urls")),
    path("", include("apps.dayoffs.urls")),
    path("", include("apps.advances.urls")),
    path("", include("apps.audit.urls")),
    path("", include("apps.recruitment.urls")),
    path("", include("apps.faceverification.urls")),
]
