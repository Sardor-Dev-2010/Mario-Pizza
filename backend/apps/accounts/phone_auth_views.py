"""Phone OTP authentication API views."""

from drf_spectacular.utils import extend_schema
from rest_framework import serializers, status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.serializers import UserProfileSerializer
from apps.accounts.services.phone_auth import (
    OTPError,
    OTPRateLimited,
    OTPResendCooldown,
    request_otp,
    verify_otp,
)
from apps.accounts.services.tokens import issue_user_tokens
from apps.branches.selectors import get_active_branch_ids
from common.exceptions.domain import DomainError, ValidationError
from common.sms import SMSNotConfigured
from common.throttling import PhoneOTPThrottle


class PhoneRequestSerializer(serializers.Serializer):
    phone = serializers.CharField(max_length=32)


class PhoneVerifySerializer(serializers.Serializer):
    phone = serializers.CharField(max_length=32)
    code = serializers.CharField(max_length=6, min_length=6)


class PhoneOTPResponseSerializer(serializers.Serializer):
    detail = serializers.CharField()
    phone = serializers.CharField(required=False)


class PhoneTokenResponseSerializer(serializers.Serializer):
    access = serializers.CharField()
    refresh = serializers.CharField()
    user = UserProfileSerializer()
    branch_ids = serializers.ListField(child=serializers.CharField())


class PhoneRequestOTPView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [PhoneOTPThrottle]

    @extend_schema(
        request=PhoneRequestSerializer,
        responses={200: PhoneOTPResponseSerializer, 400: None, 429: None},
        description="Request an OTP. Response is identical for known and unknown numbers.",
    )
    def post(self, request):
        serializer = PhoneRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            result = request_otp(serializer.validated_data["phone"])
        except OTPResendCooldown as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_429_TOO_MANY_REQUESTS)
        except OTPRateLimited as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_429_TOO_MANY_REQUESTS)
        except ValidationError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        except (DomainError, SMSNotConfigured):
            return Response(
                {"detail": "SMS xizmati hozircha sozlanmagan."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        return Response({"detail": "Agar raqam tizimda mavjud bo‘lsa, kod yuborildi.", **result})


class PhoneVerifyOTPView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [PhoneOTPThrottle]

    @extend_schema(
        request=PhoneVerifySerializer,
        responses={200: PhoneTokenResponseSerializer, 400: None, 403: None, 429: None},
        description="Verify OTP and issue JWT tokens for the existing active account.",
    )
    def post(self, request):
        serializer = PhoneVerifySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            user = verify_otp(serializer.validated_data["phone"], serializer.validated_data["code"])
        except OTPRateLimited as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_429_TOO_MANY_REQUESTS)
        except OTPError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        except DomainError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_403_FORBIDDEN)
        access, refresh = issue_user_tokens(user)
        return Response(
            {
                "access": access,
                "refresh": refresh,
                "user": UserProfileSerializer(user, context={"request": request}).data,
                "branch_ids": sorted(get_active_branch_ids(user)),
            }
        )
