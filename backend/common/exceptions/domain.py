"""Domain-level errors raised by services, independent of the HTTP layer."""


class DomainError(Exception):
    """Base class for business rule violations."""


class ValidationError(DomainError):
    pass


class PermissionDeniedError(DomainError):
    pass


class ConflictError(DomainError):
    pass


class AuditLogImmutableError(DomainError):
    """Raised when code attempts to mutate an append-only audit record."""


class UserInactiveError(DomainError):
    """Raised when an authenticated identity belongs to a deactivated account."""


class ConfigurationRequiredError(DomainError):
    """Raised when a required financial policy/configuration is missing."""
