"""Task API views. All business logic stays in services."""

from django.db.models import Count, Q
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import serializers
from rest_framework.exceptions import NotFound
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import User
from apps.audit.models import AuditLog
from apps.branches.models import Branch
from apps.tasks.selectors import (
    task_assignments,
    task_checklist,
    task_comments,
    task_for_user,
    visible_tasks,
)
from apps.tasks.serializers import (
    AssignSerializer,
    ChecklistCreateSerializer,
    ChecklistItemSerializer,
    CommentCreateSerializer,
    CommentSerializer,
    ReasonSerializer,
    ReassignSerializer,
    TaskCreateSerializer,
    TaskDetailSerializer,
    TaskHistorySerializer,
    TaskListSerializer,
    TaskUpdateSerializer,
)
from apps.tasks.services.checklist import (
    add_checklist_item,
    add_comment,
    complete_checklist_item,
)
from apps.tasks.services.reports import (
    branch_report,
    dashboard,
    employee_report,
    summary_report,
)
from apps.tasks.services.task_assignment import assign_employee, reassign
from apps.tasks.services.task_creation import create_task, update_task
from apps.tasks.services.task_workflow import (
    cancel_task,
    publish_task,
    reject_task,
    start_task,
    submit_task,
    verify_task,
)
from common.api import paginated_response


def _task_or_404(user, task_id):
    task = task_for_user(user, task_id)
    if task is None:
        raise NotFound("Task not found.")
    return task


class TaskListView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        parameters=[
            OpenApiParameter("search", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("branch_id", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("status", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("priority", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("employee_id", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("date_from", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("date_to", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("ordering", str, location=OpenApiParameter.QUERY),
        ],
        responses={200: TaskListSerializer(many=True)},
        description="Server-side filtered, paginated tasks in the caller's scope.",
    )
    def get(self, request):
        qs = visible_tasks(request.user).annotate(assignee_count=Count("assignments"))
        params = request.query_params
        search = params.get("search", "").strip()
        if search:
            qs = qs.filter(Q(title__icontains=search) | Q(description__icontains=search))
        for key in ("branch_id", "status", "priority"):
            if params.get(key):
                qs = qs.filter(**{key: params[key]})
        if params.get("employee_id"):
            qs = qs.filter(assignments__employee_id=params["employee_id"])
        if params.get("date_from"):
            qs = qs.filter(due_at__date__gte=params["date_from"])
        if params.get("date_to"):
            qs = qs.filter(due_at__date__lte=params["date_to"])
        ordering = params.get("ordering", "-created_at")
        if ordering not in (
            "-created_at",
            "created_at",
            "due_at",
            "-due_at",
            "priority",
            "-priority",
        ):
            ordering = "-created_at"
        return paginated_response(request, qs.order_by(ordering, "pk"), TaskListSerializer)

    @extend_schema(
        request=TaskCreateSerializer,
        responses={201: TaskDetailSerializer, 400: None, 403: None},
        description="Create a branch-scoped task with optional assignees and checklist.",
    )
    def post(self, request):
        from django.db import transaction

        serializer = TaskCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        branch = Branch.objects.filter(pk=data["branch_id"]).first()
        if branch is None:
            raise NotFound("Branch not found.")
        with transaction.atomic():
            task = create_task(
                actor=request.user,
                branch=branch,
                title=data["title"],
                description=data.get("description", ""),
                category=data.get("category", "DAILY_OPERATIONS"),
                priority=data.get("priority", "NORMAL"),
                start_at=data["start_at"],
                due_at=data["due_at"],
            )
            for employee_id in data.get("assignees", []):
                employee = User.objects.filter(pk=employee_id).first()
                if employee is None:
                    from common.exceptions.domain import ValidationError

                    raise ValidationError("Unknown assignee.")
                assign_employee(actor=request.user, task=task, employee=employee)
            for position, title in enumerate(data.get("checklist", [])):
                add_checklist_item(actor=request.user, task=task, title=title, position=position)
        task.refresh_from_db()
        return Response(
            TaskDetailSerializer(task, context={"user": request.user}).data,
            status=201,
        )


class TaskDetailView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: TaskDetailSerializer, 404: None})
    def get(self, request, task_id):
        task = _task_or_404(request.user, task_id)
        return Response(TaskDetailSerializer(task, context={"user": request.user}).data)

    @extend_schema(
        request=TaskUpdateSerializer,
        responses={200: TaskDetailSerializer, 400: None, 403: None, 409: None},
        description=(
            "Manager-only edit of eligible fields; workflow actions use their own endpoints."
        ),
    )
    def patch(self, request, task_id):
        task = _task_or_404(request.user, task_id)
        serializer = TaskUpdateSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        task = update_task(actor=request.user, task=task, **serializer.validated_data)
        return Response(TaskDetailSerializer(task, context={"user": request.user}).data)


class TaskActionView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        request=ReasonSerializer,
        responses={200: TaskDetailSerializer, 400: None, 403: None, 409: None},
        operation_id="tasks_action_create",
        description="Workflow transitions: publish, start, submit, verify, reject, cancel.",
    )
    def post(self, request, task_id, action):
        task = _task_or_404(request.user, task_id)
        handlers = {
            "publish": lambda: publish_task(actor=request.user, task=task),
            "start": lambda: start_task(actor=request.user, task=task),
            "submit": lambda: submit_task(actor=request.user, task=task),
            "verify": lambda: verify_task(actor=request.user, task=task),
            "cancel": lambda: cancel_task(actor=request.user, task=task),
        }
        if action == "reject":
            serializer = ReasonSerializer(data=request.data)
            serializer.is_valid(raise_exception=True)
            task = reject_task(
                actor=request.user, task=task, reason=serializer.validated_data["reason"]
            )
        elif action in handlers:
            task = handlers[action]()
        else:
            raise NotFound("Unknown task action.")
        return Response(TaskDetailSerializer(task, context={"user": request.user}).data)


class AssignmentListView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: None})
    def get(self, request, task_id):
        task = _task_or_404(request.user, task_id)
        return Response(
            [
                {
                    "id": str(a.pk),
                    "employee": str(a.employee_id),
                    "employee_name": a.employee.full_name,
                    "status": a.status,
                    "assigned_at": a.assigned_at,
                    "submitted_at": a.submitted_at,
                    "completed_at": a.completed_at,
                }
                for a in task_assignments(task)
            ]
        )

    @extend_schema(request=AssignSerializer, responses={201: None, 400: None, 403: None, 409: None})
    def post(self, request, task_id):
        task = _task_or_404(request.user, task_id)
        serializer = AssignSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        employee = User.objects.filter(pk=serializer.validated_data["employee_id"]).first()
        if employee is None:
            raise NotFound("Employee not found.")
        assignment = assign_employee(actor=request.user, task=task, employee=employee)
        return Response({"id": str(assignment.pk), "status": assignment.status}, status=201)


class ReassignView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(request=ReassignSerializer, responses={200: None, 400: None, 403: None})
    def post(self, request, task_id):
        task = _task_or_404(request.user, task_id)
        serializer = ReassignSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        source = User.objects.filter(pk=data["from_employee_id"]).first()
        target = User.objects.filter(pk=data["to_employee_id"]).first()
        if source is None or target is None:
            raise NotFound("Employee not found.")
        assignment = reassign(
            actor=request.user, task=task, from_employee=source, to_employee=target
        )
        return Response({"id": str(assignment.pk), "status": assignment.status})


class ChecklistView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: ChecklistItemSerializer(many=True)})
    def get(self, request, task_id):
        task = _task_or_404(request.user, task_id)
        assignment = task.assignments.filter(employee=request.user).first()
        return Response(
            ChecklistItemSerializer(
                task_checklist(task),
                many=True,
                context={"assignment_id": assignment.pk if assignment else None},
            ).data
        )

    @extend_schema(
        request=ChecklistCreateSerializer, responses={201: None, 400: None, 403: None, 409: None}
    )
    def post(self, request, task_id):
        task = _task_or_404(request.user, task_id)
        serializer = ChecklistCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        item = add_checklist_item(actor=request.user, task=task, **serializer.validated_data)
        return Response({"id": str(item.pk)}, status=201)


class ChecklistItemView(APIView):
    permission_classes = [IsAuthenticated]
    serializer_class = serializers.Serializer

    @extend_schema(
        responses={200: None, 403: None, 404: None},
        description="Mark a checklist item complete for the caller's assignment.",
        operation_id="tasks_checklist_item_action",
    )
    def post(self, request, task_id, item_id, action):
        task = _task_or_404(request.user, task_id)
        item = task.checklist.filter(pk=item_id).first()
        if item is None:
            raise NotFound("Checklist item not found.")
        if action == "complete":
            progress = complete_checklist_item(actor=request.user, task=task, item=item)
            return Response({"id": str(progress.pk), "completed_at": progress.completed_at})
        raise NotFound("Unknown checklist action.")


class CommentListView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: CommentSerializer(many=True)})
    def get(self, request, task_id):
        task = _task_or_404(request.user, task_id)
        return Response(CommentSerializer(task_comments(task), many=True).data)

    @extend_schema(request=CommentCreateSerializer, responses={201: None, 400: None, 403: None})
    def post(self, request, task_id):
        task = _task_or_404(request.user, task_id)
        serializer = CommentCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        comment = add_comment(
            actor=request.user, task=task, message=serializer.validated_data["message"]
        )
        return Response(CommentSerializer(comment).data, status=201)


class TaskHistoryView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: TaskHistorySerializer(many=True)})
    def get(self, request, task_id):
        task = _task_or_404(request.user, task_id)
        entries = AuditLog.objects.filter(
            entity_type="Task", entity_id=str(task.pk)
        ).select_related("actor")
        data = [
            {
                "at": entry.created_at,
                "action": entry.action,
                "payload": entry.payload,
                "actor_name": entry.actor.full_name if entry.actor else "Tizim",
            }
            for entry in entries
        ]
        return Response(TaskHistorySerializer(data, many=True).data)


class MyTasksView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        parameters=[
            OpenApiParameter("status", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("branch_id", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("priority", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("search", str, location=OpenApiParameter.QUERY),
        ],
        responses={200: TaskListSerializer(many=True)},
        description="Tasks assigned to the authenticated employee only.",
    )
    def get(self, request):
        qs = visible_tasks(request.user)
        params = request.query_params
        for key in ("branch_id", "status", "priority"):
            if params.get(key):
                qs = qs.filter(**{key: params[key]})
        search = params.get("search", "").strip()
        if search:
            qs = qs.filter(Q(title__icontains=search) | Q(description__icontains=search))
        return paginated_response(
            request,
            qs.order_by("-due_at", "pk").annotate(assignee_count=Count("assignments")),
            TaskListSerializer,
        )


class MyTaskDetailView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: TaskDetailSerializer, 404: None})
    def get(self, request, task_id):
        task = _task_or_404(request.user, task_id)
        return Response(TaskDetailSerializer(task, context={"user": request.user}).data)


class TaskDashboardView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: None}, description="Real task counts for the caller's scope.")
    def get(self, request):
        return Response(dashboard(request.user))


class TaskReportView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        parameters=[
            OpenApiParameter("date_from", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("date_to", str, location=OpenApiParameter.QUERY),
        ],
        responses={200: None},
        description="Operational task reports. Not linked to payroll.",
    )
    def get(self, request, report):
        handlers = {
            "summary": lambda: summary_report(request.user, request.query_params),
            "branches": lambda: branch_report(request.user),
            "employees": lambda: employee_report(request.user),
        }
        handler = handlers.get(report)
        if handler is None:
            raise NotFound("Unknown task report.")
        return Response(handler())
