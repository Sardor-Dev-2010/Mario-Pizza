import { isManagerRole } from "@/types/api";
/**Employee attendance page: current state, check-in/out, calculations and history.*/

import { CalendarClock, Coffee, Timer } from "lucide-react";
import { useQuery } from "@tanstack/react-query";

import { Card, CardContent, CardHeader, CardTitle, StatCard } from "@/components/ui/card";
import { AttendanceStatusBadge } from "@/components/ui/badge";
import { PageHeader } from "@/components/data-display";
import { ErrorState, LoadingState } from "@/components/ui/feedback";
import { attendanceApi } from "@/services/api/attendance";
import { useAuthStore } from "@/stores/auth";
import { useBranchStore } from "@/stores/branch";
import { formatAmount, formatMinutes, formatTime } from "@/utils/format";
import { useAttendanceSummary } from "../hooks/useAttendance";
import { CheckInPanel } from "../components/CheckInPanel";
import { BreakControl } from "../components/BreakControl";
import { AttendanceHistory } from "../components/AttendanceHistory";
import { LocationSharingCard } from "../components/LocationSharingCard";

function money(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === "") return "Ma’lumot yo‘q";
  return `${formatAmount(value)} UZS`;
}

export function AttendancePage() {
  const { data: summary, isLoading, isError, error, refetch } = useAttendanceSummary();
  const user = useAuthStore((s) => s.user);
  const activeBranch = useBranchStore((s) => s.activeBranchId);
  const branchId = (summary?.branch_id ?? activeBranch) as string | null;

  const { data: calculations } = useQuery({
    queryKey: ["attendance", "calculations", summary?.record_id],
    queryFn: () => attendanceApi.calculations(summary!.record_id!),
    enabled: Boolean(summary?.record_id && summary.status === "CLOSED"),
  });

  if (isLoading) return <LoadingState label="Davomat ma’lumotlari yuklanmoqda…" />;
  if (isError || !summary) return <ErrorState error={error} onRetry={() => void refetch()} />;

  const canCheckOut = summary.status === "OPEN";

  return (
    <section className="space-y-5">
      <PageHeader
        title={isManagerRole(user?.role) ? "Davomat" : "Davomatim"}
        description="Kelish va ketish vaqtingizni joylashuv bilan tasdiqlang."
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Joriy holat"
          value={
            <span>
              <AttendanceStatusBadge status={summary.status} />
            </span>
          }
          icon={<CalendarClock size={16} />}
        />
        <StatCard
          label="Ishlangan vaqt"
          value={formatMinutes(summary.worked_minutes)}
          icon={<Timer size={16} />}
        />
        <StatCard
          label="Kechikish"
          value={formatMinutes(summary.late_minutes)}
          tone={Number(summary.late_minutes) > 0 ? "late" : "neutral"}
        />
        <StatCard
          label="O‘qilmagan xabar"
          value={summary.unread_notifications}
          tone={summary.unread_notifications > 0 ? "brand" : "neutral"}
        />
      </div>

      <CheckInPanel
        mode={canCheckOut ? "out" : "in"}
        branchId={branchId}
        attendanceId={summary.record_id}
        shiftId={summary.shift_id}
        pending={summary.check_in_pending || summary.check_out_pending}
        branchName={summary.branch_name}
      />

      {isManagerRole(user?.role) && summary.record_id && (
        <BreakControl attendanceId={summary.record_id} />
      )}

      <LocationSharingCard attendanceId={summary.status === "OPEN" ? summary.record_id : null} />

      <Card>
        <CardHeader>
          <CardTitle>Bugungi smena</CardTitle>
          {summary.shift_id && <AttendanceStatusBadge status={summary.status} />}
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <p className="text-label text-ink-600">Boshlanishi</p>
              <p className="font-mono text-sub">{formatTime(summary.shift_start)}</p>
            </div>
            <div>
              <p className="text-label text-ink-600">Tugashi</p>
              <p className="font-mono text-sub">{formatTime(summary.shift_end)}</p>
            </div>
            <div>
              <p className="text-label text-ink-600">Kelish / Ketish</p>
              <p className="font-mono text-label text-ink-600">
                {summary.check_in && summary.check_out
                  ? `${formatTime(summary.check_in)} dan ${formatTime(summary.check_out)} gacha`
                  : "Hali yozilmagan"}
              </p>
            </div>
          </div>
          {summary.active_break && (
            <div className="mt-4 flex items-center gap-2 rounded-input bg-mist p-3 text-label text-ink-600">
              <Coffee size={18} /> Tanaffus {formatTime(summary.active_break.start_at)} dan davom
              etmoqda
            </div>
          )}
          {!summary.shift_id && (
            <p className="mt-4 text-base text-ink-600">Bugun uchun smena rejalashtirilmagan.</p>
          )}
        </CardContent>
      </Card>

      {calculations && (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Hisoblangan natijalar</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  ["Ishlangan", formatMinutes(calculations.worked_minutes)],
                  ["Haqli tanaffus", formatMinutes(calculations.paid_break_minutes)],
                  ["Kechikish", formatMinutes(calculations.late_minutes)],
                  ["Tungi smena", formatMinutes(calculations.cross_midnight_minutes)],
                ].map(([label, value]) => (
                  <div key={label}>
                    <p className="text-label text-ink-600">{label}</p>
                    <p className="mt-1 font-mono text-sub tabular-nums">{value}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Kunlik tafsilot</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  ["Jami ish vaqti", formatMinutes(calculations.scheduled_minutes)],
                  ["Xaqiqiy ish vaqti", formatMinutes(calculations.worked_minutes)],
                  ["Kech qolish", formatMinutes(calculations.late_minutes)],
                  ["Jarima summasi", money(calculations.penalty_total)],
                  ["Bonus", money(calculations.bonus_total)],
                  ["Berilgan avans", money(calculations.advance_given)],
                  ["Jami", money(calculations.total)],
                  ["Qolgan", money(calculations.remaining)],
                ].map(([label, value]) => (
                  <div key={label}>
                    <p className="text-label text-ink-600">{label}</p>
                    <p className="mt-1 text-sub tabular-nums">{value}</p>
                  </div>
                ))}
              </div>
              <p className="mt-4 text-caption text-ink-600">
                Ma’lumot bo‘lmagan moliyaviy qiymatlar <strong>Ma’lumot yo‘q</strong> ko‘rsatiladi,
                0 sifatida emas. Bu kunlik ko‘rsatkich tasdiqlangan davomat va moliyaviy yozuvlarga
                tayanadi.
              </p>
            </CardContent>
          </Card>
        </>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Davomat tarixi</CardTitle>
          <span className="text-caption text-ink-600">{user?.full_name}</span>
        </CardHeader>
        <CardContent>
          <AttendanceHistory limit={10} />
        </CardContent>
      </Card>
    </section>
  );
}
