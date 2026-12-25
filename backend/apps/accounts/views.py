"""API views for authentication."""

from django.conf import settings
from drf_spectacular.utils import extend_schema
from rest_framework import serializers, status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.authentication import JWTAuthentication

from apps.accounts.models import User
from apps.accounts.serializers import (
    TelegramAuthSerializer,
    TelegramAuthTokenResponseSerializer,
    UserProfileSerializer,
)
from apps.accounts.services.telegram_auth import resolve_telegram_user
from apps.accounts.services.tokens import issue_user_tokens
from apps.audit.services import record_audit_event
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


class SelfProfileUpdateSerializer(serializers.ModelSerializer):
    """Fields a signed-in user may change about themselves.

    Login credentials (phone, username, telegram_id), role and branch scope are
    deliberately excluded: they stay server-controlled.
    """

    class Meta:
        model = User
        fields = ("full_name", "email")
        extra_kwargs = {
            "full_name": {"required": False},
            "email": {"required": False, "allow_null": True},
        }

    def validate_full_name(self, value: str) -> str:
        value = value.strip()
        if not value:
            raise serializers.ValidationError("Ism va familiya bo‘sh bo‘lishi mumkin emas.")
        return value


class MeView(APIView):
    """Return or update the authenticated user profile with branch memberships."""

    permission_classes = [IsAuthenticated]

    def _payload(self, request) -> dict:
        user = request.user
        return {
            "user": UserProfileSerializer(user, context={"request": request}).data,
            "branch_ids": sorted(get_active_branch_ids(user)),
        }

    @extend_schema(
        responses={200: UserProfileSerializer, 401: None},
        description="Returns the JWT-authenticated user profile.",
    )
    def get(self, request):
        return Response(self._payload(request), status=status.HTTP_200_OK)

    @extend_schema(
        request=SelfProfileUpdateSerializer,
        responses={200: UserProfileSerializer, 400: None, 401: None},
        description="Updates the caller's own display name and email.",
    )
    def patch(self, request):
        serializer = SelfProfileUpdateSerializer(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        record_audit_event(
            actor=request.user,
            action="accounts.profile.self_updated",
            entity_type="User",
            entity_id=str(request.user.pk),
            payload={"fields": sorted(serializer.validated_data)},
        )
        return Response(self._payload(request), status=status.HTTP_200_OK)


class TelegramLinkTokenSerializer(serializers.Serializer):
    token = serializers.CharField()
    link_url = serializers.CharField()
    expires_at = serializers.DateTimeField()


class TelegramLinkTokenRequestSerializer(serializers.Serializer):
    """Empty request body; the authenticated user is taken from the token."""


class TelegramLinkTokenView(APIView):
    """Issue a one-time deep link for a signed-in user to link their Telegram."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        request=TelegramLinkTokenRequestSerializer,
        responses={200: TelegramLinkTokenSerializer, 400: None},
        description="Get a one-time t.me deep link to link the current account to Telegram.",
    )
    def post(self, request):
        from apps.accounts.services.invitations import issue_self_link_token
        from common.exceptions.domain import DomainError

        try:
            record, raw = issue_self_link_token(user=request.user)
        except DomainError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        bot = (settings.TELEGRAM_BOT_USERNAME or "").strip().lstrip("@")
        link_url = f"https://t.me/{bot}?start={raw}" if bot else ""
        return Response(
            {
                "token": raw,
                "link_url": link_url,
                "expires_at": record.expires_at,
            }
        )
