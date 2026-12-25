/**Attendance API service.*/

import type {
  ApprovalDecision,
  AttendanceRecord,
  AttendanceRecordDetail,
  AttendanceEvent,
  AttendanceSummary,
  BreakRecord,
  ExcuseRequest,
  Paginated,
  SessionCalculations,
  ApiListParams,
} from "@/types/api";

import { api } from "./client";
import { endpoints } from "./endpoints";

export type AttendanceGPSStatus =
  | "VERIFIED_INSIDE"
  | "OUTSIDE_GEOFENCE"
  | "LOW_ACCURACY"
  | "LOCATION_PERMISSION_DENIED"
  | "LOCATION_UNAVAILABLE"
  | "LOCATION_REVIEW_REQUIRED";

export interface CheckInRequest {
  branch_id: string;
  latitude?: number;
  longitude?: number;
  gps_accuracy_meters?: number;
  gps_status?: AttendanceGPSStatus;
  idempotency_key: string;
  shift_id?: string;
}

export interface CheckOutRequest {
  attendance_id: string;
  latitude?: number;
  longitude?: number;
  gps_accuracy_meters?: number;
  gps_status?: AttendanceGPSStatus;
  idempotency_key: string;
}

export interface GeoResult {
  latitude: number;
  longitude: number;
  accuracy: number;
}

export interface OnlineTrackingRow {
  employee_id: string;
  full_name: string;
  branch_name: string;
  session_status: string;
  open_session: boolean;
  location_sharing: boolean;
  /**Fresh ping (last 10 minutes) while the employee shares location; else null. */
  live_location: {
    latitude: number;
    longitude: number;
    accuracy_meters: number | null;
    updated_at: string;
  } | null;
  latest_event: {
    event_type: string;
    event_status: string;
    gps_status: AttendanceGPSStatus;
    latitude: number | null;
    longitude: number | null;
    occurred_at: string;
  } | null;
}

export interface OnlineTrackingResponse {
  checked_at: string;
  rows: OnlineTrackingRow[];
}

export interface LocationShareRequest {
  sharing: boolean;
  latitude?: number;
  longitude?: number;
  accuracy_meters?: number;
}

export interface LocationShareResponse {
  sharing: boolean;
  latitude: number | null;
  longitude: number | null;
  accuracy_meters: number | null;
  updated_at: string | null;
}

export const attendanceApi = {
  summary: () => api.get<AttendanceSummary>(endpoints.attendance.summary),
  online: () => api.get<OnlineTrackingResponse>(endpoints.attendance.online),
  records: (params?: ApiListParams) =>
    api.get<Paginated<AttendanceRecord> | AttendanceRecord[]>(endpoints.attendance.records, {
      params,
    }),
  record: (id: string) => api.get<AttendanceRecordDetail>(endpoints.attendance.record(id)),
  pendingEvents: () => api.get<AttendanceEvent[]>(endpoints.attendance.pendingEvents),
  checkIn: (data: CheckInRequest) =>
    api.post<{ record: AttendanceRecord; event: AttendanceEvent }>(
      endpoints.attendance.checkIn,
      data,
    ),
  checkOut: (data: CheckOutRequest) =>
    api.post<{ record: AttendanceRecord; event: AttendanceEvent }>(
      endpoints.attendance.checkOut,
      data,
    ),
  approve: (
    id: string,
    decision: ApprovalDecision,
    note: string,
    excusedMinutes?: number | null,
    excuseReason?: string,
  ) =>
    api.post<unknown>(endpoints.attendance.approve(id), {
      decision,
      note,
      // Omitted entirely unless the approver typed a value: the backend keeps
      // the record's current excuse in that case.
      ...(excusedMinutes === undefined || excusedMinutes === null
        ? {}
        : { excused_minutes: excusedMinutes, excuse_reason: excuseReason ?? "" }),
    }),
  reject: (id: string, note: string) =>
    api.post<AttendanceEvent>(endpoints.attendance.reject(id), { note }),
  startBreak: (id: string, isPaid: boolean, notes: string) =>
    api.post<BreakRecord>(endpoints.attendance.breakStart(id), { is_paid: isPaid, notes }),
  endBreak: (id: string, endAt: string) =>
    api.post<BreakRecord>(endpoints.attendance.breakEnd(id), { end_at: endAt }),
  calculations: (id: string) => api.get<SessionCalculations>(endpoints.attendance.calculations(id)),
  shareLocation: (id: string, data: LocationShareRequest) =>
    api.post<LocationShareResponse>(endpoints.attendance.location(id), data),
  excuseRequests: (params?: ApiListParams) =>
    api.get<Paginated<ExcuseRequest> | ExcuseRequest[]>(endpoints.attendance.excuseRequests, {
      params,
    }),
  createExcuseRequest: (data: {
    branch_id: string;
    work_date: string;
    minutes: number;
    reason: string;
  }) => api.post<ExcuseRequest>(endpoints.attendance.excuseRequests, data),
  cancelExcuseRequest: (id: string) =>
    api.post<ExcuseRequest>(endpoints.attendance.excuseCancel(id), {}),
  reviewExcuseRequest: (id: string, decision: "APPROVED" | "REJECTED", note: string) =>
    api.post<ExcuseRequest>(endpoints.attendance.excuseReview(id), { decision, note }),
};
