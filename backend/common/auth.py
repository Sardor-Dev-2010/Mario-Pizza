"""JWT authentication aware of restricted first-login sessions."""

from rest_framework.exceptions import AuthenticationFailed
from rest_framework_simplejwt.authentication import JWTAuthentication

FIRST_LOGIN_PATH = "/api/v1/auth/password/first-login-change/"


class PasswordSetupAwareJWTAuthentication(JWTAuthentication):
    """Reject business API calls while a temporary password must be replaced.

    The password-setup endpoint is the only protected route reachable with a
    restricted token; all other endpoints require a fully authenticated session.
    """

    def authenticate(self, request):
        result = super().authenticate(request)
        if result is None:
            return None
        user, token = result
        if request.path != FIRST_LOGIN_PATH and token.get("pwd_setup"):
            raise AuthenticationFailed("Avval doimiy parol o‘rnating.")
        return result
