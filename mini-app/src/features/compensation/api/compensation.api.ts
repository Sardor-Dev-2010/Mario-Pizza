/**Compensation API client. All paths are centralized in endpoints.ts.*/

import { api } from "@/services/api/client";
import { endpoints } from "@/services/api/endpoints";

import type {
  AdjustmentRow,
  CompensationPolicyData,
  CompensationSummary,
  EmployeeCompensationSummary,
  Paginated,
  PayrollPeriodRow,
  PayrollRecordRow,
  PenaltyRuleData,
  PenaltyRulePayload,
  SalaryRow,
} from "../types";

export interface SalaryPayload {
  employee_id: string;
  branch_id: string;
  salary_type: "MONTHLY" | "HOURLY";
  base_salary?: string;
  hourly_rate?: string;
  currency?: string;
  effective_from: string;
  effective_until?: string;
}

export interface AdjustmentPayload {
  employee_id: string;
  branch_id: string;
  adjustment_type: "BONUS" | "DEDUCTION";
  amount: string;
  currency?: string;
  reason: string;
  reason_code?: string;
  effective_date: string;
  payroll_period_id?: string;
}

export interface PolicyPayload {
  currency: "UZS" | "USD";
  monthly_proration: "FULL_PERIOD" | "CALENDAR_DAYS" | "SCHEDULED_DAYS";
  minutes_per_hour?: number;
  working_days_per_month?: number;
  hours_per_day?: number;
  rounding_decimal_places?: number;
  overtime_enabled?: boolean;
  overtime_multiplier?: string;
}

type Params = Record<string, string | number | boolean | undefined>;

export const compensationApi = {
  // A branch without a policy answers 200 with an empty body; TanStack Query
  // rejects `undefined` query data, so normalize the absence to null here.
  policy: (branchId?: string) =>
    api
      .get<CompensationPolicyData | null>(endpoints.compensation.policy, {
        params: branchId ? { branch_id: branchId } : undefined,
      })
      .then((data) => data ?? null),
  updatePolicy: (branchId: string, payload: PolicyPayload) =>
    api.put<CompensationPolicyData>(endpoints.compensation.policy, payload, {
      params: { branch_id: branchId },
    }),
  penaltyRules: (branchId?: string) =>
    api.get<PenaltyRuleData[]>(endpoints.compensation.penaltyRules, {
      params: branchId ? { branch_id: branchId } : undefined,
    }),
  createPenaltyRule: (branchId: string, payload: PenaltyRulePayload) =>
    api.post<PenaltyRuleData>(endpoints.compensation.penaltyRules, payload, {
      params: { branch_id: branchId },
    }),
  updatePenaltyRule: (id: string, payload: PenaltyRulePayload) =>
    api.patch<PenaltyRuleData>(endpoints.compensation.penaltyRule(id), payload),
  deletePenaltyRule: (id: string) => api.delete<void>(endpoints.compensation.penaltyRule(id)),
  salaries: (params?: Params) =>
    api.get<Paginated<SalaryRow>>(endpoints.compensation.salaries, { params }),
  createSalary: (payload: SalaryPayload) =>
    api.post<SalaryRow>(endpoints.compensation.salaries, payload),
  activateSalary: (id: string) => api.post<SalaryRow>(endpoints.compensation.salaryActivate(id)),
  adjustments: (params?: Params) =>
    api.get<Paginated<AdjustmentRow>>(endpoints.compensation.adjustments, { params }),
  penalties: () => api.get<Paginated<AdjustmentRow>>(endpoints.compensation.penalties),
  createAdjustment: (payload: AdjustmentPayload) =>
    api.post<AdjustmentRow>(endpoints.compensation.adjustments, payload),
  adjustmentAction: (id: string, action: string, payload?: object) =>
    api.post<AdjustmentRow>(endpoints.compensation.adjustmentAction(id, action), payload),
  periods: (params?: Params) =>
    api.get<Paginated<PayrollPeriodRow>>(endpoints.compensation.periods, { params }),
  createPeriod: (payload: { branch_id: string; period_start: string; period_end: string }) =>
    api.post<PayrollPeriodRow>(endpoints.compensation.periods, payload),
  periodAction: (id: string, action: string, payload?: object) =>
    api.post<PayrollPeriodRow>(endpoints.compensation.periodAction(id, action), payload),
  records: (params?: Params) =>
    api.get<Paginated<PayrollRecordRow>>(endpoints.compensation.records, { params }),
  employeeHistory: (employeeId: string, params?: Params) =>
    api.get<Paginated<PayrollRecordRow>>(endpoints.compensation.employeeHistory(employeeId), {
      params,
    }),
  employeeSummary: (employeeId: string) =>
    api.get<EmployeeCompensationSummary>(endpoints.compensation.employeeSummary(employeeId)),
  report: (report: string, params?: Params) =>
    api.get<CompensationSummary>(endpoints.compensation.report(report), { params }),
};
