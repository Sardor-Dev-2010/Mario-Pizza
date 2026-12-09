import { EMPTY_TEXT } from "@/utils/format";
/**Department analytics: headcount, attendance, worked hours and task performance.*/

import { PageHeader } from "@/components/data-display";
import { Card, CardContent, CardHeader, CardTitle, StatCard } from "@/components/ui/card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/feedback";

import {
  AnalyticsFilters,
  AnalyticsKpiCard,
  AttendanceDonutChart,
  BranchPerformanceChart,
} from "../components/AnalyticsShared";
import { useDepartmentsAnalytics } from "../hooks/analytics.queries";
import { useAnalyticsFilters } from "../hooks/useAnalyticsFilters";

export function DepartmentsAnalyticsPage() {
  const [filters, setFilters] = useAnalyticsFilters();
  const { data, isLoading, isError, error, refetch } = useDepartmentsAnalytics(filters);

  return (
    <section className="space-y-5">
      <PageHeader
        title="Bo‘limlar analitikasi"
        description="Bo‘limlar bo‘yicha xodimlar, davomat, ishlangan soatlar va vazifa natijalari."
      />
      <AnalyticsFilters params={filters} onChange={setFilters} />
      {isLoading && <LoadingState label="Analitika yuklanmoqda…" />}
      {isError && <ErrorState error={error} onRetry={() => void refetch()} />}
      {data && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <AnalyticsKpiCard label="Bo‘limlar" value={data.total_departments} />
            <AnalyticsKpiCard label="Xodimlar" value={data.total_employees} />
            <StatCard
              label="Jami ishlangan soat"
              value={data.rows
                .reduce((sum, row) => sum + Number(row.worked_hours), 0)
                .toLocaleString("uz-UZ")}
              tone="present"
            />
            <StatCard
              label="Bajarilgan vazifalar"
              value={data.rows.reduce((sum, row) => sum + row.task_completed, 0)}
              tone="present"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Yuz tasdiqlangan" value={data.face_verified ?? 0} tone="present" />
            <StatCard
              label="Joylashuv tasdiqlangan"
              value={data.gps_verified ?? 0}
              tone="present"
            />
            <StatCard label="Qo‘lda tekshirish" value={data.manual_review ?? 0} tone="late" />
            <StatCard
              label="Davomat kunlari"
              value={(data.attendance_trend ?? []).reduce((sum, point) => sum + point.count, 0)}
            />
          </div>

          {!data.rows.length ? (
            <EmptyState
              bare
              title="Bo‘lim ma‘lumoti yo‘q"
              description="Tanlangan filial va davr bo‘yicha bo‘lim topilmadi."
            />
          ) : (
            <>
              <Card>
                <CardHeader>
                  <CardTitle>Bo‘limlar bo‘yicha samaradorlik</CardTitle>
                </CardHeader>
                <CardContent>
                  <BranchPerformanceChart
                    rows={data.rows.map((row) => ({
                      branch_id: row.id,
                      branch_name: row.name,
                      employees: row.employee_count,
                      attendance_records: row.attendance_records,
                      tasks: row.task_total,
                      worked_hours: row.worked_hours,
                    }))}
                  />
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle>Xodimlar bo‘limlar bo‘yicha</CardTitle>
                </CardHeader>
                <CardContent>
                  <AttendanceDonutChart
                    rows={data.rows.map((row) => ({
                      key: row.id,
                      label: row.name,
                      value: row.employee_count,
                    }))}
                    title="Bo‘limlar bo‘yicha xodimlar"
                    totalLabel="Jami xodimlar"
                  />
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle>Bo‘limlar ro‘yxati</CardTitle>
                </CardHeader>
                <CardContent className="overflow-x-auto">
                  <table className="w-full min-w-[680px] text-left text-base">
                    <thead>
                      <tr className="border-b border-fog text-caption text-ink-600">
                        <th className="py-2">Bo‘lim</th>
                        <th className="py-2">Filial</th>
                        <th className="py-2">Xodimlar</th>
                        <th className="py-2">Davomat</th>
                        <th className="py-2">Soat</th>
                        <th className="py-2">Vazifa</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.rows.map((row) => (
                        <tr key={row.id} className="border-b border-powder">
                          <td className="py-2 font-semibold">{row.name}</td>
                          <td className="py-2">{row.branch_name}</td>
                          <td className="py-2 tabular-nums">{row.employee_count}</td>
                          <td className="py-2 tabular-nums">{row.attendance_records}</td>
                          <td className="py-2 tabular-nums">{row.worked_hours}</td>
                          <td className="py-2 tabular-nums">
                            {row.task_completed}/{row.task_total} (
                            {row.task_completion_rate === null
                              ? EMPTY_TEXT
                              : `${row.task_completion_rate}%`}
                            )
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </CardContent>
              </Card>
            </>
          )}
        </>
      )}
    </section>
  );
}
