"""Infrastructure endpoints that do not expose business data."""

from django.http import JsonResponse
from django.views.decorators.http import require_GET


@require_GET
def health(request):  # noqa: ARG001
    """Liveness probe used by Docker Compose and deployment checks."""
    return JsonResponse({"status": "ok", "service": "mario-pizza-worktime"})
