"""Read-only audit log API for OWNER oversight."""

from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import serializers
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import IsAuthenticated
from rest_framework.views import APIView

from apps.accounts.models import Role
from apps.audit.models import AuditLog
from apps.branches.selectors import get_manager_branch_ids
from common.api import paginated_response
from common.permissions.roles import is_business_owner


class AuditLogSerializer(serializers.ModelSerializer):
    actor_name = serializers.CharField(source="actor.full_name", read_only=True, allow_null=True)

    class Meta:
        model = AuditLog
        fields = (
            "id",
            "actor",
            "actor_name",
            "action",
            "entity_type",
            "entity_id",
            "payload",
            "branch",
            "created_at",
        )
        read_only_fields = fields


class ManagerAuditLogSerializer(serializers.ModelSerializer):
    """Branch-scoped recent activity without payload details or sensitive changes."""

    actor_name = serializers.CharField(source="actor.full_name", read_only=True, allow_null=True)
    payload = serializers.SerializerMethodField()

    class Meta:
        model = AuditLog
        fields = (
            "id",
            "actor",
            "actor_name",
            "action",
            "entity_type",
            "entity_id",
            "payload",
            "branch",
            "created_at",
        )
        read_only_fields = fields

    def get_payload(self, obj) -> dict:
        return {}


class AuditLogListView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        parameters=[
            OpenApiParameter("action", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("entity_type", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("actor", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("branch_id", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("date_from", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("date_to", str, location=OpenApiParameter.QUERY),
        ],
        responses={200: AuditLogSerializer(many=True)},
        description=(
            "Append-only audit events. OWNER sees full payloads; MANAGER sees safe, "
            "branch-scoped recent activity without payload details."
        ),
    )
    def get(self, request):
        user = request.user
        if not (is_business_owner(user) or user.role == Role.MANAGER):
            raise PermissionDenied("Only OWNER or MANAGER can view audit history.")
        qs = AuditLog.objects.select_related("actor", "branch").all()
        if user.role == Role.MANAGER and not is_business_owner(user):
            qs = qs.filter(branch_id__in=get_manager_branch_ids(user))
        for key in ("action", "entity_type"):
            value = request.query_params.get(key)
            if value:
                qs = qs.filter(**{key: value})
        actor = request.query_params.get("actor")
        if actor:
            qs = qs.filter(actor_id=actor)
        branch = request.query_params.get("branch_id")
        if branch:
            qs = qs.filter(branch_id=branch)
        date_from = request.query_params.get("date_from")
        if date_from:
            qs = qs.filter(created_at__date__gte=date_from)
        date_to = request.query_params.get("date_to")
        if date_to:
            qs = qs.filter(created_at__date__lte=date_to)
        serializer_class = (
            AuditLogSerializer if is_business_owner(user) else ManagerAuditLogSerializer
        )
        return paginated_response(request, qs, serializer_class)
