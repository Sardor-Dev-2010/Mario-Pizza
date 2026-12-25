/**Shared API and domain types.

Every shape mirrors a backend serializer or OpenAPI component. Backend remains the
authority; these types are compile-time contracts only.
*/

import { localizeBackendMessage } from "@/utils/backendMessages";

export type UserRole = "EMPLOYEE" | "MANAGER" | "OWNER";

/** Exactly three business roles. OWNER has global authority. */
export function isOwnerRole(role?: UserRole | null): boolean {
  return role === "OWNER";
}

export function isManagerRole(role?: UserRole | null): boolean {
  return role === "MANAGER" || isOwnerRole(role);
}
export type BranchRole = "MEMBER" | "MANAGER";

export interface User {
  id: string;
  username: string;
  telegram_id: number | null;
  telegram_username: string;
  full_name: string;
  email: string | null;
  role: UserRole;
  is_active: boolean;
  must_change_password?: boolean;
  date_joined: string;
  /** Present on /auth/me/: explicit department assignment (null = none). */
  department_id?: string | null;
  department_name?: string | null;
  branch_id?: string | null;
  branch_name?: string | null;
}

export interface BranchMembership {
  id: string;
  branch: string;
  branch_name: string;
  branch_timezone: string;
  role: BranchRole;
  is_active: boolean;
}

export interface Employee extends User {
  branch_ids: string[];
  membership_count: number;
}

export interface EmployeeDetail extends User {
  branch_ids: string[];
  memberships: BranchMembership[];
  last_login: string | null;
  is_staff: boolean;
}

export interface Branch {
  id: string;
  name: string;
  timezone: string;
  address: string;
  is_active: boolean;
  employee_count?: number;
  geofence_count?: number;
}

export interface BranchDetail extends Branch {
  geofences: Geofence[];
  policies: AttendancePolicy[];
  created_at: string;
  updated_at: string;
}

/**Phase 22: org unit bound to one branch or company-wide (branch = null). */
export interface Department {
  id: string;
  name: string;
  description: string;
  branch: string | null;
  branch_name: string | null;
  is_active: boolean;
  employee_count: number;
  created_at: string;
  updated_at: string;
}

export type DayOffType = "REGULAR" | "PAID_LEAVE" | "UNPAID_LEAVE" | "SICK_LEAVE";
export type DayOffStatus = "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";

/**Phase 22: employee leave / day-off request (never mutates attendance). */
export interface DayOff {
  id: string;
  employee: string;
  employee_name: string;
  branch: string;
  branch_name: string;
  department: string | null;
  department_name: string | null;
  start_date: string;
  end_date: string;
  day_off_type: DayOffType;
  status: DayOffStatus;
  reason: string;
  created_by: string | null;
  created_by_name: string | null;
  reviewed_by: string | null;
  reviewed_by_name: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
}

export type AdvanceStatus = "PENDING" | "APPROVED" | "REJECTED" | "PAID" | "CANCELLED";

/**Phase 22: employee advance request with optional payroll-period link. */
export interface Advance {
  id: string;
  employee: string;
  employee_name: string;
  branch: string;
  branch_name: string;
  department: string | null;
  department_name: string | null;
  amount: string;
  currency: string;
  advance_date: string;
  description: string;
  status: AdvanceStatus;
  created_by: string | null;
  created_by_name: string | null;
  approved_by: string | null;
  approved_by_name: string | null;
  approved_at: string | null;
  payroll_period: string | null;
  payroll_period_label: string | null;
  has_payroll_deduction: boolean;
  paid_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Geofence {
  id: string;
  name: string;
  latitude: string;
  longitude: string;
  radius_meters: number;
  is_active: boolean;
}

export interface AttendancePolicy {
  id: string;
  grace_period_minutes: number;
  require_gps: boolean;
  max_gps_accuracy_meters: number;
  effective_from: string;
  effective_to: string | null;
  is_active: boolean;
}

export type AttendanceRecordStatus = "PENDING" | "OPEN" | "CLOSED" | "REJECTED" | "REVIEW";
export type AttendanceEventType = "CHECK_IN" | "CHECK_OUT";
export type AttendanceEventStatus = "PENDING" | "APPROVED" | "REJECTED";
export type ApprovalDecision = "APPROVED" | "REJECTED" | "REVIEW";

export interface AttendanceRecord {
  id: string;
  employee: string;
  employee_name?: string;
  branch: string;
  branch_name?: string;
  shift: string | null;
  work_date: string;
  status: AttendanceRecordStatus;
  idempotency_key: string;
  late_minutes?: string | number;
  created_at: string;
  updated_at: string;
}

export interface AttendanceEvent {
  id: string;
  record: string;
  event_type: AttendanceEventType;
  status: AttendanceEventStatus;
  occurred_at: string;
  latitude: string | null;
  longitude: string | null;
  gps_accuracy_meters: number | null;
  gps_verified: boolean;
  gps_status:
    | "VERIFIED_INSIDE"
    | "OUTSIDE_GEOFENCE"
    | "LOW_ACCURACY"
    | "LOCATION_PERMISSION_DENIED"
    | "LOCATION_UNAVAILABLE"
    | "LOCATION_REVIEW_REQUIRED";
  distance_meters: string | null;
  idempotency_key: string;
  created_at: string;
  updated_at: string;
  approvals?: AttendanceApproval[];
  employee_name?: string;
  branch_name?: string;
}

export interface AttendanceApproval {
  id: string;
  event: string;
  approver: string;
  approver_name: string;
  decision: ApprovalDecision;
  note: string;
  created_at: string;
}

export interface BreakRecord {
  id: string;
  attendance: string;
  start_at: string;
  end_at: string | null;
  is_paid: boolean;
  recorded_by: string;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface AttendanceRecordDetail extends AttendanceRecord {
  events: AttendanceEvent[];
  breaks: BreakRecord[];
}

export interface SessionCalculations {
  worked_minutes: string;
  paid_break_minutes: string;
  late_minutes: string;
  /**Manager-granted excuse minutes removed from the lateness that is fined.*/
  excused_minutes?: string;
  /**Late minutes after the excuse: the base of the LATE deduction.*/
  fined_late_minutes?: string;
  cross_midnight_minutes: string;
  scheduled_minutes: string;
  daily_base?: string | null;
  bonus_total?: string;
  penalty_total?: string;
  advance_given?: string;
  total?: string | null;
  remaining?: string | null;
}

export type ExcuseRequestStatus = "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";

export interface ExcuseRequest {
  id: string;
  employee: string;
  employee_name: string;
  branch: string;
  branch_name: string;
  work_date: string;
  minutes: number;
  reason: string;
  status: ExcuseRequestStatus;
  reviewed_by_name: string | null;
  reviewed_at: string | null;
  review_note: string;
  created_at: string;
}

export interface AttendanceSummary {
  has_record: boolean;
  record_id: string | null;
  status: AttendanceRecordStatus | "NONE";
  work_date: string;
  shift_id: string | null;
  shift_start: string | null;
  shift_end: string | null;
  check_in: string | null;
  check_out: string | null;
  check_in_pending: boolean;
  check_out_pending: boolean;
  worked_minutes: string;
  late_minutes: string;
  excused_minutes: string;
  excused_until: string | null;
  fined_late_minutes: string;
  active_break: BreakRecord | null;
  branch_id: string | null;
  branch_name: string | null;
  unread_notifications: number;
  upcoming_shifts: number;
  recent_attendance: AttendanceRecord[];
}

export interface Shift {
  id: string;
  schedule: string;
  employee: string;
  employee_name: string;
  template: string | null;
  template_name: string | null;
  branch_id: string;
  start: string;
  end: string;
  status: "SCHEDULED" | "CANCELLED";
  crosses_midnight: boolean;
  notes: string;
  created_at: string;
}

export interface ShiftTemplate {
  id: string;
  name: string;
  start_time: string;
  end_time: string;
  crosses_midnight: boolean;
  is_active: boolean;
}

export interface MonthlySchedule {
  id: string;
  branch: string;
  branch_name: string;
  month: string;
  status: "DRAFT" | "PUBLISHED" | "CLOSED";
  published_at: string | null;
  created_at: string;
}

export interface ProductivityMetric {
  id: string;
  branch: string;
  branch_name: string;
  code: string;
  name: string;
  metric_type: "PRODUCTIVITY_SCORE" | "OUTPUT_PER_HOUR" | "WORK_TIME_RATIO";
  description: string;
  is_active: boolean;
}

export interface ProductivityResult {
  id: string;
  metric: string;
  metric_name: string;
  metric_code: string;
  employee: string;
  employee_name: string;
  shift: string | null;
  period_start: string;
  period_end: string;
  value: string;
  source: "MANUAL" | "COMPUTED";
  created_at: string;
}

export interface ProductivitySnapshot {
  id: string;
  branch: string;
  employee: string;
  employee_name: string;
  metric: string;
  metric_name: string;
  period_start: string;
  period_end: string;
  value: string;
  calculated_at: string;
}

/**Mirrors the backend NotificationType choices so no server value is untyped.*/
export type NotificationType =
  | "SHIFT_REMINDER"
  | "ATTENDANCE_APPROVED"
  | "ATTENDANCE_REJECTED"
  | "TASK_ASSIGNED"
  | "TASK_SUBMITTED"
  | "TASK_REJECTED"
  | "TASK_COMPLETED"
  | "TASK_CANCELLED"
  | "DAY_OFF"
  | "ADVANCE"
  | "BONUS"
  | "PENALTY"
  | "PAYROLL"
  | "VERIFICATION"
  | "MANUAL_REVIEW"
  | "EMPLOYEE_CREATED"
  | "TEMPORARY_PASSWORD"
  | "FACE_ENROLLMENT"
  | "FACE_VERIFICATION"
  | "SYSTEM";
export type NotificationChannel = "IN_APP" | "EMAIL" | "SMS" | "PUSH";

export interface AppNotification {
  id: string;
  recipient: string;
  branch: string;
  branch_name: string;
  type: NotificationType;
  type_label: string;
  title: string;
  body: string;
  channel: NotificationChannel;
  status: "PENDING" | "SENT" | "FAILED";
  read_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface NotificationPreference {
  id: string;
  channel: NotificationChannel;
  is_enabled: boolean;
  created_at: string;
}

export interface Paginated<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

/** Thrown for any non-2xx response from the v1 API. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly detail: unknown,
  ) {
    super(statusMessage(status));
    this.name = "ApiError";
  }

  get message(): string {
    return localizeBackendMessage(normalizeDetail(this.detail) ?? statusMessage(this.status));
  }
}

function statusMessage(status: number): string {
  const messages: Record<number, string> = {
    0: "Tarmoq bilan aloqa yo‘q. Internetni tekshiring.",
    400: "Ma’lumotlarni tekshirib, qaytadan urinib ko‘ring.",
    401: "Kirish muddati tugadi. Qaytadan kiring.",
    403: "Bu amalga ruxsat yo‘q. Administrator bilan bog‘laning.",
    404: "So‘ralgan ma’lumot topilmadi.",
    408: "So‘rov vaqti tugadi. Qaytadan urinib ko‘ring.",
    409: "Bu amalni hozir bajarib bo‘lmaydi. Ma’lumotlarni yangilab qaytadan urinib ko‘ring.",
    429: "Juda ko‘p so‘rov yuborildi. Biroz kutib, qaytadan urinib ko‘ring.",
    500: "Serverda muammo yuz berdi. Biroz kutib, qaytadan urinib ko‘ring.",
  };
  return messages[status] ?? "So‘rov bajarilmadi. Qaytadan urinib ko‘ring.";
}

export function normalizeDetail(detail: unknown): string | null {
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) return detail.map(normalizeDetail).filter(Boolean).join(" ");
  if (detail && typeof detail === "object") {
    const values = Object.values(detail as Record<string, unknown>);
    const parts = values.map(normalizeDetail).filter(Boolean);
    if (parts.length) return parts.join(" ");
  }
  return null;
}

export interface ApiListParams {
  search?: string;
  branch_id?: string;
  employee_id?: string;
  status?: string;
  date_from?: string;
  date_to?: string;
  page?: number;
  page_size?: number;
  role?: string;
  is_active?: boolean;
  active?: boolean;
  unread_only?: boolean;
  metric_id?: string;
  mine?: boolean;
  work_date?: string;
}
