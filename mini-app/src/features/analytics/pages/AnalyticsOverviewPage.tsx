/**Analytics overview page: cross-domain KPIs, one attendance trend and employee statistics.*/

import { useQuery } from "@tanstack/react-query";

import { PageHeader } from "@/components/data-display";
import { Card, CardContent, CardHeader, CardTitle, StatCard } from "@/components/ui/card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/feedback";
import { reportsApi } from "@/services/api/reports";

import { AnalyticsFilters, AttendanceTrendChart, RateCard } from "../components/AnalyticsShared";
import { EmployeeStatistics } from "../components/EmployeeStatistics";
import { useAnalyticsFilters } from "../hooks/useAnalyticsFilters";
import { useAnalyticsOverview } from "../hooks/analytics.queries";

export function AnalyticsOverviewPage() {
  const [filters, setFilters] = useAnalyticsFilters();
  const overview = useAnalyticsOverview(filters);
  const attendanceReport = useQuery({
    queryKey: ["analytics", "employee-statistics-report", filters],
    queryFn: () => reportsApi.attendance(filters),
  });

  const attendanceRows = attendanceReport.data?.rows ?? [];
  const present = attendanceRows.reduce((sum, row) => sum + row.present, 0);
  const late = attendanceRows.reduce((sum, row) => sum + row.late, 0);
  const absent = attendanceRows.reduce((sum, row) => sum + row.absent, 0);
  const pending = attendanceRows.reduce((sum, row) => sum + row.pending, 0);
  const onTime = Math.max(present - late, 0);

  return (
    <section className="space-y-5">
      <PageHeader
        title="Analitika"
        description="Real operatsion ma’lumotlardan hisoblangan ko‘rsatkichlar."
      />
      <AnalyticsFilters params={filters} onChange={setFilters} />

      {overview.isLoading && <LoadingState />}
      {overview.isError && (
        <ErrorState error={overview.error} onRetry={() => void overview.refetch()} />
      )}
      {overview.data && (
        <>
          <section aria-labelledby="analytics-team-heading" className="space-y-3">
            <h2 id="analytics-team-heading" className="text-sub text-ink">
              Xodimlar
            </h2>
            <div className="grid grid-cols-2 gap-3">
              <StatCard label="Jami xodimlar" value={overview.data.employees} />
              <StatCard label="Faol xodimlar" value={overview.data.active_employees} />
            </div>
          </section>

          <section aria-labelledby="analytics-attendance-heading" className="space-y-3">
            <h2 id="analytics-attendance-heading" className="text-sub text-ink">
              Davomat
            </h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
              <StatCard label="Davomat yozuvlari" value={overview.data.attendance_records} />
              <StatCard label="Ishga vaqtida kelganlar" value={onTime} tone="present" />
              <StatCard label="Ishga kech qolgan" value={late} tone="late" neutral={late === 0} />
              <StatCard
                label="Ishga kelmagan"
                value={absent}
                tone="absent"
                neutral={absent === 0}
              />
              <StatCard label="Holat aniqlanmagan" value={pending} />
              <RateCard label="Tasdiqlash foizi" value={overview.data.approval_rate} />
            </div>
            {/* One chart only: the donut repeated the six KPI numbers above and the task
                chart repeated the task KPIs; the trend is the only unique series. */}
            <Card>
              <CardHeader>
                <CardTitle>Davomat tendensiyasi</CardTitle>
              </CardHeader>
              <CardContent>
                {attendanceRows.length ? (
                  <AttendanceTrendChart rows={attendanceRows} />
                ) : (
                  <EmptyState
                    bare
                    title="Tendensiya yo‘q"
                    description="Tanlangan davrda yozuv topilmadi."
                  />
                )}
              </CardContent>
            </Card>
          </section>

          <section aria-labelledby="analytics-tasks-heading" className="space-y-3">
            <h2 id="analytics-tasks-heading" className="text-sub text-ink">
              Vazifalar
            </h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <StatCard label="Jami vazifa" value={overview.data.tasks} />
              <RateCard label="Bajarish foizi" value={overview.data.completion_rate} />
              {/* Three cards: the last one spans the narrow-screen row so no empty cell is left. */}
              <div className="col-span-2 sm:col-span-1 [&>*]:h-full">
                <StatCard
                  label="Muddati o‘tgan vazifa"
                  value={overview.data.overdue_tasks}
                  tone={overview.data.overdue_tasks > 0 ? "absent" : "neutral"}
                />
              </div>
            </div>
          </section>
        </>
      )}

      {/* Collapsed like both dashboards: expanded it added ~3700px on mobile and
          pushed the page far below the fold. */}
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
