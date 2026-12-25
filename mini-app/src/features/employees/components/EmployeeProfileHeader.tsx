/**Employee profile header and overview cards (real backend data only).*/

import {
  CalendarDays,
  CheckCircle2,
  Clock3,
  Coffee,
  Gauge,
  KeyRound,
  Mail,
  MinusCircle,
  Pencil,
  Phone,
  ShieldCheck,
  Timer,
  Upload,
  UserRound,
  UserRoundX,
  XCircle,
} from "lucide-react";
import { useRef } from "react";

import { Card, CardContent, StatCard } from "@/components/ui/card";
import { RoleBadge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDate, formatMinutes, formatRange, initials, EMPTY_TEXT } from "@/utils/format";
import { fileToBase64 } from "@/utils/image";
import { statusLabel } from "@/utils/labels";

import { useUploadAvatar } from "../hooks/employee.queries";
import type { EmployeeOverview, EmployeeProfileData, EmploymentStatus } from "../types";

const STATUS_TONE: Record<EmploymentStatus, "present" | "late" | "off" | "absent"> = {
  ACTIVE: "present",
  INACTIVE: "off",
  SUSPENDED: "late",
  TERMINATED: "absent",
};

const STATUS_ICON: Record<EmploymentStatus, React.ReactNode> = {
  ACTIVE: <CheckCircle2 size={14} aria-hidden="true" />,
  INACTIVE: <MinusCircle size={14} aria-hidden="true" />,
  SUSPENDED: <Clock3 size={14} aria-hidden="true" />,
  TERMINATED: <XCircle size={14} aria-hidden="true" />,
};

export function EmployeeProfileHeader({
  employee,
  canEdit,
  onEdit,
  onStatus,
  onResetPassword,
}: {
  employee: EmployeeProfileData;
  canEdit: boolean;
  onEdit: () => void;
  onStatus: () => void;
  onResetPassword: () => void;
}) {
  const employment = employee.profile.employment_status;
  const upload = useUploadAvatar(employee.employee_id);
  const fileRef = useRef<HTMLInputElement>(null);
  return (
    <Card>
      <CardContent className="space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            {employee.profile.avatar_data ? (
              <img
                src={employee.profile.avatar_data}
                alt={`${employee.full_name} rasmi`}
                className="h-16 w-16 shrink-0 rounded-pill object-cover"
              />
            ) : (
              <span
                aria-hidden="true"
                className="flex h-16 w-16 shrink-0 items-center justify-center rounded-pill bg-powder text-sub font-bold text-brand-700"
              >
                {initials(employee.full_name)}
              </span>
            )}
            <div className="min-w-0">
              <h2 className="truncate text-sub text-ink md:text-title">{employee.full_name}</h2>
              <p className="mt-1 font-mono text-label text-ink-600">
                {employee.employee_id.slice(0, 8)}
                {employee.username ? ` · @${employee.username}` : ""}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <RoleBadge role={employee.role} />
                {employee.profile.commission_percent && (
                  <StatusBadge tone="present">
                    Foizli xodim · {employee.profile.commission_percent}%
                  </StatusBadge>
                )}
                {employee.profile.is_courier && (
                  <StatusBadge tone="present">Yetkazuvchi</StatusBadge>
                )}
                <StatusBadge tone={STATUS_TONE[employment]} icon={STATUS_ICON[employment]}>
                  {statusLabel(employment)}
                </StatusBadge>
              </div>
            </div>
          </div>
          {canEdit && (
            <div className="flex w-full flex-wrap gap-2 sm:w-auto">
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="sr-only"
                aria-label="Xodim rasmini yuklash"
                onChange={async (event) => {
                  const file = event.target.files?.[0];
                  if (!file) return;
                  try {
                    upload.mutate(await fileToBase64(file));
                  } catch {
                    // fileToBase64 rejected: nothing was sent.
                  } finally {
                    event.target.value = "";
                  }
                }}
              />
              <Button
                type="button"
                variant="secondary"
                loading={upload.isPending}
                onClick={() => fileRef.current?.click()}
                className="flex-1 sm:flex-none"
              >
                <Upload size={18} aria-hidden="true" /> Rasm
              </Button>
              <Button type="button" onClick={onEdit} className="flex-1 sm:flex-none">
                <Pencil size={18} aria-hidden="true" /> Tahrirlash
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={onStatus}
                className="flex-1 sm:flex-none"
              >
                Holatni o‘zgartirish
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={onResetPassword}
                className="flex-1 sm:flex-none"
              >
                <KeyRound size={18} aria-hidden="true" /> Parolni qayta berish
              </Button>
            </div>
          )}
        </div>

        <dl className="grid gap-x-6 gap-y-4 border-t border-fog pt-5 sm:grid-cols-2 lg:grid-cols-4">
          <Info
            label="Lavozim"
            value={employee.profile.position || EMPTY_TEXT}
            icon={<UserRound size={14} aria-hidden="true" />}
          />
          <Info
            label="Filial"
            value={
              employee.memberships
                .filter((membership) => membership.is_active)
                .map((membership) => membership.branch_name)
                .join(", ") || EMPTY_TEXT
            }
          />
          <Info
            label="Qo‘shilgan sana"
            value={formatDate(employee.profile.hire_date ?? employee.date_joined)}
            icon={<CalendarDays size={14} aria-hidden="true" />}
          />
          <Info
            label="Telegram"
            value={
              employee.telegram_connected
                ? `@${employee.telegram_username || "ulangan"}`
                : "Ulanganmagan"
            }
            icon={<ShieldCheck size={14} aria-hidden="true" />}
          />
          {employee.profile.phone && (
            <Info
              label="Telefon"
              value={employee.profile.phone}
              icon={<Phone size={14} aria-hidden="true" />}
            />
          )}
          {employee.profile.additional_phone && (
            <Info
              label="Qo‘shimcha raqam"
              value={employee.profile.additional_phone}
              icon={<Phone size={14} aria-hidden="true" />}
            />
          )}
          {employee.profile.birth_date && (
            <Info
              label="Tug‘ilgan sana"
              value={formatDate(employee.profile.birth_date)}
              icon={<CalendarDays size={14} aria-hidden="true" />}
            />
          )}
          {employee.email && (
            <Info
              label="Email"
              value={employee.email}
              icon={<Mail size={14} aria-hidden="true" />}
            />
          )}
        </dl>
      </CardContent>
    </Card>
  );
}

function Info({ label, value, icon }: { label: string; value: string; icon?: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="flex items-center gap-1.5 text-label text-ink-600">
        {icon}
        {label}
      </dt>
      <dd className="mt-1 truncate text-base text-ink" title={value}>
        {value}
      </dd>
    </div>
  );
}

export function EmployeeOverviewCards({ overview }: { overview: EmployeeOverview }) {
  const period = formatRange(formatDate(overview.date_from), formatDate(overview.date_to));
  return (
    <section className="space-y-3" aria-label="Ish ko‘rsatkichlari">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h2 className="text-sub text-ink">Ish ko‘rsatkichlari</h2>
        <span className="text-label text-ink-600">Davr: {period}</span>
      </div>
      {!overview.has_data ? (
        <Card>
          <CardContent>
            <p className="text-base text-ink-600">
              Tanlangan davrda yetarli ma’lumot yo‘q. Davomat yozuvlari paydo bo‘lganda
              ko‘rsatkichlar hisoblanadi.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Ishlangan vaqt"
            value={formatMinutes(overview.worked_minutes)}
            icon={<Clock3 size={16} aria-hidden="true" />}
          />
          <StatCard
            label="Davomat kunlari"
            value={overview.attendance_days}
            icon={<CalendarDays size={16} aria-hidden="true" />}
          />
          <StatCard
            label="Kechikishlar"
            value={overview.late_arrivals}
            tone={overview.late_arrivals ? "late" : "neutral"}
            icon={<Timer size={16} aria-hidden="true" />}
          />
          <StatCard
            label="Kelmagan kunlar"
            value={overview.absence_count}
            tone={overview.absence_count ? "absent" : "neutral"}
            icon={<UserRoundX size={16} aria-hidden="true" />}
          />
          <StatCard
            label="Tugatilgan smenalar"
            value={overview.completed_shifts}
            icon={<CheckCircle2 size={16} aria-hidden="true" />}
          />
          <StatCard
            label="O‘rtacha ish vaqti"
            value={formatMinutes(overview.average_worked_minutes)}
            icon={<Gauge size={16} aria-hidden="true" />}
          />
          <StatCard
            label="Tanaffuslar"
            value={formatMinutes(overview.break_minutes)}
            icon={<Coffee size={16} aria-hidden="true" />}
          />
          <StatCard
            label="Jami kechikish"
            value={formatMinutes(overview.late_minutes)}
            tone={overview.late_minutes !== "0.00" ? "late" : "neutral"}
            icon={<Timer size={16} aria-hidden="true" />}
          />
        </div>
      )}
    </section>
  );
}
