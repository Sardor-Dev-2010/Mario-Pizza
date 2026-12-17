"""JWT authentication aware of restricted first-login sessions."""

from drf_spectacular.extensions import OpenApiAuthenticationExtension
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
        if token.get("pwd_setup"):
            token_version = token.get("pwd_version", -1)
            current_version = getattr(user, "password_version", 0) or 0
            if token_version != current_version:
                raise AuthenticationFailed("Vaqtinchalik parol yangilangan; qayta kiring.")
        return result


class PasswordSetupAwareJWTAuthenticationScheme(OpenApiAuthenticationExtension):
    """Teach drf-spectacular about the project's custom JWT authentication class."""

    target_class = "common.auth.PasswordSetupAwareJWTAuthentication"
    name = "JWTAuth"
    match_subclasses = True
    priority = 1

    def get_security_requirement(self, auto_schema):
        return {self.name: []}

    def get_security_definition(self, auto_schema):
        return {"type": "http", "scheme": "bearer", "bearerFormat": "JWT"}
