"""Phase 23 convenience APIs for Bonus and Penalty on existing compensation adjustments."""

from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.exceptions import NotFound
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import User
from apps.branches.models import Branch
from apps.compensation.models import AdjustmentType, PayrollPeriod, PayrollStatus
from apps.compensation.selectors import visible_adjustments
from apps.compensation.serializers import AdjustmentCreateSerializer, AdjustmentSerializer
from apps.compensation.services.adjustments import create_adjustment
from common.api import paginated_response
from common.exceptions.domain import ValidationError

BONUS_TYPES = ("PERFORMANCE", "KPI", "EXTRA_WORK", "MANAGER_REWARD", "OTHER")
PENALTY_TYPES = (
    "LATE",
    "OUTSIDE",
    "EARLY_LEAVE",
    "ATTENDANCE",
    "POLICY_VIOLATION",
    "PROPERTY_DAMAGE",
    "OTHER",
)


def _filters(qs, request):
    params = request.query_params
    for key in ("employee_id", "branch_id", "status", "reason_code"):
        value = params.get(key, "").strip()
        if value:
            qs = qs.filter(**{key if key != "employee_id" else "employee_id": value})
    date_from = params.get("date_from", "").strip()
    date_to = params.get("date_to", "").strip()
    if date_from:
        qs = qs.filter(effective_date__gte=date_from)
    if date_to:
        qs = qs.filter(effective_date__lte=date_to)
    search = params.get("search", "").strip()
    if search:
        from django.db.models import Q

        qs = qs.filter(Q(employee__full_name__icontains=search) | Q(reason__icontains=search))
    return qs


def _create(request, adjustment_type: str, reason_codes: tuple[str, ...]):
    data = request.data
    employee = User.objects.filter(pk=data.get("employee_id") or data.get("employee")).first()
    branch = Branch.objects.filter(pk=data.get("branch_id") or data.get("branch")).first()
    if employee is None or branch is None:
        raise NotFound("Employee or branch not found.")
    if not employee.branch_memberships.filter(branch=branch, is_active=True).exists():
        raise ValidationError("Employee is not an active member of this branch.")
    try:
        amount = data.get("amount")
        if amount is None or str(amount).strip() == "":
            raise ValidationError("Amount is required.")
        amount_value = float(amount)
        if amount_value <= 0:
            raise ValidationError("Amount must be positive.")
    except ValueError as exc:
        raise ValidationError("Invalid amount.") from exc

    reason = (data.get("reason") or data.get("description") or "").strip()
    if not reason:
        raise ValidationError("Reason is required.")
    reason_code = (data.get("reason_code") or data.get("type") or "OTHER").strip().upper()[:32]
    if reason_code not in reason_codes:
        reason_code = "OTHER"
    effective_date = data.get("effective_date") or data.get("date")
    if not effective_date:
        raise ValidationError("Effective date is required.")

    payroll_period = None
    period_id = data.get("payroll_period_id") or data.get("payroll_period")
    if period_id:
        payroll_period = PayrollPeriod.objects.filter(pk=period_id).first()
        if payroll_period is None:
            raise ValidationError("Payroll period not found.")
        if payroll_period.branch_id != branch.pk:
            raise ValidationError("Payroll period belongs to another branch.")
        if payroll_period.status == PayrollStatus.CLOSED:
            raise ValidationError("Closed payroll periods cannot receive adjustments.")

    adjustment = create_adjustment(
        actor=request.user,
        employee=employee,
        branch=branch,
        adjustment_type=adjustment_type,
        amount=amount,
        currency=data.get("currency", ""),
        reason=reason,
        reason_code=reason_code,
        effective_date=effective_date,
        payroll_period=payroll_period,
    )
    return Response(AdjustmentSerializer(adjustment).data, status=status.HTTP_201_CREATED)


class BonusListView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: AdjustmentSerializer(many=True)})
    def get(self, request):
        qs = visible_adjustments(request.user).filter(adjustment_type=AdjustmentType.BONUS)
        qs = _filters(qs, request)
        return paginated_response(
            request, qs.order_by("-effective_date", "pk"), AdjustmentSerializer
        )

    @extend_schema(request=AdjustmentCreateSerializer, responses={201: AdjustmentSerializer})
    def post(self, request):
        return _create(request, AdjustmentType.BONUS, BONUS_TYPES)


class PenaltyListView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: AdjustmentSerializer(many=True)})
    def get(self, request):
        qs = visible_adjustments(request.user).filter(adjustment_type=AdjustmentType.DEDUCTION)
        qs = qs.exclude(reason_code="ADVANCE")
        qs = _filters(qs, request)
        return paginated_response(
            request, qs.order_by("-effective_date", "pk"), AdjustmentSerializer
        )

    @extend_schema(request=AdjustmentCreateSerializer, responses={201: AdjustmentSerializer})
    def post(self, request):
        return _create(request, AdjustmentType.DEDUCTION, PENALTY_TYPES)
