/**Shared day-off status / type labels (non-component module for fast-refresh).*/

import type { DayOffStatus, DayOffType } from "@/types/api";

export const DAY_OFF_STATUS_LABELS: Record<DayOffStatus, string> = {
  PENDING: "Kutilmoqda",
  APPROVED: "Tasdiqlangan",
  REJECTED: "Rad etilgan",
  CANCELLED: "Bekor qilingan",
};

export const DAY_OFF_TYPE_LABELS: Record<DayOffType, string> = {
  REGULAR: "Oddiy dam olish",
  PAID_LEAVE: "Pullik ta'til",
  UNPAID_LEAVE: "Pulliksiz ta'til",
  SICK_LEAVE: "Kasallik varaqasi",
};
