/**OWNER dashboard: global business overview from real analytics data only.*/

import { useQuery } from "@tanstack/react-query";

import { PageHeader } from "@/components/data-display";
import { Card, CardContent, CardHeader, CardTitle, StatCard } from "@/components/ui/card";
import { ErrorState, LoadingState } from "@/components/ui/feedback";
import { analyticsApi } from "@/features/analytics/api/analytics.api";
import { employeeApi } from "@/features/employees/api/employee.api";
import {
  AttendanceDonutChart,
  AttendanceTrendChart,
  BranchPerformanceChart,
  TaskStatusChart,
  WorkforceChart,
} from "@/features/analytics/components/AnalyticsShared";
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
  const branches = useQuery({
    queryKey: ["analytics", "branches", params],
    queryFn: () => analyticsApi.branches(params),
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
  const trend = useQuery({
    queryKey: ["owner", "attendance-trend", params],
    queryFn: () => reportsApi.attendance(params),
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
  const donutRows = [
    { key: "on_time", label: "Vaqtida kelganlar", value: Math.max(todayPresent - todayLate, 0) },
    { key: "late", label: "Ishga kech qolgan", value: todayLate },
    { key: "absent", label: "Ishga kelmagan", value: todayAbsent },
    { key: "unclassified", label: "Holat aniqlanmagan", value: todayPending },
  ];
  const activeBranches = asRows(branchDirectory.data).filter((branch) => branch.is_active);
  const totalBranches = asRows(branchDirectory.data).length;
  const noToday = today.isError ? EMPTY_TEXT : null;
  const rate = overview.data?.approval_rate;
  const completion = tasks.data?.completion_rate;
  const overdue = overview.data?.overdue_tasks ?? 0;

  return (
    <section className="space-y-6">
      <PageHeader
        title="Biznes ko‘rinishi"
        description={`${periodLabel(bounds.from, todayIso())} · barcha filiallar · tasdiqlangan operatsion ma’lumotlar`}
      />

      <section aria-labelledby="today-heading" className="space-y-3">
        <h2 id="today-heading" className="text-sub text-ink md:text-[20px]">
          Bugungi holat
        </h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label="Bugungi davomat" value={noToday ?? todayPresent} tone="present" />
          <StatCard label="Kechikkanlar" value={noToday ?? todayLate} tone="late" />
          <StatCard label="Ishga kelmagan" value={noToday ?? todayAbsent} tone="absent" />
          <StatCard label="Kutilmoqda" value={noToday ?? todayPending} />
        </div>
        {today.isError && (
          <p className="flex flex-wrap items-center gap-2 text-caption text-brand-600">
            Bugungi davomat ma’lumoti yuklanmadi - ko‘rsatkichlar “—” bilan ko‘rsatilgan.
            <button
              type="button"
              onClick={() => void today.refetch()}
              className="min-h-11 font-semibold underline"
            >
              Qayta urinish
            </button>
          </p>
        )}
      </section>

      <section aria-labelledby="team-heading" className="space-y-3">
        <h2 id="team-heading" className="text-sub text-ink md:text-[20px]">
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
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Davomat tendensiyasi</CardTitle>
            </CardHeader>
            <CardContent>
              {trend.isError ? (
                <ErrorState error={trend.error} onRetry={() => void trend.refetch()} />
              ) : (
                <AttendanceTrendChart rows={trend.data?.rows ?? []} />
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Vazifalar holati</CardTitle>
            </CardHeader>
            <CardContent>
              {tasks.isError ? (
                <ErrorState error={tasks.error} onRetry={() => void tasks.refetch()} />
              ) : (
                <TaskStatusChart rows={tasks.data?.status_rows ?? []} title="Vazifa holatlari" />
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Xodimlar statistikasi</CardTitle>
            </CardHeader>
            <CardContent>
              {today.isError ? (
                <ErrorState error={today.error} onRetry={() => void today.refetch()} />
              ) : (
                <AttendanceDonutChart
                  rows={donutRows}
                  unavailableLabels={["Dam olish kunidagilar", "Ish vaqti hali kelmagan"]}
                />
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Xodimlar holati</CardTitle>
            </CardHeader>
            <CardContent>
              {workforce.isError ? (
                <ErrorState error={workforce.error} onRetry={() => void workforce.refetch()} />
              ) : (
                <WorkforceChart rows={workforce.data?.by_employment_status ?? []} />
              )}
            </CardContent>
          </Card>
        </div>
      </section>

      <section aria-labelledby="branches-heading" className="space-y-3">
        <h2 id="branches-heading" className="text-sub text-ink md:text-[20px]">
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
        <Card>
          <CardHeader>
            <CardTitle>Filiallar bo‘yicha taqqoslash</CardTitle>
          </CardHeader>
          <CardContent>
            {branchDirectory.isError ? (
              <ErrorState
                error={branchDirectory.error}
                onRetry={() => void branchDirectory.refetch()}
              />
            ) : branches.isError ? (
              <ErrorState error={branches.error} onRetry={() => void branches.refetch()} />
            ) : branches.data?.length ? (
              <>
                <BranchPerformanceChart rows={branches.data} />
                <ul className="mt-4 divide-y divide-line">
                  {branches.data.map((branch) => (
                    <li
                      key={branch.branch_id}
                      className="flex flex-wrap justify-between gap-2 py-3"
                    >
                      <span className="font-semibold text-ink">{branch.branch_name}</span>
                      <span className="flex gap-4 font-mono text-label text-ink-600">
                        <span>{branch.employees} xodim</span>
                        <span>{branch.attendance_records} davomat</span>
                        <span>{branch.tasks} vazifa</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="text-base text-ink-600">Filial ma’lumoti yo‘q.</p>
            )}
          </CardContent>
        </Card>
      </section>

      <section aria-labelledby="money-heading" className="space-y-3">
        <h2 id="money-heading" className="text-sub text-ink md:text-[20px]">
          Moliya
        </h2>
        <Card>
          <CardContent>
            {payroll.isError ? (
              <ErrorState error={payroll.error} onRetry={() => void payroll.refetch()} />
            ) : (
              <>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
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
