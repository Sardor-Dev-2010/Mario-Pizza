/**OWNER dashboard: global business overview from real analytics data only.*/

import { useQuery } from "@tanstack/react-query";

import { PageHeader } from "@/components/data-display";
import { Card, CardContent, StatCard } from "@/components/ui/card";
import { ErrorState, LoadingState } from "@/components/ui/feedback";
import { analyticsApi } from "@/features/analytics/api/analytics.api";
import { AttendanceDonutChart } from "@/features/analytics/components/AnalyticsShared";
import { employeeApi } from "@/features/employees/api/employee.api";
import { EmployeeStatistics } from "@/features/analytics/components/EmployeeStatistics";
import { asRows } from "@/hooks";
import { branchesApi } from "@/services/api/branches";
import { reportsApi } from "@/services/api/reports";
import { formatMoney, monthBounds, todayIso, EMPTY_TEXT } from "@/utils/format";

const MONTHS = [
  "yanvar",
  "fevral",
  "mart",
  "aprel",
  "may",
  "iyun",
  "iyul",
  "avgust",
  "sentabr",
  "oktabr",
  "noyabr",
  "dekabr",
];

/**Human period label, e.g. "1 – 13 dekabr 2026". */
function periodLabel(fromIso: string, toIso: string): string {
  const from = new Date(`${fromIso}T00:00:00`);
  const to = new Date(`${toIso}T00:00:00`);
  const start = `${from.getDate()} ${MONTHS[from.getMonth()]}`;
  const end = `${to.getDate()} ${MONTHS[to.getMonth()]}`;
  return `${start} – ${end} ${to.getFullYear()}`;
}

export function OwnerDashboardPage() {
  const bounds = monthBounds();
  const params = { date_from: bounds.from, date_to: todayIso() };
  const overview = useQuery({
    queryKey: ["analytics", "overview", params],
    queryFn: () => analyticsApi.overview(params),
  });
  const workforce = useQuery({
    queryKey: ["analytics", "workforce", params],
    queryFn: () => analyticsApi.workforce(params),
  });
  const payroll = useQuery({
    queryKey: ["analytics", "compensation", params],
    queryFn: () => analyticsApi.compensation(params),
  });
  const tasks = useQuery({
    queryKey: ["analytics", "tasks", params],
    queryFn: () => analyticsApi.tasks(params),
  });
  const managers = useQuery({
    queryKey: ["owner", "managers"],
    queryFn: () => employeeApi.list({ role: "MANAGER", page_size: 1 }),
  });
  const today = useQuery({
    queryKey: ["owner", "attendance-today", todayIso()],
    queryFn: () => reportsApi.attendance({ date_from: todayIso(), date_to: todayIso() }),
  });
  const branchDirectory = useQuery({
    queryKey: ["branches", "list", { is_active: true }],
    queryFn: () => branchesApi.list({ is_active: true }),
  });

  if (overview.isLoading) return <LoadingState label="Biznes ko‘rsatkichlari yuklanmoqda…" />;
  if (overview.isError)
    return <ErrorState error={overview.error} onRetry={() => void overview.refetch()} />;

  const todayRows = today.data?.rows ?? [];
  const todayPresent = todayRows.reduce((sum, row) => sum + row.present, 0);
  const todayLate = todayRows.reduce((sum, row) => sum + row.late, 0);
  const todayAbsent = todayRows.reduce((sum, row) => sum + row.absent, 0);
  const todayPending = todayRows.reduce((sum, row) => sum + row.pending, 0);
  // `present` already includes late arrivals, so split it to keep the donut slices exclusive.
  const todayOnTime = Math.max(todayPresent - todayLate, 0);
  const activeBranches = asRows(branchDirectory.data).filter((branch) => branch.is_active);
  const totalBranches = asRows(branchDirectory.data).length;
  const rate = overview.data?.approval_rate;
  const completion = tasks.data?.completion_rate;
  const overdue = overview.data?.overdue_tasks ?? 0;

  return (
    <section className="space-y-5">
      <PageHeader
        title="Biznes ko‘rinishi"
        description={`${periodLabel(bounds.from, todayIso())} · barcha filiallar · tasdiqlangan operatsion ma’lumotlar`}
      />

      <section aria-labelledby="today-heading" className="space-y-3">
        <h2 id="today-heading" className="text-sub text-ink">
          Bugungi holat
        </h2>
        <Card>
          <CardContent>
            {today.isError ? (
              <div className="space-y-2">
                <p className="text-base text-brand-600">Bugungi davomat ma’lumoti yuklanmadi.</p>
                <button
                  type="button"
                  onClick={() => void today.refetch()}
                  className="min-h-11 font-semibold text-brand-600 underline"
                >
                  Qayta urinish
                </button>
              </div>
            ) : (
              <AttendanceDonutChart
                compact
                title="Bugungi davomat"
                totalLabel="Jami yozuv"
                emptyDescription="Bugun hali davomat yozuvi yo‘q. Xodimlar kelganida diagramma shu yerda to‘ldi."
                rows={[
                  { key: "on_time", label: "Vaqtida", value: todayOnTime },
                  { key: "late", label: "Kechikkan", value: todayLate },
                  { key: "absent", label: "Kelmagan", value: todayAbsent },
                  { key: "pending", label: "Kutilmoqda", value: todayPending },
                ]}
              />
            )}
          </CardContent>
        </Card>
      </section>

      <section aria-labelledby="team-heading" className="space-y-3">
        <h2 id="team-heading" className="text-sub text-ink">
          Jamoa
        </h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label="Jami xodimlar" value={overview.data?.employees ?? 0} />
          <StatCard
            label="Faol xodimlar"
            value={overview.data?.active_employees ?? 0}
            hint={`Yangi: ${workforce.data?.new_hires ?? 0}`}
          />
          <StatCard label="Tasdiqlash foizi" value={rate == null ? EMPTY_TEXT : `${rate}%`} />
          <StatCard
            label="Muddati o‘tgan vazifa"
            value={overdue}
            tone={overdue > 0 ? "absent" : "neutral"}
          />
        </div>
      </section>

      <section aria-labelledby="branches-heading" className="space-y-3">
        <h2 id="branches-heading" className="text-sub text-ink">
          Filiallar
        </h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label="Jami filiallar" value={totalBranches} />
          <StatCard label="Faol filiallar" value={activeBranches.length} />
          <StatCard
            label="Faol menejerlar"
            value={managers.isError ? EMPTY_TEXT : (managers.data?.count ?? 0)}
          />
          <StatCard
            label="Vazifa bajarilishi"
            value={completion == null ? EMPTY_TEXT : `${completion}%`}
          />
        </div>
      </section>

      <section aria-labelledby="money-heading" className="space-y-3">
        <h2 id="money-heading" className="text-sub text-ink">
          Moliya
        </h2>
        <Card>
          <CardContent>
            {payroll.isError ? (
              <ErrorState error={payroll.error} onRetry={() => void payroll.refetch()} />
            ) : (
              <>
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                  <StatCard label="Tasdiqlangan jami" value={formatMoney(payroll.data?.gross)} />
                  <StatCard label="To‘lanadigan" value={formatMoney(payroll.data?.net)} />
                  <StatCard label="Mukofotlar" value={formatMoney(payroll.data?.bonuses)} />
                  <StatCard label="Chegirmalar" value={formatMoney(payroll.data?.deductions)} />
                </div>
                <p className="mt-3 text-caption text-ink-600">
                  Faqat APPROVED va CLOSED payroll davrlari. Tushum, sof foyda va rentabellik uchun
                  ma’lumot mavjud emas.
                </p>
              </>
            )}
          </CardContent>
        </Card>
      </section>

      <details className="rounded-card border border-fog bg-card shadow-1">
        <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-3 px-5 py-4 text-sub font-semibold text-ink">
          Batafsil xodimlar statistikasi
        </summary>
        <div className="border-t border-fog p-4 md:p-5">
          <EmployeeStatistics />
        </div>
      </details>
    </section>
  );
}
