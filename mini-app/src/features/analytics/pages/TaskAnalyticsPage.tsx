import { EMPTY_TEXT } from "@/utils/format";
/**Task analytics page: workflow-derived operational metrics.*/

import { PageHeader } from "@/components/data-display";
import { Card, CardContent, CardHeader, CardTitle, StatCard } from "@/components/ui/card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/feedback";

import { AnalyticsFilters, RateCard, StatusChart } from "../components/AnalyticsShared";
import { useAnalyticsFilters } from "../hooks/useAnalyticsFilters";
import { useTaskAnalytics } from "../hooks/analytics.queries";

export function TaskAnalyticsPage() {
  const [filters, setFilters] = useAnalyticsFilters();
  const { data, isLoading, isError, error, refetch } = useTaskAnalytics(filters);
  return (
    <section className="space-y-5">
      <PageHeader
        title="Vazifa analitikasi"
        description="Bajarish foizi, muddat va rad etishlar. Maosh bilan bog‘liq emas."
      />
      <AnalyticsFilters params={filters} onChange={setFilters} />
      {isLoading && <LoadingState />}
      {isError && <ErrorState error={error} onRetry={() => void refetch()} />}
      {data && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <RateCard label="Bajarish foizi" value={data.completion_rate} />
            <RateCard label="Vaqtida bajarish" value={data.on_time_rate} />
            <StatCard label="Muddati o‘tgan" value={data.overdue_tasks} tone="absent" />
            <StatCard label="O‘rtacha davomiylik" value={data.average_completion ?? EMPTY_TEXT} />
          </div>
          <Card>
            <CardHeader>
              <CardTitle>Holatlar taqsimoti</CardTitle>
            </CardHeader>
            <CardContent>
              {data.status_rows.length ? (
                <StatusChart rows={data.status_rows} title="Vazifa holatlari" />
              ) : (
                <EmptyState
                  bare
                  title="Vazifa yo‘q"
                  description="Tanlangan davrda vazifa yaratilmagan."
                />
              )}
              <p className="mt-4 text-caption text-ink-600">{data.eligible_definition}</p>
            </CardContent>
          </Card>
        </>
      )}
    </section>
  );
}
