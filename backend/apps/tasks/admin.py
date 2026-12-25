"""Admin registration for task models."""

from django.contrib import admin

from apps.tasks.models import (
    Task,
    TaskAssignment,
    TaskChecklistItem,
    TaskChecklistProgress,
    TaskComment,
)
from common.admin import BranchScopedAdmin


@admin.register(Task)
class TaskAdmin(BranchScopedAdmin):
    list_display = ("title", "branch", "status", "priority", "due_at")
    list_filter = ("status", "priority", "branch")
    search_fields = ("title",)


@admin.register(TaskAssignment)
class TaskAssignmentAdmin(BranchScopedAdmin):
    branch_lookup = "task__branch"
    list_display = ("task", "employee", "status", "assigned_at")
    list_filter = ("status",)


@admin.register(TaskChecklistItem)
class TaskChecklistItemAdmin(BranchScopedAdmin):
    branch_lookup = "task__branch"
    list_display = ("task", "title", "is_required")
    search_fields = ("title",)


@admin.register(TaskChecklistProgress)
class TaskChecklistProgressAdmin(BranchScopedAdmin):
    branch_lookup = "item__task__branch"
    list_display = ("item", "assignment", "completed_at")


@admin.register(TaskComment)
class TaskCommentAdmin(BranchScopedAdmin):
    branch_lookup = "task__branch"
    list_display = ("task", "author", "created_at")
