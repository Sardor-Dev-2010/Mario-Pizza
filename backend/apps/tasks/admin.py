"""Admin registration for task models."""

from django.contrib import admin

from apps.tasks.models import (
    Task,
    TaskAssignment,
    TaskChecklistItem,
    TaskChecklistProgress,
    TaskComment,
)

admin.site.register(Task)
admin.site.register(TaskAssignment)
admin.site.register(TaskChecklistItem)
admin.site.register(TaskChecklistProgress)
admin.site.register(TaskComment)
