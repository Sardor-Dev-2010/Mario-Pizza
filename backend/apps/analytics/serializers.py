"""Analytics serializers (explicit read contracts)."""

from rest_framework import serializers


class PeriodSerializer(serializers.Serializer):
    date_from = serializers.DateField(allow_null=True)
    date_to = serializers.DateField(allow_null=True)


class OverviewSerializer(serializers.Serializer):
    employees = serializers.IntegerField()
    active_employees = serializers.IntegerField()
    attendance_records = serializers.IntegerField()
    approval_rate = serializers.FloatField(allow_null=True)
    tasks = serializers.IntegerField()
    completion_rate = serializers.FloatField(allow_null=True)
    overdue_tasks = serializers.IntegerField()
    date_from = serializers.DateField()
    date_to = serializers.DateField()


class WorkforceSerializer(serializers.Serializer):
    total_employees = serializers.IntegerField()
    active_employees = serializers.IntegerField()
    inactive_employees = serializers.IntegerField()
    active_memberships = serializers.IntegerField()
    new_hires = serializers.IntegerField()
    by_employment_status = serializers.ListField(child=serializers.DictField())
    departures = serializers.CharField(allow_null=True, required=False)
    date_from = serializers.DateField()
    date_to = serializers.DateField()


class StatusCountSerializer(serializers.Serializer):
    status = serializers.CharField()
    count = serializers.IntegerField()
    employees = serializers.IntegerField(required=False)


class AttendanceSerializer(serializers.Serializer):
    status_rows = StatusCountSerializer(many=True)
    approved_check_ins = serializers.IntegerField()
    approved_check_outs = serializers.IntegerField()
    gps_verified_events = serializers.IntegerField()
    approval_rate = serializers.FloatField(allow_null=True)
    date_from = serializers.DateField()
    date_to = serializers.DateField()


class ProductivitySerializer(serializers.Serializer):
    metric_rows = serializers.ListField(child=serializers.DictField())
    snapshot_count = serializers.IntegerField()
    source = serializers.CharField()
    date_from = serializers.DateField()
    date_to = serializers.DateField()


class TaskAnalyticsSerializer(serializers.Serializer):
    status_rows = StatusCountSerializer(many=True)
    completion_rate = serializers.FloatField(allow_null=True)
    on_time_rate = serializers.FloatField(allow_null=True)
    overdue_tasks = serializers.IntegerField()
    average_completion = serializers.DurationField(allow_null=True)
    eligible_definition = serializers.CharField()
    date_from = serializers.DateField()
    date_to = serializers.DateField()


class CompensationAnalyticsSerializer(serializers.Serializer):
    period_status_rows = serializers.ListField(child=serializers.DictField())
    employees = serializers.IntegerField()
    gross = serializers.DecimalField(max_digits=16, decimal_places=2, allow_null=True)
    net = serializers.DecimalField(max_digits=16, decimal_places=2, allow_null=True)
    bonuses = serializers.DecimalField(max_digits=16, decimal_places=2, allow_null=True)
    deductions = serializers.DecimalField(max_digits=16, decimal_places=2, allow_null=True)
    date_from = serializers.DateField()
    date_to = serializers.DateField()


class BranchComparisonRowSerializer(serializers.Serializer):
    branch_id = serializers.CharField()
    branch_name = serializers.CharField()
    employees = serializers.IntegerField()
    attendance_records = serializers.IntegerField()
    present = serializers.IntegerField()
    late = serializers.IntegerField()
    absent = serializers.IntegerField()
    attendance_rate = serializers.FloatField(allow_null=True)
    worked_minutes = serializers.DecimalField(max_digits=14, decimal_places=2)
    worked_hours = serializers.DecimalField(max_digits=14, decimal_places=2)
    tasks = serializers.IntegerField()
    task_completed = serializers.IntegerField()


class TrendRowSerializer(serializers.Serializer):
    day = serializers.DateField()
    value = serializers.IntegerField()


class EmployeeAnalyticsSerializer(serializers.Serializer):
    employee_id = serializers.CharField()
    full_name = serializers.CharField()
    has_data = serializers.BooleanField()
    worked_minutes = serializers.DecimalField(max_digits=14, decimal_places=2)
    worked_hours = serializers.DecimalField(max_digits=14, decimal_places=2)
    attendance_days = serializers.IntegerField()
    late_arrivals = serializers.IntegerField()
    late_minutes = serializers.DecimalField(max_digits=14, decimal_places=2)
    absence_count = serializers.IntegerField()
    completed_shifts = serializers.IntegerField()
    break_minutes = serializers.DecimalField(max_digits=14, decimal_places=2)
    average_worked_minutes = serializers.DecimalField(max_digits=14, decimal_places=2)
    task_total = serializers.IntegerField()
    task_completed = serializers.IntegerField()
