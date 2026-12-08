from django.urls import path

from apps.advances import api_views

urlpatterns = [
    path("advances/", api_views.AdvanceListView.as_view(), name="advance-list"),
    path("advances/<uuid:pk>/", api_views.AdvanceDetailView.as_view(), name="advance-detail"),
    path(
        "advances/<uuid:pk>/approve/",
        api_views.AdvanceApproveView.as_view(),
        name="advance-approve",
    ),
    path(
        "advances/<uuid:pk>/reject/",
        api_views.AdvanceRejectView.as_view(),
        name="advance-reject",
    ),
    path(
        "advances/<uuid:pk>/cancel/",
        api_views.AdvanceCancelView.as_view(),
        name="advance-cancel",
    ),
    path(
        "advances/<uuid:pk>/mark-paid/",
        api_views.AdvanceMarkPaidView.as_view(),
        name="advance-mark-paid",
    ),
]
