/**Day-off analytics: status totals, requested days, distributions and trend.*/

import { PageHeader } from "@/components/data-display";
import { Card, CardContent, CardHeader, CardTitle, StatCard } from "@/components/ui/card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/feedback";

import {
  DAY_OFF_STATUS_LABELS,
  DAY_OFF_TYPE_LABELS,
} from "@/features/dayoffs/components/dayOffLabels";
import {
  AnalyticsFilters,
  AnalyticsKpiCard,
  AttendanceDonutChart,
  TaskStatusChart,
  TrendChart,
} from "../components/AnalyticsShared";
import { useDayOffsAnalytics } from "../hooks/analytics.queries";
import { useAnalyticsFilters } from "../hooks/useAnalyticsFilters";

export function DayOffsAnalyticsPage() {
  const [filters, setFilters] = useAnalyticsFilters();
  const { data, isLoading, isError, error, refetch } = useDayOffsAnalytics(filters);

  return (
    <section className="space-y-5">
      <PageHeader
        title="Dam olish analitikasi"
        description="So‘rov holatlari, so‘ralgan kunlar, turlar bo‘yicha taqsimot va sana tendensiyasi."
      />
      <AnalyticsFilters params={filters} onChange={setFilters} />
      {isLoading && <LoadingState label="Analitika yuklanmoqda…" />}
      {isError && <ErrorState error={error} onRetry={() => void refetch()} />}
      {data && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <AnalyticsKpiCard label="So‘rovlar" value={data.total_requests} />
            <AnalyticsKpiCard label="Jami kunlar" value={data.total_days} />
            <StatCard label="Tasdiqlangan kunlar" value={data.approved_days} tone="present" />
            <StatCard label="Kutilayotgan kunlar" value={data.pending_days} tone="absent" />
          </div>
          {!data.total_requests ? (
            <EmptyState
              bare
              title="Ma‘lumot yo‘q"
              description="Tanlangan davrda dam olish so‘rovi topilmadi."
            />
          ) : (
            <>
              <Card>
                <CardHeader>
                  <CardTitle>Holatlar bo‘yicha so‘rovlar</CardTitle>
                </CardHeader>
                <CardContent>
                  <TaskStatusChart
                    rows={data.status_rows.map((row) => ({
                      status:
                        DAY_OFF_STATUS_LABELS[row.key as keyof typeof DAY_OFF_STATUS_LABELS] ??
                        row.key,
                      count: row.count,
                    }))}
                    title="Dam olish holatlari"
                  />
                </CardContent>
              </Card>
              <div className="grid gap-3 lg:grid-cols-2">
                <Card>
                  <CardHeader>
                    <CardTitle>Dam olish turlari</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <AttendanceDonutChart
                      rows={data.type_rows
                        .filter((row) => row.count > 0)
                        .map((row) => ({
                          key: row.key,
                          label:
                            DAY_OFF_TYPE_LABELS[row.key as keyof typeof DAY_OFF_TYPE_LABELS] ??
                            row.label ??
                            row.key,
                          value: row.count,
                        }))}
                      title="Dam olish turlari"
                      totalLabel="Jami so‘rovlar"
                    />
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader>
                    <CardTitle>Sana tendensiyasi</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <TrendChart
                      rows={data.trend.map((point) => ({ day: point.date, value: point.count }))}
                      title="Boshlanish sanasi bo‘yicha so‘rovlar"
                    />
                  </CardContent>
                </Card>
              </div>
              <Card>
                <CardHeader>
                  <CardTitle>Holat va kunlar</CardTitle>
                </CardHeader>
                <CardContent className="overflow-x-auto">
                  <table className="w-full min-w-[480px] text-left text-base">
                    <thead>
                      <tr className="border-b border-fog text-caption text-ink-600">
                        <th className="py-2">Holat</th>
                        <th className="py-2">So‘rovlar</th>
                        <th className="py-2">Kunlar</th>
                        <th className="py-2">Xodimlar</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.status_rows.map((row) => (
                        <tr key={row.key} className="border-b border-powder">
                          <td className="py-2 font-semibold">
                            {DAY_OFF_STATUS_LABELS[row.key as keyof typeof DAY_OFF_STATUS_LABELS] ??
                              row.key}
                          </td>
                          <td className="py-2 tabular-nums">{row.count}</td>
                          <td className="py-2 tabular-nums">{row.days ?? 0}</td>
                          <td className="py-2 tabular-nums">{row.employees ?? 0}</td>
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
