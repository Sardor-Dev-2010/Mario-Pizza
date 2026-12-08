"""Phase 22 module analytics endpoints (manager-or-above only)."""

from drf_spectacular.utils import extend_schema
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response

from apps.accounts.models import Role
from apps.analytics import phase22_services as services
from apps.analytics.phase22_serializers import (
    AdvanceAnalyticsSerializer,
    DayOffAnalyticsSerializer,
    DepartmentAnalyticsSerializer,
)
from apps.analytics.views import FILTERS, AnalyticsBase
from common.permissions.roles import is_business_owner


class ModuleAnalyticsBase(AnalyticsBase):
    """Existing parse_period/scoped_branch_ids; stricter role gate for module analytics."""

    def initial(self, request, *args, **kwargs):
        super().initial(request, *args, **kwargs)
        if not (is_business_owner(request.user) or request.user.role == Role.MANAGER):
            raise PermissionDenied("Module analytics are available to managers and owners only.")


@extend_schema(parameters=FILTERS, responses={200: DepartmentAnalyticsSerializer})
class DepartmentsAnalyticsView(ModuleAnalyticsBase):
    def get(self, request):
        start, end, branches = self.context(request)
        return Response(
            DepartmentAnalyticsSerializer(
                services.departments(request.user, start, end, branches)
            ).data
        )


@extend_schema(parameters=FILTERS, responses={200: DayOffAnalyticsSerializer})
class DayOffsAnalyticsView(ModuleAnalyticsBase):
    def get(self, request):
        start, end, branches = self.context(request)
        return Response(
            DayOffAnalyticsSerializer(services.day_offs(request.user, start, end, branches)).data
        )


@extend_schema(parameters=FILTERS, responses={200: AdvanceAnalyticsSerializer})
class AdvancesAnalyticsView(ModuleAnalyticsBase):
    def get(self, request):
        start, end, branches = self.context(request)
        return Response(
            AdvanceAnalyticsSerializer(services.advances(request.user, start, end, branches)).data
        )
