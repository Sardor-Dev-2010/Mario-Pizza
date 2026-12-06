/**Shift/schedule API service.*/

import type { ApiListParams, MonthlySchedule, Paginated, Shift, ShiftTemplate } from "@/types/api";

import { api } from "./client";
import { endpoints } from "./endpoints";

export interface ShiftCreateRequest {
  branch_id: string;
  employee_id: string;
  template_id?: string | null;
  start: string;
  end: string;
  notes?: string;
}

export const shiftsApi = {
  list: (params?: ApiListParams) =>
    api.get<Paginated<Shift> | Shift[]>(endpoints.shifts.list, { params }),
  detail: (id: string) => api.get<Shift>(endpoints.shifts.detail(id)),
  create: (data: ShiftCreateRequest) => api.post<Shift>(endpoints.shifts.create, data),
  templates: (branchId?: string) =>
    api.get<ShiftTemplate[]>(endpoints.shifts.templates, {
      params: branchId ? { branch_id: branchId } : undefined,
    }),
  schedules: (branchId?: string) =>
    api.get<MonthlySchedule[]>(endpoints.shifts.schedules, {
      params: branchId ? { branch_id: branchId } : undefined,
    }),
};
