"""JWT token issuance helpers backed by simplejwt."""

from django.contrib.auth import get_user_model
from rest_framework_simplejwt.tokens import RefreshToken

User = get_user_model()


def issue_user_tokens(user) -> tuple[str, str]:
    """Issue a short-lived access token and a refresh token for ``user``."""
    refresh = RefreshToken.for_user(user)
    return str(refresh.access_token), str(refresh)
