"""Scheduling API views: shifts, templates, schedules and manager creation."""

from django.utils import timezone
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import status
from rest_framework.exceptions import NotFound
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import Role, User
from apps.branches.models import Branch
from apps.branches.selectors import get_active_branch_ids, get_manager_branch_ids
from apps.scheduling.api_serializers import (
    MonthlyScheduleSerializer,
    ShiftCreateSerializer,
    ShiftSerializer,
    ShiftTemplateSerializer,
)
from apps.scheduling.models import MonthlySchedule, Shift, ShiftStatus, ShiftTemplate
from common.api import paginated_response
from common.permissions.permissions import IsManagerOrAbove
from common.permissions.roles import is_business_owner


def _scoped_shifts(user):
    if is_business_owner(user):
        return Shift.objects.all()
    if user.role == Role.MANAGER:
        return Shift.objects.filter(schedule__branch_id__in=get_manager_branch_ids(user))
    return Shift.objects.filter(employee=user)


class ShiftListView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        parameters=[
            OpenApiParameter("branch_id", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("employee_id", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("date_from", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("date_to", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("active", bool, location=OpenApiParameter.QUERY),
        ],
        responses={200: ShiftSerializer(many=True)},
        description="Returns shifts in the caller's authorization scope.",
    )
    def get(self, request):
        qs = _scoped_shifts(request.user).select_related("employee", "template", "schedule__branch")
        branch_id = request.query_params.get("branch_id", "").strip()
        if branch_id:
            qs = qs.filter(schedule__branch_id=branch_id)
        employee_id = request.query_params.get("employee_id", "").strip()
        if employee_id:
            qs = qs.filter(employee_id=employee_id)
        date_from = request.query_params.get("date_from", "").strip()
        date_to = request.query_params.get("date_to", "").strip()
        if date_from:
            qs = qs.filter(start__date__gte=date_from)
        if date_to:
            qs = qs.filter(start__date__lte=date_to)
        active = request.query_params.get("active", "").strip().lower()
        if active in ("true", "1"):
            now = timezone.now()
            qs = qs.filter(
                start__lte=now,
                end__gt=now,
                status=ShiftStatus.SCHEDULED,
            )
        return paginated_response(request, qs.order_by("start"), ShiftSerializer)


class ShiftDetailView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        responses={200: ShiftSerializer, 404: None},
        description="Returns shift detail.",
    )
    def get(self, request, shift_id):
        shift = _scoped_shifts(request.user).filter(pk=shift_id).first()
        if shift is None:
            raise NotFound("Shift not found.")
        return Response(ShiftSerializer(shift).data)


class ShiftCreateView(APIView):
    """Manager/admin create a shift using the domain service."""

    permission_classes = [IsAuthenticated, IsManagerOrAbove]

    @extend_schema(
        request=ShiftCreateSerializer,
        responses={201: ShiftSerializer, 400: None, 403: None, 409: None},
        description="Creates a shift through the scheduling domain service (overlap-safe).",
    )
    def post(self, request):
        serializer = ShiftCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        branch = Branch.objects.filter(pk=data["branch_id"]).first()
        employee = User.objects.filter(pk=data["employee_id"]).first()
        template = None
        if data.get("template_id"):
            template = ShiftTemplate.objects.filter(pk=data["template_id"]).first()
            if template is not None and (branch is None or template.branch_id != branch.pk):
                raise NotFound("Shift template not found.")

        if branch is None or employee is None:
            raise NotFound("Branch or employee not found.")

        month_start = data["start"].date().replace(day=1)
        schedule, _ = MonthlySchedule.objects.get_or_create(
            branch=branch,
            month=month_start,
            defaults={
                "created_by": request.user,
                "published_at": timezone.now(),
                "status": "PUBLISHED",
            },
        )
        from apps.scheduling.services import create_shift

        shift = create_shift(
            actor=request.user,
            schedule=schedule,
            employee=employee,
            start=data["start"],
            end=data["end"],
            template=template,
            notes=data.get("notes", ""),
        )
        return Response(ShiftSerializer(shift).data, status=status.HTTP_201_CREATED)


class ShiftTemplateListView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        parameters=[OpenApiParameter("branch_id", str, location=OpenApiParameter.QUERY)],
        responses={200: ShiftTemplateSerializer(many=True)},
        description="Returns shift templates for authorized branches.",
    )
    def get(self, request):
        qs = ShiftTemplate.objects.filter(is_active=True)
        if not is_business_owner(request.user):
            ids = get_active_branch_ids(request.user)
            qs = qs.filter(branch_id__in=ids)
        branch_id = request.query_params.get("branch_id", "").strip()
        if branch_id:
            qs = qs.filter(branch_id=branch_id)
        return Response(ShiftTemplateSerializer(qs.order_by("name"), many=True).data)


class MonthlyScheduleListView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        responses={200: MonthlyScheduleSerializer(many=True)},
        description="Returns monthly schedules for authorized branches.",
    )
    def get(self, request):
        qs = MonthlySchedule.objects.all()
        if not is_business_owner(request.user):
            qs = qs.filter(branch_id__in=get_active_branch_ids(request.user))
        branch_id = request.query_params.get("branch_id", "").strip()
        if branch_id:
            qs = qs.filter(branch_id=branch_id)
        return Response(MonthlyScheduleSerializer(qs.order_by("-month")[:60], many=True).data)
