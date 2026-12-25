/**Employee 360 API client. All paths live in services/api/endpoints.ts.*/

import type { Paginated } from "@/types/api";

import { api } from "@/services/api/client";
import { endpoints } from "@/services/api/endpoints";

import type {
  EmployeeActivityItem,
  EmployeeAttendanceRow,
  EmployeeBreakRow,
  EmployeeDirectoryParams,
  EmployeeHistoryParams,
  EmployeeDirectoryRow,
  EmployeeOverview,
  EmployeeProfileData,
  EmployeeProductivityRow,
  EmployeeShiftRow,
} from "../types";

export interface EmployeeUpdatePayload {
  full_name?: string;
  email?: string | null;
  phone?: string;
  position?: string;
  notes?: string;
}

export interface EmployeeCreatePayload {
  username: string;
  full_name: string;
  branch_id: string;
  email?: string;
  password?: string;
  position?: string;
  phone?: string;
  additional_phone?: string;
  birth_date?: string;
  hire_date?: string;
  notes?: string;
  avatar_preset?: string;
  employee_id_number?: string;
  workplace?: string;
  work_schedule_type?: string;
  lunch_break?: string;
  penalty_bonus_template?: string;
  rest_day_pay_enabled?: boolean;
  commission_percent?: number;
  is_courier?: boolean;
  department_id?: string;
  salary?: { base_salary: string; salary_type?: string; currency?: string };
  schedule?: { start: string; end: string; weekdays: number[] };
  bonus?: { amount: string; reason?: string };
  /**UI-only hint for the success toast; backend ignores the role on create. */
  role?: "EMPLOYEE" | "MANAGER";
}

export const employeeApi = {
  list: (params?: EmployeeDirectoryParams) =>
    api.get<Paginated<EmployeeDirectoryRow>>(endpoints.employees360.list, { params }),
  detail: (id: string) => api.get<EmployeeProfileData>(endpoints.employees360.detail(id)),
  uploadAvatar: (id: string, image: string) =>
    api.post<EmployeeProfileData>(endpoints.employees360.avatar(id), { image }),
  overview: (id: string, params?: { date_from?: string; date_to?: string }) =>
    api.get<EmployeeOverview>(endpoints.employees360.overview(id), { params }),
  attendance: (id: string, params?: EmployeeHistoryParams) =>
    api.get<Paginated<EmployeeAttendanceRow>>(endpoints.employees360.attendance(id), { params }),
  shifts: (id: string, params?: EmployeeHistoryParams) =>
    api.get<Paginated<EmployeeShiftRow>>(endpoints.employees360.shifts(id), { params }),
  breaks: (id: string, params?: EmployeeHistoryParams) =>
    api.get<Paginated<EmployeeBreakRow>>(endpoints.employees360.breaks(id), { params }),
  productivity: (id: string, params?: EmployeeHistoryParams) =>
    api.get<Paginated<EmployeeProductivityRow>>(endpoints.employees360.productivity(id), {
      params,
    }),
  activity: (id: string, limit = 50) =>
    api.get<EmployeeActivityItem[]>(endpoints.employees360.activity(id), { params: { limit } }),
  resetPassword: (id: string) =>
    api.post<{ temporary_password: string; detail: string }>(endpoints.auth.passwordReset(id)),
  create: (payload: EmployeeCreatePayload) =>
    api.post<EmployeeDirectoryRow & { temporary_password: string }>(
      endpoints.employees360.list,
      payload,
    ),
  update: (id: string, payload: EmployeeUpdatePayload) =>
    api.patch<EmployeeProfileData>(endpoints.employees360.update(id), payload),
  status: (id: string, status: string, reason: string) =>
    api.patch<EmployeeProfileData>(endpoints.employees360.status(id), { status, reason }),
  deactivate: (id: string) =>
    api.post<{ detail: string; id: string }>(endpoints.employees360.deactivate(id), {}),
  role: (id: string, role: string) =>
    api.patch<EmployeeProfileData>(endpoints.employees360.role(id), { role }),
  invitation: (id: string, payload?: { branch_id?: string }) =>
    api.post<{ invitation_url: string; raw_token: string; invitation_status: string }>(
      endpoints.employees360.invitation(id),
      payload ?? {},
    ),
};
