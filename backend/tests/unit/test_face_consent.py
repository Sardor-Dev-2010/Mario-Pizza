import pytest
from django.core.exceptions import ImproperlyConfigured

from apps.faceverification.consent import consent_sha256, load_consent_text

pytestmark = pytest.mark.django_db


def test_consent_missing_fails_closed(settings, tmp_path):
    settings.FACE_CONSENT_TEXT_PATH = str(tmp_path / "missing.txt")
    with pytest.raises(ImproperlyConfigured):
        load_consent_text()


def test_consent_hash_is_stable(settings, tmp_path):
    path = tmp_path / "consent.txt"
    path.write_text("Test rozilik matni.", encoding="utf-8")
    settings.FACE_CONSENT_TEXT_PATH = str(path)
    assert load_consent_text() == "Test rozilik matni."
    assert len(consent_sha256()) == 64
