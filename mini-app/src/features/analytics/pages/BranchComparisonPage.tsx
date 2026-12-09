import { EMPTY_TEXT } from "@/utils/format";
/**Branch comparison page.*/

import { PageHeader } from "@/components/data-display";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DataTable, type Column } from "@/components/data-display";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/feedback";

import { AnalyticsFilters, BranchPerformanceChart } from "../components/AnalyticsShared";
import { useAnalyticsFilters } from "../hooks/useAnalyticsFilters";
import { useBranchComparison } from "../hooks/analytics.queries";
import type { BranchComparisonRow } from "../types";

export function BranchComparisonPage() {
  const [filters, setFilters] = useAnalyticsFilters();
  const { data, isLoading, isError, error, refetch } = useBranchComparison(filters);
  const columns: Column<BranchComparisonRow & { id: string }>[] = [
    {
      key: "branch",
      header: "Filial",
      cell: (r) => <span className="font-semibold">{r.branch_name}</span>,
    },
    { key: "employees", header: "Xodimlar", cell: (r) => r.employees, numeric: true },
    { key: "attendance", header: "Davomat", cell: (r) => r.attendance_records, numeric: true },
    {
      key: "rate",
      header: "Davomat %",
      cell: (r) => (r.attendance_rate == null ? EMPTY_TEXT : `${r.attendance_rate}%`),
      numeric: true,
    },
    { key: "late", header: "Kechikishlar", cell: (r) => r.late ?? 0, numeric: true },
    { key: "worked", header: "Ishlangan soat", cell: (r) => r.worked_hours ?? 0, numeric: true },
    { key: "tasks", header: "Vazifalar", cell: (r) => r.tasks, numeric: true },
    { key: "completed", header: "Bajarilgan", cell: (r) => r.task_completed ?? 0, numeric: true },
  ];
  return (
    <section className="space-y-5">
      <PageHeader
        title="Filiallar taqqoslama"
        description="Ruxsat doirasidagi filiallar bo‘yicha operatsion ko‘rsatkichlar."
      />
      <AnalyticsFilters params={filters} onChange={setFilters} />
      <Card>
        <CardHeader>
          <CardTitle>Filiallar</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading && <LoadingState />}
          {isError && <ErrorState error={error} onRetry={() => void refetch()} />}
          {data && (
            <>
              <BranchPerformanceChart rows={data} />
              <div className="mt-4">
                <DataTable
                  columns={columns}
                  rows={data.map((row) => ({ id: row.branch_id, ...row }))}
                  empty={
                    <EmptyState
                      bare
                      title="Filial yo‘q"
                      description="Ruxsat doirasida filial topilmadi."
                    />
                  }
                />
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
