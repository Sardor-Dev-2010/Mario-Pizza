/**Advance analytics: totals, distributions and payroll-period relation (Phase 22).*/

import { Banknote, Coins, HandCoins, Info, Landmark } from "lucide-react";

import { DataTable, PageHeader, type Column } from "@/components/data-display";
import { Page } from "@/components/layout/page";
import { StatCard } from "@/components/ui/card";
import { EmptyState, ErrorState } from "@/components/ui/feedback";

import { ADVANCE_STATUS_LABELS } from "@/features/advances/components/advanceLabels";
import {
  AnalyticsChartCard,
  AnalyticsFilters,
  AnalyticsLoading,
  AnalyticsKpiCard,
  AttendanceDonutChart,
  TaskStatusChart,
  TrendChart,
} from "../components/AnalyticsShared";
import { useAdvancesAnalytics } from "../hooks/analytics.queries";
import { useAnalyticsFilters } from "../hooks/useAnalyticsFilters";
import type { AnalyticsCountRow } from "../types";

export function AdvancesAnalyticsPage() {
  const [filters, setFilters] = useAnalyticsFilters();
  const { data, isLoading, isError, error, refetch } = useAdvancesAnalytics(filters);

  const advanceLabel = (row: AnalyticsCountRow) =>
    ADVANCE_STATUS_LABELS[row.key as keyof typeof ADVANCE_STATUS_LABELS] ?? row.key;

  const statusColumns: Column<AnalyticsCountRow>[] = [
    {
      key: "status",
      header: "Holat",
      cell: (row) => <span className="font-semibold text-ink">{advanceLabel(row)}</span>,
    },
    { key: "count", header: "Soni", cell: (row) => row.count, numeric: true },
    {
      key: "total",
      header: "Summa",
      cell: (row) => <span className="font-mono tabular-nums">{row.total ?? "0.00"}</span>,
      numeric: true,
    },
    { key: "employees", header: "Xodimlar", cell: (row) => row.employees ?? 0, numeric: true },
  ];
  const periodColumns: Column<AnalyticsCountRow>[] = [
    { key: "period", header: "Davr", cell: (row) => row.key },
    { key: "count", header: "Avanslar", cell: (row) => row.count, numeric: true },
    {
      key: "total",
      header: "Chegirma",
      cell: (row) => <span className="font-mono tabular-nums">{row.total ?? "0.00"}</span>,
      numeric: true,
    },
  ];

  return (
    <Page>
      <PageHeader
        title="Avanslar analitikasi"
        description="Avans jami, holatlar bo‘yicha taqsimot, filiallar va payroll davrlari bilan bog‘liqlik."
      />
      <AnalyticsFilters params={filters} onChange={setFilters} />
      {isLoading && <AnalyticsLoading cards={4} charts={2} />}
      {isError && <ErrorState error={error} onRetry={() => void refetch()} />}
      {data && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <AnalyticsKpiCard
              label="Avanslar soni"
              value={data.total_advances}
              icon={<HandCoins size={16} aria-hidden="true" />}
            />
            <AnalyticsKpiCard
              label="Jami summa"
              value={`${data.total_amount} UZS`}
              icon={<Coins size={16} aria-hidden="true" />}
            />
            <StatCard
              label="Payroll chegirmasi"
              value={`${data.payroll_deduction_total}`}
              tone="present"
              icon={<Landmark size={16} aria-hidden="true" />}
            />
            <StatCard
              label="Naqd to‘langan"
              value={`${data.cash_paid_total}`}
              tone="late"
              icon={<Banknote size={16} aria-hidden="true" />}
            />
          </div>

          <p className="flex max-w-[80ch] items-start gap-2 rounded-card border border-fog bg-mist px-4 py-3 text-base text-ink-600">
            <Info size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>
              Payroll chegirmasi sifatida faqat payroll davri bilan bog‘langan va to‘langan avanslar
              ko‘rsatiladi ({data.payroll_linked_count} ta). Naqd to‘langan ({data.cash_paid_count}{" "}
              ta) va tasdiqlanmagan avanslar maosh hisobiga kiritilmaydi.
            </span>
          </p>

          {!data.total_advances ? (
            <EmptyState
              bare
              title="Ma‘lumot yo‘q"
              description="Tanlangan davrda avans topilmadi."
            />
          ) : (
            <>
              <AnalyticsChartCard
                title="Holatlar bo‘yicha avanslar"
                description="Avanslar soni holat kesimida."
              >
                <TaskStatusChart
                  rows={data.status_rows.map((row) => ({
                    status: advanceLabel(row),
                    count: row.count,
                  }))}
                  title="Avans holatlari"
                />
              </AnalyticsChartCard>

              <div className="grid gap-4 lg:grid-cols-2">
                <AnalyticsChartCard
                  title="Filiallar bo‘yicha taqsimot"
                  description="Har bir filialdagi avanslar soni."
                >
                  <AttendanceDonutChart
                    rows={data.branch_rows.map((row) => ({
                      key: row.key,
                      label: row.key,
                      value: row.count,
                    }))}
                    title="Avanslar filiallar bo‘yicha"
                    totalLabel="Jami avanslar"
                  />
                </AnalyticsChartCard>
                <AnalyticsChartCard
                  title="Bo‘limlar bo‘yicha taqsimot"
                  description="Har bir bo‘limdagi avanslar soni."
                >
                  <AttendanceDonutChart
                    rows={data.department_rows.map((row) => ({
                      key: row.key,
                      label: row.key,
                      value: row.count,
                    }))}
                    title="Avanslar bo‘limlar bo‘yicha"
                    totalLabel="Jami avanslar"
                  />
                </AnalyticsChartCard>
              </div>

              <AnalyticsChartCard title="Sana tendensiyasi" description="Kunlik avanslar soni.">
                <TrendChart
                  rows={data.trend.map((point) => ({ day: point.date, value: point.count }))}
                  title="Avanslar sana bo‘yicha"
                />
              </AnalyticsChartCard>

              <AnalyticsChartCard
                title="Holat summalari"
                description="Holat bo‘yicha avanslar, summa va xodimlar."
              >
                <DataTable
                  bare
                  columns={statusColumns}
                  rows={data.status_rows}
                  caption="Avanslar holati bo‘yicha summalar"
                  empty={
                    <EmptyState
                      bare
                      title="Ma‘lumot yo‘q"
                      description="Tanlangan davrda avans topilmadi."
                    />
                  }
                />
              </AnalyticsChartCard>

              {data.period_rows.length > 0 && (
                <AnalyticsChartCard
                  title="Payroll davrlari bo‘yicha chegirmalar"
                  description="Avanslar qaysi oylik davrga bog‘langan."
                >
                  <DataTable
                    bare
                    columns={periodColumns}
                    rows={data.period_rows}
                    caption="Payroll davrlari bo‘yicha avans chegirmalari"
                  />
                </AnalyticsChartCard>
              )}
            </>
          )}
        </>
      )}
    </Page>
  );
}
