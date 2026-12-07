"""Audit API routes (mounted under /api/v1/)."""

from django.urls import path

from apps.audit.api_views import AuditLogListView

urlpatterns = [
    path("audit/", AuditLogListView.as_view(), name="audit-log-list"),
]
