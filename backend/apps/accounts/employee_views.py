"""Employee 360 API views. Business logic stays in services/selectors."""

from collections import defaultdict

from django.db import transaction
from django.utils import timezone
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import status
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
from apps.branches.models import Branch
from apps.branches.selectors import get_active_branch_ids, get_manager_branch_ids
from apps.compensation.services.adjustments import create_adjustment
from apps.compensation.services.salary import create_salary
from common.api import paginated_response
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
            )
            branch = Branch.objects.get(pk=data["branch_id"])
            today = timezone.localdate()
            if salary:
                create_salary(
                    actor=request.user,
                    employee=employee,
                    branch=branch,
                    salary_type=(salary.get("salary_type") or "MONTHLY").upper(),
                    base_salary=salary["base_salary"],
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
