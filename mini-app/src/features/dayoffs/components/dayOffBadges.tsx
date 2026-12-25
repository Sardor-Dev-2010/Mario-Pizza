/**Shared day-off status badge for owner, manager and employee views.*/

import { AlertCircle, CheckCircle2, Clock3, XCircle } from "lucide-react";

import { StatusBadge } from "@/components/ui/badge";
import type { DayOffStatus } from "@/types/api";

import { DAY_OFF_STATUS_LABELS } from "./dayOffLabels";

export function DayOffStatusBadge({ status }: { status: DayOffStatus }) {
  const config = {
    PENDING: { tone: "off" as const, icon: <Clock3 size={14} aria-hidden="true" /> },
    APPROVED: { tone: "present" as const, icon: <CheckCircle2 size={14} aria-hidden="true" /> },
    REJECTED: { tone: "absent" as const, icon: <XCircle size={14} aria-hidden="true" /> },
    CANCELLED: { tone: "info" as const, icon: <AlertCircle size={14} aria-hidden="true" /> },
  }[status];
  return (
    <StatusBadge tone={config.tone} icon={config.icon}>
      {DAY_OFF_STATUS_LABELS[status]}
    </StatusBadge>
  );
}
