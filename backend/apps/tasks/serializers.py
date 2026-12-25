"""Serializers for the task API."""

from rest_framework import serializers

from apps.tasks.models import (
    Task,
    TaskAssignment,
    TaskChecklistItem,
    TaskChecklistProgress,
    TaskComment,
)


class TaskListSerializer(serializers.ModelSerializer):
    branch_name = serializers.CharField(source="branch.name", read_only=True)
    assignee_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = Task
        fields = (
            "id",
            "title",
            "branch",
            "branch_name",
            "category",
            "priority",
            "status",
            "start_at",
            "due_at",
            "completed_at",
            "assignee_count",
            "created_at",
            "updated_at",
        )
        read_only_fields = fields


class AssignmentSerializer(serializers.ModelSerializer):
    employee_name = serializers.CharField(source="employee.full_name", read_only=True)

    class Meta:
        model = TaskAssignment
        fields = (
            "id",
            "task",
            "employee",
            "employee_name",
            "assigned_by",
            "assigned_at",
            "accepted_at",
            "submitted_at",
            "completed_at",
            "status",
        )
        read_only_fields = fields


class ChecklistItemSerializer(serializers.ModelSerializer):
    completed = serializers.SerializerMethodField()

    class Meta:
        model = TaskChecklistItem
        fields = (
            "id",
            "task",
            "title",
            "description",
            "position",
            "is_required",
            "created_by",
            "created_at",
            "updated_at",
            "completed",
        )
        read_only_fields = fields

    def get_completed(self, obj) -> bool:
        assignment_id = self.context.get("assignment_id")
        if not assignment_id:
            return False
        return TaskChecklistProgress.objects.filter(item=obj, assignment_id=assignment_id).exists()


class CommentSerializer(serializers.ModelSerializer):
    author_name = serializers.CharField(source="author.full_name", read_only=True)

    class Meta:
        model = TaskComment
        fields = ("id", "task", "author", "author_name", "message", "created_at", "updated_at")
        read_only_fields = fields


class TaskDetailSerializer(TaskListSerializer):
    description = serializers.CharField(read_only=True)
    rejection_reason = serializers.CharField(read_only=True)
    assignments = AssignmentSerializer(many=True, read_only=True)
    checklist = serializers.SerializerMethodField()
    comments = CommentSerializer(many=True, read_only=True)

    class Meta(TaskListSerializer.Meta):
        fields = TaskListSerializer.Meta.fields + (
            "description",
            "rejection_reason",
            "verified_by",
            "verified_at",
            "assignments",
            "checklist",
            "comments",
        )

    def get_checklist(self, obj) -> list[dict]:
        assignment = None
        if self.context.get("user"):
            assignment = obj.assignments.filter(employee=self.context["user"]).first()
        return ChecklistItemSerializer(
            obj.checklist.order_by("position", "created_at"),
            many=True,
            context={"assignment_id": assignment.pk if assignment else None},
        ).data


class TaskCreateSerializer(serializers.Serializer):
    branch_id = serializers.UUIDField()
    title = serializers.CharField(max_length=255)
    description = serializers.CharField(required=False, allow_blank=True, default="")
    category = serializers.CharField(max_length=32, required=False, default="DAILY_OPERATIONS")
    priority = serializers.CharField(max_length=16, required=False, default="NORMAL")
    start_at = serializers.DateTimeField()
    due_at = serializers.DateTimeField()
    assignees = serializers.ListField(child=serializers.UUIDField(), required=False, default=list)
    checklist = serializers.ListField(
        child=serializers.CharField(max_length=255), required=False, default=list
    )


class TaskUpdateSerializer(serializers.Serializer):
    title = serializers.CharField(max_length=255, required=False)
    description = serializers.CharField(required=False, allow_blank=True)
    priority = serializers.CharField(max_length=16, required=False)
    category = serializers.CharField(max_length=32, required=False)
    start_at = serializers.DateTimeField(required=False)
    due_at = serializers.DateTimeField(required=False)


class AssignSerializer(serializers.Serializer):
    employee_id = serializers.UUIDField()


class ReassignSerializer(serializers.Serializer):
    from_employee_id = serializers.UUIDField()
    to_employee_id = serializers.UUIDField()


class ReasonSerializer(serializers.Serializer):
    reason = serializers.CharField(required=False, allow_blank=True, default="")


class ChecklistCreateSerializer(serializers.Serializer):
    title = serializers.CharField(max_length=255)
    description = serializers.CharField(required=False, allow_blank=True, default="")
    position = serializers.IntegerField(min_value=0, required=False, default=0)
    is_required = serializers.BooleanField(required=False, default=True)


class CommentCreateSerializer(serializers.Serializer):
    message = serializers.CharField(max_length=5000)


class TaskHistorySerializer(serializers.Serializer):
    at = serializers.DateTimeField()
    action = serializers.CharField()
    payload = serializers.DictField()
    actor_name = serializers.CharField()
