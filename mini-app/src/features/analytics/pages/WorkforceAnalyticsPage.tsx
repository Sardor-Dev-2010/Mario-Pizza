/**Workforce analytics page: headcount, membership and employment-status split.*/

import { UserCheck, UserMinus, UserPlus, Users } from "lucide-react";

import { DataTable, PageHeader, type Column } from "@/components/data-display";
import { Page } from "@/components/layout/page";
import { StatCard } from "@/components/ui/card";
import { EmptyState, ErrorState } from "@/components/ui/feedback";

import {
  AnalyticsChartCard,
  AnalyticsFilters,
  AnalyticsLoading,
  WorkforceChart,
} from "../components/AnalyticsShared";
import { useAnalyticsFilters } from "../hooks/useAnalyticsFilters";
import { useWorkforceAnalytics } from "../hooks/analytics.queries";
import { statusLabel } from "@/utils/labels";

type WorkforceStatusRow = { employment_status: string; count: number };

export function WorkforceAnalyticsPage() {
  const [filters, setFilters] = useAnalyticsFilters();
  const { data, isLoading, isError, error, refetch } = useWorkforceAnalytics(filters);
  const columns: Column<WorkforceStatusRow>[] = [
    {
      key: "status",
      header: "Ish holati",
      cell: (row) => (
        <span className="font-semibold text-ink">{statusLabel(row.employment_status)}</span>
      ),
    },
    { key: "count", header: "Xodimlar", cell: (row) => row.count, numeric: true },
  ];
  return (
    <Page>
      <PageHeader title="Xodimlar analitikasi" description="Faol a’zolik va ish holati kesimi." />
      <AnalyticsFilters params={filters} onChange={setFilters} />
      {isLoading && <AnalyticsLoading cards={4} charts={1} />}
      {isError && <ErrorState error={error} onRetry={() => void refetch()} />}
      {data && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard
              label="Jami xodimlar"
              value={data.total_employees}
              icon={<Users size={16} aria-hidden="true" />}
              hint={`Faol a’zolik: ${data.active_memberships}`}
            />
            <StatCard
              label="Faol"
              value={data.active_employees}
              tone="present"
              icon={<UserCheck size={16} aria-hidden="true" />}
            />
            <StatCard
              label="Faol emas"
              value={data.inactive_employees}
              tone="late"
              neutral={data.inactive_employees === 0}
              icon={<UserMinus size={16} aria-hidden="true" />}
            />
            <StatCard
              label="Yangi qo‘shilganlar"
              value={data.new_hires}
              icon={<UserPlus size={16} aria-hidden="true" />}
              hint="Tanlangan davr ichida."
            />
          </div>

          <AnalyticsChartCard
            title="Ish holati bo‘yicha"
            description="Xodimlar soni ish holati kesimida."
          >
            {data.by_employment_status.length ? (
              <WorkforceChart rows={data.by_employment_status} />
            ) : (
              <EmptyState bare title="Ma’lumot yo‘q" description="Davr ichida xodim topilmadi." />
            )}
          </AnalyticsChartCard>

          <AnalyticsChartCard
            title="Holatlar jadvali"
            description="Diagrammadagi qiymatlarning jadval ko‘rinishi."
          >
            <DataTable
              bare
              columns={columns}
              rows={data.by_employment_status.map((row) => ({ ...row }))}
              caption="Xodimlar ish holati bo‘yicha"
              empty={
                <EmptyState bare title="Ma’lumot yo‘q" description="Davr ichida xodim topilmadi." />
              }
            />
            <p className="text-caption text-ink-600">
              {data.departures
                ? `Ishdan chiqqanlar: ${data.departures}`
                : "Ishdan chiqqanlar soni: ma’lumot mavjud emas."}
            </p>
          </AnalyticsChartCard>
        </>
      )}
    </Page>
  );
}
