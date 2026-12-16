"""Advance API: requests, review and payroll-linked payout.

Server-side authority:
- EMPLOYEE: own history only (read + cancel own PENDING/APPROVED), never creates.
- MANAGER: own branches only (get_manager_branch_ids) for list, create, edit,
  approve/reject/cancel/mark-paid.
- OWNER: everything.
Payroll safety: an advance never enters payroll by itself. Only mark-paid with
an explicitly linked, valid payroll period creates exactly one APPROVED
DEDUCTION adjustment, stored on the unique `payroll_adjustment` FK, so a
repeated mark-paid can never double-deduct. No payroll formula is changed.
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
from apps.advances.models import Advance, AdvanceStatus
from apps.advances.serializers import (
    AdvanceMarkPaidSerializer,
    AdvanceSerializer,
    AdvanceWriteSerializer,
)
from apps.audit.services import record_audit_event
from apps.branches.models import Branch
from apps.branches.selectors import get_manager_branch_ids
from apps.compensation.models import (
    AdjustmentStatus,
    AdjustmentType,
    CompensationAdjustment,
    PayrollStatus,
)
from apps.compensation.selectors import policy_for
from apps.compensation.services.ledger import append_adjustment_ledger, append_advance_ledger
from apps.notifications.integrations import safe_create_notification
from apps.notifications.models import NotificationType
from common.api import paginated_response
from common.exceptions.domain import (
    ConfigurationRequiredError,
    ConflictError,
    ValidationError,
)
from common.permissions.roles import is_business_owner

ORDERING_FIELDS = {
    "advance_date",
    "-advance_date",
    "created_at",
    "-created_at",
    "amount",
    "-amount",
    "status",
    "-status",
}

EDITABLE_STATUSES = (AdvanceStatus.PENDING,)
CANCELABLE_STATUSES = (AdvanceStatus.PENDING, AdvanceStatus.APPROVED)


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


def _department_of(employee: User):
    profile = getattr(employee, "employee_profile", None)
    return profile.department if profile else None


def _currency_for(branch: Branch) -> str:
    """Mirror the compensation `_currency` rule: policy wins, no silent guessing."""
    policy = policy_for(branch)
    if policy and policy.currency:
        return policy.currency
    raise ConfigurationRequiredError("Currency is not configured for this branch.")


def _resolve_employee_and_branch(actor: User, data: dict) -> tuple[User, Branch]:
    employee_id = data.get("employee")
    if employee_id is None:
        raise ValidationError("Employee is required.")
    employee = (
        User.objects.select_related("employee_profile__department").filter(pk=employee_id).first()
    )
    if employee is None:
        raise ValidationError("Employee not found.")
    if actor.role == Role.EMPLOYEE and not is_business_owner(actor):
        raise PermissionDenied("Employees cannot create advances.")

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
            raise PermissionDenied("Branch is outside your scope.")
        qs = qs.filter(branch_id=branch_uuid)

    department_id = (params.get("department_id") or "").strip()
    if department_id:
        qs = qs.filter(department_id=department_id)

    adv_status = (params.get("status") or "").strip()
    if adv_status:
        if adv_status not in AdvanceStatus.values:
            raise ValidationError("Invalid status filter.")
        qs = qs.filter(status=adv_status)

    payroll_period = (params.get("payroll_period") or "").strip()
    if payroll_period:
        try:
            period_uuid = uuid.UUID(payroll_period)
        except ValueError as exc:
            raise ValidationError("Invalid payroll_period.") from exc
        qs = qs.filter(payroll_period_id=period_uuid)

    date_from = (params.get("date_from") or "").strip()
    date_to = (params.get("date_to") or "").strip()
    if date_from:
        try:
            parsed_from = datetime.fromisoformat(date_from).date()
        except ValueError as exc:
            raise ValidationError("Invalid date_from.") from exc
        qs = qs.filter(advance_date__gte=parsed_from)
    if date_to:
        try:
            parsed_to = datetime.fromisoformat(date_to).date()
        except ValueError as exc:
            raise ValidationError("Invalid date_to.") from exc
        qs = qs.filter(advance_date__lte=parsed_to)

    search = (params.get("search") or "").strip()
    if search:
        qs = qs.filter(
            Q(employee__full_name__icontains=search)
            | Q(description__icontains=search)
            | Q(currency__icontains=search)
        )
    return qs


def _apply_ordering(qs, raw: str | None):
    value = (raw or "-advance_date").strip()
    if value not in ORDERING_FIELDS:
        raise ValidationError("Invalid ordering field.")
    return qs.order_by(value, "pk")


class AdvanceListView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        parameters=[
            OpenApiParameter("employee_id", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("branch_id", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("department_id", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("status", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("payroll_period", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("date_from", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("date_to", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("search", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("ordering", str, location=OpenApiParameter.QUERY),
        ],
        responses={200: AdvanceSerializer(many=True)},
        description=(
            "Advances in the caller's scope: EMPLOYEE own history only, "
            "MANAGER own branches, OWNER all."
        ),
    )
    def get(self, request):
        qs = Advance.objects.select_related(
            "employee", "branch", "department", "created_by", "approved_by", "payroll_period"
        ).filter(_visible(request.user))
        qs = _apply_filters(qs, request.query_params, request.user)
        qs = _apply_ordering(qs, request.query_params.get("ordering"))
        return paginated_response(request, qs, AdvanceSerializer)

    @extend_schema(request=AdvanceWriteSerializer, responses={201: AdvanceSerializer})
    def post(self, request):
        if request.user.role == Role.EMPLOYEE and not is_business_owner(request.user):
            raise PermissionDenied("Employees cannot create advances.")

        serializer = AdvanceWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        employee, branch = _resolve_employee_and_branch(request.user, data)
        advance = Advance(
            employee=employee,
            branch=branch,
            department=_department_of(employee),
            amount=data["amount"],
            currency=_currency_for(branch),
            advance_date=data["advance_date"],
            description=(data.get("description") or "").strip(),
            status=AdvanceStatus.PENDING,
            created_by=request.user,
        )
        with transaction.atomic():
            advance.full_clean()
            advance.save()
        append_advance_ledger(advance=advance, event_type="CREATED", actor=request.user)
        safe_create_notification(
            recipient=employee,
            branch=branch,
            type=NotificationType.ADVANCE,
            title="Avans so'rovi yuborildi",
            body=f"{advance.amount} {advance.currency}",
        )
        record_audit_event(
            actor=request.user,
            action="advance.created",
            entity_type="Advance",
            entity_id=str(advance.pk),
            payload={
                "employee_id": str(employee.pk),
                "amount": str(advance.amount),
                "currency": advance.currency,
                "advance_date": str(advance.advance_date),
            },
            branch=branch,
        )
        return Response(
            AdvanceSerializer(self._detail(advance.pk)).data,
            status=status.HTTP_201_CREATED,
        )

    @staticmethod
    def _detail(pk):
        return Advance.objects.select_related(
            "employee", "branch", "department", "created_by", "approved_by", "payroll_period"
        ).get(pk=pk)


class AdvanceDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get_object(self, user, pk) -> Advance:
        obj = (
            Advance.objects.select_related(
                "employee", "branch", "department", "created_by", "approved_by", "payroll_period"
            )
            .filter(_visible(user), pk=pk)
            .first()
        )
        if obj is None:
            raise NotFound("Advance not found.")
        return obj

    @extend_schema(responses={200: AdvanceSerializer})
    def get(self, request, pk):
        return Response(AdvanceSerializer(self.get_object(request.user, pk)).data)

    @extend_schema(request=AdvanceWriteSerializer, responses={200: AdvanceSerializer})
    def patch(self, request, pk):
        if request.user.role == Role.EMPLOYEE and not is_business_owner(request.user):
            raise PermissionDenied("Employees cannot edit advances; history is read-only.")
        advance = self.get_object(request.user, pk)
        if advance.status not in EDITABLE_STATUSES:
            raise ConflictError("Only pending advances can be edited.")

        actor = request.user
        is_party = actor.pk in (advance.created_by_id, advance.employee_id)
        if not (is_party or _is_reviewer(actor, advance.branch_id)):
            raise PermissionDenied("You cannot edit this advance.")

        serializer = AdvanceWriteSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        if "employee" in data and data["employee"] != advance.employee_id:
            raise ValidationError("The employee of an advance cannot be changed.")

        if "branch" in data and data["branch"] is not None and data["branch"] != advance.branch_id:
            raise ValidationError("The branch of an advance cannot be changed.")

        if "amount" in data:
            advance.amount = data["amount"]
        if "advance_date" in data:
            advance.advance_date = data["advance_date"]
        if "description" in data:
            advance.description = (data.get("description") or "").strip()

        with transaction.atomic():
            advance.full_clean()
            advance.save()
        record_audit_event(
            actor=actor,
            action="advance.updated",
            entity_type="Advance",
            entity_id=str(advance.pk),
            payload={"amount": str(advance.amount), "advance_date": str(advance.advance_date)},
            branch=advance.branch,
        )
        return Response(AdvanceSerializer(self.get_object(request.user, pk)).data)


class AdvanceActionView(APIView):
    """POST approve / reject / cancel / mark-paid with strict transitions."""

    permission_classes = [IsAuthenticated]
    action: str = "approve"

    def _load(self, user, pk) -> Advance:
        obj = (
            Advance.objects.select_related(
                "employee", "branch", "department", "created_by", "approved_by", "payroll_period"
            )
            .filter(_visible(user), pk=pk)
            .first()
        )
        if obj is None:
            raise NotFound("Advance not found.")
        return obj

    def post(self, request, pk):
        with transaction.atomic():
            # Lock the bare row first: select_for_update cannot combine with
            # the nullable department outer join.
            locked = Advance.objects.select_for_update().filter(pk=pk).first()
            if locked is None:
                raise NotFound("Advance not found.")
            if not Advance.objects.filter(_visible(request.user), pk=pk).exists():
                raise NotFound("Advance not found.")
            advance = Advance.objects.select_related(
                "employee", "branch", "department", "created_by", "approved_by", "payroll_period"
            ).get(pk=pk)
            if self.action == "approve":
                self._approve(request.user, advance)
            elif self.action == "reject":
                self._reject(request.user, advance)
            elif self.action == "cancel":
                self._cancel(request.user, advance)
            else:
                self._mark_paid(request.user, advance, request.data)
        return Response(AdvanceSerializer(advance).data)

    def _require_reviewer(self, actor, advance: Advance) -> None:
        if not _is_reviewer(actor, advance.branch_id):
            raise PermissionDenied("Only the branch manager or owner can review advances.")
        if actor.pk == advance.employee_id:
            raise PermissionDenied("You cannot review your own advance.")

    def _approve(self, actor, advance: Advance) -> None:
        if advance.status != AdvanceStatus.PENDING:
            raise ConflictError("Only pending advances can be approved.")
        self._require_reviewer(actor, advance)
        advance.status = AdvanceStatus.APPROVED
        advance.approved_by = actor
        advance.approved_at = timezone.now()
        advance.full_clean()
        advance.save(update_fields=["status", "approved_by", "approved_at", "updated_at"])
        safe_create_notification(
            recipient=advance.employee,
            branch=advance.branch,
            type=NotificationType.ADVANCE,
            title="Avans tasdiqlandi",
            body=f"{advance.amount} {advance.currency}",
        )
        record_audit_event(
            actor=actor,
            action="advance.approved",
            entity_type="Advance",
            entity_id=str(advance.pk),
            payload={"amount": str(advance.amount)},
            branch=advance.branch,
        )
        append_advance_ledger(advance=advance, event_type="APPROVED", actor=actor)

    def _reject(self, actor, advance: Advance) -> None:
        if advance.status != AdvanceStatus.PENDING:
            raise ConflictError("Only pending advances can be rejected.")
        self._require_reviewer(actor, advance)
        advance.status = AdvanceStatus.REJECTED
        advance.approved_by = actor
        advance.approved_at = timezone.now()
        advance.full_clean()
        advance.save(update_fields=["status", "approved_by", "approved_at", "updated_at"])
        safe_create_notification(
            recipient=advance.employee,
            branch=advance.branch,
            type=NotificationType.ADVANCE,
            title="Avans rad etildi",
            body=f"{advance.amount} {advance.currency}",
        )
        record_audit_event(
            actor=actor,
            action="advance.rejected",
            entity_type="Advance",
            entity_id=str(advance.pk),
            payload={"amount": str(advance.amount)},
            branch=advance.branch,
        )
        append_advance_ledger(advance=advance, event_type="REJECTED", actor=actor)

    def _cancel(self, actor, advance: Advance) -> None:
        if advance.status not in CANCELABLE_STATUSES:
            raise ConflictError("Only pending or approved advances can be cancelled.")
        is_party = actor.pk in (advance.created_by_id, advance.employee_id)
        if not (is_party or _is_reviewer(actor, advance.branch_id)):
            raise PermissionDenied("You cannot cancel this advance.")
        advance.status = AdvanceStatus.CANCELLED
        advance.full_clean()
        advance.save(update_fields=["status", "updated_at"])
        safe_create_notification(
            recipient=advance.employee,
            branch=advance.branch,
            type=NotificationType.ADVANCE,
            title="Avans bekor qilindi",
            body=f"{advance.amount} {advance.currency}",
        )
        record_audit_event(
            actor=actor,
            action="advance.cancelled",
            entity_type="Advance",
            entity_id=str(advance.pk),
            payload={"previous_status": "cancelled_by_actor"},
            branch=advance.branch,
        )
        append_advance_ledger(advance=advance, event_type="CANCELLED", actor=actor)

    def _mark_paid(self, actor, advance: Advance, request_data) -> None:
        """APPROVED → PAID. Optionally link one open payroll period → one deduction."""
        if advance.status != AdvanceStatus.APPROVED:
            raise ConflictError("Only approved advances can be marked as paid.")
        if not _is_reviewer(actor, advance.branch_id):
            raise PermissionDenied("Only the branch manager or owner can mark advances as paid.")
        if actor.pk == advance.employee_id:
            raise PermissionDenied("You cannot mark your own advance as paid.")

        period = None
        raw_period = request_data.get("payroll_period_id") or request_data.get("payroll_period")
        if raw_period:
            from apps.compensation.models import PayrollPeriod

            try:
                period_uuid = uuid.UUID(str(raw_period))
            except ValueError as exc:
                raise ValidationError("Invalid payroll_period_id.") from exc
            period = PayrollPeriod.objects.select_for_update().filter(pk=period_uuid).first()
            if period is None:
                raise ValidationError("Payroll period not found.")
            if period.branch_id != advance.branch_id:
                raise ValidationError("Payroll period belongs to another branch.")
            if period.status != PayrollStatus.DRAFT:
                raise ConflictError(
                    "Only draft payroll periods can receive advances. "
                    "Choose the next draft period or reopen this one before linking."
                )
            if not (period.period_start <= advance.advance_date <= period.period_end):
                raise ValidationError("advance_date must fall inside the payroll period dates.")
            if period.currency and period.currency != advance.currency:
                raise ValidationError("Advance currency does not match the payroll period.")

        if advance.payroll_adjustment_id is not None:
            raise ConflictError("This advance is already linked to payroll.")

        if period is not None:
            reason = (advance.description or "").strip() or "Avans hisobdan yechildi"
            adjustment = CompensationAdjustment.objects.create(
                employee=advance.employee,
                branch=advance.branch,
                adjustment_type=AdjustmentType.DEDUCTION,
                amount=advance.amount,
                currency=advance.currency,
                reason=f"Avans {advance.advance_date}: {reason}"[:2000],
                reason_code="ADVANCE",
                effective_date=advance.advance_date,
                payroll_period=period,
                status=AdjustmentStatus.APPROVED,
                created_by=actor,
                approved_by=actor,
                approved_at=timezone.now(),
            )
            append_adjustment_ledger(adjustment=adjustment, event_type="CREATED", actor=actor)
            append_adjustment_ledger(adjustment=adjustment, event_type="APPROVED", actor=actor)
            advance.payroll_adjustment = adjustment
            advance.payroll_period = period

        advance.status = AdvanceStatus.PAID
        advance.paid_at = timezone.now()
        advance.full_clean()
        advance.save(
            update_fields=[
                "status",
                "paid_at",
                "payroll_adjustment",
                "payroll_period",
                "updated_at",
            ]
        )
        safe_create_notification(
            recipient=advance.employee,
            branch=advance.branch,
            type=NotificationType.ADVANCE,
            title="Avans to'langan",
            body=f"{advance.amount} {advance.currency}",
        )
        record_audit_event(
            actor=actor,
            action="advance.paid",
            entity_type="Advance",
            entity_id=str(advance.pk),
            payload={
                "amount": str(advance.amount),
                "payroll_period_id": str(period.pk) if period else None,
                "payroll_adjustment_id": (
                    str(advance.payroll_adjustment_id) if advance.payroll_adjustment_id else None
                ),
            },
            branch=advance.branch,
        )
        append_advance_ledger(advance=advance, event_type="PAID", actor=actor)


class AdvanceApproveView(AdvanceActionView):
    action = "approve"

    @extend_schema(request=None, responses={200: AdvanceSerializer})
    def post(self, request, pk):
        return super().post(request, pk)


class AdvanceRejectView(AdvanceActionView):
    action = "reject"

    @extend_schema(request=None, responses={200: AdvanceSerializer})
    def post(self, request, pk):
        return super().post(request, pk)


class AdvanceCancelView(AdvanceActionView):
    action = "cancel"

    @extend_schema(request=None, responses={200: AdvanceSerializer})
    def post(self, request, pk):
        return super().post(request, pk)


class AdvanceMarkPaidView(AdvanceActionView):
    action = "mark-paid"

    @extend_schema(request=AdvanceMarkPaidSerializer, responses={200: AdvanceSerializer})
    def post(self, request, pk):
        return super().post(request, pk)
