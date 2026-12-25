/**Shared advance status badge.*/

import { AlertCircle, CheckCircle2, Clock3, Wallet, XCircle } from "lucide-react";

import { StatusBadge } from "@/components/ui/badge";
import type { AdvanceStatus } from "@/types/api";

import { ADVANCE_STATUS_LABELS } from "./advanceLabels";

export function AdvanceStatusBadge({ status }: { status: AdvanceStatus }) {
  const config = {
    PENDING: { tone: "off" as const, icon: <Clock3 size={14} aria-hidden="true" /> },
    APPROVED: { tone: "present" as const, icon: <CheckCircle2 size={14} aria-hidden="true" /> },
    REJECTED: { tone: "absent" as const, icon: <XCircle size={14} aria-hidden="true" /> },
    PAID: { tone: "brand" as const, icon: <Wallet size={14} aria-hidden="true" /> },
    CANCELLED: { tone: "info" as const, icon: <AlertCircle size={14} aria-hidden="true" /> },
  }[status];
  return (
    <StatusBadge tone={config.tone} icon={config.icon}>
      {ADVANCE_STATUS_LABELS[status]}
    </StatusBadge>
  );
}
