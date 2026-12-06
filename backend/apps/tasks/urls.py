"""Task API routes (mounted under /api/v1/)."""

from django.urls import path

from apps.tasks.views import (
    AssignmentListView,
    ChecklistItemView,
    ChecklistView,
    CommentListView,
    MyTaskDetailView,
    MyTasksView,
    ReassignView,
    TaskActionView,
    TaskDashboardView,
    TaskDetailView,
    TaskHistoryView,
    TaskListView,
    TaskReportView,
)

urlpatterns = [
    path("me/tasks/", MyTasksView.as_view(), name="my-tasks"),
    path("me/tasks/<uuid:task_id>/", MyTaskDetailView.as_view(), name="my-task-detail"),
    path("tasks/", TaskListView.as_view(), name="task-list"),
    path("tasks/dashboard/", TaskDashboardView.as_view(), name="task-dashboard"),
    path("tasks/reports/<str:report>/", TaskReportView.as_view(), name="task-report"),
    path("tasks/<uuid:task_id>/", TaskDetailView.as_view(), name="task-detail"),
    path(
        "tasks/<uuid:task_id>/assignments/", AssignmentListView.as_view(), name="task-assignments"
    ),
    path("tasks/<uuid:task_id>/reassign/", ReassignView.as_view(), name="task-reassign"),
    path("tasks/<uuid:task_id>/checklist/", ChecklistView.as_view(), name="task-checklist"),
    path(
        "tasks/<uuid:task_id>/checklist/<uuid:item_id>/<str:action>/",
        ChecklistItemView.as_view(),
        name="task-checklist-item",
    ),
    path("tasks/<uuid:task_id>/comments/", CommentListView.as_view(), name="task-comments"),
    path("tasks/<uuid:task_id>/history/", TaskHistoryView.as_view(), name="task-history"),
    path("tasks/<uuid:task_id>/<str:action>/", TaskActionView.as_view(), name="task-action"),
]
