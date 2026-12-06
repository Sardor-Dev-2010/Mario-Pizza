"""Productivity API routes (mounted under /api/v1/productivity/)."""

from django.urls import path

from apps.productivity.api_views import (
    ProductivityMetricListView,
    ProductivityResultListView,
    ProductivitySnapshotListView,
)

urlpatterns = [
    path("metrics/", ProductivityMetricListView.as_view(), name="productivity-metric-list"),
    path("results/", ProductivityResultListView.as_view(), name="productivity-result-list"),
    path("snapshots/", ProductivitySnapshotListView.as_view(), name="productivity-snapshot-list"),
]
