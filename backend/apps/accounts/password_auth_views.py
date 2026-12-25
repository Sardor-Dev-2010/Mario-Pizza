"""Phone + password authentication API (closed workforce system)."""

from drf_spectacular.utils import extend_schema
from rest_framework import serializers, status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

from apps.accounts.models import User
from apps.accounts.serializers import UserProfileSerializer
from apps.accounts.services.password_auth import (
    assign_temporary_password,
    authenticate_password,
    change_password,
    complete_first_login,
)
from apps.accounts.services.tokens import issue_user_tokens
from apps.audit.services import record_audit_event
from apps.branches.selectors import get_active_branch_ids
from apps.notifications.integrations import safe_create_notification
from apps.notifications.models import NotificationType
from common.exceptions.domain import DomainError, ValidationError
from common.throttling import PasswordAuthThrottle


class PasswordLoginSerializer(serializers.Serializer):
    phone_number = serializers.CharField(max_length=32)
    password = serializers.CharField(max_length=128, write_only=True)


class FirstLoginSerializer(serializers.Serializer):
    new_password = serializers.CharField(max_length=128, write_only=True)
    confirm_password = serializers.CharField(max_length=128, write_only=True)


class PasswordTokenResponseSerializer(serializers.Serializer):
    access = serializers.CharField()
    refresh = serializers.CharField()
    user = UserProfileSerializer()
    branch_ids = serializers.ListField(child=serializers.CharField())
    restricted = serializers.BooleanField()


def _token_response(user, restricted: bool) -> dict:
    branch_ids = sorted(get_active_branch_ids(user))
    if restricted:
        refresh = RefreshToken.for_user(user)
        access = refresh.access_token
        access["pwd_setup"] = True
        access["pwd_version"] = user.password_version or 0
        access_token = str(access)
    else:
        access_token, refresh_token = issue_user_tokens(user)
    return {
        "access": access_token,
        "refresh": str(refresh) if restricted else refresh_token,
        "user": UserProfileSerializer(user).data,
        "branch_ids": branch_ids,
        "restricted": restricted,
    }


class PasswordLoginView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [PasswordAuthThrottle]

    @extend_schema(
        request=PasswordLoginSerializer,
        responses={200: PasswordTokenResponseSerializer, 400: None, 403: None},
        description="Login with phone number and password. Temporary passwords are restricted.",
    )
    def post(self, request):
        serializer = PasswordLoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            user = authenticate_password(
                serializer.validated_data["phone_number"], serializer.validated_data["password"]
            )
        except (DomainError, ValidationError) as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_403_FORBIDDEN)
        restricted = user.must_change_password
        record_audit_event(
            actor=user,
            action="auth.password.login",
            entity_type="User",
            entity_id=str(user.pk),
            payload={"restricted": restricted},
        )
        return Response(_token_response(user, restricted))


class FirstLoginPasswordView(APIView):
    """Reachable only with a restricted first-login token."""

    throttle_classes = [PasswordAuthThrottle]

    @extend_schema(
        request=FirstLoginSerializer,
        responses={200: PasswordTokenResponseSerializer, 400: None, 403: None},
        description="Replace a temporary password with a permanent one.",
    )
    def post(self, request):
        user = getattr(request, "user", None)
        if user is None or not user.is_authenticated:
            return Response({"detail": "Avval kirish kerak."}, status=status.HTTP_403_FORBIDDEN)
        if not user.must_change_password:
            return Response(
                {"detail": "Faqat birinchi kirishda parol o‘rnatish mumkin."},
                status=status.HTTP_403_FORBIDDEN,
            )
        serializer = FirstLoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            complete_first_login(
                user=user,
                new_password=serializer.validated_data["new_password"],
                confirm_password=serializer.validated_data["confirm_password"],
            )
        except ValidationError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        record_audit_event(
            actor=user,
            action="auth.password.first_login_changed",
            entity_type="User",
            entity_id=str(user.pk),
            payload={},
        )
        return Response(_token_response(user, False))


class PasswordResetResponseSerializer(serializers.Serializer):
    temporary_password = serializers.CharField()
    detail = serializers.CharField()


class PasswordResetView(APIView):
    """OWNER/MANAGER resets a permanent password by issuing a NEW temporary one."""

    serializer_class = PasswordResetResponseSerializer

    @extend_schema(responses={200: None, 403: None, 404: None})
    def post(self, request, employee_id):
        actor = request.user
        if actor.role not in ("OWNER", "MANAGER"):
            return Response({"detail": "Ruxsat yo‘q."}, status=status.HTTP_403_FORBIDDEN)
        employee = User.objects.filter(pk=employee_id, role="EMPLOYEE").first()
        if employee is None:
            return Response({"detail": "Xodim topilmadi."}, status=status.HTTP_404_NOT_FOUND)
        if actor.role == "MANAGER":
            from apps.branches.selectors import get_manager_branch_ids

            allowed = get_manager_branch_ids(actor)
            if not employee.branch_memberships.filter(
                branch_id__in=allowed, is_active=True
            ).exists():
                return Response(
                    {"detail": "Boshqa filial xodimi."}, status=status.HTTP_403_FORBIDDEN
                )
        raw = assign_temporary_password(user=employee)
        record_audit_event(
            actor=actor,
            action="auth.password.reset",
            entity_type="User",
            entity_id=str(employee.pk),
            payload={},
        )
        membership = (
            employee.branch_memberships.filter(is_active=True).select_related("branch").first()
        )
        if membership is not None:
            safe_create_notification(
                recipient=actor,
                branch=membership.branch,
                type=NotificationType.TEMPORARY_PASSWORD,
                title="Vaqtinchalik parol yangilandi",
                body=(
                    "Yangi vaqtinchalik parol faqat bir marta ko‘rsatildi; "
                    "72 soat ichida birinchi kirishni yakunlang. Uni hech kimga bermang."
                ),
            )
        return Response(
            {"temporary_password": raw, "detail": "Vaqtinchalik parol bir marta ko‘rsatildi."}
        )


class ChangePasswordSerializer(serializers.Serializer):
    current_password = serializers.CharField(max_length=128, write_only=True)
    new_password = serializers.CharField(max_length=128, write_only=True)
    confirm_password = serializers.CharField(max_length=128, write_only=True)


class ChangePasswordView(APIView):
    """Self-service password change for an authenticated user."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        request=ChangePasswordSerializer,
        responses={200: None, 400: None},
        description="Change your own password by providing the current one.",
    )
    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            change_password(user=request.user, **serializer.validated_data)
        except ValidationError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        record_audit_event(
            actor=request.user,
            action="auth.password.changed",
            entity_type="User",
            entity_id=str(request.user.pk),
            payload={},
        )
        return Response({"detail": "Parol o‘zgartirildi."})
