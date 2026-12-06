/**Employee API service.*/

import type { ApiListParams, Employee, EmployeeDetail, Paginated } from "@/types/api";

import { api } from "./client";
import { endpoints } from "./endpoints";

export const employeesApi = {
  list: (params?: ApiListParams) =>
    api.get<Paginated<Employee> | Employee[]>(endpoints.employees.list, { params }),
  detail: (id: string) => api.get<EmployeeDetail>(endpoints.employees.detail(id)),
  update: (id: string, data: { full_name?: string; email?: string; is_active?: boolean }) =>
    api.patch<EmployeeDetail>(endpoints.employees.update(id), data),
};
