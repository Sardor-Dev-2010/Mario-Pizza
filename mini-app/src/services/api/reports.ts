/**Reports API service (read-only server-computed aggregations).*/

import type { ApiListParams } from "@/types/api";

import { api } from "./client";
import { endpoints } from "./endpoints";

export interface AttendanceReportRow {
  date: string;
  present: number;
  open?: number;
  late: number;
  absent: number;
  pending: number;
  worked_minutes: number;
}

export interface EmployeeMetricRow {
  employee_id: string;
  employee_name: string;
  worked_minutes?: number;
  late_minutes?: number;
  sessions: number;
}

export type TeamDay = Partial<
  Record<
    | "open"
    | "on_time"
    | "late"
    | "late_active"
    | "late_total"
    | "late_minutes"
    | "missing"
    | "expected"
    | "off"
    | "unscheduled"
    | "pending"
    | "worked_minutes",
    number
  >
>;

export interface CoverageRow {
  date: string;
  scheduled: number;
  checked_in: number;
}

export interface ProductivityReportRow {
  metric_code: string;
  metric_name: string;
  employee_name: string;
  value: string;
  period_start: string;
  period_end: string;
}

export const reportsApi = {
  teamDay: (day: string, branch_id?: string) =>
    api.get<{ rows: TeamDay[] }>(endpoints.reports.attendance, {
      params: { view: "team", date_from: day, date_to: day, branch_id },
    }),
  attendance: (params?: ApiListParams) =>
    api.get<{ rows: AttendanceReportRow[]; date_from: string; date_to: string }>(
      endpoints.reports.attendance,
      { params },
    ),
  lateness: (params?: ApiListParams) =>
    api.get<{ rows: EmployeeMetricRow[] }>(endpoints.reports.lateness, { params }),
  workedTime: (params?: ApiListParams) =>
    api.get<{ rows: EmployeeMetricRow[] }>(endpoints.reports.workedTime, { params }),
  shiftCoverage: (params?: ApiListParams) =>
    api.get<{ rows: CoverageRow[] }>(endpoints.reports.shiftCoverage, { params }),
  productivity: (params?: ApiListParams) =>
    api.get<{ rows: ProductivityReportRow[] }>(endpoints.reports.productivity, { params }),
};
