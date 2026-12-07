"""Recruitment API routes (mounted under /api/v1/)."""

from django.urls import path

from apps.recruitment.api_views import CandidateDetailView, CandidateListView

urlpatterns = [
    path("recruitment/candidates/", CandidateListView.as_view(), name="candidate-list"),
    path(
        "recruitment/candidates/<uuid:pk>/",
        CandidateDetailView.as_view(),
        name="candidate-detail",
    ),
]
