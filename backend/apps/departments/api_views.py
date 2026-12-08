"""Department API: OWNER global, MANAGER own branches only, EMPLOYEE none.

Business logic stays in the view helpers; every write is audited. Soft delete
(is_active=False) is the only removal path.
"""

from django.db import IntegrityError, transaction
from django.db.models import Count, Q
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import status
from rest_framework.exceptions import NotFound, PermissionDenied
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import Role
from apps.audit.services import record_audit_event
from apps.branches.selectors import get_manager_branch_ids
from apps.departments.models import Department
from apps.departments.serializers import DepartmentSerializer, DepartmentWriteSerializer
from common.api import paginated_response
from common.exceptions.domain import ConflictError, ValidationError
from common.permissions.permissions import IsManagerOrAbove
from common.permissions.roles import is_business_owner

ORDERING_FIELDS = {
    "name",
    "-name",
    "created_at",
    "-created_at",
    "updated_at",
    "-updated_at",
}


def _visible(user) -> tuple[Q, dict]:
    """Return (filter, order mapping) scope for the caller."""
    if is_business_owner(user):
        return Q(), {}
    if user.role == Role.MANAGER:
        # Managers read own-branch departments plus company-wide ones.
        return Q(branch_id__in=get_manager_branch_ids(user)) | Q(branch__isnull=True), {}
    return Q(pk__in=[]), {}


def _assert_write_scope(user, branch) -> None:
    """OWNER: any branch (including global). MANAGER: own branches only."""
    if is_business_owner(user):
        return
    if user.role != Role.MANAGER:
        raise PermissionDenied("Department write access denied.")
    if branch is None or branch.pk not in get_manager_branch_ids(user):
        raise PermissionDenied("Branch is outside manager scope.")


def _base_queryset():
    return Department.objects.annotate(employee_count=Count("employee_profiles", distinct=True))


def _validate_unique(*, name: str, branch, instance: Department | None = None) -> None:
    scope = Q(branch=branch) if branch is not None else Q(branch__isnull=True)
    duplicates = Department.objects.filter(scope, name__iexact=name, is_active=True)
    if instance is not None:
        duplicates = duplicates.exclude(pk=instance.pk)
    if duplicates.exists():
        raise ConflictError("An active department with this name already exists in this scope.")


def _apply_ordering(queryset, raw: str | None):
    value = (raw or "-created_at").strip()
    if value not in ORDERING_FIELDS:
        raise ValidationError("Invalid ordering field.")
    return queryset.order_by(value, "pk")


class DepartmentListView(APIView):
    permission_classes = [IsAuthenticated, IsManagerOrAbove]

    @extend_schema(
        parameters=[
            OpenApiParameter("search", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("branch_id", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("is_active", bool, location=OpenApiParameter.QUERY),
            OpenApiParameter("ordering", str, location=OpenApiParameter.QUERY),
        ],
        responses={200: DepartmentSerializer(many=True)},
        description="Departments in the caller's scope (OWNER global, MANAGER own branches).",
    )
    def get(self, request):
        scope_filter, _ = _visible(request.user)
        qs = _base_queryset().filter(scope_filter)

        search = (request.query_params.get("search") or "").strip()
        if search:
            qs = qs.filter(Q(name__icontains=search) | Q(description__icontains=search))

        branch_id = (request.query_params.get("branch_id") or "").strip()
        if branch_id:
            allowed = (
                None
                if is_business_owner(request.user)
                else {str(value) for value in get_manager_branch_ids(request.user)}
            )
            if allowed is not None and branch_id not in allowed:
                raise PermissionDenied("Branch is outside manager scope.")
            qs = qs.filter(branch_id=branch_id)

        is_active = (request.query_params.get("is_active") or "").strip().lower()
        if is_active in ("true", "1"):
            qs = qs.filter(is_active=True)
        elif is_active in ("false", "0"):
            qs = qs.filter(is_active=False)

        qs = _apply_ordering(qs, request.query_params.get("ordering"))
        return paginated_response(request, qs, DepartmentSerializer)

    @extend_schema(request=DepartmentWriteSerializer, responses={201: DepartmentSerializer})
    def post(self, request):
        serializer = DepartmentWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        branch = None
        if data.get("branch") is not None:
            from apps.branches.models import Branch

            branch = Branch.objects.filter(pk=data["branch"]).first()
            if branch is None:
                raise ValidationError("Branch not found.")
        _assert_write_scope(request.user, branch)
        name = data["name"].strip()
        if not name:
            raise ValidationError("Department name cannot be empty.")
        _validate_unique(name=name, branch=branch)

        department = Department(
            name=name,
            description=(data.get("description") or "").strip(),
            branch=branch,
            is_active=data.get("is_active", True),
        )
        try:
            with transaction.atomic():
                department.full_clean()
                department.save()
        except IntegrityError as exc:
            raise ConflictError("An active department with this name already exists.") from exc
        record_audit_event(
            actor=request.user,
            action="department.created",
            entity_type="Department",
            entity_id=str(department.pk),
            payload={"name": department.name, "branch_id": str(department.branch_id)},
            branch=department.branch,
        )
        return Response(
            DepartmentSerializer(_base_queryset().get(pk=department.pk)).data,
            status=status.HTTP_201_CREATED,
        )


class DepartmentDetailView(APIView):
    permission_classes = [IsAuthenticated, IsManagerOrAbove]

    def get_object(self, user, pk) -> Department:
        scope_filter, _ = _visible(user)
        obj = _base_queryset().filter(scope_filter, pk=pk).first()
        if obj is None:
            raise NotFound("Department not found.")
        return obj

    @extend_schema(responses={200: DepartmentSerializer})
    def get(self, request, pk):
        return Response(DepartmentSerializer(self.get_object(request.user, pk)).data)

    @extend_schema(request=DepartmentWriteSerializer, responses={200: DepartmentSerializer})
    def patch(self, request, pk):
        department = self.get_object(request.user, pk)
        serializer = DepartmentWriteSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        new_branch = department.branch
        if "branch" in data:
            if data["branch"] is None:
                new_branch = None
            else:
                from apps.branches.models import Branch

                new_branch = Branch.objects.filter(pk=data["branch"]).first()
                if new_branch is None:
                    raise ValidationError("Branch not found.")
        # Scope check covers both the current and the target branch.
        _assert_write_scope(request.user, department.branch)
        _assert_write_scope(request.user, new_branch)

        new_name = data.get("name", department.name).strip()
        if not new_name:
            raise ValidationError("Department name cannot be empty.")
        _validate_unique(name=new_name, branch=new_branch, instance=department)

        department.name = new_name
        if "description" in data:
            department.description = (data.get("description") or "").strip()
        department.branch = new_branch
        if "is_active" in data:
            department.is_active = data["is_active"]
        try:
            with transaction.atomic():
                department.full_clean()
                department.save()
        except IntegrityError as exc:
            raise ConflictError("An active department with this name already exists.") from exc
        record_audit_event(
            actor=request.user,
            action="department.updated",
            entity_type="Department",
            entity_id=str(department.pk),
            payload={"name": department.name, "is_active": department.is_active},
            branch=department.branch,
        )
        return Response(DepartmentSerializer(self.get_object(request.user, pk)).data)

    @extend_schema(
        responses={200: DepartmentSerializer}, description="Soft delete (is_active=false)."
    )
    def delete(self, request, pk):
        department = self.get_object(request.user, pk)
        _assert_write_scope(request.user, department.branch)
        if department.is_active:
            department.is_active = False
            department.full_clean()
            department.save(update_fields=["is_active", "updated_at"])
            record_audit_event(
                actor=request.user,
                action="department.deactivated",
                entity_type="Department",
                entity_id=str(department.pk),
                payload={"name": department.name},
                branch=department.branch,
            )
        return Response(DepartmentSerializer(self.get_object(request.user, pk)).data)
