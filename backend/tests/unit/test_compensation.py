"""Phase 6 Module 2 — Compensation domain/service tests."""

from datetime import timedelta
from decimal import Decimal

import pytest
from django.utils import timezone

from apps.accounts.models import BranchMembership, BranchRole, User
from apps.attendance.models import AttendanceEventType, AttendanceRecord
from apps.attendance.services import (
    approve_event,
    create_attendance_record,
    record_break,
    submit_attendance_event,
)
from apps.audit.models import AuditLog
from apps.branches.models import Branch
from apps.compensation.models import (
    AdjustmentStatus,
    AdjustmentType,
    CompensationPolicy,
    PayrollRecord,
    PayrollStatus,
    ProrationMethod,
    SalaryProfile,
    SalaryStatus,
    SalaryType,
)
from apps.compensation.services.adjustments import (
    approve_adjustment,
    create_adjustment,
    reject_adjustment,
    reverse_adjustment,
    submit_adjustment,
)
from apps.compensation.services.calculator import calculate_payroll_amounts
from apps.compensation.services.payroll import (
    approve_period,
    calculate_period,
    close_period,
    create_period,
    reopen_period,
    submit_period,
)
from apps.compensation.services.salary import activate_salary, create_salary, update_salary
from common.exceptions.domain import (
    ConfigurationRequiredError,
    ConflictError,
    PermissionDeniedError,
    ValidationError,
)

pytestmark = pytest.mark.django_db


@pytest.fixture
def branch() -> Branch:
    return Branch.objects.create(name="Comp Branch", timezone="Asia/Tashkent")


@pytest.fixture
def other_branch() -> Branch:
    return Branch.objects.create(name="Other Comp Branch", timezone="Asia/Tashkent")


@pytest.fixture
def policy(branch) -> CompensationPolicy:
    return CompensationPolicy.objects.create(
        branch=branch,
        currency="UZS",
        monthly_proration=ProrationMethod.FULL_PERIOD,
        minutes_per_hour=60,
        rounding_decimal_places=2,
    )


@pytest.fixture
def employee(branch) -> User:
    user = User.objects.create_user(username="comp_emp", full_name="Comp Employee", role="EMPLOYEE")
    BranchMembership.objects.create(
        user=user, branch=branch, role=BranchRole.MEMBER, is_active=True
    )
    return user


@pytest.fixture
def manager(branch) -> User:
    user = User.objects.create_user(username="comp_mgr", full_name="Comp Manager", role="MANAGER")
    BranchMembership.objects.create(
        user=user, branch=branch, role=BranchRole.MANAGER, is_active=True
    )
    return user


@pytest.fixture
def approver(branch) -> User:
    user = User.objects.create_user(username="comp_appr", full_name="Comp Approver", role="MANAGER")
    BranchMembership.objects.create(
        user=user, branch=branch, role=BranchRole.MANAGER, is_active=True
    )
    return user


@pytest.fixture
def admin_user() -> User:
    return User.objects.create_superuser(
        username="comp_admin", full_name="Comp Admin", password="x"
    )


@pytest.fixture
def monthly_salary(employee, branch, manager) -> SalaryProfile:
    salary = create_salary(
        actor=manager,
        employee=employee,
        branch=branch,
        salary_type=SalaryType.MONTHLY,
        base_salary=Decimal("3000000"),
        currency="UZS",
        effective_from=timezone.now().date(),
    )
    return activate_salary(actor=manager, salary=salary)


def closed_attendance(employee, branch, approver, *, paid_break=False) -> AttendanceRecord:
    record = create_attendance_record(
        employee=employee,
        branch=branch,
        work_date=timezone.now().date() - timedelta(days=1),
        idempotency_key=f"comp-{employee.pk}-{timezone.now().timestamp()}",
    )
    check_in_time = timezone.now() - timedelta(hours=9)
    check_in = submit_attendance_event(
        record=record,
        event_type=AttendanceEventType.CHECK_IN,
        occurred_at=check_in_time,
        idempotency_key=f"{record.idempotency_key}-in",
    )
    approve_event(event=check_in, approver=approver, decision="APPROVED")
    if paid_break:
        record_break(
            attendance=record,
            start_at=check_in_time + timedelta(hours=2),
            end_at=check_in_time + timedelta(hours=2, minutes=30),
            is_paid=True,
            recorded_by=approver,
        )
    check_out = submit_attendance_event(
        record=record,
        event_type=AttendanceEventType.CHECK_OUT,
        occurred_at=check_in_time + timedelta(hours=8),
        idempotency_key=f"{record.idempotency_key}-out",
    )
    approve_event(event=check_out, approver=approver, decision="APPROVED")
    record.refresh_from_db()
    return record


def approved_adjustment(
    employee, branch, manager, approver, *, kind=AdjustmentType.BONUS, amount=Decimal("100000")
):
    adjustment = create_adjustment(
        actor=manager,
        employee=employee,
        branch=branch,
        adjustment_type=kind,
        amount=amount,
        currency="UZS",
        reason="Test reason",
        effective_date=timezone.now().date(),
    )
    submit_adjustment(actor=manager, adjustment=adjustment)
    return approve_adjustment(actor=approver, adjustment=adjustment)


def test_salary_requires_explicit_currency(employee, branch, manager) -> None:
    with pytest.raises(ValidationError):
        create_salary(
            actor=manager,
            employee=employee,
            branch=branch,
            salary_type=SalaryType.MONTHLY,
            base_salary=Decimal("1000"),
            effective_from=timezone.now().date(),
        )


def test_salary_type_validation(employee, branch, manager, policy) -> None:
    with pytest.raises(ValidationError):
        create_salary(
            actor=manager,
            employee=employee,
            branch=branch,
            salary_type=SalaryType.MONTHLY,
            hourly_rate=Decimal("10"),
            effective_from=timezone.now().date(),
        )


def test_salary_history_preserves_old_values(employee, branch, manager, monthly_salary) -> None:
    old_id = monthly_salary.pk
    old_base = monthly_salary.base_salary
    new = create_salary(
        actor=manager,
        employee=employee,
        branch=branch,
        salary_type=SalaryType.MONTHLY,
        base_salary=Decimal("3500000"),
        currency="UZS",
        effective_from=timezone.now().date() + timedelta(days=2),
    )
    activate_salary(actor=manager, salary=new)
    monthly_salary.refresh_from_db()
    assert monthly_salary.status == SalaryStatus.EXPIRED
    assert monthly_salary.base_salary == old_base
    assert SalaryProfile.objects.get(pk=old_id).base_salary == old_base


@pytest.mark.parametrize("offset_days", [0, 1])
def test_activation_rejects_same_or_next_day_start(
    employee, branch, manager, monthly_salary, offset_days
) -> None:
    new = create_salary(
        actor=manager,
        employee=employee,
        branch=branch,
        salary_type=SalaryType.MONTHLY,
        base_salary=Decimal("3500000"),
        currency="UZS",
        effective_from=monthly_salary.effective_from + timedelta(days=offset_days),
    )

    with pytest.raises(ConflictError):
        activate_salary(actor=manager, salary=new)

    monthly_salary.refresh_from_db()
    new.refresh_from_db()
    assert monthly_salary.status == SalaryStatus.ACTIVE
    assert monthly_salary.effective_until is None
    assert new.status == SalaryStatus.DRAFT


def test_active_salary_cannot_be_edited(employee, branch, manager, monthly_salary) -> None:
    with pytest.raises(ConflictError):
        update_salary(actor=manager, salary=monthly_salary, base_salary=Decimal("1"))


def test_salary_requires_employee_branch_membership(employee, other_branch, admin_user) -> None:
    with pytest.raises(ValidationError):
        create_salary(
            actor=admin_user,
            employee=employee,
            branch=other_branch,
            salary_type=SalaryType.MONTHLY,
            base_salary=Decimal("3000000"),
            currency="UZS",
            effective_from=timezone.now().date(),
        )


def test_adjustment_lifecycle_and_audit(employee, branch, manager, approver, policy) -> None:
    adjustment = approved_adjustment(employee, branch, manager, approver)
    assert adjustment.status == AdjustmentStatus.APPROVED
    assert adjustment.approved_by_id == approver.pk
    assert AuditLog.objects.filter(
        action="compensation.adjustment.approved", entity_id=str(adjustment.pk)
    ).exists()


def test_self_approval_is_blocked(employee, branch, manager, policy) -> None:
    adjustment = create_adjustment(
        actor=manager,
        employee=employee,
        branch=branch,
        adjustment_type=AdjustmentType.BONUS,
        amount=Decimal("100"),
        currency="UZS",
        reason="Self test",
        effective_date=timezone.now().date(),
    )
    submit_adjustment(actor=manager, adjustment=adjustment)
    with pytest.raises(ValidationError):
        approve_adjustment(actor=manager, adjustment=adjustment)


def test_rejection_and_reversal(employee, branch, manager, approver, policy) -> None:
    rejected = create_adjustment(
        actor=manager,
        employee=employee,
        branch=branch,
        adjustment_type=AdjustmentType.BONUS,
        amount=Decimal("50"),
        currency="UZS",
        reason="Reject me",
        effective_date=timezone.now().date(),
    )
    submit_adjustment(actor=manager, adjustment=rejected)
    assert (
        reject_adjustment(actor=approver, adjustment=rejected).status == AdjustmentStatus.REJECTED
    )

    approved = approved_adjustment(employee, branch, manager, approver)
    reversal = reverse_adjustment(actor=approver, adjustment=approved, reason="Correction")
    assert reversal.adjustment_type == AdjustmentType.DEDUCTION
    assert reversal.reverses_id == approved.pk
    approved.refresh_from_db()
    assert approved.status == AdjustmentStatus.APPROVED
    with pytest.raises(ConflictError):
        reverse_adjustment(actor=approver, adjustment=approved, reason="Again")


def test_duplicate_adjustment_blocked(employee, branch, manager, approver, policy) -> None:
    approved_adjustment(employee, branch, manager, approver)
    with pytest.raises(ConflictError):
        create_adjustment(
            actor=manager,
            employee=employee,
            branch=branch,
            adjustment_type=AdjustmentType.BONUS,
            amount=Decimal("100000"),
            currency="UZS",
            reason="Test reason",
            effective_date=timezone.now().date(),
        )


def test_manager_other_branch_denied(employee, other_branch, manager, policy) -> None:
    with pytest.raises(PermissionDeniedError):
        create_salary(
            actor=manager,
            employee=employee,
            branch=other_branch,
            salary_type=SalaryType.MONTHLY,
            base_salary=Decimal("100"),
            currency="UZS",
            effective_from=timezone.now().date(),
        )


def test_period_creation_and_duplicate(branch, manager, policy) -> None:
    period = create_period(
        actor=manager,
        branch=branch,
        period_start=timezone.now().date().replace(day=1),
        period_end=timezone.now().date(),
    )
    assert period.status == PayrollStatus.DRAFT
    with pytest.raises(ConflictError):
        create_period(
            actor=manager,
            branch=branch,
            period_start=period.period_start,
            period_end=period.period_end,
        )


def test_calculation_blocked_without_policy(branch, manager, monthly_salary) -> None:
    CompensationPolicy.objects.filter(branch=branch).delete()
    period = create_period(
        actor=manager,
        branch=branch,
        period_start=timezone.now().date().replace(day=1),
        period_end=timezone.now().date(),
    )
    with pytest.raises(ConfigurationRequiredError):
        calculate_period(actor=manager, period=period)


def test_monthly_full_period_calculation(
    employee, branch, manager, approver, monthly_salary, policy
) -> None:
    closed_attendance(employee, branch, approver)
    approved_adjustment(
        employee, branch, manager, approver, kind=AdjustmentType.BONUS, amount=Decimal("100000")
    )
    approved_adjustment(
        employee, branch, manager, approver, kind=AdjustmentType.DEDUCTION, amount=Decimal("20000")
    )
    period = create_period(
        actor=manager,
        branch=branch,
        period_start=timezone.now().date().replace(day=1),
        period_end=timezone.now().date(),
    )
    calculate_period(actor=manager, period=period)
    record = PayrollRecord.objects.get(payroll_period=period, employee=employee)
    assert record.gross_amount == Decimal("3100000.00")
    assert record.net_amount == Decimal("3080000.00")
    assert record.bonus_total == Decimal("100000.00")
    assert record.deduction_total == Decimal("20000.00")
    assert isinstance(record.net_amount, Decimal)
    assert record.salary_snapshot["base_salary"] == "3000000.00"


def test_inactive_employee_excluded_from_payroll(
    employee, branch, manager, monthly_salary, policy
) -> None:
    employee.is_active = False
    employee.save(update_fields=["is_active"])
    period = create_period(
        actor=manager,
        branch=branch,
        period_start=timezone.now().date().replace(day=1),
        period_end=timezone.now().date(),
    )

    calculate_period(actor=manager, period=period)

    assert not PayrollRecord.objects.filter(payroll_period=period, employee=employee).exists()


def test_hourly_calculation_uses_approved_minutes(
    employee, branch, manager, approver, policy
) -> None:
    salary = create_salary(
        actor=manager,
        employee=employee,
        branch=branch,
        salary_type=SalaryType.HOURLY,
        hourly_rate=Decimal("10000"),
        currency="UZS",
        effective_from=timezone.now().date(),
    )
    activate_salary(actor=manager, salary=salary)
    closed_attendance(employee, branch, approver, paid_break=True)
    period = create_period(
        actor=manager,
        branch=branch,
        period_start=timezone.now().date().replace(day=1),
        period_end=timezone.now().date(),
    )
    calculate_period(actor=manager, period=period)
    record = PayrollRecord.objects.get(payroll_period=period, employee=employee)
    assert record.worked_minutes == Decimal("480.00")  # paid break counted
    assert record.net_amount == Decimal("80000.00")  # 8h * 10000, no scheduled shifts


def test_pending_attendance_excluded(employee, branch, manager, monthly_salary, policy) -> None:
    record = create_attendance_record(
        employee=employee,
        branch=branch,
        work_date=timezone.now().date(),
        idempotency_key="comp-pending",
    )
    submit_attendance_event(
        record=record,
        event_type=AttendanceEventType.CHECK_IN,
        occurred_at=timezone.now(),
        idempotency_key="comp-pending-in",
    )
    period = create_period(
        actor=manager,
        branch=branch,
        period_start=timezone.now().date().replace(day=1),
        period_end=timezone.now().date(),
    )
    calculate_period(actor=manager, period=period)
    payroll = PayrollRecord.objects.get(payroll_period=period, employee=employee)
    assert payroll.worked_minutes == Decimal("0.00")
    assert payroll.net_amount == Decimal("3000000.00")


def test_calculation_idempotent(
    employee, branch, manager, approver, monthly_salary, policy
) -> None:
    closed_attendance(employee, branch, approver)
    period = create_period(
        actor=manager,
        branch=branch,
        period_start=timezone.now().date().replace(day=1),
        period_end=timezone.now().date(),
    )
    calculate_period(actor=manager, period=period)
    count = PayrollRecord.objects.filter(payroll_period=period).count()
    calculate_period(actor=manager, period=period)
    assert PayrollRecord.objects.filter(payroll_period=period).count() == count


def test_hourly_overtime_uses_configured_multiplier(employee, branch, manager, policy) -> None:
    salary = create_salary(
        actor=manager,
        employee=employee,
        branch=branch,
        salary_type=SalaryType.HOURLY,
        hourly_rate=Decimal("10000"),
        currency="UZS",
        effective_from=timezone.now().date(),
    )
    activate_salary(actor=manager, salary=salary)
    policy.overtime_enabled = True
    policy.overtime_multiplier = Decimal("1.5")
    policy.save(update_fields=["overtime_enabled", "overtime_multiplier"])

    figures = calculate_payroll_amounts(
        salary=salary,
        policy=policy,
        worked_minutes=Decimal("480"),
        scheduled_minutes=Decimal("420"),
        attendance_days=1,
        calendar_days=30,
        scheduled_days=22,
        bonus_total=Decimal("0"),
        deduction_total=Decimal("0"),
        currency="UZS",
    )
    assert figures["overtime_minutes"] == Decimal("60.00")
    assert figures["gross_amount"] == Decimal("85000.00")


def test_force_recalculation_replaces_existing_records(
    employee, branch, manager, approver, monthly_salary, policy
) -> None:
    closed_attendance(employee, branch, approver)
    period = create_period(
        actor=manager,
        branch=branch,
        period_start=timezone.now().date().replace(day=1),
        period_end=timezone.now().date(),
    )
    calculate_period(actor=manager, period=period)
    calculate_period(actor=manager, period=period, force=True)
    assert PayrollRecord.objects.filter(payroll_period=period, employee=employee).count() == 1


def test_approval_workflow_and_self_approval(
    branch, manager, approver, admin_user, monthly_salary, policy
) -> None:
    period = create_period(
        actor=manager,
        branch=branch,
        period_start=timezone.now().date().replace(day=1),
        period_end=timezone.now().date(),
    )
    calculate_period(actor=manager, period=period)
    submit_period(actor=manager, period=period)
    records = PayrollRecord.objects.filter(payroll_period=period)
    assert records.get().status == PayrollStatus.PENDING_APPROVAL
    with pytest.raises(ValidationError):
        approve_period(actor=manager, period=period)
    approve_period(actor=approver, period=period)
    assert records.get().status == PayrollStatus.APPROVED
    close_period(actor=admin_user, period=period)
    period.refresh_from_db()
    assert period.status == PayrollStatus.CLOSED
    assert records.get().status == PayrollStatus.CLOSED
    with pytest.raises(ConflictError):
        calculate_period(actor=manager, period=period)
    reopen_period(actor=admin_user, period=period)
    period.refresh_from_db()
    assert period.status == PayrollStatus.DRAFT
    assert records.get().status == PayrollStatus.DRAFT
    assert period.approved_at is period.approved_by_id is period.closed_at is None
    with pytest.raises(PermissionDeniedError):
        close_period(actor=manager, period=period)


def test_currency_mismatch_blocked(employee, branch, manager, monthly_salary, policy) -> None:
    CompensationPolicy.objects.filter(branch=branch).update(currency="USD")
    period = create_period(
        actor=manager,
        branch=branch,
        period_start=timezone.now().date().replace(day=1),
        period_end=timezone.now().date(),
    )
    with pytest.raises(ValidationError):
        calculate_period(actor=manager, period=period)


def test_deductions_exceed_gross_blocked(
    employee, branch, manager, approver, monthly_salary, policy
) -> None:
    approved_adjustment(
        employee,
        branch,
        manager,
        approver,
        kind=AdjustmentType.DEDUCTION,
        amount=Decimal("4000000"),
    )
    period = create_period(
        actor=manager,
        branch=branch,
        period_start=timezone.now().date().replace(day=1),
        period_end=timezone.now().date(),
    )
    with pytest.raises(ConflictError):
        calculate_period(actor=manager, period=period)


def test_audit_events_recorded(branch, manager, approver, monthly_salary, policy) -> None:
    period = create_period(
        actor=manager,
        branch=branch,
        period_start=timezone.now().date().replace(day=1),
        period_end=timezone.now().date(),
    )
    calculate_period(actor=manager, period=period)
    actions = set(AuditLog.objects.filter(branch=branch).values_list("action", flat=True))
    assert "compensation.period.created" in actions
    assert "compensation.payroll.calculated" in actions


# --- PROC-003: force must never bypass the approval lifecycle -----------------


def _open_period(branch, manager):
    end = timezone.now().date()
    start = end - timedelta(days=6)
    return create_period(actor=manager, branch=branch, period_start=start, period_end=end)


@pytest.mark.parametrize("force", [False, True], ids=["no-force", "force"])
def test_draft_period_calculation_allowed(branch, manager, monthly_salary, policy, force) -> None:
    period = _open_period(branch, manager)
    result = calculate_period(actor=manager, period=period, force=force)
    assert result.status == PayrollStatus.CALCULATED


@pytest.mark.parametrize("force", [False, True], ids=["no-force", "force"])
def test_calculated_period_recalculation_allowed(
    branch, manager, monthly_salary, policy, force
) -> None:
    period = _open_period(branch, manager)
    calculate_period(actor=manager, period=period)
    result = calculate_period(actor=manager, period=period, force=force)
    assert result.status == PayrollStatus.CALCULATED


@pytest.mark.parametrize("force", [False, True], ids=["no-force", "force"])
def test_pending_approval_period_cannot_be_recalculated(
    branch, manager, monthly_salary, policy, force
) -> None:
    period = _open_period(branch, manager)
    calculate_period(actor=manager, period=period)
    submit_period(actor=manager, period=period)
    with pytest.raises(ConflictError):
        calculate_period(actor=manager, period=period, force=force)
    period.refresh_from_db()
    assert period.status == PayrollStatus.PENDING_APPROVAL


@pytest.mark.parametrize("force", [False, True], ids=["no-force", "force"])
def test_approved_period_cannot_be_recalculated(
    branch, manager, approver, monthly_salary, policy, force
) -> None:
    period = _open_period(branch, manager)
    calculate_period(actor=manager, period=period)
    submit_period(actor=manager, period=period)
    approve_period(actor=approver, period=period)
    period.refresh_from_db()
    approved_by = period.approved_by_id
    approved_at = period.approved_at
    records = list(
        PayrollRecord.objects.filter(payroll_period=period).values_list(
            "id", "net_amount", "status"
        )
    )
    audit_count = AuditLog.objects.filter(branch=branch).count()

    with pytest.raises(ConflictError):
        calculate_period(actor=manager, period=period, force=force)

    period.refresh_from_db()
    assert period.status == PayrollStatus.APPROVED
    assert period.approved_by_id == approved_by
    assert period.approved_at == approved_at
    assert (
        list(
            PayrollRecord.objects.filter(payroll_period=period).values_list(
                "id", "net_amount", "status"
            )
        )
        == records
    )
    assert AuditLog.objects.filter(branch=branch).count() == audit_count


@pytest.mark.parametrize("force", [False, True], ids=["no-force", "force"])
def test_closed_period_cannot_be_recalculated(
    branch, manager, approver, admin_user, monthly_salary, policy, force
) -> None:
    period = _open_period(branch, manager)
    calculate_period(actor=manager, period=period)
    submit_period(actor=manager, period=period)
    approve_period(actor=approver, period=period)
    close_period(actor=admin_user, period=period)
    with pytest.raises(ConflictError):
        calculate_period(actor=manager, period=period, force=force)
    period.refresh_from_db()
    assert period.status == PayrollStatus.CLOSED
