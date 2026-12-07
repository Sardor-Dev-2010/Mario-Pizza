"""Centralized Employee 360 metrics — single source of truth for profile statistics.

All calculations reuse attendance domain services. No second implementation of worked-time
or lateness logic exists here.
"""

from datetime import date
from decimal import Decimal

from apps.attendance.models import AttendanceRecord, AttendanceRecordStatus
from apps.attendance.services import calculate_late_minutes, calculate_worked_minutes


def _decimal(value) -> Decimal:
    return Decimal(str(value or 0))


def calculate_employee_overview(
    employee_id, date_from: date, date_to: date, branch_ids: set | None = None
) -> dict:
    """Aggregate real attendance records for one employee in one pass."""
    records_query = AttendanceRecord.objects.filter(
        employee_id=employee_id, work_date__gte=date_from, work_date__lte=date_to
    )
    if branch_ids is not None:
        records_query = records_query.filter(branch_id__in=branch_ids)
    records = (
        records_query.select_related("branch", "shift")
        .prefetch_related("events", "breaks")
        .order_by("work_date")
    )

    worked = Decimal("0.00")
    late_minutes = Decimal("0.00")
    attendance_days = 0
    late_arrivals = 0
    absences = 0
    completed_shifts = 0
    break_minutes = Decimal("0.00")

    for record in records:
        record_worked = calculate_worked_minutes(record)
        record_late = calculate_late_minutes(record)
        worked += _decimal(record_worked)
        late_minutes += _decimal(record_late)
        if record.status != AttendanceRecordStatus.REJECTED:
            attendance_days += 1
        if record.status == AttendanceRecordStatus.REJECTED:
            absences += 1
        if record.status == AttendanceRecordStatus.CLOSED:
            completed_shifts += 1
        if record_late > 0:
            late_arrivals += 1
        for break_record in record.breaks.all():
            end = break_record.end_at
            if end is not None:
                start = break_record.start_at
                if end > start:
                    break_minutes += Decimal(str((end - start).total_seconds() / 60))

    average = (
        (worked / attendance_days).quantize(Decimal("0.01")) if attendance_days else Decimal("0.00")
    )
    return {
        "date_from": date_from,
        "date_to": date_to,
        "worked_minutes": worked.quantize(Decimal("0.01")),
        "worked_hours": (worked / 60).quantize(Decimal("0.01")),
        "attendance_days": attendance_days,
        "late_arrivals": late_arrivals,
        "late_minutes": late_minutes.quantize(Decimal("0.01")),
        "absence_count": absences,
        "completed_shifts": completed_shifts,
        "break_minutes": break_minutes.quantize(Decimal("0.01")),
        "average_worked_minutes": average,
        "has_data": records.exists(),
    }
