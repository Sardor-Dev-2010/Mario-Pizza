"""Read-only selectors for face verification state."""

from apps.faceverification.models import FaceVerificationResult


def get_face_result(event):
    return FaceVerificationResult.objects.filter(event=event).first()
