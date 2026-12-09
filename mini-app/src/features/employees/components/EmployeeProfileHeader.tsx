/**Employee profile header and overview cards (real backend data only).*/

import { CalendarDays, Clock3, ShieldCheck, UserRound } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle, StatCard } from "@/components/ui/card";
import { RoleBadge, StatusBadge } from "@/components/ui/badge";
import { formatDate, formatMinutes, initials, EMPTY_TEXT } from "@/utils/format";

import type { EmployeeOverview, EmployeeProfileData } from "../types";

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
  return (
    <Card>
      <CardContent>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-pill bg-powder text-title font-bold text-ink">
              {initials(employee.full_name)}
            </span>
            <div>
              <h2 className="text-sub text-ink md:text-title">{employee.full_name}</h2>
              <p className="mt-1 font-mono text-label text-ink-600">
                {employee.employee_id.slice(0, 8)}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <RoleBadge role={employee.role} />
                <StatusBadge
                  tone={employee.profile.employment_status === "ACTIVE" ? "present" : "off"}
                >
                  {employee.profile.employment_status}
                </StatusBadge>
              </div>
            </div>
          </div>
          {canEdit && (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onEdit}
                className="min-h-11 rounded-btn bg-indigo px-5 font-semibold text-white hover:bg-brand-600"
              >
                Tahrirlash
              </button>
              <button
                type="button"
                onClick={onStatus}
                className="min-h-11 rounded-btn border border-fog bg-white px-5 font-semibold text-ink hover:bg-mist"
              >
                Holatni o‘zgartirish
              </button>
              <button
                type="button"
                onClick={onResetPassword}
                className="min-h-11 rounded-btn border border-fog bg-white px-5 font-semibold text-ink hover:bg-mist"
              >
                Parolni qayta berish
              </button>
            </div>
          )}
        </div>

        <dl className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Info
            label="Lavozim"
            value={employee.profile.position || EMPTY_TEXT}
            icon={<UserRound size={16} />}
          />
          <Info
            label="Filial"
            value={
              employee.memberships
                .filter((m) => m.is_active)
                .map((m) => m.branch_name)
                .join(", ") || EMPTY_TEXT
            }
          />
          <Info
            label="Qo‘shilgan sana"
            value={formatDate(employee.profile.hire_date ?? employee.date_joined)}
            icon={<CalendarDays size={16} />}
          />
          <Info
            label="Telegram"
            value={
              employee.telegram_connected
                ? `@${employee.telegram_username || "ulangan"}`
                : "Ulanganmagan"
            }
            icon={<ShieldCheck size={16} />}
          />
          {employee.profile.phone && <Info label="Telefon" value={employee.profile.phone} />}
          {employee.profile.additional_phone && (
            <Info label="Qo‘shimcha raqam" value={employee.profile.additional_phone} />
          )}
          {employee.profile.birth_date && (
            <Info label="Tug‘ilgan sana" value={formatDate(employee.profile.birth_date)} />
          )}
          {employee.email && <Info label="Email" value={employee.email} />}
        </dl>
      </CardContent>
    </Card>
  );
}

function Info({ label, value, icon }: { label: string; value: string; icon?: React.ReactNode }) {
  return (
    <div>
      <dt className="flex items-center gap-1.5 text-label text-ink-600">
        {icon}
        {label}
      </dt>
      <dd className="mt-1 text-base text-ink">{value}</dd>
    </div>
  );
}

export function EmployeeOverviewCards({ overview }: { overview: EmployeeOverview }) {
  if (!overview.has_data) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Ish ko‘rsatkichlari</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-base text-ink-600">
            Tanlangan davrda yetarli ma’lumot yo‘q. Davomat yozuvlari paydo bo‘lganda ko‘rsatkichlar
            hisoblanadi.
          </p>
        </CardContent>
      </Card>
    );
  }
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <StatCard
        label="Ishlangan vaqt"
        value={formatMinutes(overview.worked_minutes)}
        icon={<Clock3 size={16} />}
      />
      <StatCard label="Davomat kunlari" value={overview.attendance_days} />
      <StatCard
        label="Kechikishlar"
        value={overview.late_arrivals}
        tone={overview.late_arrivals ? "late" : "neutral"}
      />
      <StatCard
        label="Kelmagan kunlar"
        value={overview.absence_count}
        tone={overview.absence_count ? "absent" : "neutral"}
      />
      <StatCard label="Tugatilgan smenalar" value={overview.completed_shifts} />
      <StatCard label="O‘rtacha ish vaqti" value={formatMinutes(overview.average_worked_minutes)} />
      <StatCard label="Tanaffuslar" value={formatMinutes(overview.break_minutes)} />
      <StatCard
        label="Jami kechikish"
        value={formatMinutes(overview.late_minutes)}
        tone={overview.late_minutes !== "0.00" ? "late" : "neutral"}
      />
    </div>
  );
}
