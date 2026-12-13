/**Workforce analytics page.*/

import { PageHeader } from "@/components/data-display";
import { Card, CardContent, CardHeader, CardTitle, StatCard } from "@/components/ui/card";
import { DataTable, type Column } from "@/components/data-display";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/feedback";

import { AnalyticsFilters, WorkforceChart } from "../components/AnalyticsShared";
import { useAnalyticsFilters } from "../hooks/useAnalyticsFilters";
import { useWorkforceAnalytics } from "../hooks/analytics.queries";
import { statusLabel } from "@/utils/labels";

export function WorkforceAnalyticsPage() {
  const [filters, setFilters] = useAnalyticsFilters();
  const { data, isLoading, isError, error, refetch } = useWorkforceAnalytics(filters);
  const columns: Column<{ employment_status: string; count: number }>[] = [
    { key: "status", header: "Ish holati", cell: (r) => statusLabel(r.employment_status) },
    { key: "count", header: "Xodimlar", cell: (r) => r.count, numeric: true },
  ];
  return (
    <section className="space-y-5">
      <PageHeader title="Xodimlar analitikasi" description="Faol a‘zolik va ish holati kesimi." />
      <AnalyticsFilters params={filters} onChange={setFilters} />
      {isLoading && <LoadingState />}
      {isError && <ErrorState error={error} onRetry={() => void refetch()} />}
      {data && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Jami xodimlar" value={data.total_employees} />
            <StatCard label="Faol" value={data.active_employees} />
            <StatCard label="Faol emas" value={data.inactive_employees} />
            <StatCard label="Yangi qo‘shilganlar" value={data.new_hires} />
          </div>
          <Card>
            <CardHeader>
              <CardTitle>Ish holati bo‘yicha</CardTitle>
            </CardHeader>
            <CardContent>
              {data.by_employment_status.length ? (
                <WorkforceChart rows={data.by_employment_status} />
              ) : (
                <EmptyState bare title="Ma’lumot yo‘q" description="Davr ichida xodim topilmadi." />
              )}
              <div className="mt-4">
                <DataTable
                  columns={columns}
                  rows={data.by_employment_status.map((row, i) => ({ id: String(i), ...row }))}
                  empty={
                    <EmptyState
                      bare
                      title="Ma’lumot yo‘q"
                      description="Davr ichida xodim topilmadi."
                    />
                  }
                />
              </div>
              <p className="mt-3 text-caption text-ink-600">
                Ishdan chiqqanlar soni: ma’lumot mavjud emas.
              </p>
            </CardContent>
          </Card>
        </>
      )}
    </section>
  );
}
