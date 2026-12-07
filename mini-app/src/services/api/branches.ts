/**Branch API service.*/

import type { AttendancePolicy, Branch, BranchDetail, Geofence } from "@/types/api";

import { api } from "./client";
import { endpoints } from "./endpoints";

export const branchesApi = {
  list: (params?: { is_active?: boolean }) =>
    api.get<Branch[]>(endpoints.branches.list, { params }),
  detail: (id: string) => api.get<BranchDetail>(endpoints.branches.detail(id)),
  geofences: (id: string) => api.get<Geofence[]>(endpoints.branches.geofences(id)),
  policies: (id: string) => api.get<AttendancePolicy[]>(endpoints.branches.policies(id)),
  create: (payload: { name: string; timezone: string; address?: string }) =>
    api.post<Branch>(endpoints.branches.list, payload),
  update: (
    id: string,
    payload: { name?: string; timezone?: string; address?: string; is_active?: boolean },
  ) => api.patch<Branch>(endpoints.branches.detail(id), payload),
};
