/**Attendance analytics page.*/

import { PageHeader } from "@/components/data-display";
import { Card, CardContent, CardHeader, CardTitle, StatCard } from "@/components/ui/card";
import { DataTable, type Column } from "@/components/data-display";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/feedback";

import { AnalyticsFilters, RateCard, StatusChart } from "../components/AnalyticsShared";
import { useAnalyticsFilters } from "../hooks/useAnalyticsFilters";
import { useAttendanceAnalytics } from "../hooks/analytics.queries";
import type { StatusRow } from "../types";
import { statusLabel } from "@/utils/labels";

export function AttendanceAnalyticsPage() {
  const [filters, setFilters] = useAnalyticsFilters();
  const { data, isLoading, isError, error, refetch } = useAttendanceAnalytics(filters);
  const columns: Column<StatusRow & { id: string }>[] = [
    { key: "status", header: "Holat", cell: (r) => statusLabel(r.status) },
    { key: "employees", header: "Xodimlar", cell: (r) => r.employees ?? 0, numeric: true },
    { key: "count", header: "Yozuvlar", cell: (r) => r.count, numeric: true },
  ];
  return (
    <section className="space-y-5">
      <PageHeader
        title="Davomat analitikasi"
        description="Tasdiqlangan va rad etilgan yozuvlar, kelish/ketish statistikasi."
      />
      <AnalyticsFilters params={filters} onChange={setFilters} />
      {isLoading && <LoadingState />}
      {isError && <ErrorState error={error} onRetry={() => void refetch()} />}
      {data && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <RateCard label="Tasdiqlash foizi" value={data.approval_rate} />
            <StatCard label="Tasdiqlangan kelishlar" value={data.approved_check_ins} />
            <StatCard label="Tasdiqlangan ketishlar" value={data.approved_check_outs} />
            <StatCard label="GPS tasdiqlangan" value={data.gps_verified_events} />
          </div>
          <Card>
            <CardHeader>
              <CardTitle>Holatlar taqsimoti</CardTitle>
            </CardHeader>
            <CardContent>
              <StatusChart rows={data.status_rows} title="Davomat holatlari" />
              <div className="mt-4">
                <DataTable
                  columns={columns}
                  rows={data.status_rows.map((row, i) => ({ id: String(i), ...row }))}
                  empty={
                    <EmptyState
                      bare
                      title="Yozuv yo‘q"
                      description="Tanlangan davrda davomat yozilmagan."
                    />
                  }
                />
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </section>
  );
}
