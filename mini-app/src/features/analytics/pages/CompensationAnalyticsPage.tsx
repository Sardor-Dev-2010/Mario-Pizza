import { EMPTY_TEXT } from "@/utils/format";
import { statusLabel } from "@/utils/labels";
/**Compensation analytics page: aggregates only, role-gated by backend.*/

import { Card, CardContent, CardHeader, CardTitle, StatCard } from "@/components/ui/card";
import { PageHeader as Header } from "@/components/data-display";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/feedback";

import { CompensationTabs } from "@/features/compensation/components/CompensationTabs";
import { AnalyticsFilters } from "../components/AnalyticsShared";
import { useAnalyticsFilters } from "../hooks/useAnalyticsFilters";
import { useCompensationAnalytics } from "../hooks/analytics.queries";
import { useAuthStore } from "@/stores/auth";
import { PermissionDeniedState } from "@/components/ui/feedback";

function Money({ value }: { value: string | null }) {
  return (
    <span className="font-mono tabular-nums">
      {value === null ? EMPTY_TEXT : Number(value).toLocaleString("uz-UZ")}
    </span>
  );
}

export function CompensationAnalyticsPage() {
  const role = useAuthStore((s) => s.user?.role);
  const [filters, setFilters] = useAnalyticsFilters();
  const { data, isLoading, isError, error, refetch } = useCompensationAnalytics(filters);
  if (role === "EMPLOYEE") return <PermissionDeniedState />;
  return (
    <section className="space-y-5">
      <CompensationTabs />
      <Header
        title="Maosh analitikasi"
        description="Faqat tasdiqlangan va yopilgan davrlar agregatlari."
      />
      <AnalyticsFilters params={filters} onChange={setFilters} />
      {isLoading && <LoadingState />}
      {isError && <ErrorState error={error} onRetry={() => void refetch()} />}
      {data && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Xodimlar" value={data.employees} />
            <StatCard label="Jami" value={<Money value={data.gross} />} />
            <StatCard label="To‘lanadigan" value={<Money value={data.net} />} />
            <StatCard label="Mukofotlar" value={<Money value={data.bonuses} />} />
            <StatCard label="Chegirmalar" value={<Money value={data.deductions} />} />
          </div>
          <Card>
            <CardHeader>
              <CardTitle>Davr holatlari</CardTitle>
            </CardHeader>
            <CardContent>
              {data.period_status_rows.length ? (
                <ul className="space-y-2">
                  {data.period_status_rows.map((row) => (
                    <li
                      key={row.status}
                      className="flex items-center justify-between border-b border-fog py-2"
                    >
                      <span className="text-base text-ink">{statusLabel(row.status)}</span>
                      <span className="font-mono text-label">{row.count}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState
                  bare
                  title="Davr yo‘q"
                  description="Tanlangan davrda maosh davri yaratilmagan."
                />
              )}
            </CardContent>
          </Card>
        </>
      )}
    </section>
  );
}
