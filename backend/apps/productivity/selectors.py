"""Read queries for productivity metrics, results and snapshots."""

from apps.productivity.models import ProductivityMetric, ProductivityResult, ProductivitySnapshot


def get_productivity_results(
    *,
    metric: ProductivityMetric,
    employee=None,
    branch=None,
    period_start=None,
    period_end=None,
):
    queryset = ProductivityResult.objects.filter(metric=metric)
    if employee is not None:
        queryset = queryset.filter(employee=employee)
    if period_start is not None:
        queryset = queryset.filter(period_start__gte=period_start)
    if period_end is not None:
        queryset = queryset.filter(period_end__lte=period_end)
    return queryset.select_related("metric", "employee", "shift").order_by(
        "-period_start", "period_end"
    )


def get_productivity_snapshots(
    *,
    branch,
    employee,
    metric: ProductivityMetric,
    period_start=None,
    period_end=None,
):
    queryset = ProductivitySnapshot.objects.filter(branch=branch, employee=employee, metric=metric)
    if period_start is not None:
        queryset = queryset.filter(period_start__gte=period_start)
    if period_end is not None:
        queryset = queryset.filter(period_end__lte=period_end)
    return queryset.order_by("-period_start")
