"""Development-only browser login.

Strictly gated by DEBUG=True and ENABLE_DEV_LOGIN=1. Never available in production.
Uses real database users and real password checks — no fake identity is created.
"""

import os

from django.conf import settings
from django.contrib.auth import get_user_model
from drf_spectacular.utils import extend_schema
from rest_framework import serializers, status
from rest_framework.exceptions import AuthenticationFailed, NotFound
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.authentication import JWTAuthentication

from apps.accounts.serializers import UserProfileSerializer
from apps.accounts.services.tokens import issue_user_tokens
from apps.branches.selectors import get_active_branch_ids

User = get_user_model()


class DevLoginSerializer(serializers.Serializer):
    username = serializers.CharField(max_length=64)
    password = serializers.CharField(max_length=128, write_only=True)


class DevLoginView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = [JWTAuthentication]

    @extend_schema(
        request=DevLoginSerializer,
        responses={200: None, 401: None, 404: None},
        description=(
            "Development-only browser login. "
            "Disabled unless DEBUG and ENABLE_DEV_LOGIN are both true."
        ),
    )
    def post(self, request):
        if not settings.DEBUG or os.environ.get("ENABLE_DEV_LOGIN", "").strip().lower() not in {
            "1",
            "true",
            "yes",
            "on",
        }:
            raise NotFound("Development login is disabled.")
        serializer = DevLoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = User.objects.filter(username=serializer.validated_data["username"]).first()
        if user is None or not user.check_password(serializer.validated_data["password"]):
            raise AuthenticationFailed("Invalid username or password.")
        if not user.is_active:
            raise AuthenticationFailed("Account is deactivated.")
        access, refresh = issue_user_tokens(user)
        return Response(
            {
                "access": access,
                "refresh": refresh,
                "user": UserProfileSerializer(user, context={"request": request}).data,
                "branch_ids": sorted(get_active_branch_ids(user)),
                "dev_login": True,
            },
            status=status.HTTP_200_OK,
        )
