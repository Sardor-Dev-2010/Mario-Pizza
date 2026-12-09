/**Shared advance labels (non-component module for fast-refresh).*/

import type { AdvanceStatus } from "@/types/api";

export const ADVANCE_STATUS_LABELS: Record<AdvanceStatus, string> = {
  PENDING: "Kutilmoqda",
  APPROVED: "Tasdiqlangan",
  REJECTED: "Rad etilgan",
  PAID: "To‘langan",
  CANCELLED: "Bekor qilingan",
};
