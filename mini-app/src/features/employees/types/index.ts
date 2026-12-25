/**Frontend types for Employee 360. Mirrors backend serializers.*/

import type { AttendanceRecordStatus, UserRole } from "@/types/api";

export type EmploymentStatus = "ACTIVE" | "INACTIVE" | "SUSPENDED" | "TERMINATED";

export interface EmployeeBranch {
  id: string;
  name: string;
  role: "MEMBER" | "MANAGER";
}

export interface EmployeeDirectoryRow {
  employee_id: string;
  username: string;
  full_name: string;
  telegram_username: string;
  telegram_connected: boolean;
  email: string | null;
  role: UserRole;
  is_active: boolean;
  date_joined: string;
  branches: EmployeeBranch[];
  position: string;
  employment_status: EmploymentStatus;
  latest_attendance_status: AttendanceRecordStatus | null;
  worked_minutes: string;
  late_minutes?: string;
  check_in?: string | null;
  check_out?: string | null;
  schedule_start?: string | null;
  schedule_end?: string | null;
  work_start?: string | null;
  work_end?: string | null;
  attendance?: string | null;
  branch?: string | null;
  department?: string | null;
}

export interface EmployeeProfileData {
  employee_id: string;
  username: string;
  full_name: string;
  telegram_id: number | null;
  telegram_username: string;
  telegram_connected: boolean;
  email: string | null;
  role: UserRole;
  branch_id?: string | null;
  branch_name?: string;
  is_active: boolean;
  date_joined: string;
  profile: {
    position: string;
    hire_date: string | null;
    notes: string;
    phone: string;
    additional_phone: string;
    birth_date: string | null;
    employment_status: EmploymentStatus;
    avatar_data?: string;
    commission_percent?: string | null;
    is_courier?: boolean;
  };
  memberships: {
    id: string;
    branch_id: string;
    branch_name: string;
    role: string;
    is_active: boolean;
  }[];
}

export interface EmployeeOverview {
  date_from: string;
  date_to: string;
  worked_minutes: string;
  worked_hours: string;
  attendance_days: number;
  late_arrivals: number;
  late_minutes: string;
  absence_count: number;
  completed_shifts: number;
  break_minutes: string;
  average_worked_minutes: string;
  has_data: boolean;
}

export interface EmployeeAttendanceRow {
  id: string;
  work_date: string;
  branch: string;
  branch_name: string;
  shift: string | null;
  shift_start: string | null;
  shift_end: string | null;
  status: AttendanceRecordStatus;
  check_in: string | null;
  check_out: string | null;
  worked_minutes: string;
  break_minutes: string;
  late_minutes: string;
}

export interface EmployeeShiftRow {
  id: string;
  start: string;
  end: string;
  branch_name: string;
  template_name: string | null;
  status: string;
  notes: string;
}

export interface EmployeeBreakRow {
  id: string;
  attendance: string;
  start_at: string;
  end_at: string | null;
  is_paid: boolean;
  recorded_by: string;
  branch_name: string;
  duration_minutes: string | null;
}

export interface EmployeeProductivityRow {
  id: string;
  metric_name: string;
  metric_code: string;
  period_start: string;
  period_end: string;
  value: string;
  source: string;
}

export interface EmployeeActivityItem {
  at: string;
  type: string;
  label: string;
  detail: Record<string, unknown>;
  source: string;
}

export interface EmployeeDirectoryParams {
  search?: string;
  branch_id?: string;
  role?: string;
  employment_status?: string;
  attendance_status?: string;
  is_active?: boolean;
  ordering?: string;
  page?: number;
  page_size?: number;
  date_from?: string;
  date_to?: string;
}

export interface EmployeeHistoryParams {
  date_from?: string;
  date_to?: string;
  status?: string;
  page?: number;
  page_size?: number;
}
