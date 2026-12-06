"""Scheduling API routes (mounted under /api/v1/shifts/)."""

from django.urls import path

from apps.scheduling.api_views import (
    MonthlyScheduleListView,
    ShiftCreateView,
    ShiftDetailView,
    ShiftListView,
    ShiftTemplateListView,
)

urlpatterns = [
    path("", ShiftListView.as_view(), name="shift-list"),
    path("create/", ShiftCreateView.as_view(), name="shift-create"),
    path("templates/", ShiftTemplateListView.as_view(), name="shift-template-list"),
    path("schedules/", MonthlyScheduleListView.as_view(), name="monthly-schedule-list"),
    path("<uuid:shift_id>/", ShiftDetailView.as_view(), name="shift-detail"),
]
