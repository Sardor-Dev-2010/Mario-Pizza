"""API views for authentication."""

from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.authentication import JWTAuthentication

from apps.accounts.serializers import (
    TelegramAuthSerializer,
    TelegramAuthTokenResponseSerializer,
    UserProfileSerializer,
)
from apps.accounts.services.telegram_auth import resolve_telegram_user
from apps.accounts.services.tokens import issue_user_tokens
from apps.branches.selectors import get_active_branch_ids
from common.exceptions.domain import DomainError, PermissionDeniedError, UserInactiveError
from common.throttling import TelegramAuthThrottle


class TelegramAuthView(APIView):
    """Authenticate a Telegram Mini App user and issue JWT tokens."""

    permission_classes = [AllowAny]
    authentication_classes = [JWTAuthentication]
    throttle_classes = [TelegramAuthThrottle]

    @extend_schema(
        request=TelegramAuthSerializer,
        responses={200: TelegramAuthTokenResponseSerializer, 401: None},
        description="Validates Telegram WebApp initData and returns JWT tokens.",
    )
    def post(self, request):
        serializer = TelegramAuthSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        payload = serializer.validated_data["init_data"]
        token = serializer.validated_data.get("invitation_token")
        try:
            if token:
                # Invitation flow: link to the EXISTING employee, never create a new account.
                from apps.accounts.services.invitations import link_telegram_identity

                user = link_telegram_identity(
                    raw_token=token,
                    telegram_id=payload["telegram_id"],
                    telegram_username=payload.get("telegram_username") or "",
                )
            else:
                user = resolve_telegram_user(
                    telegram_id=payload["telegram_id"],
                    full_name=payload["full_name"],
                    telegram_username=payload.get("telegram_username") or "",
                )
        except UserInactiveError as exc:
            from rest_framework.exceptions import AuthenticationFailed

            raise AuthenticationFailed(str(exc)) from exc
        except DomainError as exc:
            from rest_framework.exceptions import PermissionDenied
            from rest_framework.exceptions import ValidationError as DRFValidation

            if isinstance(exc, PermissionDeniedError):
                raise PermissionDenied(str(exc)) from exc
            raise DRFValidation({"detail": str(exc)}) from exc
        access, refresh = issue_user_tokens(user)
        return Response(
            {
                "access": access,
                "refresh": refresh,
                "user": UserProfileSerializer(user, context={"request": request}).data,
                "branch_ids": sorted(get_active_branch_ids(user)),
            },
            status=status.HTTP_200_OK,
        )


class MeView(APIView):
    """Return the authenticated user profile together with branch memberships."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        responses={200: UserProfileSerializer, 401: None},
        description="Returns the JWT-authenticated user profile.",
    )
    def get(self, request):
        user = request.user
        return Response(
            {
                "user": UserProfileSerializer(user, context={"request": request}).data,
                "branch_ids": sorted(get_active_branch_ids(user)),
            },
            status=status.HTTP_200_OK,
        )
