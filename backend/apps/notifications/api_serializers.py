"""Serializers for notification endpoints."""

from rest_framework import serializers

from apps.notifications.models import Notification, NotificationPreference


class NotificationSerializer(serializers.ModelSerializer):
    type_label = serializers.CharField(source="get_type_display", read_only=True)
    branch_name = serializers.CharField(source="branch.name", read_only=True)

    class Meta:
        model = Notification
        fields = (
            "id",
            "recipient",
            "branch",
            "branch_name",
            "type",
            "type_label",
            "title",
            "body",
            "channel",
            "status",
            "read_at",
            "created_at",
            "updated_at",
        )
        read_only_fields = fields


class UnreadCountSerializer(serializers.Serializer):
    unread = serializers.IntegerField()


class NotificationPreferenceSerializer(serializers.ModelSerializer):
    class Meta:
        model = NotificationPreference
        fields = ("id", "channel", "is_enabled", "created_at")
        read_only_fields = ("id", "created_at")
