"""API views for attendance endpoints."""

from django.utils import timezone
from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import BranchMembership
from apps.attendance.models import (
    AttendanceEvent,
    AttendanceEventType,
    AttendanceRecord,
    GPSStatus,
)
from apps.attendance.selectors import get_active_break, shift_for_check_in
from apps.attendance.serializers import (
    AttendanceEventApprovalSerializer,
    AttendanceEventSerializer,
    AttendanceRecordSerializer,
    BreakEndSerializer,
    BreakRecordSerializer,
    BreakStartSerializer,
    CheckInResponseSerializer,
    CheckInSerializer,
    CheckOutResponseSerializer,
    CheckOutSerializer,
    SessionCalculationsSerializer,
)
from apps.attendance.services import (
    approve_event,
    create_attendance_record,
    finish_break,
    get_session_calculations,
    record_break,
    submit_attendance_event,
)
from common.exceptions.domain import PermissionDeniedError, ValidationError
from common.permissions.permissions import HasBranchAccess, IsManagerOrAbove
from common.permissions.roles import is_business_owner


class CheckInView(APIView):
    """Create or resume an attendance session with a check-in event."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        request=CheckInSerializer,
        responses={201: CheckInResponseSerializer, 400: None, 403: None, 409: None},
        description="Submit a check-in with GPS coordinates. Creates attendance record if needed.",
    )
    def post(self, request):
        serializer = CheckInSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        branch = data["_branch"]
        latitude = data.get("latitude")
        longitude = data.get("longitude")
        accuracy = data.get("gps_accuracy_meters")
        idempotency_key = data["idempotency_key"]
        shift_id = data.get("shift_id")
        gps_verified = data.get("_gps_verified", False)
        distance_meters = data.get("_distance_meters")

        from common.utils.dates import branch_local_date

        work_date = branch_local_date(branch)
        shift = shift_for_check_in(request.user, branch, work_date)
        if shift_id and (not shift or shift.pk != shift_id):
            raise ValidationError("Smena o‘zgardi. Sahifani yangilang.")

        # Create or get attendance record
        record = create_attendance_record(
            employee=request.user,
            branch=branch,
            work_date=work_date,
            idempotency_key=idempotency_key,
            shift=shift,
        )

        # Submit check-in event
        event = submit_attendance_event(
            record=record,
            event_type=AttendanceEventType.CHECK_IN,
            occurred_at=timezone.now(),
            idempotency_key=f"{idempotency_key}:in",
            latitude=latitude,
            longitude=longitude,
            gps_accuracy_meters=accuracy,
            gps_verified=gps_verified,
            distance_meters=distance_meters,
            gps_status=data.get("_gps_status"),
        )

        return Response(
            {
                "record": AttendanceRecordSerializer(record).data,
                "event": AttendanceEventSerializer(event).data,
            },
            status=status.HTTP_201_CREATED,
        )


class CheckOutView(APIView):
    """Submit a check-out event for an existing attendance session."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        request=CheckOutSerializer,
        responses={201: CheckOutResponseSerializer, 400: None, 403: None, 404: None, 409: None},
        description="Submit a check-out with GPS coordinates. Requires an open session.",
    )
    def post(self, request):
        serializer = CheckOutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        record = data["_record"]
        latitude = data.get("latitude")
        longitude = data.get("longitude")
        accuracy = data.get("gps_accuracy_meters")
        idempotency_key = data["idempotency_key"]
        gps_verified = data.get("_gps_verified", False)
        distance_meters = data.get("_distance_meters")

        # Employee can only check out their own sessions
        if record.employee_id != request.user.pk:
            is_privileged = is_business_owner(request.user)
            is_manager = BranchMembership.objects.filter(
                user=request.user,
                branch=record.branch,
                is_active=True,
                role__in=("MANAGER",),
            ).exists()
            if not (is_privileged or is_manager):
                raise PermissionDeniedError("You can only check out your own attendance sessions.")
            # The approver's device is not the employee's device: never store the
            # manager's coordinates as the employee's attendance location.
            latitude = longitude = accuracy = distance_meters = None
            gps_verified = False
            gps_status = GPSStatus.LOCATION_REVIEW_REQUIRED
        else:
            gps_status = data.get("_gps_status")

        event = submit_attendance_event(
            record=record,
            event_type=AttendanceEventType.CHECK_OUT,
            occurred_at=timezone.now(),
            idempotency_key=f"{idempotency_key}:out",
            latitude=latitude,
            longitude=longitude,
            gps_accuracy_meters=accuracy,
            gps_verified=gps_verified,
            distance_meters=distance_meters,
            gps_status=gps_status,
        )

        return Response(
            {
                "record": AttendanceRecordSerializer(record).data,
                "event": AttendanceEventSerializer(event).data,
            },
            status=status.HTTP_201_CREATED,
        )


class AttendanceEventApprovalView(APIView):
    """Manager approve/reject a pending attendance event."""

    permission_classes = [IsAuthenticated, IsManagerOrAbove]

    @extend_schema(
        request=AttendanceEventApprovalSerializer,
        responses={200: None, 400: None, 403: None, 404: None, 409: None},
        description="Approve, reject, or send for review a pending attendance event.",
    )
    def post(self, request, event_id):
        serializer = AttendanceEventApprovalSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        decision = serializer.validated_data["decision"]
        note = serializer.validated_data.get("note", "")
        excused_minutes = serializer.validated_data.get("excused_minutes")
        excuse_reason = serializer.validated_data.get("excuse_reason", "")

        try:
            event = AttendanceEvent.objects.select_related("record__branch").get(pk=event_id)
        except AttendanceEvent.DoesNotExist as exc:
            from rest_framework.exceptions import NotFound

            raise NotFound("Attendance event not found.") from exc

        # Set branch_id for permission check
        self.branch_id = event.record.branch_id

        # Check object permission
        self.check_object_permissions(request, event)

        approval = approve_event(
            event=event,
            approver=request.user,
            decision=decision,
            note=note,
            excused_minutes=excused_minutes,
            excuse_reason=excuse_reason,
        )
        event.refresh_from_db()
        event.record.refresh_from_db()

        return Response(
            {
                "approval": {
                    "id": str(approval.id),
                    "event_id": str(event.id),
                    "approver_id": str(approval.approver_id),
                    "decision": approval.decision,
                    "note": approval.note,
                    "created_at": approval.created_at,
                },
                "record": AttendanceRecordSerializer(event.record).data,
                "event": AttendanceEventSerializer(event).data,
            },
            status=status.HTTP_200_OK,
        )


class BreakStartView(APIView):
    """Start a break for an open attendance session (manager only)."""

    permission_classes = [IsAuthenticated, IsManagerOrAbove]

    @extend_schema(
        request=BreakStartSerializer,
        responses={201: BreakRecordSerializer, 400: None, 403: None, 404: None, 409: None},
        description="Record a break start. Manager action only.",
    )
    def post(self, request, attendance_id):
        serializer = BreakStartSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        is_paid = serializer.validated_data["is_paid"]
        notes = serializer.validated_data.get("notes", "")
        start_at = serializer.validated_data.get("start_at") or timezone.now()

        try:
            attendance = AttendanceRecord.objects.select_related("branch").get(pk=attendance_id)
        except AttendanceRecord.DoesNotExist as exc:
            from rest_framework.exceptions import NotFound

            raise NotFound("Attendance record not found.") from exc

        # Set branch_id for permission check
        self.branch_id = attendance.branch_id
        self.check_object_permissions(request, attendance)

        break_record = record_break(
            attendance=attendance,
            start_at=start_at,
            end_at=None,
            is_paid=is_paid,
            recorded_by=request.user,
            notes=notes,
        )

        return Response(BreakRecordSerializer(break_record).data, status=status.HTTP_201_CREATED)


class BreakEndView(APIView):
    """End an active break (manager only)."""

    permission_classes = [IsAuthenticated, IsManagerOrAbove]

    @extend_schema(
        request=BreakEndSerializer,
        responses={200: BreakRecordSerializer, 400: None, 403: None, 404: None, 409: None},
        description="End the active break for an attendance session.",
    )
    def post(self, request, attendance_id):
        serializer = BreakEndSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        end_at = serializer.validated_data["end_at"]

        try:
            attendance = AttendanceRecord.objects.select_related("branch").get(pk=attendance_id)
        except AttendanceRecord.DoesNotExist as exc:
            from rest_framework.exceptions import NotFound

            raise NotFound("Attendance record not found.") from exc

        active_break = get_active_break(attendance)
        if active_break is None:
            raise ValidationError("No active break found for this session.")

        # Set branch_id for permission check
        self.branch_id = attendance.branch_id
        self.check_object_permissions(request, attendance)

        break_record = finish_break(break_record=active_break, end_at=end_at, actor=request.user)

        return Response(BreakRecordSerializer(break_record).data, status=status.HTTP_200_OK)


class SessionCalculationsView(APIView):
    """Get calculations for a closed attendance session."""

    permission_classes = [IsAuthenticated, HasBranchAccess]

    @extend_schema(
        responses={200: SessionCalculationsSerializer, 403: None, 404: None},
        description=(
            "Returns worked minutes, paid break minutes, late minutes, "
            "cross-midnight minutes, and scheduled minutes."
        ),
    )
    def get(self, request, attendance_id):
        try:
            record = AttendanceRecord.objects.select_related("branch", "shift").get(
                pk=attendance_id
            )
        except AttendanceRecord.DoesNotExist as exc:
            from rest_framework.exceptions import NotFound

            raise NotFound("Attendance record not found.") from exc

        # Check object permission
        self.check_object_permissions(request, record)

        calculations = get_session_calculations(record)
        return Response(calculations, status=status.HTTP_200_OK)
