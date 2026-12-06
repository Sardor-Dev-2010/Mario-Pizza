"""HTTP-layer helpers shared by all v1 API endpoints."""

from rest_framework.response import Response
from rest_framework.views import exception_handler

from common.exceptions.domain import (
    AuditLogImmutableError,
    ConfigurationRequiredError,
    ConflictError,
    DomainError,
    PermissionDeniedError,
    UserInactiveError,
    ValidationError,
)


def domain_exception_handler(exc, context):
    """Translate domain errors into predictable, safe API responses."""
    if isinstance(exc, ValidationError):
        return Response({"detail": str(exc)}, status=400)
    if isinstance(exc, PermissionDeniedError):
        return Response({"detail": str(exc)}, status=403)
    if isinstance(exc, ConflictError):
        return Response({"detail": str(exc)}, status=409)
    if isinstance(exc, UserInactiveError):
        return Response({"detail": str(exc)}, status=401)
    if isinstance(exc, ConfigurationRequiredError):
        return Response({"detail": str(exc)}, status=409)
    if isinstance(exc, AuditLogImmutableError):
        return Response({"detail": str(exc)}, status=409)
    return exception_handler(exc, context)


def domain_error_message(exc: DomainError) -> str:
    """Return a safe message for a domain error."""
    return str(exc)


def paginated_response(request, queryset, serializer_class):
    """Paginate a queryset from a plain APIView using the project's standard paginator."""
    from common.pagination.pagination import StandardPagination

    paginator = StandardPagination()
    page = paginator.paginate_queryset(queryset, request, view=None)
    if page is not None:
        return paginator.get_paginated_response(serializer_class(page, many=True).data)
    return Response(serializer_class(queryset, many=True).data)
