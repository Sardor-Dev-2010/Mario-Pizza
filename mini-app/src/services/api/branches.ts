/**Branch API service.*/

import type { AttendancePolicy, Branch, BranchDetail, Geofence } from "@/types/api";

import { api } from "./client";
import { endpoints } from "./endpoints";

export interface GeofenceWritePayload {
  name: string;
  latitude: string;
  longitude: string;
  radius_meters: number;
  is_active?: boolean;
}

export interface AttendancePolicyWritePayload {
  grace_period_minutes: number;
  require_gps: boolean;
  max_gps_accuracy_meters: number;
  effective_from?: string | null;
}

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
  createGeofence: (id: string, payload: GeofenceWritePayload) =>
    api.post<Geofence>(endpoints.branches.geofences(id), payload),
  updateGeofence: (id: string, geofenceId: string, payload: Partial<GeofenceWritePayload>) =>
    api.patch<Geofence>(endpoints.branches.geofenceDetail(id, geofenceId), payload),
  createPolicy: (id: string, payload: AttendancePolicyWritePayload) =>
    api.post<AttendancePolicy>(endpoints.branches.policies(id), payload),
};
