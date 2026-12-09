"""Explicit read contracts for Phase 22 module analytics."""

from rest_framework import serializers


class CountTotalSerializer(serializers.Serializer):
    key = serializers.CharField()
    label = serializers.CharField(required=False)
    count = serializers.IntegerField()
    total = serializers.CharField(required=False)
    days = serializers.IntegerField(required=False)
    employees = serializers.IntegerField(required=False)


class TrendPointSerializer(serializers.Serializer):
    date = serializers.DateField()
    count = serializers.IntegerField()
    total = serializers.CharField(required=False)


class DepartmentAnalyticsSerializer(serializers.Serializer):
    rows = serializers.ListField(child=serializers.DictField())
    total_departments = serializers.IntegerField()
    total_employees = serializers.IntegerField()
    face_verified = serializers.IntegerField()
    gps_verified = serializers.IntegerField()
    manual_review = serializers.IntegerField()
    attendance_trend = TrendPointSerializer(many=True)
    date_from = serializers.DateField()
    date_to = serializers.DateField()


class DayOffAnalyticsSerializer(serializers.Serializer):
    status_rows = CountTotalSerializer(many=True)
    type_rows = CountTotalSerializer(many=True)
    trend = TrendPointSerializer(many=True)
    total_requests = serializers.IntegerField()
    total_days = serializers.IntegerField()
    approved_days = serializers.IntegerField()
    pending_days = serializers.IntegerField()
    employee_count = serializers.IntegerField()
    date_from = serializers.DateField()
    date_to = serializers.DateField()


class AdvanceAnalyticsSerializer(serializers.Serializer):
    status_rows = CountTotalSerializer(many=True)
    branch_rows = CountTotalSerializer(many=True)
    department_rows = CountTotalSerializer(many=True)
    period_rows = CountTotalSerializer(many=True)
    trend = TrendPointSerializer(many=True)
    total_advances = serializers.IntegerField()
    total_amount = serializers.CharField()
    payroll_linked_count = serializers.IntegerField()
    payroll_deduction_total = serializers.CharField()
    cash_paid_count = serializers.IntegerField()
    cash_paid_total = serializers.CharField()
    employee_count = serializers.IntegerField()
    date_from = serializers.DateField()
    date_to = serializers.DateField()
