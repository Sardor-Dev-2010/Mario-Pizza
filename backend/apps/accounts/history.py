"""Read selectors for Employee 360 history sections (server-side filters only)."""

from django.db.models import Q, QuerySet

from apps.accounts.models import BranchMembership
from apps.attendance.models import AttendanceEvent, AttendanceRecord, BreakRecord
from apps.audit.models import AuditLog
from apps.productivity.models import ProductivityResult, ProductivitySnapshot
from apps.scheduling.models import Shift


def _date_filter(params: dict, field: str = "work_date") -> dict:
    filters: dict = {}
    if params.get("date_from"):
        filters[f"{field}__gte"] = params["date_from"]
    if params.get("date_to"):
        filters[f"{field}__lte"] = params["date_to"]
    return filters


def attendance_history(employee_id, params: dict) -> QuerySet[AttendanceRecord]:
    qs = AttendanceRecord.objects.filter(employee_id=employee_id, **_date_filter(params))
    if params.get("status") in AttendanceRecordStatusValues:
        qs = qs.filter(status=params["status"])
    return (
        qs.select_related("branch", "shift")
        .prefetch_related("events", "breaks")
        .order_by("-work_date", "-created_at")
    )


AttendanceRecordStatusValues = {"PENDING", "OPEN", "CLOSED", "REJECTED", "REVIEW"}


def shift_history(employee_id, params: dict) -> QuerySet[Shift]:
    qs = Shift.objects.filter(employee_id=employee_id, **_date_filter(params, "start__date"))
    return qs.select_related("schedule__branch", "template").order_by("-start")


def break_history(employee_id, params: dict) -> QuerySet[BreakRecord]:
    qs = BreakRecord.objects.filter(
        attendance__employee_id=employee_id, **_date_filter(params, "start_at__date")
    )
    return qs.select_related("attendance__branch", "recorded_by").order_by("-start_at")


def productivity_history(employee_id, params: dict) -> QuerySet[ProductivityResult]:
    qs = ProductivityResult.objects.filter(
        employee_id=employee_id, **_date_filter(params, "period_start__date")
    )
    return qs.select_related("metric", "shift").order_by("-period_start")


def productivity_snapshots(employee_id, params: dict) -> QuerySet[ProductivitySnapshot]:
    qs = ProductivitySnapshot.objects.filter(
        employee_id=employee_id, **_date_filter(params, "period_start__date")
    )
    return qs.select_related("metric", "branch").order_by("-calculated_at")


def activity_timeline(employee_id, limit: int = 50) -> list[dict]:
    """Chronological events from real AuditLog and domain records only."""
    employee_id_str = str(employee_id)
    items: list[dict] = []

    for entry in AuditLog.objects.filter(
        Q(entity_type="User", entity_id=employee_id_str) | Q(actor_id=employee_id)
    ).select_related("actor", "branch")[:limit]:
        items.append(
            {
                "at": entry.created_at,
                "type": entry.action,
                "label": entry.action.replace(".", " ").replace("_", " ").capitalize(),
                "detail": entry.payload,
                "source": "audit",
            }
        )

    for event in AttendanceEvent.objects.filter(record__employee_id=employee_id).select_related(
        "record__branch"
    )[:limit]:
        items.append(
            {
                "at": event.occurred_at,
                "type": f"attendance.{event.event_type.lower()}",
                "label": "Kelish yuborildi"
                if event.event_type == "CHECK_IN"
                else "Ketish yuborildi",
                "detail": {"status": event.status, "gps_verified": event.gps_verified},
                "source": "attendance",
            }
        )

    for break_record in BreakRecord.objects.filter(
        attendance__employee_id=employee_id
    ).select_related("attendance__branch")[:limit]:
        items.append(
            {
                "at": break_record.start_at,
                "type": "break.started",
                "label": "Tanaffus boshlandi",
                "detail": {"is_paid": break_record.is_paid},
                "source": "break",
            }
        )
        if break_record.end_at:
            items.append(
                {
                    "at": break_record.end_at,
                    "type": "break.finished",
                    "label": "Tanaffus tugatildi",
                    "detail": {},
                    "source": "break",
                }
            )

    for shift in Shift.objects.filter(employee_id=employee_id).select_related("schedule__branch")[
        :limit
    ]:
        items.append(
            {
                "at": shift.created_at,
                "type": "shift.assigned",
                "label": "Smena tayinlandi",
                "detail": {"start": str(shift.start), "end": str(shift.end)},
                "source": "shift",
            }
        )

    for membership in BranchMembership.objects.filter(user_id=employee_id).select_related("branch")[
        :limit
    ]:
        items.append(
            {
                "at": membership.created_at,
                "type": "branch.assigned",
                "label": "Filialga biriktirildi",
                "detail": {"branch": membership.branch.name, "role": membership.role},
                "source": "membership",
            }
        )

    return sorted(items, key=lambda item: item["at"], reverse=True)[:limit]
