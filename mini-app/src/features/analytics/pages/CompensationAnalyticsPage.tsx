/**Compensation analytics page: aggregates only, role-gated by backend.*/

import { Gift, TrendingDown, Users, Wallet, Banknote } from "lucide-react";

import { DataTable, PageHeader, type Column } from "@/components/data-display";
import { Page } from "@/components/layout/page";
import { StatCard } from "@/components/ui/card";
import { EmptyState, ErrorState, PermissionDeniedState } from "@/components/ui/feedback";

import {
  AnalyticsChartCard,
  AnalyticsFilters,
  AnalyticsLoading,
} from "../components/AnalyticsShared";
import { useAnalyticsFilters } from "../hooks/useAnalyticsFilters";
import { useCompensationAnalytics } from "../hooks/analytics.queries";
import { useAuthStore } from "@/stores/auth";
import { EMPTY_TEXT } from "@/utils/format";
import { statusLabel } from "@/utils/labels";

function Money({ value }: { value: string | null }) {
  return (
    <span className="font-mono text-[22px] tabular-nums leading-tight md:text-metric">
      {value === null ? EMPTY_TEXT : Number(value).toLocaleString("uz-UZ")}
    </span>
  );
}

type PeriodStatusRow = { status: string; count: number };

export function CompensationAnalyticsPage() {
  const role = useAuthStore((state) => state.user?.role);
  const [filters, setFilters] = useAnalyticsFilters();
  const { data, isLoading, isError, error, refetch } = useCompensationAnalytics(filters);
  const columns: Column<PeriodStatusRow>[] = [
    {
      key: "status",
      header: "Davr holati",
      cell: (row) => <span className="font-semibold text-ink">{statusLabel(row.status)}</span>,
    },
    { key: "count", header: "Davrlar", cell: (row) => row.count, numeric: true },
  ];
  if (role === "EMPLOYEE") return <PermissionDeniedState />;
  return (
    <Page>
      <PageHeader
        title="Maosh analitikasi"
        description="Faqat tasdiqlangan va yopilgan davrlar agregatlari."
      />
      <AnalyticsFilters params={filters} onChange={setFilters} />
      {isLoading && <AnalyticsLoading cards={5} charts={1} />}
      {isError && <ErrorState error={error} onRetry={() => void refetch()} />}
      {data && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <StatCard
              label="Xodimlar"
              value={data.employees}
              icon={<Users size={16} aria-hidden="true" />}
            />
            <StatCard
              label="Jami"
              value={<Money value={data.gross} />}
              icon={<Wallet size={16} aria-hidden="true" />}
              hint="Tasdiqlangan davrlar."
            />
            <StatCard
              label="To‘lanadigan"
              value={<Money value={data.net} />}
              icon={<Banknote size={16} aria-hidden="true" />}
            />
            <StatCard
              label="Mukofotlar"
              value={<Money value={data.bonuses} />}
              icon={<Gift size={16} aria-hidden="true" />}
            />
            <StatCard
              label="Chegirmalar"
              value={<Money value={data.deductions} />}
              icon={<TrendingDown size={16} aria-hidden="true" />}
            />
          </div>

          <AnalyticsChartCard
            title="Davr holatlari"
            description="Maosh davrlarining holat bo‘yicha soni."
          >
            {data.period_status_rows.length ? (
              <DataTable
                bare
                columns={columns}
                rows={data.period_status_rows.map((row) => ({ ...row }))}
                caption="Maosh davrlari holati"
              />
            ) : (
              <EmptyState
                bare
                title="Davr yo‘q"
                description="Tanlangan davrda maosh davri yaratilmagan."
              />
            )}
            <p className="text-caption text-ink-600">
              Faqat tasdiqlangan va yopilgan oylik davrlari hisobga olinadi.
            </p>
          </AnalyticsChartCard>
        </>
      )}
    </Page>
  );
}
