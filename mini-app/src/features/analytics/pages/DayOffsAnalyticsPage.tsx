/**Day-off analytics: status totals, requested days, distributions and trend.*/

import { CalendarDays, CalendarRange, CheckCheck, Hourglass } from "lucide-react";

import { DataTable, PageHeader, type Column } from "@/components/data-display";
import { Page } from "@/components/layout/page";
import { StatCard } from "@/components/ui/card";
import { EmptyState, ErrorState } from "@/components/ui/feedback";

import {
  DAY_OFF_STATUS_LABELS,
  DAY_OFF_TYPE_LABELS,
} from "@/features/dayoffs/components/dayOffLabels";
import {
  AnalyticsChartCard,
  AnalyticsFilters,
  AnalyticsLoading,
  AnalyticsKpiCard,
  AttendanceDonutChart,
  TaskStatusChart,
  TrendChart,
} from "../components/AnalyticsShared";
import { useDayOffsAnalytics } from "../hooks/analytics.queries";
import { useAnalyticsFilters } from "../hooks/useAnalyticsFilters";
import type { AnalyticsCountRow } from "../types";

export function DayOffsAnalyticsPage() {
  const [filters, setFilters] = useAnalyticsFilters();
  const { data, isLoading, isError, error, refetch } = useDayOffsAnalytics(filters);

  const statusLabel = (row: AnalyticsCountRow) =>
    DAY_OFF_STATUS_LABELS[row.key as keyof typeof DAY_OFF_STATUS_LABELS] ?? row.key;

  const columns: Column<AnalyticsCountRow>[] = [
    {
      key: "status",
      header: "Holat",
      cell: (row) => <span className="font-semibold text-ink">{statusLabel(row)}</span>,
    },
    { key: "count", header: "So‘rovlar", cell: (row) => row.count, numeric: true },
    { key: "days", header: "Kunlar", cell: (row) => row.days ?? 0, numeric: true },
    { key: "employees", header: "Xodimlar", cell: (row) => row.employees ?? 0, numeric: true },
  ];

  return (
    <Page>
      <PageHeader
        title="Dam olish analitikasi"
        description="So‘rov holatlari, so‘ralgan kunlar, turlar bo‘yicha taqsimot va sana tendensiyasi."
      />
      <AnalyticsFilters params={filters} onChange={setFilters} />
      {isLoading && <AnalyticsLoading cards={4} charts={2} />}
      {isError && <ErrorState error={error} onRetry={() => void refetch()} />}
      {data && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <AnalyticsKpiCard
              label="So‘rovlar"
              value={data.total_requests}
              hint={`Xodimlar: ${data.employee_count}`}
              icon={<CalendarDays size={16} aria-hidden="true" />}
            />
            <AnalyticsKpiCard
              label="Jami kunlar"
              value={data.total_days}
              icon={<CalendarRange size={16} aria-hidden="true" />}
            />
            <StatCard
              label="Tasdiqlangan kunlar"
              value={data.approved_days}
              tone="present"
              icon={<CheckCheck size={16} aria-hidden="true" />}
            />
            <StatCard
              label="Kutilayotgan kunlar"
              value={data.pending_days}
              tone={data.pending_days > 0 ? "late" : "neutral"}
              icon={<Hourglass size={16} aria-hidden="true" />}
            />
          </div>
          {!data.total_requests ? (
            <EmptyState
              bare
              title="Ma‘lumot yo‘q"
              description="Tanlangan davrda dam olish so‘rovi topilmadi."
            />
          ) : (
            <>
              <AnalyticsChartCard
                title="Holatlar bo‘yicha so‘rovlar"
                description="So‘rovlar soni holat kesimida."
              >
                <TaskStatusChart
                  rows={data.status_rows.map((row) => ({
                    status: statusLabel(row),
                    count: row.count,
                  }))}
                  title="Dam olish holatlari"
                />
              </AnalyticsChartCard>

              <div className="grid gap-4 lg:grid-cols-2">
                <AnalyticsChartCard
                  title="Dam olish turlari"
                  description="So‘rovlar dam olish turi bo‘yicha."
                >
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
                </AnalyticsChartCard>
                <AnalyticsChartCard
                  title="Sana tendensiyasi"
                  description="Boshlanish sanasi bo‘yicha so‘rovlar."
                >
                  <TrendChart
                    rows={data.trend.map((point) => ({ day: point.date, value: point.count }))}
                    title="Boshlanish sanasi bo‘yicha so‘rovlar"
                  />
                </AnalyticsChartCard>
              </div>

              <AnalyticsChartCard
                title="Holat va kunlar"
                description="So‘rovlar, kunlar va xodimlar holat kesimida."
              >
                <DataTable
                  bare
                  columns={columns}
                  rows={data.status_rows}
                  caption="Dam olish so‘rovlari holati"
                  empty={
                    <EmptyState
                      bare
                      title="Ma‘lumot yo‘q"
                      description="Tanlangan davrda dam olish so‘rovi topilmadi."
                    />
                  }
                />
              </AnalyticsChartCard>
            </>
          )}
        </>
      )}
    </Page>
  );
}
