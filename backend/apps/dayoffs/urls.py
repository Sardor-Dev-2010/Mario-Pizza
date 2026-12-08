from django.urls import path

from apps.dayoffs import api_views

urlpatterns = [
    path("day-offs/", api_views.DayOffListView.as_view(), name="dayoff-list"),
    path("day-offs/<uuid:pk>/", api_views.DayOffDetailView.as_view(), name="dayoff-detail"),
    path(
        "day-offs/<uuid:pk>/approve/",
        api_views.DayOffApproveView.as_view(),
        name="dayoff-approve",
    ),
    path(
        "day-offs/<uuid:pk>/reject/",
        api_views.DayOffRejectView.as_view(),
        name="dayoff-reject",
    ),
    path(
        "day-offs/<uuid:pk>/cancel/",
        api_views.DayOffCancelView.as_view(),
        name="dayoff-cancel",
    ),
]
