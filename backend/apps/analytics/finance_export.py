"""Real XLSX export for the unified finance report (no invented amounts)."""

from __future__ import annotations

from datetime import date
from io import BytesIO

from django.db.models import Q
from openpyxl import Workbook
from openpyxl.styles import Alignment, Font

from apps.accounts.models import User
from apps.advances.models import Advance
from apps.branches.selectors import get_manager_branch_ids
from apps.compensation.models import CompensationAdjustment, PayrollRecord
from common.exceptions.domain import ValidationError
from common.permissions.roles import is_business_owner

HEADERS = ["Hisobot turi", "Sana", "Xodim", "Miqdor", "Valyuta", "Holat", "Izoh"]


def _branch_filter(user: User) -> Q:
    if is_business_owner(user):
        return Q()
    if user.role == "MANAGER":
        return Q(branch_id__in=get_manager_branch_ids(user))
    return Q(employee_id=user.pk)


def finance_date_bounds(
    date_from: str | None, date_to: str | None
) -> tuple[date | None, date | None]:
    def parse(value: str | None) -> date | None:
        if value is None or value == "":
            return None
        try:
            return date.fromisoformat(value)
        except (ValueError, TypeError) as exc:
            raise ValidationError("Sanani YYYY-MM-DD shaklida kiriting.") from exc

    start, end = parse(date_from), parse(date_to)
    if start and end and start > end:
        raise ValidationError("Boshlanish sanasi tugash sanasidan keyin bo‘lishi mumkin emas.")
    return start, end


def build_finance_xlsx(
    *, user: User, date_from: str | None = None, date_to: str | None = None
) -> bytes:
    start, end = finance_date_bounds(date_from, date_to)
    scope = _branch_filter(user)
    rows: list[list[str]] = []

    payroll = (
        PayrollRecord.objects.filter(scope)
        .select_related("employee", "branch", "payroll_period")
        .order_by("-created_at")
    )
    if start:
        payroll = payroll.filter(payroll_period__period_start__gte=start)
    if end:
        payroll = payroll.filter(payroll_period__period_start__lte=end)
    for record in payroll:
        rows.append(
            [
                "Maosh",
                str(record.payroll_period.period_start),
                record.employee.full_name,
                str(record.net_amount),
                record.currency,
                record.payroll_period.status,
                "Hisoblangan maosh",
            ]
        )

    adjustments = (
        CompensationAdjustment.objects.filter(scope)
        .select_related("employee", "branch")
        .order_by("-effective_date")
    )
    if start:
        adjustments = adjustments.filter(effective_date__gte=start)
    if end:
        adjustments = adjustments.filter(effective_date__lte=end)
    for item in adjustments:
        label = "Bonus" if item.adjustment_type == "BONUS" else "Jarima"
        if item.adjustment_type == "DEDUCTION" and item.reason_code == "ADVANCE":
            label = "Avans ushlanmasi"
        rows.append(
            [
                label,
                str(item.effective_date),
                item.employee.full_name,
                str(item.amount),
                item.currency,
                item.status,
                item.reason,
            ]
        )

    advances = (
        Advance.objects.filter(scope).select_related("employee", "branch").order_by("-advance_date")
    )
    if start:
        advances = advances.filter(advance_date__gte=start)
    if end:
        advances = advances.filter(advance_date__lte=end)
    for item in advances:
        rows.append(
            [
                "Avans",
                str(item.advance_date),
                item.employee.full_name,
                str(item.amount),
                item.currency,
                item.status,
                item.description or "Avans",
            ]
        )

    rows.sort(key=lambda row: row[1], reverse=True)

    workbook = Workbook()
    sheet = workbook.active
    sheet.title = "Hisobotlar"
    sheet.append(HEADERS)
    for cell in sheet[1]:
        cell.font = Font(bold=True)
        cell.alignment = Alignment(horizontal="left")
    for row in rows:
        sheet.append(row)
    for column, width in zip("ABCDEFG", (16, 14, 26, 16, 10, 18, 48), strict=True):
        sheet.column_dimensions[column].width = width
    sheet.freeze_panes = "A2"

    output = BytesIO()
    workbook.save(output)
    return output.getvalue()
