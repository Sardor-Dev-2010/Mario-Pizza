/**Employee attendance page: current state, check-in/out, calculations and history.*/

import { Coffee } from "lucide-react";
import { useQuery } from "@tanstack/react-query";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AttendanceStatusBadge } from "@/components/ui/badge";
import { PageHeader } from "@/components/data-display";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/feedback";
import { Page, PageSection } from "@/components/layout/page";
import { attendanceApi } from "@/services/api/attendance";
import { useAuthStore } from "@/stores/auth";
import { useBranchStore } from "@/stores/branch";
import { isManagerRole } from "@/types/api";
import { formatAmount, formatMinutes, formatTime } from "@/utils/format";
import { useAttendanceSummary, resolveAttendanceBranch } from "../hooks/useAttendance";
import { CheckInPanel } from "../components/CheckInPanel";
import { ExcuseRequestCard } from "../components/ExcuseRequestCard";
import { BreakControl } from "../components/BreakControl";
import { AttendanceHistory } from "../components/AttendanceHistory";
import { LocationSharingCard } from "../components/LocationSharingCard";

function money(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === "") return "Ma’lumot yo‘q";
  return `${formatAmount(value)} UZS`;
}

const CALCULATION_FIELDS: [string, string][] = [
  ["Jami ish vaqti", "scheduled_minutes"],
  ["Haqiqiy ish vaqti", "worked_minutes"],
  ["Haq to‘lanadigan tanaffus", "paid_break_minutes"],
  ["Yarim tundan keyin", "cross_midnight_minutes"],
  ["Kech qolish", "late_minutes"],
  ["Ruxsat", "excused_minutes"],
  ["Jarima vaqti", "fined_late_minutes"],
];

export function AttendancePage() {
  const { data: summary, isLoading, isError, error, refetch } = useAttendanceSummary();
  const user = useAuthStore((s) => s.user);
  const activeBranch = useBranchStore((s) => s.activeBranchId);
  const branchId = resolveAttendanceBranch(summary, activeBranch);

  const calculationQuery = useQuery({
    queryKey: ["attendance", "calculations", summary?.record_id],
    queryFn: () => attendanceApi.calculations(summary!.record_id!),
    enabled: Boolean(
      summary?.record_id && (summary.status === "OPEN" || summary.status === "CLOSED"),
    ),
  });

  if (isLoading) return <LoadingState label="Davomat ma’lumotlari yuklanmoqda…" />;
  if (isError || !summary) return <ErrorState error={error} onRetry={() => void refetch()} />;

  const calculations = calculationQuery.data;
  const canCheckOut = summary.status === "OPEN";

  return (
    <Page>
      <PageHeader
        title={isManagerRole(user?.role) ? "Davomat" : "Davomatim"}
        description="Kelganingizda va ketganingizda joylashuvingizni yuboring."
      />

      <CheckInPanel
        summary={summary}
        mode={canCheckOut ? "out" : "in"}
        branchId={branchId}
        attendanceId={summary.record_id}
        shiftId={summary.shift_id}
        pending={summary.check_in_pending || summary.check_out_pending}
        branchName={summary.branch_id === branchId ? summary.branch_name : undefined}
      />

      <div className="flex flex-wrap items-center gap-3 text-label text-ink-600">
        <AttendanceStatusBadge status={summary.status} />
        {summary.check_in && <span>Kelish · {formatTime(summary.check_in)}</span>}
        {summary.check_out && <span>Ketish · {formatTime(summary.check_out)}</span>}
      </div>
      {summary.active_break && (
        <div className="flex items-center gap-2 rounded-input bg-mist p-3 text-label text-ink-600">
          <Coffee size={18} aria-hidden="true" /> Tanaffus{" "}
          {formatTime(summary.active_break.start_at)} dan davom etmoqda
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        {isManagerRole(user?.role) && summary.record_id && (
          <BreakControl attendanceId={summary.record_id} />
        )}
        <LocationSharingCard attendanceId={summary.status === "OPEN" ? summary.record_id : null} />
      </div>

      <ExcuseRequestCard branchId={branchId} />

      <PageSection title="Kunlik tafsilot">
        {calculationQuery.isLoading && <LoadingState label="Kunlik hisob yuklanmoqda…" />}
        {calculationQuery.isError && (
          <ErrorState
            error={calculationQuery.error}
            onRetry={() => void calculationQuery.refetch()}
          />
        )}
        {!calculationQuery.isLoading && !calculationQuery.isError && !calculations && (
          <EmptyState
            title="Kunlik hisob hali tayyor emas"
            description="Sessiya yopilgach kunlik haq, jarima va bonus hisobi shu yerda ko‘rinadi."
          />
        )}
        {calculations && (
          <Card>
            <CardHeader>
              <CardTitle>Hisoblangan kunlik haq</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {CALCULATION_FIELDS.map(([label, key]) => (
                  <div key={key}>
                    <dt className="text-label text-ink-600">{label}</dt>
                    <dd className="mt-1 break-words text-sub tabular-nums">
                      {formatMinutes(calculations[key as keyof typeof calculations])}
                    </dd>
                  </div>
                ))}
                {(
                  [
                    ["Kunlik asosiy haq", "daily_base"],
                    ["Jarima summasi", "penalty_total"],
                    ["Bonus", "bonus_total"],
                    ["Berilgan avans", "advance_given"],
                    ["Jami", "total"],
                    ["Qolgan", "remaining"],
                  ] as [string, string][]
                ).map(([label, key]) => (
                  <div key={key}>
                    <dt className="text-label text-ink-600">{label}</dt>
                    <dd className="mt-1 break-words text-sub tabular-nums">
                      {money(calculations[key as keyof typeof calculations])}
                    </dd>
                  </div>
                ))}
              </dl>
              <p className="mt-4 text-caption text-ink-600">
                Kunlik haq va bonusdan jarima ayriladi. Qoldiqni hisoblashda avans ham ayriladi.
              </p>
            </CardContent>
          </Card>
        )}
      </PageSection>

      <PageSection title="Davomat tarixi">
        <Card>
          <CardContent>
            <AttendanceHistory limit={10} />
          </CardContent>
        </Card>
      </PageSection>
    </Page>
  );
}
