/**Advance (cash advance) API service (Phase 22).*/

import type { Advance, Paginated } from "@/types/api";

import { api } from "./client";
import { endpoints } from "./endpoints";

export interface AdvanceParams {
  search?: string;
  employee_id?: string;
  branch_id?: string;
  department_id?: string;
  status?: string;
  payroll_period?: string;
  date_from?: string;
  date_to?: string;
  ordering?: string;
  page?: number;
  page_size?: number;
}

export interface AdvancePayload {
  employee?: string;
  branch?: string | null;
  amount: number;
  advance_date: string;
  description?: string;
}

export type AdvanceUpdatePayload = Partial<AdvancePayload>;

export const advancesApi = {
  list: (params?: AdvanceParams) =>
    api.get<Paginated<Advance>>(endpoints.advances.list, { params }),
  detail: (id: string) => api.get<Advance>(endpoints.advances.detail(id)),
  create: (payload: AdvancePayload) => api.post<Advance>(endpoints.advances.list, payload),
  update: (id: string, payload: AdvanceUpdatePayload) =>
    api.patch<Advance>(endpoints.advances.detail(id), payload),
  act: (id: string, action: "approve" | "reject" | "cancel") =>
    api.post<Advance>(endpoints.advances.action(id, action)),
  markPaid: (id: string, payload?: { payroll_period_id?: string }) =>
    api.post<Advance>(endpoints.advances.action(id, "mark-paid"), payload ?? {}),
};
