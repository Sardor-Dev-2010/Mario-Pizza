"""Compensation API views. All business logic stays in services."""

from django.db import IntegrityError, transaction
from django.db.models import Count, Q, Sum
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import status
from rest_framework.exceptions import NotFound
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import Role, User
from apps.audit.services import record_audit_event
from apps.branches.models import Branch
from apps.branches.selectors import get_manager_branch_ids
from apps.compensation.models import (
    CompensationAdjustment,
    CompensationPolicy,
    PayrollPeriod,
    PayrollRecord,
    PenaltyRule,
    SalaryProfile,
)
from apps.compensation.selectors import (
    assert_compensation_access,
    policy_for,
    visible_adjustments,
    visible_periods,
    visible_records,
    visible_salaries,
)
from apps.compensation.serializers import (
    AdjustmentCreateSerializer,
    AdjustmentSerializer,
    CompensationLedgerSerializer,
    CompensationPolicySerializer,
    EmployeeCompensationSerializer,
    EmployeeCompensationSummarySerializer,
    NoteSerializer,
    PayrollPeriodCreateSerializer,
    PayrollPeriodSerializer,
    PayrollRecordSerializer,
    PenaltyRuleSerializer,
    PenaltyRuleWriteSerializer,
    PolicyUpdateSerializer,
    SalaryCreateSerializer,
    SalaryDetailSerializer,
    SalaryListSerializer,
    SalaryUpdateSerializer,
)
from apps.compensation.services.adjustments import (
    approve_adjustment,
    cancel_adjustment,
    create_adjustment,
    mark_adjustment_paid,
    reject_adjustment,
    reverse_adjustment,
    submit_adjustment,
)
from apps.compensation.services.payroll import (
    approve_period,
    calculate_period,
    close_period,
    create_period,
    reopen_period,
    submit_period,
)
from apps.compensation.services.reports import (
    branch_report,
    payroll_report,
    summary_report,
)
from apps.compensation.services.salary import (
    activate_salary,
    create_salary,
    update_salary,
)
from common.api import paginated_response
from common.exceptions.domain import PermissionDeniedError, ValidationError
from common.permissions.roles import is_business_owner


class PolicyView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: None}, description="Returns the branch compensation policy.")
    def get(self, request):
        branch_id = request.query_params.get("branch_id")
        if not branch_id:
            return Response([])
        branch = Branch.objects.filter(pk=branch_id).first()
        if branch is None:
            raise NotFound("Branch not found.")
        assert_compensation_access(request.user, branch, level="view")
        policy = policy_for(branch)
        return Response(CompensationPolicySerializer(policy).data if policy else None)

    @extend_schema(
        request=PolicyUpdateSerializer,
        responses={200: None, 400: None, 403: None},
        description="Admin-only explicit compensation policy configuration.",
    )
    def put(self, request):
        if not is_business_owner(request.user):
            raise PermissionDeniedError("Only administrators can configure compensation policy.")
        serializer = PolicyUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        branch_id = request.query_params.get("branch_id")
        branch = Branch.objects.filter(pk=branch_id).first()
        if branch is None:
            raise NotFound("Branch not found.")
        try:
            with transaction.atomic():
                policy, _ = CompensationPolicy.objects.update_or_create(
                    branch=branch, defaults=serializer.validated_data
                )
        except IntegrityError as exc:
            raise ValidationError(
                "Compensation policy values are inconsistent with the configured rules."
            ) from exc
        return Response(CompensationPolicySerializer(policy).data)


class SalaryListView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        parameters=[
            OpenApiParameter("search", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("branch_id", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("status", str, location=OpenApiParameter.QUERY),
        ],
        responses={200: SalaryListSerializer(many=True)},
        description="Paginated salary agreements in the caller's scope.",
    )
    def get(self, request):
        qs = visible_salaries(request.user)
        search = request.query_params.get("search", "").strip()
        if search:
            qs = qs.filter(
                Q(employee__full_name__icontains=search) | Q(employee__username__icontains=search)
            )
        if request.query_params.get("branch_id"):
            qs = qs.filter(branch_id=request.query_params["branch_id"])
        if request.query_params.get("status"):
            qs = qs.filter(status=request.query_params["status"])
        return paginated_response(request, qs, SalaryListSerializer)

    @extend_schema(
        request=SalaryCreateSerializer,
        responses={201: SalaryDetailSerializer, 400: None, 403: None, 409: None},
        description=(
            "Create an effective-dated salary agreement. Historical rows are never overwritten."
        ),
    )
    def post(self, request):
        serializer = SalaryCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        employee = User.objects.filter(pk=data["employee_id"]).first()
        branch = Branch.objects.filter(pk=data["branch_id"]).first()
        if employee is None or branch is None:
            raise NotFound("Employee or branch not found.")
        salary = create_salary(
            actor=request.user,
            employee=employee,
            branch=branch,
            salary_type=data["salary_type"],
            base_salary=data.get("base_salary"),
            hourly_rate=data.get("hourly_rate"),
            currency=data.get("currency", ""),
            effective_from=data["effective_from"],
            effective_until=data.get("effective_until"),
        )
        return Response(SalaryDetailSerializer(salary).data, status=status.HTTP_201_CREATED)


class SalaryDetailView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: SalaryDetailSerializer, 404: None})
    def get(self, request, salary_id):
        salary = visible_salaries(request.user).filter(pk=salary_id).first()
        if salary is None:
            raise NotFound("Salary agreement not found.")
        return Response(SalaryDetailSerializer(salary).data)

    @extend_schema(
        request=SalaryUpdateSerializer,
        responses={200: SalaryDetailSerializer, 400: None, 403: None, 409: None},
        description=(
            "Update a draft agreement only; active history requires a new effective-dated record."
        ),
    )
    def patch(self, request, salary_id):
        salary = visible_salaries(request.user).filter(pk=salary_id).first()
        if salary is None:
            raise NotFound("Salary agreement not found.")
        serializer = SalaryUpdateSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        salary = update_salary(actor=request.user, salary=salary, **serializer.validated_data)
        return Response(SalaryDetailSerializer(salary).data)


class SalaryActivateView(APIView):
    permission_classes = [IsAuthenticated]
    serializer_class = SalaryDetailSerializer

    @extend_schema(
        responses={200: SalaryDetailSerializer, 403: None, 404: None, 409: None},
        description=(
            "Activate a draft salary agreement, expiring the previous one without overwriting it."
        ),
    )
    def post(self, request, salary_id):
        salary = SalaryProfile.objects.filter(pk=salary_id).first()
        if salary is None:
            raise NotFound("Salary agreement not found.")
        salary = activate_salary(actor=request.user, salary=salary)
        return Response(SalaryDetailSerializer(salary).data)


class AdjustmentListView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        parameters=[
            OpenApiParameter("employee_id", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("branch_id", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("status", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("adjustment_type", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("date_from", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("date_to", str, location=OpenApiParameter.QUERY),
        ],
        responses={200: AdjustmentSerializer(many=True)},
        description="Paginated adjustments in the caller's scope.",
    )
    def get(self, request):
        qs = visible_adjustments(request.user)
        for key, lookup in (
            ("employee_id", "employee_id"),
            ("branch_id", "branch_id"),
            ("status", "status"),
            ("adjustment_type", "adjustment_type"),
        ):
            if request.query_params.get(key):
                qs = qs.filter(**{lookup: request.query_params[key]})
        if request.query_params.get("date_from"):
            qs = qs.filter(effective_date__gte=request.query_params["date_from"])
        if request.query_params.get("date_to"):
            qs = qs.filter(effective_date__lte=request.query_params["date_to"])
        return paginated_response(request, qs, AdjustmentSerializer)

    @extend_schema(
        request=AdjustmentCreateSerializer,
        responses={201: AdjustmentSerializer, 400: None, 403: None, 409: None},
        description="Propose a bonus or deduction; approval is a separate action.",
    )
    def post(self, request):
        serializer = AdjustmentCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        employee = User.objects.filter(pk=data["employee_id"]).first()
        branch = Branch.objects.filter(pk=data["branch_id"]).first()
        if employee is None or branch is None:
            raise NotFound("Employee or branch not found.")
        if not employee.branch_memberships.filter(branch=branch, is_active=True).exists():
            raise ValidationError("Employee is not an active member of this branch.")
        period = None
        if data.get("payroll_period_id"):
            period = PayrollPeriod.objects.filter(pk=data["payroll_period_id"]).first()
            if period is None:
                raise NotFound("Payroll period not found.")
            if period.branch_id != branch.pk:
                raise ValidationError("Payroll period belongs to another branch.")
        adjustment = create_adjustment(
            actor=request.user,
            employee=employee,
            branch=branch,
            adjustment_type=data["adjustment_type"],
            amount=data["amount"],
            currency=data.get("currency", ""),
            reason=data["reason"],
            reason_code=data.get("reason_code", ""),
            effective_date=data["effective_date"],
            payroll_period=period,
        )
        return Response(AdjustmentSerializer(adjustment).data, status=status.HTTP_201_CREATED)


class AdjustmentDetailView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: AdjustmentSerializer, 404: None})
    def get(self, request, adjustment_id):
        adjustment = visible_adjustments(request.user).filter(pk=adjustment_id).first()
        if adjustment is None:
            raise NotFound("Adjustment not found.")
        return Response(AdjustmentSerializer(adjustment).data)


class AdjustmentActionView(APIView):
    permission_classes = [IsAuthenticated]

    def _object(self, request, adjustment_id):
        adjustment = CompensationAdjustment.objects.filter(pk=adjustment_id).first()
        if adjustment is None:
            raise NotFound("Adjustment not found.")
        assert_compensation_access(request.user, adjustment.branch, level="approve")
        return adjustment

    @extend_schema(
        request=NoteSerializer,
        responses={200: AdjustmentSerializer, 400: None, 403: None, 409: None},
        operation_id="compensation_adjustment_action",
        description="Submit a draft adjustment for approval.",
    )
    def post(self, request, adjustment_id, action):
        adjustment = self._object(request, adjustment_id)
        if action == "submit":
            adjustment = submit_adjustment(actor=request.user, adjustment=adjustment)
        else:
            serializer = NoteSerializer(data=request.data)
            serializer.is_valid(raise_exception=True)
            note = serializer.validated_data.get("note", "")
            if action == "approve":
                adjustment = approve_adjustment(
                    actor=request.user, adjustment=adjustment, note=note
                )
            elif action == "reject":
                adjustment = reject_adjustment(actor=request.user, adjustment=adjustment, note=note)
            elif action == "cancel":
                adjustment = cancel_adjustment(actor=request.user, adjustment=adjustment, note=note)
            elif action == "reverse":
                reason = serializer.validated_data.get("reason") or note
                adjustment = reverse_adjustment(
                    actor=request.user, adjustment=adjustment, reason=reason
                )
            elif action == "mark-paid":
                adjustment = mark_adjustment_paid(
                    actor=request.user, adjustment=adjustment, note=note
                )
            else:
                raise NotFound("Unknown adjustment action.")
        return Response(AdjustmentSerializer(adjustment).data)


class CompensationLedgerView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        parameters=[
            OpenApiParameter("employee_id", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("branch_id", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("transaction_type", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("event_type", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("status", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("source_type", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("source_id", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("date_from", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("date_to", str, location=OpenApiParameter.QUERY),
        ],
        responses={200: CompensationLedgerSerializer(many=True)},
    )
    def get(self, request):
        from apps.branches.selectors import get_manager_branch_ids
        from apps.compensation.models import CompensationLedgerEntry

        if is_business_owner(request.user):
            qs = CompensationLedgerEntry.objects.all()
        elif request.user.role == Role.MANAGER:
            qs = CompensationLedgerEntry.objects.filter(
                branch_id__in=get_manager_branch_ids(request.user)
            )
        else:
            qs = CompensationLedgerEntry.objects.filter(employee=request.user)

        params = request.query_params
        employee_id = params.get("employee_id", "").strip()
        if employee_id:
            qs = qs.filter(employee_id=employee_id)
            if request.user.role == Role.MANAGER and not is_business_owner(request.user):
                in_scope = User.objects.filter(
                    pk=employee_id,
                    branch_memberships__branch_id__in=get_manager_branch_ids(request.user),
                    branch_memberships__is_active=True,
                ).exists()
                if not in_scope:
                    raise PermissionDeniedError("Employee is outside your branch scope.")
            elif request.user.role == Role.EMPLOYEE and not is_business_owner(request.user):
                if employee_id != str(request.user.pk):
                    raise PermissionDeniedError("Employees can only view their own ledger.")

        branch_id = params.get("branch_id", "").strip()
        if branch_id:
            qs = qs.filter(branch_id=branch_id)
            if request.user.role == Role.MANAGER and not is_business_owner(request.user):
                from uuid import UUID

                try:
                    wanted = UUID(branch_id)
                except ValueError as exc:
                    raise ValidationError("Invalid branch_id.") from exc
                if wanted not in get_manager_branch_ids(request.user):
                    raise PermissionDeniedError("Branch is outside your scope.")

        for key in ("transaction_type", "event_type", "status", "source_type", "source_id"):
            value = params.get(key, "").strip()
            if value:
                qs = qs.filter(**{key: value})
        if params.get("date_from"):
            qs = qs.filter(occurred_at__date__gte=params["date_from"])
        if params.get("date_to"):
            qs = qs.filter(occurred_at__date__lte=params["date_to"])
        ordered = qs.select_related(
            "employee", "branch", "created_by", "approved_by", "payroll_period"
        ).order_by("occurred_at", "created_at", "pk")
        response = paginated_response(request, ordered, CompensationLedgerSerializer)
        event_totals = list(
            qs.values("transaction_type", "currency")
            .annotate(count=Count("id"), event_amount_total=Sum("amount"))
            .order_by("transaction_type", "currency")
        )
        if isinstance(response.data, dict):
            response.data["event_totals"] = event_totals
        return response


class PayrollPeriodListView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        parameters=[
            OpenApiParameter("branch_id", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("status", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("date_from", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("date_to", str, location=OpenApiParameter.QUERY),
        ],
        responses={200: PayrollPeriodSerializer(many=True)},
        description="Paginated payroll periods in the caller's scope.",
    )
    def get(self, request):
        qs = visible_periods(request.user).annotate(record_count=Count("records"))
        if request.query_params.get("branch_id"):
            qs = qs.filter(branch_id=request.query_params["branch_id"])
        if request.query_params.get("status"):
            qs = qs.filter(status=request.query_params["status"])
        if request.query_params.get("date_from"):
            qs = qs.filter(period_start__gte=request.query_params["date_from"])
        if request.query_params.get("date_to"):
            qs = qs.filter(period_end__lte=request.query_params["date_to"])
        return paginated_response(request, qs, PayrollPeriodSerializer)

    @extend_schema(
        request=PayrollPeriodCreateSerializer,
        responses={201: PayrollPeriodSerializer, 400: None, 403: None, 409: None},
        description="Create a draft payroll period for an authorized branch.",
    )
    def post(self, request):
        serializer = PayrollPeriodCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        branch = Branch.objects.filter(pk=data["branch_id"]).first()
        if branch is None:
            raise NotFound("Branch not found.")
        period = create_period(
            actor=request.user,
            branch=branch,
            period_start=data["period_start"],
            period_end=data["period_end"],
        )
        return Response(PayrollPeriodSerializer(period).data, status=status.HTTP_201_CREATED)


class PayrollPeriodDetailView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: PayrollPeriodSerializer, 404: None})
    def get(self, request, period_id):
        period = visible_periods(request.user).filter(pk=period_id).first()
        if period is None:
            raise NotFound("Payroll period not found.")
        return Response(PayrollPeriodSerializer(period).data)


class PayrollPeriodActionView(APIView):
    permission_classes = [IsAuthenticated]
    serializer_class = PayrollPeriodSerializer

    def _period(self, request, period_id):
        period = PayrollPeriod.objects.filter(pk=period_id).first()
        if period is None:
            raise NotFound("Payroll period not found.")
        return period

    @extend_schema(
        responses={200: PayrollPeriodSerializer, 400: None, 403: None, 409: None},
        operation_id="compensation_payroll_period_action",
        description="Calculate, submit, approve, close or reopen a payroll period.",
    )
    def post(self, request, period_id, action):
        period = self._period(request, period_id)
        if action == "calculate":
            force = str(request.data.get("force", "")).lower() in ("true", "1")
            period = calculate_period(actor=request.user, period=period, force=force)
        elif action == "submit":
            period = submit_period(actor=request.user, period=period)
        elif action == "approve":
            period = approve_period(actor=request.user, period=period)
        elif action == "close":
            period = close_period(actor=request.user, period=period)
        elif action == "reopen":
            period = reopen_period(actor=request.user, period=period)
        else:
            raise NotFound("Unknown payroll action.")
        return Response(PayrollPeriodSerializer(period).data)


class PayrollRecordListView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        parameters=[
            OpenApiParameter("payroll_period_id", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("employee_id", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("branch_id", str, location=OpenApiParameter.QUERY),
        ],
        responses={200: PayrollRecordSerializer(many=True)},
        description="Paginated payroll records in the caller's scope.",
    )
    def get(self, request):
        qs = visible_records(request.user)
        for key, lookup in (
            ("payroll_period_id", "payroll_period_id"),
            ("employee_id", "employee_id"),
            ("branch_id", "branch_id"),
        ):
            if request.query_params.get(key):
                qs = qs.filter(**{lookup: request.query_params[key]})
        return paginated_response(request, qs, PayrollRecordSerializer)


class PayrollRecordDetailView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: PayrollRecordSerializer, 404: None})
    def get(self, request, record_id):
        record = visible_records(request.user).filter(pk=record_id).first()
        if record is None:
            raise NotFound("Payroll record not found.")
        return Response(PayrollRecordSerializer(record).data)


class EmployeeCompensationView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        parameters=[
            OpenApiParameter("date_from", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("date_to", str, location=OpenApiParameter.QUERY),
        ],
        responses={200: EmployeeCompensationSerializer(many=True)},
        description="Employee's own payroll history only (or scoped by manager/admin).",
    )
    def get(self, request, employee_id):
        if request.user.pk != employee_id and not is_business_owner(request.user):
            if request.user.role != Role.MANAGER:
                raise PermissionDeniedError("You can only view your own compensation.")
            from apps.branches.selectors import get_manager_branch_ids

            in_scope = User.objects.filter(
                pk=employee_id,
                branch_memberships__branch_id__in=get_manager_branch_ids(request.user),
                branch_memberships__is_active=True,
            ).exists()
            if not in_scope:
                raise PermissionDeniedError("Employee is outside your branch scope.")
        qs = PayrollRecord.objects.filter(employee_id=employee_id).select_related("payroll_period")
        if request.query_params.get("date_from"):
            qs = qs.filter(payroll_period__period_start__gte=request.query_params["date_from"])
        if request.query_params.get("date_to"):
            qs = qs.filter(payroll_period__period_end__lte=request.query_params["date_to"])
        return paginated_response(request, qs, PayrollRecordSerializer)


class EmployeeCompensationSummaryView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        responses={200: EmployeeCompensationSummarySerializer},
        description="Employee's own compensation summary only.",
    )
    def get(self, request, employee_id):
        if str(request.user.pk) != str(employee_id):
            raise PermissionDeniedError("You can only view your own compensation summary.")
        totals = PayrollRecord.objects.filter(employee_id=employee_id).aggregate(
            count=Count("id"),
            gross=Sum("gross_amount"),
            net=Sum("net_amount"),
            bonuses=Sum("bonus_total"),
            deductions=Sum("deduction_total"),
        )
        return Response(
            EmployeeCompensationSummarySerializer(
                {
                    "count": totals["count"] or 0,
                    "gross_amount": totals["gross"] or 0,
                    "net_amount": totals["net"] or 0,
                    "bonus_total": totals["bonuses"] or 0,
                    "deduction_total": totals["deductions"] or 0,
                }
            ).data
        )


class CompensationReportView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        parameters=[
            OpenApiParameter("branch_id", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("date_from", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("date_to", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("period_id", str, location=OpenApiParameter.QUERY),
        ],
        responses={200: None},
        description="Read-only payroll aggregations. Employees are excluded.",
    )
    def get(self, request, report):
        handlers = {
            "summary": summary_report,
            "branches": branch_report,
            "payroll": payroll_report,
        }
        handler = handlers.get(report)
        if handler is None:
            raise NotFound("Unknown compensation report.")
        return Response(handler(request.user, request.query_params))


class PenaltyRuleListView(APIView):
    """Branch fine templates: managers read, only the owner configures."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        parameters=[OpenApiParameter("branch_id", str, location=OpenApiParameter.QUERY)],
        responses={200: PenaltyRuleSerializer(many=True)},
        description="Lists active and inactive fine templates in scope.",
    )
    def get(self, request):
        qs = PenaltyRule.objects.select_related("branch")
        branch_id = request.query_params.get("branch_id")
        if branch_id:
            branch = Branch.objects.filter(pk=branch_id).first()
            if branch is None:
                raise NotFound("Branch not found.")
            assert_compensation_access(request.user, branch, level="view")
            qs = qs.filter(branch=branch)
        elif not is_business_owner(request.user):
            qs = qs.filter(branch_id__in=get_manager_branch_ids(request.user))
        return Response(PenaltyRuleSerializer(qs.order_by("reason_code"), many=True).data)

    @extend_schema(
        request=PenaltyRuleWriteSerializer,
        responses={201: PenaltyRuleSerializer, 400: None, 403: None},
        description="Owner-only: creates a fine template for a branch.",
    )
    def post(self, request):
        if not is_business_owner(request.user):
            raise PermissionDeniedError("Only administrators can configure fine templates.")
        branch = Branch.objects.filter(pk=request.query_params.get("branch_id")).first()
        if branch is None:
            raise NotFound("Branch not found.")
        serializer = PenaltyRuleWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            rule = PenaltyRule.objects.create(branch=branch, **serializer.validated_data)
        except IntegrityError as exc:
            raise ValidationError("Bu sabab uchun faol shablon allaqachon mavjud.") from exc
        record_audit_event(
            actor=request.user,
            action="compensation.penalty_rule.created",
            entity_type="PenaltyRule",
            entity_id=str(rule.pk),
            payload={"reason_code": rule.reason_code, "branch_id": str(branch.pk)},
            branch=branch,
        )
        return Response(PenaltyRuleSerializer(rule).data, status=status.HTTP_201_CREATED)


class PenaltyRuleDetailView(APIView):
    """Owner-only update/removal of one fine template."""

    permission_classes = [IsAuthenticated]

    def _rule(self, rule_id: str) -> PenaltyRule:
        rule = PenaltyRule.objects.select_related("branch").filter(pk=rule_id).first()
        if rule is None:
            raise NotFound("Fine template not found.")
        if not is_business_owner(self.request.user):
            raise PermissionDeniedError("Only administrators can configure fine templates.")
        return rule

    @extend_schema(
        request=PenaltyRuleWriteSerializer,
        responses={200: PenaltyRuleSerializer, 400: None, 403: None, 404: None},
        description="Owner-only: updates a fine template.",
    )
    def patch(self, request, rule_id):
        rule = self._rule(rule_id)
        serializer = PenaltyRuleWriteSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        per_minute = data.get("per_minute_amount", rule.per_minute_amount)
        fixed = data.get("fixed_amount", rule.fixed_amount)
        if per_minute is None and fixed is None:
            raise ValidationError("Kamida bitta summa qolishi kerak.")
        for key, value in data.items():
            setattr(rule, key, value)
        try:
            rule.save()
        except IntegrityError as exc:
            raise ValidationError("Bu sabab uchun faol shablon allaqachon mavjud.") from exc
        record_audit_event(
            actor=request.user,
            action="compensation.penalty_rule.updated",
            entity_type="PenaltyRule",
            entity_id=str(rule.pk),
            payload={"fields": sorted(data)},
            branch=rule.branch,
        )
        return Response(PenaltyRuleSerializer(rule).data)

    @extend_schema(
        responses={204: None, 403: None, 404: None},
        description="Owner-only: deletes a fine template.",
    )
    def delete(self, request, rule_id):
        rule = self._rule(rule_id)
        branch = rule.branch
        record_audit_event(
            actor=request.user,
            action="compensation.penalty_rule.deleted",
            entity_type="PenaltyRule",
            entity_id=str(rule.pk),
            payload={"reason_code": rule.reason_code},
            branch=branch,
        )
        rule.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
