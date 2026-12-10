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
import { monthBounds, todayIso, EMPTY_TEXT } from "@/utils/format";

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

  const money = (value: string | null | undefined) =>
    value === null || value === undefined ? EMPTY_TEXT : Number(value).toLocaleString("uz-UZ");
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

  return (
    <section className="space-y-4">
      <PageHeader
        title="Biznes ko‘rinishi"
        description="Barcha filiallar bo‘yicha tasdiqlangan operatsion ma’lumotlar."
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Jami xodimlar" value={overview.data?.employees ?? 0} />
        <StatCard label="Faol xodimlar" value={overview.data?.active_employees ?? 0} />
        <StatCard label="Bugungi davomat" value={todayPresent} />
        <StatCard
          label="Tasdiqlash foizi"
          value={
            overview.data?.approval_rate === null ? EMPTY_TEXT : `${overview.data?.approval_rate}%`
          }
        />
        <StatCard label="Kechikkanlar" value={todayLate} />
        <StatCard label="Ishga kelmagan" value={todayAbsent} />
        <StatCard label="Kutilmoqda" value={todayPending} />
        <StatCard label="Muddati o‘tgan vazifa" value={overview.data?.overdue_tasks ?? 0} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Davomat tendensiyasi</CardTitle>
          </CardHeader>
          <CardContent>
            <AttendanceTrendChart rows={trend.data?.rows ?? []} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Vazifalar holati</CardTitle>
          </CardHeader>
          <CardContent>
            <TaskStatusChart rows={tasks.data?.status_rows ?? []} title="Vazifa holatlari" />
          </CardContent>
        </Card>
      </div>

      <details className="rounded-card border border-fog bg-card p-4 shadow-1">
        <summary className="cursor-pointer text-sub font-semibold text-ink">
          Batafsil ko‘rsatkichlar va filiallar
        </summary>
        <div className="mt-4 space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard label="Jami filiallar" value={totalBranches} />
            <StatCard label="Faol filiallar" value={activeBranches.length} />
            <StatCard label="Faol menejerlar" value={managers.data?.count ?? 0} />
            <StatCard
              label="Vazifa bajarilishi"
              value={
                tasks.data?.completion_rate === null || tasks.data?.completion_rate === undefined
                  ? EMPTY_TEXT
                  : `${tasks.data.completion_rate}%`
              }
            />
            <StatCard label="Yangi xodimlar" value={workforce.data?.new_hires ?? 0} />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Xodimlar statistikasi</CardTitle>
              </CardHeader>
              <CardContent>
                <AttendanceDonutChart
                  rows={donutRows}
                  unavailableLabels={["Dam olish kunidagilar", "Ish vaqti hali kelmagan"]}
                />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Xodimlar holati</CardTitle>
              </CardHeader>
              <CardContent>
                <WorkforceChart rows={workforce.data?.by_employment_status ?? []} />
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Moliyaviy ko‘rinish</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <StatCard label="Tasdiqlangan jami" value={money(payroll.data?.gross)} />
                <StatCard label="To‘lanadigan" value={money(payroll.data?.net)} />
                <StatCard label="Mukofotlar" value={money(payroll.data?.bonuses)} />
                <StatCard label="Chegirmalar" value={money(payroll.data?.deductions)} />
              </div>
              <p className="mt-3 text-caption text-ink-600">
                Faqat APPROVED va CLOSED payroll davrlari. Tushum, sof foyda va rentabellik uchun
                ma’lumot mavjud emas.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Filiallar bo‘yicha taqqoslash</CardTitle>
            </CardHeader>
            <CardContent>
              {branches.data?.length ? (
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

          <EmployeeStatistics />
        </div>
      </details>
    </section>
  );
}
