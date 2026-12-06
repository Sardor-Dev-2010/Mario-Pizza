"""Rate-limited JWT endpoint views."""

from rest_framework_simplejwt.views import TokenBlacklistView, TokenRefreshView

from common.throttling import AuthEndpointThrottle


class RateLimitedTokenRefreshView(TokenRefreshView):
    """Refresh endpoint with a per-user/IP throttle."""

    throttle_classes = [AuthEndpointThrottle]


class RateLimitedTokenLogoutView(TokenBlacklistView):
    """Logout endpoint with a per-user/IP throttle."""

    throttle_classes = [AuthEndpointThrottle]
