"""Notification API views: list, read state and preferences."""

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
from apps.notifications.models import (
    Notification,
    NotificationChannel,
    NotificationPreference,
)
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
        notification = Notification.objects.filter(
            pk=notification_id, recipient=request.user
        ).first()
        if notification is None:
            raise NotFound("Notification not found.")
        if notification.read_at is None:
            notification.read_at = timezone.now()
            notification.save(update_fields=["read_at", "updated_at"])
        return Response(NotificationSerializer(notification).data)


class MarkAllReadView(APIView):
    permission_classes = [IsAuthenticated]
    serializer_class = UnreadCountSerializer

    @extend_schema(
        responses={200: UnreadCountSerializer},
        description="Marks all of the user's notifications as read.",
    )
    @extend_schema(responses={200: None})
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
