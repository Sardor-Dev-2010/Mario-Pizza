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
        // nowrap: a wrapped two-line label turns a status pill into a fat blob
        // inside narrow table cells.
        "inline-flex min-h-7 items-center gap-1.5 whitespace-nowrap rounded-pill px-3 py-1 text-label",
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
  PENDING: { tone: "off", label: "Kutilmoqda", icon: <Clock3 size={14} aria-hidden="true" /> },
  REVIEW: {
    tone: "late",
    label: "Tekshiruvda",
    icon: <AlertCircle size={14} aria-hidden="true" />,
  },
  OPEN: { tone: "present", label: "Ishda", icon: <CheckCircle2 size={14} aria-hidden="true" /> },
  CLOSED: {
    tone: "present",
    label: "Tasdiqlangan",
    icon: <CheckCircle2 size={14} aria-hidden="true" />,
  },
  REJECTED: {
    tone: "absent",
    label: "Rad etilgan",
    icon: <XCircle size={14} aria-hidden="true" />,
  },
};

export function AttendanceStatusBadge({ status }: { status: AttendanceRecordStatus | "NONE" }) {
  const item =
    status === "NONE"
      ? {
          tone: "off" as Tone,
          label: "Yozuv yo‘q",
          icon: <MinusCircle size={14} aria-hidden="true" />,
        }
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
          <CheckCircle2 size={14} aria-hidden="true" />
        ) : status === "REJECTED" ? (
          <XCircle size={14} aria-hidden="true" />
        ) : (
          <Clock3 size={14} aria-hidden="true" />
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
    role === "EMPLOYEE" || role === "MEMBER"
      ? "Xodim"
      : role === "MANAGER"
        ? "Menejer"
        : "Biznes egasi";
  return <StatusBadge tone="off">{label}</StatusBadge>;
}

export function GpsBadge({ verified }: { verified: boolean }) {
  return (
    <StatusBadge
      tone={verified ? "present" : "absent"}
      icon={
        verified ? (
          <CheckCircle2 size={14} aria-hidden="true" />
        ) : (
          <XCircle size={14} aria-hidden="true" />
        )
      }
    >
      {verified ? "Joylashuv tasdiqlangan" : "Joylashuv tasdiqlanmagan"}
    </StatusBadge>
  );
}
