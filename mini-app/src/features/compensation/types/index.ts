/**Compensation frontend types mirroring backend serializers.*/

export interface PenaltyRuleData {
  id: string;
  branch: string;
  branch_name: string;
  reason_code: string;
  name: string;
  per_minute_amount: string | null;
  fixed_amount: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface PenaltyRulePayload {
  reason_code: string;
  name: string;
  per_minute_amount?: string | null;
  fixed_amount?: string | null;
  is_active?: boolean;
}

export interface CompensationPolicyData {
  id: string;
  branch: string;
  branch_name: string;
  currency: string;
  monthly_proration: string;
  minutes_per_hour: number;
  working_days_per_month: number;
  hours_per_day: number;
  rounding_decimal_places: number;
  rounding_mode: string;
  overtime_enabled: boolean;
  overtime_multiplier: string | null;
  is_active: boolean;
  is_complete: boolean;
}

export interface SalaryRow {
  id: string;
  employee: string;
  employee_name: string;
  branch: string;
  branch_name: string;
  salary_type: "MONTHLY" | "HOURLY";
  base_salary: string | null;
  hourly_rate: string | null;
  currency: string;
  effective_from: string;
  effective_until: string | null;
  status: string;
}

export interface AdjustmentRow {
  id: string;
  employee: string;
  employee_name: string;
  branch: string;
  branch_name: string;
  adjustment_type: "BONUS" | "DEDUCTION";
  amount: string;
  currency: string;
  reason: string;
  reason_code: string;
  effective_date: string;
  payroll_period: string | null;
  status: string;
  created_by: string;
  created_by_name: string;
  approved_by: string | null;
  approved_by_name: string | null;
  approved_at: string | null;
  reverses: string | null;
}

export interface PayrollPeriodRow {
  id: string;
  branch: string;
  branch_name: string;
  period_start: string;
  period_end: string;
  status: string;
  currency: string;
  created_by: string;
  approved_by: string | null;
  approved_at: string | null;
  closed_at: string | null;
  record_count: number;
}

export interface PayrollRecordRow {
  id: string;
  payroll_period: string;
  employee: string;
  employee_name: string;
  branch: string;
  branch_name: string;
  salary_profile: string | null;
  salary_snapshot: Record<string, unknown>;
  worked_minutes: string;
  overtime_minutes: string;
  bonus_total: string;
  deduction_total: string;
  gross_amount: string;
  net_amount: string;
  currency: string;
  calculation_details: Record<string, unknown>;
  calculation_version: string;
  status: string;
  calculated_at: string | null;
}

export interface CompensationSummary {
  totals: {
    records: number;
    employees: number;
    gross_amount: string;
    bonus_total: string;
    deduction_total: string;
    net_amount: string;
  };
  by_status: { payroll_period__status: string; count: number; net: string }[];
}

export interface EmployeeCompensationSummary {
  count: number;
  gross_amount: string;
  net_amount: string;
  bonus_total: string;
  deduction_total: string;
}

export interface Paginated<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}
