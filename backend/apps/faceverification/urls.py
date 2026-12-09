from django.urls import path

from apps.faceverification.api_views import (
    FaceConsentView,
    FaceConsentWithdrawView,
    FaceEnrollmentView,
    FaceVerificationView,
)

urlpatterns = [
    path("face/consent/", FaceConsentView.as_view(), name="face-consent"),
    path("face/consent/withdraw/", FaceConsentWithdrawView.as_view(), name="face-consent-withdraw"),
    path("face/enrollment/", FaceEnrollmentView.as_view(), name="face-enrollment"),
    path(
        "face/enrollment/<uuid:employee_id>/",
        FaceEnrollmentView.as_view(),
        name="face-enrollment-detail",
    ),
    path("face/verify/", FaceVerificationView.as_view(), name="face-verify"),
]
