"""Branch API routes (mounted under /api/v1/branches/)."""

from django.urls import path

from apps.branches.api_views import (
    AttendancePolicyListView,
    BranchDetailView,
    BranchListView,
    GeofenceListView,
)

urlpatterns = [
    path("", BranchListView.as_view(), name="branch-list"),
    path("<uuid:branch_id>/", BranchDetailView.as_view(), name="branch-detail"),
    path("<uuid:branch_id>/geofences/", GeofenceListView.as_view(), name="branch-geofences"),
    path(
        "<uuid:branch_id>/policies/",
        AttendancePolicyListView.as_view(),
        name="branch-policies",
    ),
]
