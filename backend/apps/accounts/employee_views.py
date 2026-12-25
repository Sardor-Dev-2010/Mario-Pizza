"""Employee 360 API views. Business logic stays in services/selectors."""

from collections import defaultdict

from django.db import transaction
from django.utils import timezone
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import serializers, status
from rest_framework.exceptions import NotFound
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.employee_serializers import (
    EmployeeActivitySerializer,
    EmployeeAttendanceSerializer,
    EmployeeBreakSerializer,
    EmployeeCreateSerializer,
    EmployeeDirectorySerializer,
    EmployeeOverviewSerializer,
    EmployeeProductivitySerializer,
    EmployeeProfile360Serializer,
    EmployeeRoleSerializer,
    EmployeeShiftSerializer,
    EmployeeStatusSerializer,
    EmployeeUpdate360Serializer,
)
from apps.accounts.history import (
    activity_timeline,
    attendance_history,
    break_history,
    productivity_history,
    productivity_snapshots,
    shift_history,
)
from apps.accounts.models import Role, User
from apps.accounts.selectors import (
    employee_overview_dates,
    get_employee_for_user,
    search_employees,
)
from apps.accounts.services.employee import (
    assert_employee_view,
    change_employment_status,
    change_role,
    create_employee_with_temporary_password,
    update_employee,
)
from apps.accounts.services.employee_metrics import calculate_employee_overview
from apps.attendance.models import AttendanceRecord
from apps.audit.services import record_audit_event
from apps.branches.models import Branch
from apps.branches.selectors import get_active_branch_ids, get_manager_branch_ids
from apps.compensation.services.adjustments import create_adjustment
from apps.compensation.services.salary import create_salary
from common.api import paginated_response
from common.exceptions.domain import PermissionDeniedError, ValidationError
from common.pagination.pagination import StandardPagination
from common.permissions.roles import is_business_owner


def _employee_or_404(user: User, employee_id) -> User:
    employee = get_employee_for_user(user, employee_id)
    if employee is None:
        raise NotFound("Employee not found.")
    assert_employee_view(user, employee)
    return employee


class EmployeeDirectoryView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        parameters=[
            OpenApiParameter("search", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("branch_id", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("role", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("employment_status", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("attendance_status", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("is_active", bool, location=OpenApiParameter.QUERY),
            OpenApiParameter("ordering", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("date_from", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("date_to", str, location=OpenApiParameter.QUERY),
        ],
        responses={200: EmployeeDirectorySerializer(many=True)},
        description=(
            "Server-side search, filter, sort and paginate employees in the caller's scope."
        ),
    )
    def get(self, request):
        params = request.query_params
        qs = search_employees(request.user, params)
        paginator = StandardPagination()
        page = paginator.paginate_queryset(qs, request)
        date_from, date_to = employee_overview_dates(params)

        def attach(employees):
            ids = [employee.pk for employee in employees]
            by_employee = defaultdict(list)
            record_scope = AttendanceRecord.objects.filter(
                employee_id__in=ids, work_date__gte=date_from, work_date__lte=date_to
            )
            requested_branch = (params.get("branch_id") or "").strip()
            if requested_branch:
                record_scope = record_scope.filter(branch_id=requested_branch)
            if not is_business_owner(request.user):
                if request.user.role == Role.MANAGER:
                    allowed = get_manager_branch_ids(request.user)
                else:
                    allowed = get_active_branch_ids(request.user)
                record_scope = record_scope.filter(branch_id__in=allowed)
            records = (
                record_scope.select_related("branch", "shift")
                .prefetch_related("events", "breaks")
                .order_by("-work_date")
            )
            for record in records:
                by_employee[record.employee_id].append(record)
            for employee in employees:
                employee._phase6_records = by_employee.get(employee.pk, [])
            return EmployeeDirectorySerializer(employees, many=True)

        if page is not None:
            return paginator.get_paginated_response(attach(page).data)
        return Response(attach(qs).data)

    @extend_schema(
        request=EmployeeCreateSerializer,
        responses={201: EmployeeDirectorySerializer, 400: None, 403: None},
        description=(
            "Create an EMPLOYEE. Only OWNER (any branch) or MANAGER (own branches). "
            "role is ignored; created user is always EMPLOYEE assigned as MEMBER."
        ),
    )
    def post(self, request):
        serializer = EmployeeCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        schedule = data.get("schedule")
        salary = data.get("salary")
        bonus = data.get("bonus")
        # One transaction: if salary/schedule/bonus creation fails, the employee is rolled back too.
        with transaction.atomic():
            employee, temporary_password = create_employee_with_temporary_password(
                actor=request.user,
                full_name=data["full_name"],
                username=data["username"],
                branch_id=data["branch_id"],
                email=data.get("email"),
                password=data.get("password") or None,
                role=data.get("role"),  # ignored
                position=data.get("position"),
                phone=data.get("phone"),
                additional_phone=data.get("additional_phone"),
                birth_date=data.get("birth_date"),
                hire_date=data.get("hire_date"),
                notes=data.get("notes"),
                work_start=schedule["start"] if schedule else None,
                work_end=schedule["end"] if schedule else None,
                work_days=",".join(str(day) for day in schedule["weekdays"]) if schedule else None,
                avatar_preset=data.get("avatar_preset", ""),
                employee_id_number=data.get("employee_id_number", ""),
                workplace=data.get("workplace", ""),
                work_schedule_type=data.get("work_schedule_type", "STANDARD"),
                lunch_break=data.get("lunch_break", ""),
                penalty_bonus_template=data.get("penalty_bonus_template", ""),
                rest_day_pay_enabled=data.get("rest_day_pay_enabled", False),
                department_id=data.get("department_id"),
                commission_percent=data.get("commission_percent"),
                is_courier=data.get("is_courier", False),
            )
            branch = Branch.objects.get(pk=data["branch_id"])
            today = timezone.localdate()
            if salary:
                salary_type = (salary.get("salary_type") or "MONTHLY").upper()
                amount = salary.get("hourly_rate") or salary.get("base_salary")
                create_salary(
                    actor=request.user,
                    employee=employee,
                    branch=branch,
                    salary_type=salary_type,
                    base_salary=amount if salary_type == "MONTHLY" else None,
                    hourly_rate=amount if salary_type == "HOURLY" else None,
                    currency=salary.get("currency", ""),
                    effective_from=salary.get("effective_from") or data.get("hire_date") or today,
                )
            if bonus:
                create_adjustment(
                    actor=request.user,
                    employee=employee,
                    branch=branch,
                    adjustment_type="BONUS",
                    amount=bonus["amount"],
                    reason=bonus.get("reason") or "Boshlang‘ich bonus",
                    effective_date=today,
                )
        return Response(
            {
                **EmployeeDirectorySerializer(employee).data,
                "temporary_password": temporary_password,
            },
            status=status.HTTP_201_CREATED,
        )


class EmployeeProfileView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        responses={200: EmployeeProfile360Serializer, 404: None},
        description="Employee profile with memberships and permitted personal data.",
    )
    def get(self, request, employee_id):
        employee = _employee_or_404(request.user, employee_id)
        return Response(EmployeeProfile360Serializer(employee).data)


class EmployeeOverviewView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        parameters=[
            OpenApiParameter("date_from", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("date_to", str, location=OpenApiParameter.QUERY),
        ],
        responses={200: EmployeeOverviewSerializer},
        description="Real worked hours, attendance, lateness, absence and shift metrics.",
    )
    def get(self, request, employee_id):
        employee = _employee_or_404(request.user, employee_id)
        date_from, date_to = employee_overview_dates(request.query_params)
        metrics = calculate_employee_overview(employee.pk, date_from, date_to)
        return Response(EmployeeOverviewSerializer(metrics).data)


class EmployeeAttendanceView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        parameters=[
            OpenApiParameter("date_from", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("date_to", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("status", str, location=OpenApiParameter.QUERY),
        ],
        responses={200: EmployeeAttendanceSerializer(many=True)},
        description="Paginated attendance history with backend-computed durations.",
    )
    def get(self, request, employee_id):
        employee = _employee_or_404(request.user, employee_id)
        qs = attendance_history(employee.pk, request.query_params)
        return paginated_response(request, qs, EmployeeAttendanceSerializer)


class EmployeeShiftsView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        parameters=[
            OpenApiParameter("date_from", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("date_to", str, location=OpenApiParameter.QUERY),
        ],
        responses={200: EmployeeShiftSerializer(many=True)},
        description="Paginated shift history.",
    )
    def get(self, request, employee_id):
        employee = _employee_or_404(request.user, employee_id)
        qs = shift_history(employee.pk, request.query_params)
        return paginated_response(request, qs, EmployeeShiftSerializer)


class EmployeeBreaksView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        parameters=[
            OpenApiParameter("date_from", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("date_to", str, location=OpenApiParameter.QUERY),
        ],
        responses={200: EmployeeBreakSerializer(many=True)},
        description="Paginated break history (read-only).",
    )
    def get(self, request, employee_id):
        employee = _employee_or_404(request.user, employee_id)
        qs = break_history(employee.pk, request.query_params)
        return paginated_response(request, qs, EmployeeBreakSerializer)


class EmployeeProductivityView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        parameters=[
            OpenApiParameter("date_from", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("date_to", str, location=OpenApiParameter.QUERY),
        ],
        responses={200: EmployeeProductivitySerializer(many=True)},
        description="Existing productivity results only; historical values are never rewritten.",
    )
    def get(self, request, employee_id):
        employee = _employee_or_404(request.user, employee_id)
        qs = productivity_history(employee.pk, request.query_params)
        snapshots = productivity_snapshots(employee.pk, request.query_params)
        from common.api import paginated_response as respond

        result = respond(request, qs, EmployeeProductivitySerializer)
        if hasattr(result, "data") and isinstance(result.data, dict):
            result.data["snapshots_count"] = snapshots.count()
        return result


class EmployeeActivityView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        parameters=[OpenApiParameter("limit", int, location=OpenApiParameter.QUERY)],
        responses={200: EmployeeActivitySerializer(many=True)},
        description="Chronological activity from real AuditLog and domain records only.",
    )
    def get(self, request, employee_id):
        employee = _employee_or_404(request.user, employee_id)
        try:
            limit = min(max(int(request.query_params.get("limit", 50)), 1), 100)
        except ValueError:
            limit = 50
        items = activity_timeline(employee.pk, limit)
        return Response(EmployeeActivitySerializer(items, many=True).data)


class EmployeeUpdateView360(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        request=EmployeeUpdate360Serializer,
        responses={200: EmployeeProfile360Serializer, 400: None, 403: None},
        description="Update permitted non-privileged employee fields (manager: own branches only).",
    )
    def patch(self, request, employee_id):
        employee = get_employee_for_user(request.user, employee_id)
        if employee is None:
            raise NotFound("Employee not found.")
        serializer = EmployeeUpdate360Serializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        data = {
            key: value
            for key, value in serializer.validated_data.items()
            if key in serializer.fields
        }
        employee = update_employee(actor=request.user, employee=employee, **data)
        return Response(EmployeeProfile360Serializer(employee).data)


class EmployeeDeactivateView(APIView):
    """Owner-only account deactivation. History is kept, access is revoked."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        request=None,
        responses={200: None, 400: None, 403: None, 404: None},
        description=(
            "Deactivates an employee account. Audit and payroll history stay intact; "
            "only the owner may call this and never for their own account."
        ),
    )
    def post(self, request, employee_id):
        if not is_business_owner(request.user):
            raise PermissionDeniedError("Only the business owner can deactivate an account.")
        if str(employee_id) == str(request.user.pk):
            raise ValidationError("O‘zingizning akkauntingizni o‘chira olmaysiz.")
        employee = User.objects.filter(pk=employee_id).first()
        if employee is None:
            raise NotFound("Employee not found.")
        membership = employee.branch_memberships.filter(is_active=True).first()
        with transaction.atomic():
            employee.is_active = False
            employee.save(update_fields=["is_active"])
            record_audit_event(
                actor=request.user,
                action="accounts.user.deactivated",
                entity_type="User",
                entity_id=str(employee.pk),
                branch=membership.branch if membership else None,
            )
        return Response(
            {"detail": "Akkaunt o‘chirildi (faolsizlantirildi).", "id": str(employee.pk)}
        )


class EmployeeStatusView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        request=EmployeeStatusSerializer,
        responses={200: EmployeeProfile360Serializer, 400: None, 403: None},
        description="Validated, audited employment status transition preserving history.",
    )
    def patch(self, request, employee_id):
        employee = get_employee_for_user(request.user, employee_id)
        if employee is None:
            raise NotFound("Employee not found.")
        serializer = EmployeeStatusSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        employee = change_employment_status(
            actor=request.user,
            employee=employee,
            status=serializer.validated_data["status"],
            reason=serializer.validated_data.get("reason", ""),
        )
        return Response(EmployeeProfile360Serializer(employee).data)


class EmployeeRoleView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        request=EmployeeRoleSerializer,
        responses={200: EmployeeProfile360Serializer, 400: None, 403: None},
        description="Admin-only role change with audit.",
    )
    def patch(self, request, employee_id):
        employee = get_employee_for_user(request.user, employee_id)
        if employee is None:
            raise NotFound("Employee not found.")
        serializer = EmployeeRoleSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        employee = change_role(
            actor=request.user, employee=employee, role=serializer.validated_data["role"]
        )
        return Response(EmployeeProfile360Serializer(employee).data)


MAX_AVATAR_BYTES = 5 * 1024 * 1024
AVATAR_SIDE = 256


def store_avatar(raw: str) -> str:
    """Validate an uploaded image and return a small JPEG data URL.

    Kept in the profile row so every deployment (Docker, Railway, tests) can
    serve it without a media volume or extra web-server route.
    """
    import base64
    import binascii
    import io

    from PIL import Image

    payload = raw.split(",", 1)[1] if raw.startswith("data:") else raw
    try:
        image_bytes = base64.b64decode(payload, validate=True)
    except (binascii.Error, ValueError) as exc:
        raise ValueError("Rasm noto‘g‘ri kodlangan.") from exc
    if len(image_bytes) > MAX_AVATAR_BYTES:
        raise ValueError("Rasm hajmi 5 MB dan oshmasligi kerak.")
    try:
        probe = Image.open(io.BytesIO(image_bytes))
        probe.verify()
        image = Image.open(io.BytesIO(image_bytes))
    except Exception as exc:  # noqa: BLE001 - any decoder failure is the same client error
        raise ValueError("Faqat PNG, JPEG yoki WEBP rasm qabul qilinadi.") from exc
    if image.format not in {"PNG", "JPEG", "WEBP"}:
        raise ValueError("Faqat PNG, JPEG yoki WEBP rasm qabul qilinadi.")
    image = image.convert("RGB")
    image.thumbnail((AVATAR_SIDE, AVATAR_SIDE))
    buffer = io.BytesIO()
    image.save(buffer, format="JPEG", quality=85)
    return "data:image/jpeg;base64," + base64.b64encode(buffer.getvalue()).decode()


class EmployeeAvatarSerializer(serializers.Serializer):
    image = serializers.CharField(help_text="Base64 rasm (PNG, JPEG yoki WEBP, 5 MB gacha).")


class EmployeeAvatarView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        request=EmployeeAvatarSerializer,
        responses={200: EmployeeProfile360Serializer, 400: None, 403: None, 404: None},
        description="Upload a profile photo; downscaled to 256px and stored with the profile.",
    )
    def post(self, request, employee_id):
        from apps.accounts.services.employee import get_or_create_profile
        from apps.audit.services import record_audit_event
        from common.exceptions.domain import ValidationError as DomainValidation

        employee = get_employee_for_user(request.user, employee_id)
        if employee is None:
            raise NotFound("Employee not found.")
        assert_employee_view(request.user, employee)
        serializer = EmployeeAvatarSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            avatar = store_avatar(serializer.validated_data["image"])
        except ValueError as exc:
            raise DomainValidation(str(exc)) from exc
        profile = get_or_create_profile(employee)
        profile.avatar_data = avatar
        profile.save(update_fields=["avatar_data"])
        record_audit_event(
            actor=request.user,
            action="employee.avatar.updated",
            entity_type="User",
            entity_id=str(employee.pk),
            payload={"bytes": len(avatar)},
        )
        # Re-read so the response carries the saved avatar, not a cached relation.
        employee = User.objects.select_related("employee_profile").get(pk=employee.pk)
        return Response(EmployeeProfile360Serializer(employee).data)
