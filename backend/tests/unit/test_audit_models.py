"""Group 6: append-only audit log behaviour."""

import uuid

import pytest
from django.contrib.auth import get_user_model

from apps.accounts.models import Role
from apps.audit.models import AuditLog
from apps.audit.services import record_audit_event
from common.exceptions.domain import AuditLogImmutableError

User = get_user_model()


@pytest.mark.django_db
def test_audit_event_is_recorded() -> None:
    actor = User.objects.create_user(
        username="audit-actor", full_name="Audit Actor", role=Role.OWNER
    )
    entry = record_audit_event(
        actor=actor,
        action="SHIFT_CREATED",
        entity_type="scheduling.Shift",
        entity_id=str(uuid.uuid4()),
        payload={"shift_id": str(uuid.uuid4())},
    )
    assert entry.pk is not None
    assert entry.action == "SHIFT_CREATED"
    assert entry.actor_id == actor.pk


@pytest.mark.django_db
def test_audit_log_cannot_be_updated() -> None:
    actor = User.objects.create_user(
        username="audit-actor-2", full_name="Audit Actor 2", role=Role.OWNER
    )
    entry = record_audit_event(
        actor=actor,
        action="SHIFT_CREATED",
        entity_type="scheduling.Shift",
        entity_id=str(uuid.uuid4()),
    )
    entry.action = "SHIFT_UPDATED"
    with pytest.raises(AuditLogImmutableError):
        entry.save()


@pytest.mark.django_db
def test_audit_log_cannot_be_deleted() -> None:
    actor = User.objects.create_user(
        username="audit-actor-3", full_name="Audit Actor 3", role=Role.OWNER
    )
    entry = record_audit_event(
        actor=actor,
        action="SHIFT_CREATED",
        entity_type="scheduling.Shift",
        entity_id=str(uuid.uuid4()),
    )
    with pytest.raises(AuditLogImmutableError):
        AuditLog.objects.filter(pk=entry.pk).delete()
    with pytest.raises(AuditLogImmutableError):
        entry.delete()
