"""Department API routes (mounted under /api/v1/departments/)."""

from django.urls import path

from apps.departments.api_views import DepartmentDetailView, DepartmentListView

urlpatterns = [
    path("", DepartmentListView.as_view(), name="department-list"),
    path("<uuid:pk>/", DepartmentDetailView.as_view(), name="department-detail"),
]
