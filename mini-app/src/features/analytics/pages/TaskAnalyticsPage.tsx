/**Task analytics page: workflow-derived operational metrics.*/

import { AlertTriangle, Hourglass, ListTodo, Timer } from "lucide-react";

import { PageHeader } from "@/components/data-display";
import { Page } from "@/components/layout/page";
import { StatCard } from "@/components/ui/card";
import { EmptyState, ErrorState } from "@/components/ui/feedback";

import {
  AnalyticsChartCard,
  AnalyticsFilters,
  AnalyticsLoading,
  RateCard,
  StatusChart,
} from "../components/AnalyticsShared";
import { useAnalyticsFilters } from "../hooks/useAnalyticsFilters";
import { useTaskAnalytics } from "../hooks/analytics.queries";
import { EMPTY_TEXT } from "@/utils/format";

export function TaskAnalyticsPage() {
  const [filters, setFilters] = useAnalyticsFilters();
  const { data, isLoading, isError, error, refetch } = useTaskAnalytics(filters);
  return (
    <Page>
      <PageHeader
        title="Vazifa analitikasi"
        description="Bajarish foizi, muddat va rad etishlar. Maosh bilan bog‘liq emas."
      />
      <AnalyticsFilters params={filters} onChange={setFilters} />
      {isLoading && <AnalyticsLoading cards={4} charts={1} />}
      {isError && <ErrorState error={error} onRetry={() => void refetch()} />}
      {data && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <RateCard
              label="Bajarish foizi"
              value={data.completion_rate}
              hint="Bajarilgan vazifalar ulushi."
            />
            <RateCard
              label="Vaqtida bajarish"
              value={data.on_time_rate}
              hint="Muddatida bajarilganlar ulushi."
            />
            <StatCard
              label="Muddati o‘tgan"
              value={data.overdue_tasks}
              tone={data.overdue_tasks > 0 ? "absent" : "neutral"}
              icon={
                data.overdue_tasks > 0 ? (
                  <AlertTriangle size={16} aria-hidden="true" />
                ) : (
                  <Timer size={16} aria-hidden="true" />
                )
              }
              hint={
                data.overdue_tasks > 0 ? "Muddatidan o‘tgan vazifalar bor." : "Muddati o‘tgan yo‘q."
              }
            />
            <StatCard
              label="O‘rtacha davomiylik"
              value={data.average_completion ?? EMPTY_TEXT}
              icon={<Hourglass size={16} aria-hidden="true" />}
              hint="Bajarilgan vazifalar bo‘yicha."
            />
          </div>

          <AnalyticsChartCard
            title="Holatlar taqsimoti"
            description="Vazifalar holat bo‘yicha; jami va rad etilganlar ko‘rinadi."
          >
            {data.status_rows.length ? (
              <StatusChart rows={data.status_rows} title="Vazifa holatlari" />
            ) : (
              <EmptyState
                bare
                title="Vazifa yo‘q"
                description="Tanlangan davrda vazifa yaratilmagan."
                icon={<ListTodo size={28} strokeWidth={1.75} aria-hidden="true" />}
              />
            )}
            <p className="mt-4 rounded-input border border-fog bg-mist px-4 py-3 text-caption text-ink-600">
              {data.eligible_definition}
            </p>
          </AnalyticsChartCard>
        </>
      )}
    </Page>
  );
}
