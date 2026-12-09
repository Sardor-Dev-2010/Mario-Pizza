/**Analytics frontend types (mirror backend serializers).*/

export interface StatusRow {
  status: string;
  count: number;
  employees?: number;
}

export interface Overview {
  employees: number;
  active_employees: number;
  attendance_records: number;
  approval_rate: number | null;
  tasks: number;
  completion_rate: number | null;
  overdue_tasks: number;
  date_from: string;
  date_to: string;
}

export interface Workforce {
  total_employees: number;
  active_employees: number;
  inactive_employees: number;
  active_memberships: number;
  new_hires: number;
  by_employment_status: { employment_status: string; count: number }[];
  departures: string | null;
  date_from: string;
  date_to: string;
}

export interface AttendanceAnalytics {
  status_rows: StatusRow[];
  approved_check_ins: number;
  approved_check_outs: number;
  gps_verified_events: number;
  approval_rate: number | null;
  date_from: string;
  date_to: string;
}

export interface ProductivityAnalytics {
  metric_rows: {
    metric__code: string;
    metric__name: string;
    records: number;
    employees: number;
    average_value: string | null;
    total_value: string | null;
  }[];
  snapshot_count: number;
  source: string;
  date_from: string;
  date_to: string;
}

export interface TaskAnalytics {
  status_rows: StatusRow[];
  completion_rate: number | null;
  on_time_rate: number | null;
  overdue_tasks: number;
  average_completion: string | null;
  eligible_definition: string;
  date_from: string;
  date_to: string;
}

export interface CompensationAnalytics {
  period_status_rows: { status: string; count: number }[];
  employees: number;
  gross: string | null;
  net: string | null;
  bonuses: string | null;
  deductions: string | null;
  date_from: string;
  date_to: string;
}

export interface BranchComparisonRow {
  branch_id: string;
  branch_name: string;
  employees: number;
  attendance_records: number;
  present?: number;
  late?: number;
  absent?: number;
  attendance_rate?: number | null;
  worked_minutes?: string | number | null;
  worked_hours?: string | number | null;
  tasks: number;
  task_completed?: number;
}

export interface TrendRow {
  day: string;
  value: number;
}

export interface EmployeeAnalytics {
  employee_id: string;
  full_name: string;
  has_data: boolean;
  worked_minutes: string;
  worked_hours: string;
  attendance_days: number;
  late_arrivals: number;
  late_minutes: string;
  absence_count: number;
  completed_shifts: number;
  break_minutes: string;
  average_worked_minutes: string;
  task_total: number;
  task_completed: number;
}

export interface AnalyticsParams {
  date_from?: string;
  date_to?: string;
  branch_id?: string;
  metric?: string;
}

/**Phase 22 module analytics contracts.*/
export interface AnalyticsCountRow {
  key: string;
  label?: string;
  count: number;
  total?: string;
  days?: number;
  employees?: number;
}

export interface AnalyticsTrendPoint {
  date: string;
  count: number;
  total?: string;
}

export interface DepartmentAnalyticsRow {
  id: string;
  name: string;
  branch_name: string;
  employee_count: number;
  attendance_records: number;
  worked_hours: string;
  task_total: number;
  task_completed: number;
  task_completion_rate: number | null;
}

export interface DepartmentAnalytics {
  rows: DepartmentAnalyticsRow[];
  total_departments: number;
  total_employees: number;
  face_verified: number;
  gps_verified: number;
  manual_review: number;
  attendance_trend: AnalyticsTrendPoint[];
  date_from: string;
  date_to: string;
}

export interface DayOffAnalytics {
  status_rows: AnalyticsCountRow[];
  type_rows: AnalyticsCountRow[];
  trend: AnalyticsTrendPoint[];
  total_requests: number;
  total_days: number;
  approved_days: number;
  pending_days: number;
  employee_count: number;
  date_from: string;
  date_to: string;
}

export interface AdvanceAnalytics {
  status_rows: AnalyticsCountRow[];
  branch_rows: AnalyticsCountRow[];
  department_rows: AnalyticsCountRow[];
  period_rows: AnalyticsCountRow[];
  trend: AnalyticsTrendPoint[];
  total_advances: number;
  total_amount: string;
  payroll_linked_count: number;
  payroll_deduction_total: string;
  cash_paid_count: number;
  cash_paid_total: string;
  employee_count: number;
  date_from: string;
  date_to: string;
}
