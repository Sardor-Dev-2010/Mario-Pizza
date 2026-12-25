"""Notification API views: list, read state, preferences and file delivery."""

import base64

from django.utils import timezone
from drf_spectacular.utils import extend_schema
from rest_framework import serializers, status
from rest_framework.exceptions import NotFound
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.notifications.api_serializers import (
    NotificationPreferenceSerializer,
    NotificationSerializer,
    UnreadCountSerializer,
)
from apps.notifications.documents import MAX_DOCUMENT_BYTES, send_document_to_chat
from apps.notifications.models import (
    Notification,
    NotificationChannel,
    NotificationPreference,
)
from apps.notifications.services import mark_notification_read
from common.api import paginated_response


class NotificationListView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        responses={200: NotificationSerializer(many=True)},
        description="Returns notifications for the authenticated user.",
    )
    def get(self, request):
        qs = Notification.objects.filter(recipient=request.user).select_related("branch")
        unread_only = request.query_params.get("unread_only", "").strip().lower()
        if unread_only in ("true", "1"):
            qs = qs.filter(read_at__isnull=True)
        return paginated_response(request, qs.order_by("-created_at"), NotificationSerializer)


class UnreadCountView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        responses={200: UnreadCountSerializer},
        description="Returns the authenticated user's unread notification count.",
    )
    def get(self, request):
        count = Notification.objects.filter(recipient=request.user, read_at__isnull=True).count()
        return Response({"unread": count})


class MarkReadView(APIView):
    permission_classes = [IsAuthenticated]
    serializer_class = NotificationSerializer

    @extend_schema(
        responses={200: NotificationSerializer, 404: None},
        description="Marks a single notification as read.",
    )
    def post(self, request, notification_id):
        notification = mark_notification_read(
            recipient=request.user, notification_id=notification_id
        )
        if notification is None:
            raise NotFound("Notification not found.")
        return Response(NotificationSerializer(notification).data)


class MarkAllReadView(APIView):
    permission_classes = [IsAuthenticated]
    serializer_class = UnreadCountSerializer

    @extend_schema(
        responses={200: UnreadCountSerializer},
        description="Marks all of the user's notifications as read.",
    )
    def post(self, request):
        Notification.objects.filter(recipient=request.user, read_at__isnull=True).update(
            read_at=timezone.now(), updated_at=timezone.now()
        )
        return Response({"unread": 0}, status=status.HTTP_200_OK)


class PreferenceListView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        responses={200: NotificationPreferenceSerializer(many=True)},
        description="Returns notification preferences for the user.",
    )
    def get(self, request):
        qs = NotificationPreference.objects.filter(user=request.user).order_by("channel")
        return Response(NotificationPreferenceSerializer(qs, many=True).data)


class PreferenceUpdateView(APIView):
    permission_classes = [IsAuthenticated]

    class InputSerializer(serializers.Serializer):
        is_enabled = serializers.BooleanField()

    @extend_schema(
        request=InputSerializer,
        responses={200: NotificationPreferenceSerializer, 400: None},
        description="Enables or disables a notification channel for the user.",
    )
    def put(self, request, channel):
        if channel not in NotificationChannel.values:
            raise NotFound("Channel not found.")
        serializer = self.InputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        from apps.notifications.services import set_preference

        set_preference(
            user=request.user, channel=channel, is_enabled=serializer.validated_data["is_enabled"]
        )
        pref = NotificationPreference.objects.get(user=request.user, channel=channel)
        return Response(NotificationPreferenceSerializer(pref).data)


class TelegramFileInputSerializer(serializers.Serializer):
    """A generated workbook, base64 encoded, for the user's own chat."""

    filename = serializers.CharField(max_length=120)
    content_base64 = serializers.CharField(max_length=8_000_000)

    def validate_filename(self, value: str) -> str:
        if not value.endswith(".xlsx"):
            raise serializers.ValidationError("Faqat .xlsx fayl yuboriladi.")
        return value


class SendFileToTelegramView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        request=TelegramFileInputSerializer,
        responses={200: None},
        description=(
            "Send a generated Excel report to the authenticated user's own Telegram chat. "
            "Used when a WebView blocks file downloads."
        ),
    )
    def post(self, request):
        serializer = TelegramFileInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        if not request.user.telegram_id:
            return Response(
                {"detail": "Telegram hisobi ulanmagan. Profil bo‘limida bog‘lang."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            content = base64.b64decode(serializer.validated_data["content_base64"], validate=True)
        except Exception as exc:  # noqa: BLE001 - malformed client payload
            raise serializers.ValidationError({"content_base64": "Fayl buzuq."}) from exc
        if len(content) > MAX_DOCUMENT_BYTES:
            raise serializers.ValidationError({"content_base64": "Fayl juda katta."})
        try:
            message_id = send_document_to_chat(
                chat_id=request.user.telegram_id,
                filename=serializer.validated_data["filename"],
                content=content,
            )
        except Exception:  # noqa: BLE001 - never leak the Telegram payload
            return Response(
                {"detail": "Telegramga yuborilmadi. Botni bloklamaganingizni tekshiring."},
                status=status.HTTP_502_BAD_GATEWAY,
            )
        return Response({"sent": True, "message_id": message_id}, status=status.HTTP_200_OK)
