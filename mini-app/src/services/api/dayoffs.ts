/**Day-off / leave request API service (Phase 22).*/

import type { DayOff, Paginated } from "@/types/api";

import { api } from "./client";
import { endpoints } from "./endpoints";

export interface DayOffParams {
  search?: string;
  employee_id?: string;
  branch_id?: string;
  department_id?: string;
  status?: string;
  day_off_type?: string;
  date_from?: string;
  date_to?: string;
  ordering?: string;
  page?: number;
  page_size?: number;
}

export interface DayOffPayload {
  employee?: string;
  branch?: string | null;
  start_date: string;
  end_date: string;
  day_off_type?: string;
  reason?: string;
}

export const dayOffsApi = {
  list: (params?: DayOffParams) => api.get<Paginated<DayOff>>(endpoints.dayOffs.list, { params }),
  detail: (id: string) => api.get<DayOff>(endpoints.dayOffs.detail(id)),
  create: (payload: DayOffPayload) => api.post<DayOff>(endpoints.dayOffs.list, payload),
  update: (id: string, payload: Partial<DayOffPayload>) =>
    api.patch<DayOff>(endpoints.dayOffs.detail(id), payload),
  act: (id: string, action: "approve" | "reject" | "cancel") =>
    api.post<DayOff>(endpoints.dayOffs.action(id, action)),
};
