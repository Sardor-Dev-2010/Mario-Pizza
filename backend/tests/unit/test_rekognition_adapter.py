"""AWS Rekognition adapter tests — mocked client, no network, no credentials."""

import sys
import uuid
from unittest.mock import MagicMock

import pytest

from apps.faceverification.adapters import UnavailableFaceAdapter, get_face_adapter
from apps.faceverification.rekognition import RekognitionFaceAdapter

pytestmark = pytest.mark.django_db


@pytest.fixture
def rekognition_settings(settings):
    settings.FACE_VERIFICATION_ADAPTER = "rekognition"
    settings.FACE_REKOGNITION_COLLECTION_ID = "test-collection"
    settings.FACE_REKOGNITION_REGION = "ap-south-1"
    settings.FACE_REKOGNITION_THRESHOLD = 90
    return settings


def test_get_face_adapter_fails_closed_without_configuration(settings):
    settings.FACE_VERIFICATION_ADAPTER = "rekognition"
    settings.FACE_REKOGNITION_COLLECTION_ID = ""
    settings.FACE_REKOGNITION_REGION = ""
    assert isinstance(get_face_adapter(), UnavailableFaceAdapter)


def test_get_face_adapter_fails_closed_without_boto3(rekognition_settings, monkeypatch):
    monkeypatch.delitem(sys.modules, "boto3", raising=False)
    assert isinstance(get_face_adapter(), UnavailableFaceAdapter)


def test_get_face_adapter_selects_rekognition(rekognition_settings, monkeypatch):
    monkeypatch.setitem(sys.modules, "boto3", MagicMock())
    assert isinstance(get_face_adapter(), RekognitionFaceAdapter)


def test_enroll_and_verify(rekognition_settings, monkeypatch):
    client = MagicMock()
    client.index_faces.return_value = {"FaceRecords": [{"Face": {"FaceId": "face-1"}}]}
    client.search_faces_by_image.return_value = {"FaceMatches": [{"Similarity": 95}]}
    monkeypatch.setattr("apps.faceverification.rekognition._client", lambda: client)

    adapter = RekognitionFaceAdapter()
    employee = MagicMock(pk=uuid.uuid4())
    assert adapter.enroll(employee=employee, frame=b"frame") == "face-1"
    assert adapter.verify(template_reference="face-1", frame=b"frame") is True
    client.search_faces_by_image.return_value = {"FaceMatches": [{"Similarity": 40}]}
    assert adapter.verify(template_reference="face-1", frame=b"frame") is False
    adapter.delete_template("face-1")
    client.delete_faces.assert_called_once_with(CollectionId="test-collection", FaceIds=["face-1"])


def test_liveness_session_and_result(rekognition_settings, monkeypatch):
    import base64

    client = MagicMock()
    client.create_face_liveness_session.return_value = {
        "SessionId": "s-1",
        "AuthorizationToken": "token-1",
    }
    client.get_face_liveness_session_results.return_value = {
        "LivenessDecision": "REAL",
        "SelfieImage": {"Bytes": base64.b64encode(b"selfie").decode()},
    }
    monkeypatch.setattr("apps.faceverification.rekognition._client", lambda: client)

    adapter = RekognitionFaceAdapter()
    session = adapter.create_liveness_session()
    assert session == {
        "session_id": "s-1",
        "authorization_token": "token-1",
        "region": rekognition_settings.FACE_REKOGNITION_REGION,
    }
    result = adapter.get_liveness_result("s-1")
    assert result["real"] is True and result["frame"] == b"selfie"

    client.get_face_liveness_session_results.return_value = {
        "LivenessDecision": "SPOOF",
        "SelfieImage": {"Bytes": base64.b64encode(b"selfie").decode()},
    }
    assert adapter.get_liveness_result("s-1")["real"] is False
