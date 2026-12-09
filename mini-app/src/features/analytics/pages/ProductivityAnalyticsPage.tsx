import { EMPTY_TEXT } from "@/utils/format";
/**Productivity analytics page: existing metrics only.*/

import { PageHeader } from "@/components/data-display";
import { Card, CardContent, CardHeader, CardTitle, StatCard } from "@/components/ui/card";
import { DataTable, type Column } from "@/components/data-display";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/feedback";

import { AnalyticsFilters } from "../components/AnalyticsShared";
import { useAnalyticsFilters } from "../hooks/useAnalyticsFilters";
import { useProductivityAnalytics } from "../hooks/analytics.queries";

type Row = {
  id: string;
  code: string;
  name: string;
  records: number;
  employees: number;
  avg: string | null;
  total: string | null;
};

export function ProductivityAnalyticsPage() {
  const [filters, setFilters] = useAnalyticsFilters();
  const { data, isLoading, isError, error, refetch } = useProductivityAnalytics(filters);
  const columns: Column<Row>[] = [
    { key: "name", header: "Ko‘rsatkich", cell: (r) => r.name },
    { key: "employees", header: "Xodimlar", cell: (r) => r.employees, numeric: true },
    { key: "records", header: "Natijalar", cell: (r) => r.records, numeric: true },
    { key: "avg", header: "O‘rtacha", cell: (r) => r.avg ?? EMPTY_TEXT, numeric: true },
  ];
  const rows: Row[] = (data?.metric_rows ?? []).map((row, i) => ({
    id: String(i),
    code: row["metric__code"],
    name: row["metric__name"],
    records: row.records,
    employees: row.employees,
    avg: row.average_value,
    total: row.total_value,
  }));
  return (
    <section className="space-y-5">
      <PageHeader
        title="Unumdorlik analitikasi"
        description="Faqat mavjud ProductivityResult va tarixiy snapshotlar."
      />
      <AnalyticsFilters params={filters} onChange={setFilters} />
      {isLoading && <LoadingState />}
      {isError && <ErrorState error={error} onRetry={() => void refetch()} />}
      {data && (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <StatCard label="Ko‘rsatkich turlari" value={rows.length} />
            <StatCard label="Tarixiy snapshotlar" value={data.snapshot_count} />
            <StatCard label="Manba" value={<span className="text-[16px]">mavjud natijalar</span>} />
          </div>
          <Card>
            <CardHeader>
              <CardTitle>Ko‘rsatkichlar bo‘yicha</CardTitle>
            </CardHeader>
            <CardContent>
              <DataTable
                columns={columns}
                rows={rows}
                empty={
                  <EmptyState
                    bare
                    title="Natija yo‘q"
                    description="Bu davrda hisoblangan unumdorlik natijasi yo‘q."
                  />
                }
              />
            </CardContent>
          </Card>
        </>
      )}
    </section>
  );
}
