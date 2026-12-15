/**Semantic status badges: color is always paired with an icon or word.*/

import { AlertCircle, CheckCircle2, Clock3, MinusCircle, XCircle } from "lucide-react";

import type {
  AttendanceEventStatus,
  AttendanceRecordStatus,
  ApprovalDecision,
  BranchRole,
  UserRole,
} from "@/types/api";
import { cn } from "@/utils/cn";

type Tone = "present" | "late" | "absent" | "off" | "info" | "brand";

const toneClasses: Record<Tone, string> = {
  present: "bg-present-bg text-present",
  late: "bg-late-bg text-late",
  absent: "bg-absent-bg text-absent",
  off: "bg-off-bg text-off",
  info: "bg-mist text-ink-600",
  brand: "bg-mist text-brand-600",
};

interface BadgeProps {
  tone?: Tone;
  icon?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export function StatusBadge({ tone = "info", icon, children, className }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex min-h-7 items-center gap-1.5 rounded-pill px-3 py-1 text-label",
        toneClasses[tone],
        className,
      )}
    >
      {icon}
      <span>{children}</span>
    </span>
  );
}

const recordMap: Record<
  AttendanceRecordStatus,
  { tone: Tone; label: string; icon: React.ReactNode }
> = {
  PENDING: { tone: "off", label: "Kutilmoqda", icon: <Clock3 size={14} /> },
  REVIEW: { tone: "late", label: "Tekshiruvda", icon: <AlertCircle size={14} /> },
  OPEN: { tone: "present", label: "Ishda", icon: <CheckCircle2 size={14} /> },
  CLOSED: { tone: "present", label: "Tasdiqlangan", icon: <CheckCircle2 size={14} /> },
  REJECTED: { tone: "absent", label: "Rad etilgan", icon: <XCircle size={14} /> },
};

export function AttendanceStatusBadge({ status }: { status: AttendanceRecordStatus | "NONE" }) {
  const item =
    status === "NONE"
      ? { tone: "off" as Tone, label: "Yozuv yo‘q", icon: <MinusCircle size={14} /> }
      : recordMap[status];
  return (
    <StatusBadge tone={item.tone} icon={item.icon}>
      {item.label}
    </StatusBadge>
  );
}

const eventMap: Record<AttendanceEventStatus, { tone: Tone; label: string }> = {
  PENDING: { tone: "late", label: "Kutilmoqda" },
  APPROVED: { tone: "present", label: "Tasdiqlangan" },
  REJECTED: { tone: "absent", label: "Rad etilgan" },
};

export function EventStatusBadge({ status }: { status: AttendanceEventStatus }) {
  const item = eventMap[status];
  return (
    <StatusBadge
      tone={item.tone}
      icon={
        status === "APPROVED" ? (
          <CheckCircle2 size={14} />
        ) : status === "REJECTED" ? (
          <XCircle size={14} />
        ) : (
          <Clock3 size={14} />
        )
      }
    >
      {item.label}
    </StatusBadge>
  );
}

export function DecisionBadge({ decision }: { decision: ApprovalDecision }) {
  const tone: Tone =
    decision === "APPROVED" ? "present" : decision === "REJECTED" ? "absent" : "late";
  return (
    <StatusBadge tone={tone}>
      {decision === "APPROVED"
        ? "Tasdiqlandi"
        : decision === "REJECTED"
          ? "Rad etildi"
          : "Tekshiruvda"}
    </StatusBadge>
  );
}

export function RoleBadge({ role }: { role: UserRole | BranchRole }) {
  const label =
    role === "EMPLOYEE" || role === "MEMBER" ? "Xodim" : role === "MANAGER" ? "Menejer" : "Admin";
  return <StatusBadge tone="off">{label}</StatusBadge>;
}

export function GpsBadge({ verified }: { verified: boolean }) {
  return (
    <StatusBadge
      tone={verified ? "present" : "absent"}
      icon={verified ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
    >
      {verified ? "Joylashuv tasdiqlangan" : "Joylashuv tasdiqlanmagan"}
    </StatusBadge>
  );
}
