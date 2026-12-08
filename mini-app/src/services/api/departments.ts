/**Department API service (Phase 22).*/

import type { Department, Paginated } from "@/types/api";

import { api } from "./client";
import { endpoints } from "./endpoints";

export interface DepartmentParams {
  search?: string;
  branch_id?: string;
  is_active?: boolean;
  ordering?: string;
  page?: number;
  page_size?: number;
}

export interface DepartmentPayload {
  name: string;
  description?: string;
  branch?: string | null;
  is_active?: boolean;
}

export const departmentsApi = {
  list: (params?: DepartmentParams) =>
    api.get<Paginated<Department>>(endpoints.departments.list, { params }),
  detail: (id: string) => api.get<Department>(endpoints.departments.detail(id)),
  create: (payload: DepartmentPayload) => api.post<Department>(endpoints.departments.list, payload),
  update: (id: string, payload: Partial<DepartmentPayload>) =>
    api.patch<Department>(endpoints.departments.detail(id), payload),
  remove: (id: string) => api.delete<Department>(endpoints.departments.detail(id)),
};
