/**Analytics overview page: cross-domain KPIs and trend.*/

import { PageHeader } from "@/components/data-display";
import { Card, CardContent, CardHeader, CardTitle, StatCard } from "@/components/ui/card";
import { ErrorState, LoadingState } from "@/components/ui/feedback";
import { EmptyState } from "@/components/ui/feedback";

import { AnalyticsFilters, RateCard, TrendChart } from "../components/AnalyticsShared";
import { useAnalyticsFilters } from "../hooks/useAnalyticsFilters";
import { useAnalyticsOverview, useTrends } from "../hooks/analytics.queries";

export function AnalyticsOverviewPage() {
  const [filters] = useAnalyticsFilters();
  const overview = useAnalyticsOverview(filters);
  const trends = useTrends({ ...filters, metric: "attendance" });

  return (
    <section className="space-y-5">
      <PageHeader
        title="Analitika"
        description="Barcha ko‘rsatkichlar mavjud operatsion ma’lumotlardan hisoblangan."
      />
      <AnalyticsFilters params={filters} onChange={() => undefined} />
      {overview.isLoading && <LoadingState />}
      {overview.isError && (
        <ErrorState error={overview.error} onRetry={() => void overview.refetch()} />
      )}
      {overview.data && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Xodimlar" value={overview.data.employees} />
            <StatCard label="Faol xodimlar" value={overview.data.active_employees} />
            <StatCard label="Davomat yozuvlari" value={overview.data.attendance_records} />
            <StatCard label="Vazifalar" value={overview.data.tasks} />
            <RateCard label="Tasdiqlash foizi" value={overview.data.approval_rate} />
            <RateCard label="Bajarish foizi" value={overview.data.completion_rate} />
            <StatCard label="Muddati o‘tgan vazifa" value={overview.data.overdue_tasks} />
          </div>
          <Card>
            <CardHeader>
              <CardTitle>Davomat tendensiyasi</CardTitle>
            </CardHeader>
            <CardContent>
              {trends.data?.length ? (
                <TrendChart rows={trends.data} title="Davomat tendensiyasi" />
              ) : (
                <EmptyState
                  bare
                  title="Tendensiya yo‘q"
                  description="Tanlangan davrda yozuv topilmadi."
                />
              )}
            </CardContent>
          </Card>
        </>
      )}
    </section>
  );
}
