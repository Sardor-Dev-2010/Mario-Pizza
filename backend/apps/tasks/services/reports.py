"""Task reports using database aggregation; operational metrics only."""

from django.db.models import Count, Q
from django.utils import timezone

from apps.accounts.models import Role, User
from apps.branches.selectors import get_manager_branch_ids
from apps.tasks.models import Task, TaskStatus
from common.exceptions.domain import PermissionDeniedError
from common.permissions.roles import is_business_owner


def _scoped(user: User):
    if is_business_owner(user):
        return Task.objects.all()
    if user.role == Role.MANAGER:
        return Task.objects.filter(branch_id__in=get_manager_branch_ids(user))
    return Task.objects.filter(assignments__employee=user).distinct()


def dashboard(user: User) -> dict:
    qs = _scoped(user)
    now = timezone.now()
    counts = qs.aggregate(
        total=Count("id", distinct=True),
        open=Count("id", distinct=True, filter=Q(status=TaskStatus.OPEN)),
        in_progress=Count("id", distinct=True, filter=Q(status=TaskStatus.IN_PROGRESS)),
        submitted=Count("id", distinct=True, filter=Q(status=TaskStatus.SUBMITTED)),
        completed=Count("id", distinct=True, filter=Q(status=TaskStatus.COMPLETED)),
        overdue=Count(
            "id",
            distinct=True,
            filter=Q(
                due_at__lt=now,
                status__in=(
                    TaskStatus.OPEN,
                    TaskStatus.IN_PROGRESS,
                    TaskStatus.SUBMITTED,
                    TaskStatus.REJECTED,
                ),
            ),
        ),
    )
    return counts


def summary_report(user: User, params: dict) -> dict:
    qs = _scoped(user)
    if params.get("date_from"):
        qs = qs.filter(created_at__date__gte=params["date_from"])
    if params.get("date_to"):
        qs = qs.filter(created_at__date__lte=params["date_to"])
    rows = list(qs.values("status").annotate(count=Count("id")).order_by("status"))
    completed = list(
        qs.filter(completed_at__isnull=False).values_list("created_at", "completed_at")
    )
    average = (
        sum((end - start).total_seconds() / 60 for start, end in completed) / len(completed)
        if completed
        else 0
    )
    return {"rows": rows, "average_completion_minutes": round(average, 2)}


def branch_report(user: User) -> dict:
    if not is_business_owner(user) and user.role != Role.MANAGER:
        raise PermissionDeniedError("Employees cannot view branch task reports.")
    rows = list(
        _scoped(user)
        .values("branch_id", "branch__name")
        .annotate(total=Count("id"), completed=Count("id", filter=Q(status=TaskStatus.COMPLETED)))
        .order_by("branch__name")
    )
    return {"rows": rows}


def employee_report(user: User) -> dict:
    if not is_business_owner(user) and user.role != Role.MANAGER:
        raise PermissionDeniedError("Employees cannot view employee task reports.")
    rows = list(
        _scoped(user)
        .values("assignments__employee_id", "assignments__employee__full_name")
        .annotate(
            total=Count("assignments__id", distinct=True),
            completed=Count(
                "assignments__id", filter=Q(assignments__status="COMPLETED"), distinct=True
            ),
            rejected=Count(
                "assignments__id", filter=Q(assignments__status="REJECTED"), distinct=True
            ),
        )
        .order_by("-total")
    )
    return {"rows": rows}
