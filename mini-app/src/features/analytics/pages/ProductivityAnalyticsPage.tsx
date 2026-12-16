/**Productivity analytics page: existing metrics only.*/

import { Database, Gauge, History } from "lucide-react";

import { DataTable, PageHeader, type Column } from "@/components/data-display";
import { Page } from "@/components/layout/page";
import { StatCard } from "@/components/ui/card";
import { EmptyState, ErrorState } from "@/components/ui/feedback";

import {
  AnalyticsChartCard,
  AnalyticsFilters,
  AnalyticsLoading,
} from "../components/AnalyticsShared";
import { useAnalyticsFilters } from "../hooks/useAnalyticsFilters";
import { useProductivityAnalytics } from "../hooks/analytics.queries";
import { EMPTY_TEXT } from "@/utils/format";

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
    {
      key: "name",
      header: "Ko‘rsatkich",
      cell: (row) => <span className="font-semibold text-ink">{row.name}</span>,
    },
    { key: "employees", header: "Xodimlar", cell: (row) => row.employees, numeric: true },
    { key: "records", header: "Natijalar", cell: (row) => row.records, numeric: true },
    { key: "avg", header: "O‘rtacha", cell: (row) => row.avg ?? EMPTY_TEXT, numeric: true },
    {
      key: "total",
      header: "Jami",
      hideOnMobile: true,
      cell: (row) => row.total ?? EMPTY_TEXT,
      numeric: true,
    },
  ];
  const rows: Row[] = (data?.metric_rows ?? []).map((row, index) => ({
    id: String(index),
    code: row["metric__code"],
    name: row["metric__name"],
    records: row.records,
    employees: row.employees,
    avg: row.average_value,
    total: row.total_value,
  }));
  return (
    <Page>
      <PageHeader
        title="Unumdorlik analitikasi"
        description="Faqat mavjud ProductivityResult va tarixiy snapshotlar."
      />
      <AnalyticsFilters params={filters} onChange={setFilters} />
      {isLoading && <AnalyticsLoading cards={3} charts={1} />}
      {isError && <ErrorState error={error} onRetry={() => void refetch()} />}
      {data && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <StatCard
              label="Ko‘rsatkich turlari"
              value={rows.length}
              icon={<Gauge size={16} aria-hidden="true" />}
            />
            <StatCard
              label="Tarixiy snapshotlar"
              value={data.snapshot_count}
              icon={<History size={16} aria-hidden="true" />}
            />
            <StatCard
              label="Manba"
              value={<span className="text-base font-medium">Mavjud natijalar</span>}
              icon={<Database size={16} aria-hidden="true" />}
            />
          </div>

          <AnalyticsChartCard
            title="Ko‘rsatkichlar bo‘yicha"
            description="Har bir ko‘rsatkich uchun natijalar, xodimlar va qiymatlar."
          >
            <DataTable
              bare
              columns={columns}
              rows={rows}
              caption="Unumdorlik ko‘rsatkichlari"
              empty={
                <EmptyState
                  bare
                  title="Natija yo‘q"
                  description="Bu davrda hisoblangan unumdorlik natijasi yo‘q."
                />
              }
            />
          </AnalyticsChartCard>
        </>
      )}
    </Page>
  );
}
