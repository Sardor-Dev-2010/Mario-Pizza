"""DayOff API: self-service requests, manager review, owner oversight.

Server-side authority:
- EMPLOYEE: sees and creates own requests only (scope forced, filters cannot
  widen it) and may cancel own requests.
- MANAGER: own branches only (get_manager_branch_ids) for list, create,
  edit, approve/reject/cancel.
- OWNER: everything.
Approving is blocked while an overlapping SCHEDULED shift exists and nobody
may approve their own request. Attendance is never written by this module.
"""

import uuid
from datetime import datetime

from django.db import transaction
from django.db.models import Q
from django.utils import timezone
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import status
from rest_framework.exceptions import NotFound, PermissionDenied
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import BranchMembership, Role, User
from apps.audit.services import record_audit_event
from apps.branches.models import Branch
from apps.branches.selectors import get_manager_branch_ids
from apps.dayoffs.models import DayOff, DayOffStatus, DayOffType
from apps.dayoffs.serializers import DayOffSerializer, DayOffWriteSerializer
from apps.notifications.integrations import safe_create_notification
from apps.notifications.models import NotificationType
from common.api import paginated_response
from common.exceptions.domain import ConflictError, ValidationError
from common.permissions.roles import is_business_owner

ORDERING_FIELDS = {
    "start_date",
    "-start_date",
    "created_at",
    "-created_at",
    "status",
    "-status",
    "day_off_type",
    "-day_off_type",
}

ACTIVE_STATUSES = (DayOffStatus.PENDING, DayOffStatus.APPROVED)


def _visible(user) -> Q:
    if is_business_owner(user):
        return Q()
    if user.role == Role.MANAGER:
        return Q(branch_id__in=get_manager_branch_ids(user))
    return Q(employee_id=user.pk)


def _is_reviewer(user, branch_id) -> bool:
    if is_business_owner(user):
        return True
    return user.role == Role.MANAGER and branch_id in get_manager_branch_ids(user)


def _membership_branch_ids(employee: User) -> list:
    return list(
        BranchMembership.objects.filter(user=employee, is_active=True).values_list(
            "branch_id", flat=True
        )
    )


def _assert_no_overlap(*, employee, start_date, end_date, exclude_id=None) -> None:
    conflicts = DayOff.objects.filter(
        employee=employee,
        status__in=ACTIVE_STATUSES,
        start_date__lte=end_date,
        end_date__gte=start_date,
    )
    if exclude_id is not None:
        conflicts = conflicts.exclude(pk=exclude_id)
    if conflicts.exists():
        raise ConflictError("Bu sanalar uchun xodimda allaqachon dam olish so'rovi bor.")


def _resolve_employee_and_branch(actor: User, data: dict) -> tuple[User, Branch]:
    employee_id = data.get("employee")
    if employee_id is None:
        employee = actor
    else:
        employee = (
            User.objects.select_related("employee_profile__department")
            .filter(pk=employee_id)
            .first()
        )
        if employee is None:
            raise ValidationError("Employee not found.")
    if actor.role == Role.EMPLOYEE and not is_business_owner(actor):
        if employee.pk != actor.pk:
            raise PermissionDenied("Employees may only create requests for themselves.")

    branch_ids = _membership_branch_ids(employee)
    requested_branch = data.get("branch")
    if requested_branch is not None:
        if requested_branch not in branch_ids:
            raise ValidationError("Employee is not an active member of this branch.")
        branch_id = requested_branch
    else:
        if not branch_ids:
            raise ValidationError("Employee has no active branch membership.")
        branch_id = branch_ids[0]
    if not is_business_owner(actor) and actor.role == Role.MANAGER:
        if branch_id not in get_manager_branch_ids(actor):
            raise PermissionDenied("Branch is outside manager scope.")
    branch = Branch.objects.filter(pk=branch_id).first()
    if branch is None:
        raise ValidationError("Branch not found.")
    return employee, branch


def _department_of(employee: User):
    profile = getattr(employee, "employee_profile", None)
    return profile.department if profile else None


def _apply_filters(qs, params, user):
    employee_id = (params.get("employee_id") or "").strip()
    if employee_id:
        qs = qs.filter(employee_id=employee_id)

    branch_id = (params.get("branch_id") or "").strip()
    if branch_id:
        try:
            branch_uuid = uuid.UUID(branch_id)
        except ValueError as exc:
            raise ValidationError("Invalid branch_id.") from exc
        if is_business_owner(user):
            pass
        elif user.role == Role.MANAGER:
            if branch_uuid not in get_manager_branch_ids(user):
                raise PermissionDenied("Branch is outside your scope.")
        elif branch_uuid not in _membership_branch_ids(user):
            # Employees may only filter by their own branch membership.
            raise PermissionDenied("Branch is outside your scope.")
        qs = qs.filter(branch_id=branch_uuid)

    department_id = (params.get("department_id") or "").strip()
    if department_id:
        qs = qs.filter(department_id=department_id)

    day_status = (params.get("status") or "").strip()
    if day_status:
        if day_status not in DayOffStatus.values:
            raise ValidationError("Invalid status filter.")
        qs = qs.filter(status=day_status)

    day_off_type = (params.get("day_off_type") or "").strip()
    if day_off_type:
        if day_off_type not in DayOffType.values:
            raise ValidationError("Invalid day_off_type filter.")
        qs = qs.filter(day_off_type=day_off_type)

    date_from = (params.get("date_from") or "").strip()
    date_to = (params.get("date_to") or "").strip()
    if date_from:
        try:
            parsed_from = datetime.fromisoformat(date_from).date()
        except ValueError as exc:
            raise ValidationError("Invalid date_from.") from exc
        qs = qs.filter(end_date__gte=parsed_from)
    if date_to:
        try:
            parsed_to = datetime.fromisoformat(date_to).date()
        except ValueError as exc:
            raise ValidationError("Invalid date_to.") from exc
        qs = qs.filter(start_date__lte=parsed_to)

    search = (params.get("search") or "").strip()
    if search:
        qs = qs.filter(Q(employee__full_name__icontains=search) | Q(reason__icontains=search))
    return qs


def _apply_ordering(qs, raw: str | None):
    value = (raw or "-start_date").strip()
    if value not in ORDERING_FIELDS:
        raise ValidationError("Invalid ordering field.")
    return qs.order_by(value, "pk")


class DayOffListView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        parameters=[
            OpenApiParameter("employee_id", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("branch_id", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("department_id", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("status", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("day_off_type", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("date_from", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("date_to", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("search", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("ordering", str, location=OpenApiParameter.QUERY),
        ],
        responses={200: DayOffSerializer(many=True)},
        description=(
            "Day-off requests in the caller's scope: EMPLOYEE own only, "
            "MANAGER own branches, OWNER all. date_from/date_to use overlap semantics."
        ),
    )
    def get(self, request):
        qs = DayOff.objects.select_related(
            "employee", "branch", "department", "created_by", "reviewed_by"
        ).filter(_visible(request.user))
        qs = _apply_filters(qs, request.query_params, request.user)
        qs = _apply_ordering(qs, request.query_params.get("ordering"))
        return paginated_response(request, qs, DayOffSerializer)

    @extend_schema(request=DayOffWriteSerializer, responses={201: DayOffSerializer})
    def post(self, request):
        serializer = DayOffWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        if data.get("end_date") < data.get("start_date"):
            raise ValidationError("end_date must be on or after start_date.")

        employee, branch = _resolve_employee_and_branch(request.user, data)
        _assert_no_overlap(
            employee=employee,
            start_date=data["start_date"],
            end_date=data["end_date"],
        )

        day_off = DayOff(
            employee=employee,
            branch=branch,
            department=_department_of(employee),
            start_date=data["start_date"],
            end_date=data["end_date"],
            day_off_type=data.get("day_off_type", DayOffType.REGULAR),
            status=DayOffStatus.PENDING,
            reason=(data.get("reason") or "").strip(),
            created_by=request.user,
        )
        with transaction.atomic():
            day_off.full_clean()
            day_off.save()
        safe_create_notification(
            recipient=employee,
            branch=branch,
            type=NotificationType.DAY_OFF,
            title="Dam olish so'rovi yuborildi",
            body=f"{day_off.start_date} — {day_off.end_date}",
        )
        record_audit_event(
            actor=request.user,
            action="dayoff.created",
            entity_type="DayOff",
            entity_id=str(day_off.pk),
            payload={
                "employee_id": str(employee.pk),
                "start_date": str(day_off.start_date),
                "end_date": str(day_off.end_date),
                "day_off_type": day_off.day_off_type,
            },
            branch=branch,
        )
        return Response(
            DayOffSerializer(self._detail(day_off.pk)).data,
            status=status.HTTP_201_CREATED,
        )

    @staticmethod
    def _detail(pk):
        return DayOff.objects.select_related(
            "employee", "branch", "department", "created_by", "reviewed_by"
        ).get(pk=pk)


class DayOffDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get_object(self, user, pk) -> DayOff:
        obj = (
            DayOff.objects.select_related(
                "employee", "branch", "department", "created_by", "reviewed_by"
            )
            .filter(_visible(user), pk=pk)
            .first()
        )
        if obj is None:
            raise NotFound("Day-off request not found.")
        return obj

    @extend_schema(responses={200: DayOffSerializer})
    def get(self, request, pk):
        return Response(DayOffSerializer(self.get_object(request.user, pk)).data)

    @extend_schema(request=DayOffWriteSerializer, responses={200: DayOffSerializer})
    def patch(self, request, pk):
        day_off = self.get_object(request.user, pk)
        if day_off.status != DayOffStatus.PENDING:
            raise ConflictError("Only pending requests can be edited.")

        actor = request.user
        is_party = actor.pk in (day_off.created_by_id, day_off.employee_id)
        is_reviewer = _is_reviewer(actor, day_off.branch_id)
        if not (is_party or is_reviewer):
            raise PermissionDenied("You cannot edit this request.")

        serializer = DayOffWriteSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        if "employee" in data and data["employee"] != day_off.employee_id:
            raise ValidationError("The employee of a request cannot be changed.")

        new_start = data.get("start_date", day_off.start_date)
        new_end = data.get("end_date", day_off.end_date)
        if new_end < new_start:
            raise ValidationError("end_date must be on or after start_date.")

        new_branch = day_off.branch
        if "branch" in data and data["branch"] is not None:
            if data["branch"] != day_off.branch_id:
                if not is_reviewer:
                    raise PermissionDenied("You cannot move this request to another branch.")
                if data["branch"] not in _membership_branch_ids(day_off.employee):
                    raise ValidationError("Employee is not an active member of this branch.")
                new_branch = Branch.objects.filter(pk=data["branch"]).first()
                if new_branch is None:
                    raise ValidationError("Branch not found.")
                if not _is_reviewer(actor, new_branch.pk):
                    raise PermissionDenied("Branch is outside manager scope.")

        _assert_no_overlap(
            employee=day_off.employee,
            start_date=new_start,
            end_date=new_end,
            exclude_id=day_off.pk,
        )

        day_off.start_date = new_start
        day_off.end_date = new_end
        if "day_off_type" in data:
            day_off.day_off_type = data["day_off_type"]
        if "reason" in data:
            day_off.reason = (data.get("reason") or "").strip()
        day_off.branch = new_branch
        with transaction.atomic():
            day_off.full_clean()
            day_off.save()
        record_audit_event(
            actor=actor,
            action="dayoff.updated",
            entity_type="DayOff",
            entity_id=str(day_off.pk),
            payload={"start_date": str(day_off.start_date), "end_date": str(day_off.end_date)},
            branch=day_off.branch,
        )
        return Response(DayOffSerializer(self.get_object(request.user, pk)).data)


class DayOffActionView(APIView):
    """POST approve / reject / cancel with strict transition rules."""

    permission_classes = [IsAuthenticated]
    action: str = "approve"

    def _load(self, user, pk) -> DayOff:
        obj = (
            DayOff.objects.select_related("employee", "branch", "department", "created_by")
            .filter(_visible(user), pk=pk)
            .first()
        )
        if obj is None:
            raise NotFound("Day-off request not found.")
        return obj

    @extend_schema(responses={200: DayOffSerializer})
    def post(self, request, pk):
        with transaction.atomic():
            # Lock the bare row first: select_for_update cannot combine with
            # the nullable department outer join.
            locked = DayOff.objects.select_for_update().filter(pk=pk).first()
            if locked is None:
                raise NotFound("Day-off request not found.")
            if not DayOff.objects.filter(_visible(request.user), pk=pk).exists():
                raise NotFound("Day-off request not found.")
            day_off = DayOff.objects.select_related(
                "employee", "branch", "department", "created_by", "reviewed_by"
            ).get(pk=pk)
            if self.action == "approve":
                self._approve(request.user, day_off)
            elif self.action == "reject":
                self._reject(request.user, day_off)
            else:
                self._cancel(request.user, day_off)
        return Response(DayOffSerializer(day_off).data)

    def _require_reviewer(self, actor, day_off: DayOff) -> None:
        if not _is_reviewer(actor, day_off.branch_id):
            raise PermissionDenied("Only the branch manager or owner can review requests.")
        if actor.pk == day_off.employee_id:
            raise PermissionDenied("You cannot review your own request.")

    def _approve(self, actor, day_off: DayOff) -> None:
        if day_off.status != DayOffStatus.PENDING:
            raise ConflictError("Only pending requests can be approved.")
        self._require_reviewer(actor, day_off)

        from apps.scheduling.models import Shift, ShiftStatus

        window_start = day_off.start_date
        window_end = day_off.end_date
        shift_conflict = (
            Shift.objects.filter(employee_id=day_off.employee_id, status=ShiftStatus.SCHEDULED)
            .filter(Q(start__date__lte=window_end) & Q(end__date__gte=window_start))
            .exists()
        )
        if shift_conflict:
            raise ConflictError(
                "Dam olish davomida xodim smenada rejalashtirilgan. "
                "Avval jadvalni tuzating yoki smenani bekor qiling."
            )

        day_off.status = DayOffStatus.APPROVED
        day_off.reviewed_by = actor
        day_off.reviewed_at = timezone.now()
        day_off.full_clean()
        day_off.save(update_fields=["status", "reviewed_by", "reviewed_at", "updated_at"])
        safe_create_notification(
            recipient=day_off.employee,
            branch=day_off.branch,
            type=NotificationType.DAY_OFF,
            title="Dam olish tasdiqlandi",
            body=f"{day_off.start_date} — {day_off.end_date}",
        )
        record_audit_event(
            actor=actor,
            action="dayoff.approved",
            entity_type="DayOff",
            entity_id=str(day_off.pk),
            payload={"employee_id": str(day_off.employee_id)},
            branch=day_off.branch,
        )

    def _reject(self, actor, day_off: DayOff) -> None:
        if day_off.status != DayOffStatus.PENDING:
            raise ConflictError("Only pending requests can be rejected.")
        self._require_reviewer(actor, day_off)
        day_off.status = DayOffStatus.REJECTED
        day_off.reviewed_by = actor
        day_off.reviewed_at = timezone.now()
        day_off.full_clean()
        day_off.save(update_fields=["status", "reviewed_by", "reviewed_at", "updated_at"])
        safe_create_notification(
            recipient=day_off.employee,
            branch=day_off.branch,
            type=NotificationType.DAY_OFF,
            title="Dam olish rad etildi",
            body=f"{day_off.start_date} — {day_off.end_date}",
        )
        record_audit_event(
            actor=actor,
            action="dayoff.rejected",
            entity_type="DayOff",
            entity_id=str(day_off.pk),
            payload={"employee_id": str(day_off.employee_id)},
            branch=day_off.branch,
        )

    def _cancel(self, actor, day_off: DayOff) -> None:
        if day_off.status not in ACTIVE_STATUSES:
            raise ConflictError("Only pending or approved requests can be cancelled.")
        is_party = actor.pk in (day_off.created_by_id, day_off.employee_id)
        if not (is_party or _is_reviewer(actor, day_off.branch_id)):
            raise PermissionDenied("You cannot cancel this request.")
        day_off.status = DayOffStatus.CANCELLED
        day_off.full_clean()
        day_off.save(update_fields=["status", "updated_at"])
        safe_create_notification(
            recipient=day_off.employee,
            branch=day_off.branch,
            type=NotificationType.DAY_OFF,
            title="Dam olish bekor qilindi",
            body=f"{day_off.start_date} — {day_off.end_date}",
        )
        record_audit_event(
            actor=actor,
            action="dayoff.cancelled",
            entity_type="DayOff",
            entity_id=str(day_off.pk),
            payload={"previous_status": "cancelled_by_actor"},
            branch=day_off.branch,
        )


class DayOffApproveView(DayOffActionView):
    action = "approve"

    @extend_schema(request=None, responses={200: DayOffSerializer})
    def post(self, request, pk):
        return super().post(request, pk)


class DayOffRejectView(DayOffActionView):
    action = "reject"

    @extend_schema(request=None, responses={200: DayOffSerializer})
    def post(self, request, pk):
        return super().post(request, pk)


class DayOffCancelView(DayOffActionView):
    action = "cancel"

    @extend_schema(request=None, responses={200: DayOffSerializer})
    def post(self, request, pk):
        return super().post(request, pk)
