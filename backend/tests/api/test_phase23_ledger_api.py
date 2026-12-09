"""PHASE 23 stage 4 completion: append-only ledger + PAID + source/reversal events."""

from datetime import timedelta
from decimal import Decimal

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import BranchMembership, BranchRole, Role, User
from apps.branches.models import Branch
from apps.compensation.models import (
    AdjustmentStatus,
    CompensationAdjustment,
    CompensationLedgerEntry,
    CompensationPolicy,
    PayrollPeriod,
    PayrollStatus,
)
from apps.compensation.services.adjustments import mark_adjustment_paid
from apps.compensation.services.ledger import append_adjustment_ledger
from common.exceptions.domain import ConflictError

pytestmark = pytest.mark.django_db


@pytest.fixture
def setup():
    branch = Branch.objects.create(name="P23L", timezone="Asia/Tashkent")
    CompensationPolicy.objects.create(
        branch=branch, currency="UZS", monthly_proration="FULL_PERIOD"
    )
    other = Branch.objects.create(name="P23L-Other", timezone="Asia/Tashkent")
    owner = User.objects.create_superuser(
        username="p23lown", full_name="Owner", password="x", role=Role.OWNER
    )
    manager = User.objects.create_user(username="p23lmgr", full_name="Mgr", role=Role.MANAGER)
    BranchMembership.objects.create(
        user=manager, branch=branch, role=BranchRole.MANAGER, is_active=True
    )
    employee = User.objects.create_user(username="p23lemp", full_name="Emp", role=Role.EMPLOYEE)
    BranchMembership.objects.create(
        user=employee, branch=branch, role=BranchRole.MEMBER, is_active=True
    )
    other_employee = User.objects.create_user(
        username="p23loemp", full_name="Other", role=Role.EMPLOYEE
    )
    BranchMembership.objects.create(
        user=other_employee, branch=other, role=BranchRole.MEMBER, is_active=True
    )
    return branch, other, owner, manager, employee, other_employee


def api(user):
    c = APIClient()
    c.force_authenticate(user=user)
    return c


def adjustment(branch, employee, created_by, *, type="BONUS", reason_code="KPI", **overrides):
    payload = {
        "employee": employee,
        "branch": branch,
        "adjustment_type": type,
        "amount": Decimal("5000"),
        "currency": "UZS",
        "reason": "Test ledger",
        "reason_code": reason_code,
        "effective_date": timezone.localdate(),
        "status": AdjustmentStatus.DRAFT,
        "created_by": created_by,
    }
    payload.update(overrides)
    adj = CompensationAdjustment.objects.create(**payload)
    append_adjustment_ledger(adjustment=adj, event_type="CREATED", actor=created_by)
    return adj


def test_create_submit_approve_paid_ledger_events(setup):
    branch, _o, owner, manager, employee, _oemp = setup
    adj = adjustment(branch, employee, manager, type="BONUS")
    created = CompensationLedgerEntry.objects.get(source_id=adj.pk, event_type="CREATED")
    assert created.transaction_type == "BONUS"
    assert created.source_type == "CompensationAdjustment"
    assert created.source_id == adj.pk
    assert created.amount == adj.amount
    assert created.currency == adj.currency
    assert created.created_at is not None
    assert created.occurred_at is not None
    assert created.created_by_id == manager.pk
    assert created.branch_id == branch.pk
    assert created.employee_id == employee.pk

    client = api(manager)
    assert (
        client.post(f"/api/v1/compensation/adjustments/{adj.pk}/submit/", format="json").status_code
        == 200
    )
    # self-approval blocked; owner reviews
    assert (
        client.post(
            f"/api/v1/compensation/adjustments/{adj.pk}/approve/", {"note": ""}, format="json"
        ).status_code
        == 400
    )
    approved = api(owner).post(
        f"/api/v1/compensation/adjustments/{adj.pk}/approve/", {"note": "ok"}, format="json"
    )
    assert approved.status_code == 200, approved.data
    assert CompensationLedgerEntry.objects.filter(source_id=adj.pk, event_type="PENDING").exists()
    approved_event = CompensationLedgerEntry.objects.get(source_id=adj.pk, event_type="APPROVED")
    assert approved_event.approved_by_id == owner.pk
    assert approved_event.approved_at is not None
    assert approved_event.note == "ok"

    paid = api(owner).post(
        f"/api/v1/compensation/adjustments/{adj.pk}/mark-paid/",
        {"note": "cash paid"},
        format="json",
    )
    assert paid.status_code == 200, paid.data
    assert paid.data["status"] == AdjustmentStatus.PAID
    paid_event = CompensationLedgerEntry.objects.get(source_id=adj.pk, event_type="PAID")
    assert paid_event.transaction_type == "BONUS"
    assert paid_event.note == "cash paid"
    assert paid_event.related_source_id is None
    # repeated PAID cannot happen twice
    assert (
        api(owner)
        .post(f"/api/v1/compensation/adjustments/{adj.pk}/mark-paid/", format="json")
        .status_code
        == 409
    )
    assert CompensationLedgerEntry.objects.filter(source_id=adj.pk, event_type="PAID").count() == 1


def test_penalty_transaction_type_and_reject(setup):
    branch, _o, owner, manager, employee, _oemp = setup
    penalty = adjustment(
        branch,
        employee,
        manager,
        type="DEDUCTION",
        reason_code="LATE",
    )
    assert CompensationLedgerEntry.objects.get(source_id=penalty.pk).transaction_type == "PENALTY"
    api(manager).post(f"/api/v1/compensation/adjustments/{penalty.pk}/submit/", format="json")
    rejected = api(owner).post(
        f"/api/v1/compensation/adjustments/{penalty.pk}/reject/",
        {"note": "no evidence"},
        format="json",
    )
    assert rejected.status_code == 200
    event = CompensationLedgerEntry.objects.get(source_id=penalty.pk, event_type="REJECTED")
    assert event.note == "no evidence"
    assert event.transaction_type == "PENALTY"


def test_reversal_events_and_reason_code_and_no_rewrite(setup):
    branch, _o, owner, manager, employee, _oemp = setup
    original = adjustment(
        branch,
        employee,
        manager,
        type="DEDUCTION",
        reason_code="POLICY_VIOLATION",
        status=AdjustmentStatus.APPROVED,
        approved_by=owner,
        approved_at=timezone.now(),
    )
    # Reversal event appends without rewriting the original.
    response = api(owner).post(
        f"/api/v1/compensation/adjustments/{original.pk}/reverse/",
        {"reason": "Mistake"},
        format="json",
    )
    assert response.status_code == 200, response.data
    reversal_id = response.data["id"]
    reversal = CompensationAdjustment.objects.get(pk=reversal_id)
    assert reversal.reverses_id == original.pk
    assert reversal.reason_code == original.reason_code
    assert reversal.status == AdjustmentStatus.APPROVED
    event = CompensationLedgerEntry.objects.get(
        event_type="REVERSED", related_source_id=original.pk
    )
    assert event.source_id == reversal.pk
    assert event.transaction_type == "REVERSAL"
    assert event.note == "Mistake"
    # original and reversal both retained, no delete
    assert CompensationAdjustment.objects.filter(pk=original.pk).exists()
    assert CompensationAdjustment.objects.filter(pk=reversal.pk).exists()


def test_append_only_database_model_and_queryset(setup):
    branch, _o, _owner, manager, employee, _oemp = setup
    adjustment(branch, employee, manager)
    entry = CompensationLedgerEntry.objects.first()
    assert entry is not None
    original_note = entry.note
    with pytest.raises(ConflictError):
        entry.note = "rewrite"
        entry.save()
    entry.refresh_from_db()
    assert entry.note == original_note
    with pytest.raises(ConflictError):
        entry.delete()
    with pytest.raises(ConflictError):
        CompensationLedgerEntry.objects.filter(pk=entry.pk).delete()
    with pytest.raises(ConflictError):
        CompensationLedgerEntry.objects.filter(pk=entry.pk).update(note="rewrite")
    assert CompensationLedgerEntry.objects.filter(pk=entry.pk).exists()


def test_mark_paid_payroll_period_requires_closed(setup):
    branch, _o, owner, manager, employee, _oemp = setup
    today = timezone.localdate()
    period_start = today - timedelta(days=today.day - 1)
    period = PayrollPeriod.objects.create(
        branch=branch,
        period_start=period_start,
        period_end=period_start + timedelta(days=27),
        status=PayrollStatus.APPROVED,
        currency="UZS",
        created_by=manager,
    )
    adj = adjustment(
        branch,
        employee,
        manager,
        type="BONUS",
        status=AdjustmentStatus.APPROVED,
        approved_by=owner,
        approved_at=timezone.now(),
        payroll_period=period,
        effective_date=today,
    )
    with pytest.raises(ConflictError):
        mark_adjustment_paid(actor=owner, adjustment=adj)
    period.status = PayrollStatus.CLOSED
    period.save(update_fields=["status", "updated_at"])
    paid = mark_adjustment_paid(actor=owner, adjustment=adj, note="payroll paid")
    assert paid.status == AdjustmentStatus.PAID
    event = CompensationLedgerEntry.objects.get(source_id=adj.pk, event_type="PAID")
    assert event.payroll_period_id == period.pk


def test_ledger_scope_filters_and_idor(setup):
    branch, other, owner, manager, employee, other_employee = setup
    inside = adjustment(branch, employee, manager)
    outside = adjustment(other, other_employee, other_employee)
    response = api(manager).get("/api/v1/compensation/ledger/")
    ids = {row["source_id"] for row in response.data["results"]}
    source_ids_inside = {row["source_id"] for row in response.data["results"]}
    assert str(inside.pk) in ids or str(inside.pk) in source_ids_inside
    assert str(outside.pk) not in ids
    assert str(outside.pk) not in source_ids_inside
    response = api(manager).get(f"/api/v1/compensation/ledger/?employee_id={other_employee.pk}")
    assert response.status_code == 403
    response = api(manager).get(f"/api/v1/compensation/ledger/?branch_id={other.pk}")
    assert response.status_code == 403
    response = api(employee).get(f"/api/v1/compensation/ledger/?employee_id={other_employee.pk}")
    assert response.status_code == 403
    response = api(owner).get(
        "/api/v1/compensation/ledger/?transaction_type=BONUS&event_type=CREATED"
    )
    ids = {row["source_id"] for row in response.data["results"]}
    assert str(inside.pk) in ids
    response = api(owner).get(
        "/api/v1/compensation/ledger/?date_from=2020-01-01&date_to=2030-01-01"
    )
    assert response.status_code == 200


def test_database_trigger_blocks_raw_update_delete(setup):
    from django.db import connection, transaction

    branch, _o, _owner, manager, employee, _oemp = setup
    adjustment(branch, employee, manager)
    entry = CompensationLedgerEntry.objects.first()
    assert entry is not None
    with pytest.raises(Exception, match="append-only"):
        with transaction.atomic():
            with connection.cursor() as cursor:
                cursor.execute(
                    "UPDATE compensation_ledger_entry SET note = %s WHERE id = %s",
                    ["raw rewrite", entry.pk],
                )
    with pytest.raises(Exception, match="append-only"):
        with transaction.atomic():
            with connection.cursor() as cursor:
                cursor.execute("DELETE FROM compensation_ledger_entry WHERE id = %s", [entry.pk])
