"""Read-only audit log API for OWNER oversight."""

from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import serializers
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import IsAuthenticated
from rest_framework.views import APIView

from apps.audit.models import AuditLog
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
        description="Append-only audit events (OWNER only).",
    )
    def get(self, request):
        if not is_business_owner(request.user):
            raise PermissionDenied("Only OWNER can view audit history.")
        qs = AuditLog.objects.select_related("actor", "branch").all()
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
        return paginated_response(request, qs, AuditLogSerializer)
