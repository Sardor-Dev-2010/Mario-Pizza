/**Advance analytics: totals, distributions and payroll-period relation (Phase 22).*/

import { PageHeader } from "@/components/data-display";
import { Card, CardContent, CardHeader, CardTitle, StatCard } from "@/components/ui/card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/feedback";

import { ADVANCE_STATUS_LABELS } from "@/features/advances/components/advanceLabels";
import {
  AnalyticsFilters,
  AnalyticsKpiCard,
  AttendanceDonutChart,
  TaskStatusChart,
  TrendChart,
} from "../components/AnalyticsShared";
import { useAdvancesAnalytics } from "../hooks/analytics.queries";
import { useAnalyticsFilters } from "../hooks/useAnalyticsFilters";

export function AdvancesAnalyticsPage() {
  const [filters, setFilters] = useAnalyticsFilters();
  const { data, isLoading, isError, error, refetch } = useAdvancesAnalytics(filters);

  return (
    <section className="space-y-5">
      <PageHeader
        title="Avanslar analitikasi"
        description="Avans jami, holatlar bo'yicha taqsimot, filiallar va payroll davrlari bilan bog'liqlik."
      />
      <AnalyticsFilters params={filters} onChange={setFilters} />
      {isLoading && <LoadingState label="Analitika yuklanmoqda…" />}
      {isError && <ErrorState error={error} onRetry={() => void refetch()} />}
      {data && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <AnalyticsKpiCard label="Avanslar soni" value={data.total_advances} />
            <AnalyticsKpiCard label="Jami summa" value={`${data.total_amount} UZS`} />
            <StatCard
              label="Payroll chegirmasi"
              value={`${data.payroll_deduction_total}`}
              tone="present"
            />
            <StatCard label="Naqd to'langan" value={`${data.cash_paid_total}`} tone="absent" />
          </div>
          <p className="max-w-[80ch] text-base text-ink-600">
            Payroll chegirmasi sifatida faqat payroll davri bilan bog'langan va to'langan avanslar
            ko'rsatiladi ({data.payroll_linked_count} ta). Naqd to'langan ({data.cash_paid_count}{" "}
            ta) va tasdiqlanmagan avanslar maosh hisobiga kiritilmaydi.
          </p>
          {!data.total_advances ? (
            <EmptyState
              bare
              title="Ma'lumot yo'q"
              description="Tanlangan davrda avans topilmadi."
            />
          ) : (
            <>
              <Card>
                <CardHeader>
                  <CardTitle>Holatlar bo'yicha avanslar</CardTitle>
                </CardHeader>
                <CardContent>
                  <TaskStatusChart
                    rows={data.status_rows.map((row) => ({
                      status:
                        ADVANCE_STATUS_LABELS[row.key as keyof typeof ADVANCE_STATUS_LABELS] ??
                        row.key,
                      count: row.count,
                    }))}
                    title="Avans holatlari"
                  />
                </CardContent>
              </Card>
              <div className="grid gap-3 lg:grid-cols-2">
                <Card>
                  <CardHeader>
                    <CardTitle>Filiallar bo'yicha taqsimot</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <AttendanceDonutChart
                      rows={data.branch_rows.map((row) => ({
                        key: row.key,
                        label: row.key,
                        value: row.count,
                      }))}
                      title="Avanslar filiallar bo'yicha"
                      totalLabel="Jami avanslar"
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
                      title="Avanslar sana bo'yicha"
                    />
                  </CardContent>
                </Card>
              </div>
              <Card>
                <CardHeader>
                  <CardTitle>Holat summalari</CardTitle>
                </CardHeader>
                <CardContent className="overflow-x-auto">
                  <table className="w-full min-w-[480px] text-left text-base">
                    <thead>
                      <tr className="border-b border-fog text-caption text-ink-600">
                        <th className="py-2">Holat</th>
                        <th className="py-2">Soni</th>
                        <th className="py-2">Summa</th>
                        <th className="py-2">Xodimlar</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.status_rows.map((row) => (
                        <tr key={row.key} className="border-b border-powder">
                          <td className="py-2 font-semibold">
                            {ADVANCE_STATUS_LABELS[row.key as keyof typeof ADVANCE_STATUS_LABELS] ??
                              row.key}
                          </td>
                          <td className="py-2 tabular-nums">{row.count}</td>
                          <td className="py-2 tabular-nums">{row.total ?? "0.00"}</td>
                          <td className="py-2 tabular-nums">{row.employees ?? 0}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </CardContent>
              </Card>
              {data.period_rows.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle>Payroll davrlari bo'yicha chegirmalar</CardTitle>
                  </CardHeader>
                  <CardContent className="overflow-x-auto">
                    <table className="w-full min-w-[400px] text-left text-base">
                      <thead>
                        <tr className="border-b border-fog text-caption text-ink-600">
                          <th className="py-2">Davr</th>
                          <th className="py-2">Avanslar</th>
                          <th className="py-2">Chegirma</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.period_rows.map((row) => (
                          <tr key={row.key} className="border-b border-powder">
                            <td className="py-2">{row.key}</td>
                            <td className="py-2 tabular-nums">{row.count}</td>
                            <td className="py-2 tabular-nums">{row.total}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </CardContent>
                </Card>
              )}
            </>
          )}
        </>
      )}
    </section>
  );
}
