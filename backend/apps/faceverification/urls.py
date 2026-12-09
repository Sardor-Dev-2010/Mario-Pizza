from django.urls import path

from apps.faceverification.api_views import FaceEnrollmentView, FaceVerificationView

urlpatterns = [
    path("face/enrollment/", FaceEnrollmentView.as_view(), name="face-enrollment"),
    path(
        "face/enrollment/<uuid:employee_id>/",
        FaceEnrollmentView.as_view(),
        name="face-enrollment-detail",
    ),
    path("face/verify/", FaceVerificationView.as_view(), name="face-verify"),
]
