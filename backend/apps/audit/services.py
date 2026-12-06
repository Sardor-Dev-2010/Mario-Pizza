"""Domain operations for the append-only audit trail."""

from apps.accounts.models import User
from apps.audit.models import AuditLog
from apps.branches.models import Branch


def record_audit_event(
    *,
    actor: User | None,
    action: str,
    entity_type: str,
    entity_id: str,
    payload: dict | None = None,
    branch: Branch | None = None,
) -> AuditLog:
    entry = AuditLog(
        actor=actor,
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        payload=payload or {},
        branch=branch,
    )
    entry.full_clean()
    entry.save()
    return entry
