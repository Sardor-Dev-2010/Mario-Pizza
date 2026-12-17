"""AWS Rekognition face adapter.

Production-grade, fail-closed integration for liveness + 1:1 face matching.
The raw frame is sent to AWS over TLS and is never stored by this application.
Only the opaque Rekognition ``FaceId`` is kept in ``FaceEnrollment`` as the
template reference. Without explicit configuration the adapter is unavailable
and no check-in can be accepted by it.
"""

import base64
import logging
import uuid

from django.conf import settings

from apps.faceverification.adapters import UnavailableFaceAdapter

logger = logging.getLogger(__name__)


def _client():
    """Lazily create the boto3 client so local/test environments need no SDK."""
    import boto3  # imported only when the adapter is actually configured

    return boto3.client("rekognition", region_name=settings.FACE_REKOGNITION_REGION)


class RekognitionFaceAdapter:
    """Rekognition Collection-backed enrollment and verification."""

    name = "RekognitionFaceAdapter"
    available = True
    remote_templates = True

    def _collection(self) -> str:
        return settings.FACE_REKOGNITION_COLLECTION_ID

    def enroll(self, *, employee, frame: bytes) -> str:
        response = _client().index_faces(
            CollectionId=self._collection(),
            Image={"Bytes": frame},
            ExternalImageId=str(employee.pk),
            DetectionAttributes=[],
        )
        records = response.get("FaceRecords") or []
        if not records:
            raise ValueError("No face detected during enrollment.")
        return records[0]["Face"]["FaceId"]

    def verify(self, *, template_reference: str, frame: bytes) -> bool:
        if not template_reference or not frame:
            return False
        response = _client().search_faces_by_image(
            CollectionId=self._collection(),
            Image={"Bytes": frame},
            FaceId=template_reference,
            Threshold=settings.FACE_REKOGNITION_THRESHOLD,
            MaxFaces=1,
        )
        matches = response.get("FaceMatches") or []
        if not matches:
            return False
        similarity = float(matches[0]["Similarity"])
        return similarity >= settings.FACE_REKOGNITION_THRESHOLD

    def delete_template(self, template_reference: str) -> None:
        if not template_reference:
            return
        _client().delete_faces(CollectionId=self._collection(), FaceIds=[template_reference])

    def create_liveness_session(self) -> dict:
        """Start an AWS Face Liveness session; the client runs the Amplify challenge."""
        response = _client().create_face_liveness_session(
            ClientRequestToken=str(uuid.uuid4()),
        )
        return {
            "session_id": response["SessionId"],
            "authorization_token": response["AuthorizationToken"],
            "region": settings.FACE_REKOGNITION_REGION,
        }

    def get_liveness_result(self, session_id: str) -> dict:
        """Return liveness decision and the selfie frame for 1:1 matching."""
        response = _client().get_face_liveness_session_results(SessionId=session_id)
        selfie = response.get("SelfieImage") or {}
        raw = selfie.get("Bytes")
        frame = base64.b64decode(raw) if isinstance(raw, str) else bytes(raw or b"")
        return {
            "liveness_decision": response.get("LivenessDecision", ""),
            "frame": frame,
            "real": response.get("LivenessDecision") == "REAL",
        }


def get_rekognition_adapter():
    """Fail closed unless a collection and region are configured."""
    if not settings.FACE_REKOGNITION_COLLECTION_ID or not settings.FACE_REKOGNITION_REGION:
        return UnavailableFaceAdapter()
    try:
        import boto3  # noqa: F401 - availability check only
    except ImportError:
        logger.error("boto3 is not installed; Rekognition face adapter unavailable.")
        return UnavailableFaceAdapter()
    return RekognitionFaceAdapter()
