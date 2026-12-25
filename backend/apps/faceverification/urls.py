from django.urls import path

from apps.faceverification.api_views import (
    FaceConsentView,
    FaceConsentWithdrawView,
    FaceEnrollmentDetailView,
    FaceEnrollmentView,
    FaceLivenessCredentialsView,
    FaceLivenessResultView,
    FaceLivenessSessionView,
    FaceStatusView,
    FaceVerificationView,
)

urlpatterns = [
    path("face/consent/", FaceConsentView.as_view(), name="face-consent"),
    path("face/consent/withdraw/", FaceConsentWithdrawView.as_view(), name="face-consent-withdraw"),
    path("face/enrollment/", FaceEnrollmentView.as_view(), name="face-enrollment"),
    path(
        "face/enrollment/<uuid:employee_id>/",
        FaceEnrollmentDetailView.as_view(),
        name="face-enrollment-detail",
    ),
    path("face/status/", FaceStatusView.as_view(), name="face-status"),
    path(
        "face/liveness/session/",
        FaceLivenessSessionView.as_view(),
        name="face-liveness-session",
    ),
    path(
        "face/liveness/credentials/",
        FaceLivenessCredentialsView.as_view(),
        name="face-liveness-credentials",
    ),
    path(
        "face/liveness/result/",
        FaceLivenessResultView.as_view(),
        name="face-liveness-result",
    ),
    path("face/verify/", FaceVerificationView.as_view(), name="face-verify"),
]
