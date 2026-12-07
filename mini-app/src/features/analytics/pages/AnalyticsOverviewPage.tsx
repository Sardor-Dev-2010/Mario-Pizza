/**Analytics overview page: cross-domain KPIs, donut, trends and employee statistics.*/

import { useQuery } from "@tanstack/react-query";

import { PageHeader } from "@/components/data-display";
import { Card, CardContent, CardHeader, CardTitle, StatCard } from "@/components/ui/card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/feedback";
import { reportsApi } from "@/services/api/reports";

import {
  AnalyticsFilters,
  AttendanceDonutChart,
  AttendanceTrendChart,
  RateCard,
  TaskStatusChart,
} from "../components/AnalyticsShared";
import { EmployeeStatistics } from "../components/EmployeeStatistics";
import { useAnalyticsFilters } from "../hooks/useAnalyticsFilters";
import { useAnalyticsOverview, useTaskAnalytics } from "../hooks/analytics.queries";

export function AnalyticsOverviewPage() {
  const [filters, setFilters] = useAnalyticsFilters();
  const overview = useAnalyticsOverview(filters);
  const tasks = useTaskAnalytics(filters);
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
  const donutRows = [
    { key: "on_time", label: "Vaqtida kelganlar", value: onTime },
    { key: "late", label: "Ishga kech qolgan", value: late },
    { key: "absent", label: "Ishga kelmagan", value: absent },
    { key: "unclassified", label: "Holat aniqlanmagan", value: pending },
  ];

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
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Jami xodimlar" value={overview.data.employees} />
            <StatCard label="Faol xodimlar" value={overview.data.active_employees} />
            <StatCard label="Bugungi davomat" value={overview.data.attendance_records} />
            <StatCard label="Ishga vaqtida kelganlar" value={onTime} />
            <StatCard label="Ishga kech qolgan" value={late} />
            <StatCard label="Ishga kelmagan" value={absent} />
            <StatCard label="Holat aniqlanmagan" value={pending} />
            <StatCard label="Vazifalar" value={overview.data.tasks} />
            <RateCard label="Tasdiqlash foizi" value={overview.data.approval_rate} />
            <RateCard label="Bajarish foizi" value={overview.data.completion_rate} />
            <StatCard label="Muddati o‘tgan vazifa" value={overview.data.overdue_tasks} />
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
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Vazifalar holati</CardTitle>
            </CardHeader>
            <CardContent>
              {tasks.data?.status_rows.length ? (
                <TaskStatusChart rows={tasks.data.status_rows} title="Vazifa holatlari" />
              ) : (
                <EmptyState
                  bare
                  title="Vazifa yo‘q"
                  description="Tanlangan davrda vazifa topilmadi."
                />
              )}
            </CardContent>
          </Card>
        </>
      )}

      <EmployeeStatistics />
    </section>
  );
}
