"""Invitation management API (OWNER / MANAGER only)."""

from django.conf import settings
from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.serializers import CharField, Serializer
from rest_framework.views import APIView

from apps.accounts.models import InvitationStatus
from apps.accounts.selectors import get_employee_for_user
from apps.accounts.services.invitations import issue_invitation, revoke_invitation
from common.exceptions.domain import DomainError


class InvitationResponseSerializer(Serializer):
    invitation_status = CharField()
    invitation_url = CharField()
    expires_at = CharField()
    raw_token = CharField(help_text="Returned once; store securely, never logged.")


class EmployeeInvitationView(APIView):
    permission_classes = [IsAuthenticated]
    serializer_class = InvitationResponseSerializer

    @extend_schema(
        responses={200: InvitationResponseSerializer, 403: None, 404: None},
        description="Issue or reissue a one-time invitation for an existing EMPLOYEE.",
    )
    def post(self, request, employee_id):
        employee = get_employee_for_user(request.user, employee_id)
        if employee is None:
            return Response({"detail": "Employee not found."}, status=status.HTTP_404_NOT_FOUND)
        branch_id = request.data.get("branch_id")
        if not branch_id:
            membership = employee.branch_memberships.filter(is_active=True).first()
            branch_id = membership.branch_id if membership else None
        if not branch_id:
            return Response({"detail": "Branch is required."}, status=status.HTTP_400_BAD_REQUEST)
        try:
            record, raw = issue_invitation(
                actor=request.user, employee=employee, branch_id=branch_id
            )
        except DomainError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_403_FORBIDDEN)
        return Response(
            {
                "invitation_status": record.status,
                "invitation_url": (
                    f"https://t.me/{settings.TELEGRAM_BOT_USERNAME}?startapp={raw}"
                    if settings.TELEGRAM_BOT_USERNAME
                    # Without a bot the token cannot be redeemed: never hand out
                    # a dead web link. The raw token is returned for manual delivery.
                    else ""
                ),
                "expires_at": record.expires_at.isoformat(),
                "raw_token": raw,
            }
        )

    @extend_schema(responses={200: None}, description="Revoke an employee invitation.")
    def delete(self, request, employee_id):
        employee = get_employee_for_user(request.user, employee_id)
        if employee is None:
            return Response({"detail": "Employee not found."}, status=status.HTTP_404_NOT_FOUND)
        try:
            revoke_invitation(actor=request.user, employee=employee)
        except DomainError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_403_FORBIDDEN)
        return Response({"detail": "Invitation revoked."})


class InvitationStatusSerializer(Serializer):
    invitation_status = CharField()


class InvitationStatusView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: InvitationStatusSerializer})
    def get(self, request, employee_id):
        employee = get_employee_for_user(request.user, employee_id)
        if employee is None:
            return Response({"detail": "Employee not found."}, status=status.HTTP_404_NOT_FOUND)
        record = getattr(employee, "invitation", None)
        state = record.status if record else InvitationStatus.PENDING_INVITATION
        return Response({"invitation_status": state})
