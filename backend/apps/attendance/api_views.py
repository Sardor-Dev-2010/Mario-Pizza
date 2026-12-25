"""Attendance read endpoints, approval aliases and dashboard summary."""

from datetime import timedelta
from decimal import Decimal

from django.utils import timezone
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import serializers, status
from rest_framework.exceptions import NotFound
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import Role
from apps.attendance.api_serializers import (
    AttendanceEventDetailSerializer,
    AttendanceLocationSerializer,
    AttendanceRecordDetailSerializer,
    AttendanceRejectSerializer,
    AttendanceSummarySerializer,
    ExcuseRequestCreateSerializer,
    ExcuseRequestSerializer,
    ExcuseReviewSerializer,
)
from apps.attendance.models import (
    ApprovalDecision,
    AttendanceEvent,
    AttendanceEventStatus,
    AttendanceRecord,
    AttendanceRecordStatus,
    ExcuseRequest,
)
from apps.attendance.selectors import (
    get_active_break,
    get_approved_check_in,
    get_approved_check_out,
    shift_for_check_in,
)
from apps.attendance.serializers import AttendanceRecordSerializer
from apps.attendance.services import (
    approve_event,
    calculate_fined_late_minutes,
    calculate_late_minutes,
    calculate_worked_minutes,
    cancel_excuse_request,
    create_excuse_request,
    review_excuse_request,
)
from apps.branches.models import Branch
from apps.branches.selectors import get_active_branch_ids, get_manager_branch_ids
from apps.notifications.models import Notification
from apps.scheduling.models import Shift, ShiftStatus
from common.api import paginated_response
from common.exceptions.domain import ValidationError
from common.permissions.permissions import IsManagerOrAbove
from common.permissions.roles import is_business_owner


def _scoped_records(user):
    """Employees see own records; managers see their branches; admins see all."""
    if is_business_owner(user):
        return AttendanceRecord.objects.all()
    if user.role == Role.MANAGER:
        ids = get_manager_branch_ids(user)
        return AttendanceRecord.objects.filter(branch_id__in=ids)
    return AttendanceRecord.objects.filter(employee=user)


class AttendanceRecordListView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        parameters=[
            OpenApiParameter("branch_id", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("employee_id", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("status", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("date_from", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("date_to", str, location=OpenApiParameter.QUERY),
        ],
        responses={200: AttendanceRecordSerializer(many=True)},
        description="Returns attendance records visible in the caller's authorization scope.",
    )
    def get(self, request):
        qs = _scoped_records(request.user).select_related("employee", "branch", "shift")
        for key, lookup in (
            ("branch_id", "branch_id"),
            ("employee_id", "employee_id"),
            ("status", "status"),
        ):
            value = request.query_params.get(key, "").strip()
            if value:
                qs = qs.filter(**{lookup: value})
        date_from = request.query_params.get("date_from", "").strip()
        date_to = request.query_params.get("date_to", "").strip()
        if date_from:
            qs = qs.filter(work_date__gte=date_from)
        if date_to:
            qs = qs.filter(work_date__lte=date_to)
        return paginated_response(
            request, qs.order_by("-work_date", "-created_at"), AttendanceRecordSerializer
        )


class AttendanceRecordDetailView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        responses={200: AttendanceRecordDetailSerializer, 404: None},
        description="Returns an attendance record with events and breaks.",
    )
    def get(self, request, record_id):
        record = _scoped_records(request.user).filter(pk=record_id).first()
        if record is None:
            raise NotFound("Attendance record not found.")
        return Response(AttendanceRecordDetailSerializer(record).data)


class PendingEventsListView(APIView):
    permission_classes = [IsAuthenticated, IsManagerOrAbove]

    @extend_schema(
        responses={200: AttendanceEventDetailSerializer(many=True), 403: None},
        description="Returns pending attendance events in authorized branches with GPS details.",
    )
    def get(self, request):
        if is_business_owner(request.user):
            qs = AttendanceEvent.objects.all()
        else:
            qs = AttendanceEvent.objects.filter(
                record__branch_id__in=get_manager_branch_ids(request.user)
            )
        qs = qs.filter(status=AttendanceEventStatus.PENDING).select_related(
            "record__employee", "record__branch"
        )
        serializer = AttendanceEventDetailSerializer(qs.order_by("occurred_at"), many=True)
        return Response(serializer.data)


class AttendanceRejectView(APIView):
    """Reject a pending event (alias using the shared approval service)."""

    permission_classes = [IsAuthenticated, IsManagerOrAbove]

    @extend_schema(
        request=AttendanceRejectSerializer,
        responses={200: AttendanceEventDetailSerializer, 403: None, 404: None, 409: None},
        description="Rejects a pending attendance event.",
    )
    def post(self, request, event_id):
        event = AttendanceEvent.objects.select_related("record__branch").filter(pk=event_id).first()
        if event is None:
            raise NotFound("Attendance event not found.")
        self.check_object_permissions(request, event)
        serializer = AttendanceRejectSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        approve_event(
            event=event,
            approver=request.user,
            decision=ApprovalDecision.REJECTED,
            note=serializer.validated_data.get("note", ""),
        )
        event.refresh_from_db()
        return Response(AttendanceEventDetailSerializer(event).data, status=status.HTTP_200_OK)


class AttendanceSummaryView(APIView):
    """Single-request dashboard payload for the current employee."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        responses={200: AttendanceSummarySerializer},
        description=(
            "Returns the current user's attendance state, shift, calculations "
            "and dashboard counters."
        ),
    )
    def get(self, request):
        from common.utils.dates import branch_local_date

        user = request.user
        fallback_branch = (
            Branch.objects.filter(id__in=get_active_branch_ids(user)).order_by("name").first()
        )
        today = branch_local_date(fallback_branch) if fallback_branch else timezone.localdate()
        record = (
            AttendanceRecord.objects.filter(employee=user, work_date=today)
            .exclude(status=AttendanceRecordStatus.REJECTED)
            .order_by("-created_at")
            .select_related("branch", "shift")
            .first()
        )
        upcoming = Shift.objects.filter(
            employee=user, start__gte=timezone.now(), status=ShiftStatus.SCHEDULED
        ).order_by("start")
        unread = Notification.objects.filter(recipient=user, read_at__isnull=True).count()

        check_in = get_approved_check_in(record) if record else None
        check_out = get_approved_check_out(record) if record else None
        pending_in = (
            record.events.filter(
                event_type="CHECK_IN", status=AttendanceEventStatus.PENDING
            ).exists()
            if record
            else False
        )
        pending_out = (
            record.events.filter(
                event_type="CHECK_OUT", status=AttendanceEventStatus.PENDING
            ).exists()
            if record
            else False
        )
        recent = (
            AttendanceRecord.objects.filter(employee=user)
            .exclude(pk=record.pk if record else None)
            .order_by("-work_date")[:5]
        )
        # The branch on today's record is preferred. Before the first check-in
        # there is no record, so the active membership is used instead.
        resolved_branch = record.branch if record else fallback_branch
        shift = record.shift if record else shift_for_check_in(user, resolved_branch, today)
        data = {
            "has_record": record is not None,
            "record_id": record.pk if record else None,
            "status": record.status if record else "NONE",
            "work_date": today,
            "shift_id": shift.pk if shift else None,
            "shift_start": shift.start if shift else None,
            "shift_end": shift.end if shift else None,
            "check_in": check_in,
            "check_out": check_out,
            "check_in_pending": pending_in,
            "check_out_pending": pending_out,
            "worked_minutes": calculate_worked_minutes(record) if record else "0.00",
            "late_minutes": calculate_late_minutes(record) if record else "0.00",
            "excused_minutes": (
                Decimal(record.excused_minutes or 0).quantize(Decimal("0.01"))
                if record
                else Decimal("0.00")
            ),
            "excused_until": (record.excused_until if record else None),
            "fined_late_minutes": (
                calculate_fined_late_minutes(record) if record else Decimal("0.00")
            ),
            "active_break": get_active_break(record) if record else None,
            "branch_id": resolved_branch.pk if resolved_branch else None,
            "branch_name": resolved_branch.name if resolved_branch else None,
            "unread_notifications": unread,
            "upcoming_shifts": upcoming.count(),
            "recent_attendance": recent,
        }
        return Response(AttendanceSummarySerializer(data).data)


class OnlineTrackingSerializer(serializers.Serializer):
    """Schema-only serializer for the online tracking snapshot response."""

    checked_at = serializers.DateTimeField()
    rows = serializers.ListField(child=serializers.DictField())


class OnlineTrackingView(APIView):
    """Today's attendance/GPS events for manager+ panels. No live map or invented presence."""

    permission_classes = [IsAuthenticated, IsManagerOrAbove]
    serializer_class = OnlineTrackingSerializer

    def get(self, request):
        from common.utils.dates import branch_local_date

        now = timezone.now()
        records = (
            _scoped_records(request.user)
            .filter(
                work_date__range=(now.date() - timedelta(days=1), now.date() + timedelta(days=1)),
                employee__is_active=True,
            )
            .select_related("employee", "branch")
            .order_by("employee__full_name")
        )
        fresh_after = now - timedelta(minutes=10)
        rows = []
        for record in records:
            if record.work_date != branch_local_date(record.branch, now):
                continue
            sharing = record.status == AttendanceRecordStatus.OPEN and record.location_sharing
            event = AttendanceEvent.objects.filter(record=record).order_by("-occurred_at").first()
            live = (
                sharing
                and record.last_location_at is not None
                and record.last_location_at >= fresh_after
                and record.last_latitude is not None
                and record.last_longitude is not None
            )
            rows.append(
                {
                    "employee_id": str(record.employee_id),
                    "full_name": record.employee.full_name,
                    "branch_name": record.branch.name,
                    "session_status": record.status,
                    "open_session": record.status == AttendanceRecordStatus.OPEN,
                    "location_sharing": sharing,
                    "live_location": (
                        {
                            "latitude": float(record.last_latitude),
                            "longitude": float(record.last_longitude),
                            "accuracy_meters": record.last_accuracy_meters,
                            "updated_at": record.last_location_at,
                        }
                        if live
                        else None
                    ),
                    "latest_event": (
                        {
                            "event_type": event.event_type,
                            "event_status": event.status,
                            "gps_status": event.gps_status,
                            "latitude": float(event.latitude)
                            if event.latitude is not None
                            else None,
                            "longitude": (
                                float(event.longitude) if event.longitude is not None else None
                            ),
                            "occurred_at": event.occurred_at,
                        }
                        if event
                        else None
                    ),
                }
            )

        # Staff who are scheduled today but have no attendance record yet still
        # appear, so an empty table is never mistaken for "nobody works today".
        from apps.scheduling.models import Shift, ShiftStatus

        seen = {row["employee_id"] for row in rows}
        shifts = (
            Shift.objects.filter(
                start__date=now.date(), status=ShiftStatus.SCHEDULED, employee__is_active=True
            )
            .select_related("employee", "schedule__branch")
            .order_by("employee__full_name", "start")
        )
        if not is_business_owner(request.user):
            shifts = shifts.filter(schedule__branch_id__in=get_manager_branch_ids(request.user))
        for shift in shifts:
            employee_id = str(shift.employee_id)
            if employee_id in seen:
                continue
            seen.add(employee_id)
            rows.append(
                {
                    "employee_id": employee_id,
                    "full_name": shift.employee.full_name,
                    "branch_name": shift.schedule.branch.name,
                    "session_status": "NO_RECORD",
                    "open_session": False,
                    "location_sharing": False,
                    "live_location": None,
                    "latest_event": None,
                    "shift_start": shift.start,
                    "shift_end": shift.end,
                }
            )
        return Response({"checked_at": timezone.now(), "rows": rows})


class AttendanceLocationView(APIView):
    """Employee turns live location sharing on or off for their open session."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        request=AttendanceLocationSerializer,
        responses={200: None, 400: None, 404: None},
        description="Share the current coordinates (or stop sharing) while checked in.",
    )
    def post(self, request, attendance_id):
        record = AttendanceRecord.objects.filter(pk=attendance_id, employee=request.user).first()
        if record is None:
            raise NotFound("Attendance record not found.")
        if record.status != AttendanceRecordStatus.OPEN:
            raise ValidationError("Jonli joylashuv faqat ochiq davomat sessiyasida ishlaydi.")
        serializer = AttendanceLocationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        record.location_sharing = data["sharing"]
        if data["sharing"] and data.get("latitude") is not None:
            record.last_latitude = data["latitude"]
            record.last_longitude = data["longitude"]
            record.last_accuracy_meters = data.get("accuracy_meters")
            record.last_location_at = timezone.now()
        if not data["sharing"]:
            record.last_latitude = None
            record.last_longitude = None
            record.last_accuracy_meters = None
            record.last_location_at = None
        record.save(
            update_fields=[
                "location_sharing",
                "last_latitude",
                "last_longitude",
                "last_accuracy_meters",
                "last_location_at",
                "updated_at",
            ]
        )
        return Response(
            {
                "sharing": record.location_sharing,
                "latitude": float(record.last_latitude)
                if record.last_latitude is not None
                else None,
                "longitude": float(record.last_longitude)
                if record.last_longitude is not None
                else None,
                "accuracy_meters": record.last_accuracy_meters,
                "updated_at": record.last_location_at,
            }
        )


class ExcuseRequestListView(APIView):
    """Permission requests: employees create/read their own, managers their branches."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        parameters=[
            OpenApiParameter("status", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("branch_id", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("work_date", str, location=OpenApiParameter.QUERY),
        ],
        responses={200: ExcuseRequestSerializer(many=True)},
        description="Lists permission requests visible in the caller's scope.",
    )
    def get(self, request):
        qs = ExcuseRequest.objects.select_related("employee", "branch", "reviewed_by")
        if is_business_owner(request.user):
            pass
        elif request.user.role == Role.MANAGER:
            qs = qs.filter(branch_id__in=get_manager_branch_ids(request.user))
        else:
            qs = qs.filter(employee=request.user)
        # Managers also see everyone in their branches; "mine" narrows to self.
        if request.query_params.get("mine") in {"1", "true", "yes"}:
            qs = qs.filter(employee=request.user)
        for key, lookup in (
            ("status", "status"),
            ("branch_id", "branch_id"),
            ("work_date", "work_date"),
        ):
            value = request.query_params.get(key, "").strip()
            if value:
                qs = qs.filter(**{lookup: value})
        return paginated_response(
            request, qs.order_by("-work_date", "-created_at"), ExcuseRequestSerializer
        )

    @extend_schema(
        request=ExcuseRequestCreateSerializer,
        responses={201: ExcuseRequestSerializer, 400: None, 403: None, 409: None},
        description="Employee asks for permission minutes on one work day.",
    )
    def post(self, request):
        serializer = ExcuseRequestCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        branch = Branch.objects.filter(pk=data["branch_id"]).first()
        if branch is None:
            raise NotFound("Branch not found.")
        excuse = create_excuse_request(
            employee=request.user,
            branch=branch,
            work_date=data["work_date"],
            minutes=data["minutes"],
            reason=data["reason"],
        )
        return Response(ExcuseRequestSerializer(excuse).data, status=status.HTTP_201_CREATED)


class ExcuseRequestCancelView(APIView):
    """The employee withdraws their own pending request."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        request=None,
        responses={200: ExcuseRequestSerializer, 403: None, 404: None, 409: None},
    )
    def post(self, request, pk):
        excuse = ExcuseRequest.objects.select_related("employee", "branch").filter(pk=pk).first()
        if excuse is None:
            raise NotFound("Permission request not found.")
        excuse = cancel_excuse_request(request=excuse, actor=request.user)
        return Response(ExcuseRequestSerializer(excuse).data)


class ExcuseRequestReviewView(APIView):
    """A branch manager approves or rejects a permission request."""

    permission_classes = [IsAuthenticated, IsManagerOrAbove]

    @extend_schema(
        request=ExcuseReviewSerializer,
        responses={200: ExcuseRequestSerializer, 400: None, 403: None, 404: None, 409: None},
        description="Approve or reject; an approved request waives fines for its minutes.",
    )
    def post(self, request, pk):
        serializer = ExcuseReviewSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        excuse = review_excuse_request(
            request_id=pk,
            actor=request.user,
            decision=serializer.validated_data["decision"],
            note=serializer.validated_data.get("note", ""),
        )
        excuse.refresh_from_db()
        return Response(ExcuseRequestSerializer(excuse).data)
