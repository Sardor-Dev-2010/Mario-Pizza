/**Branch comparison page: one chart with a metric switch plus the full table.*/

import { Store } from "lucide-react";

import { DataTable, PageHeader, type Column } from "@/components/data-display";
import { Page } from "@/components/layout/page";
import { StatCard } from "@/components/ui/card";
import { EmptyState, ErrorState } from "@/components/ui/feedback";

import {
  AnalyticsChartCard,
  AnalyticsFilters,
  AnalyticsLoading,
  BranchPerformanceChart,
} from "../components/AnalyticsShared";
import { useAnalyticsFilters } from "../hooks/useAnalyticsFilters";
import { useBranchComparison } from "../hooks/analytics.queries";
import type { BranchComparisonRow } from "../types";
import { EMPTY_TEXT } from "@/utils/format";

export function BranchComparisonPage() {
  const [filters, setFilters] = useAnalyticsFilters();
  const { data, isLoading, isError, error, refetch } = useBranchComparison(filters);
  const rows = data ?? [];
  const totalEmployees = rows.reduce((sum, row) => sum + row.employees, 0);
  const columns: Column<BranchComparisonRow & { id: string }>[] = [
    {
      key: "branch",
      header: "Filial",
      cell: (row) => <span className="font-semibold text-ink">{row.branch_name}</span>,
    },
    { key: "employees", header: "Xodimlar", cell: (row) => row.employees, numeric: true },
    {
      key: "attendance",
      header: "Davomat",
      hideOnMobile: true,
      cell: (row) => row.attendance_records,
      numeric: true,
    },
    {
      key: "rate",
      header: "Davomat %",
      cell: (row) => (row.attendance_rate == null ? EMPTY_TEXT : `${row.attendance_rate}%`),
      numeric: true,
    },
    { key: "late", header: "Kechikishlar", cell: (row) => row.late ?? 0, numeric: true },
    {
      key: "worked",
      header: "Ishlangan soat",
      hideOnMobile: true,
      cell: (row) => row.worked_hours ?? 0,
      numeric: true,
    },
    {
      key: "tasks",
      header: "Vazifalar",
      hideOnMobile: true,
      cell: (row) => row.tasks,
      numeric: true,
    },
    {
      key: "completed",
      header: "Bajarilgan",
      hideOnMobile: true,
      cell: (row) => row.task_completed ?? 0,
      numeric: true,
    },
  ];
  return (
    <Page>
      <PageHeader
        title="Filiallar taqqoslama"
        description="Ruxsat doirasidagi filiallar bo‘yicha operatsion ko‘rsatkichlar."
      />
      <AnalyticsFilters params={filters} onChange={setFilters} />
      {isLoading && <AnalyticsLoading cards={3} charts={2} />}
      {isError && <ErrorState error={error} onRetry={() => void refetch()} />}
      {data && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            <StatCard
              label="Filiallar"
              value={rows.length}
              icon={<Store size={16} aria-hidden="true" />}
            />
            <StatCard label="Jami xodimlar" value={totalEmployees} />
            <StatCard
              label="Davomat yozuvlari"
              value={rows.reduce((sum, row) => sum + row.attendance_records, 0)}
            />
          </div>

          <AnalyticsChartCard
            title="Filiallar samaradorligi"
            description="Ko‘rsatkichni almashtirib, filiallarni taqqoslang."
          >
            <BranchPerformanceChart rows={rows} />
          </AnalyticsChartCard>

          <AnalyticsChartCard
            title="Filiallar jadvali"
            description="Barcha ko‘rsatkichlar bir joyda; mobil ko‘rinishda asosiylari qoladi."
          >
            <DataTable
              bare
              columns={columns}
              rows={rows.map((row) => ({ id: row.branch_id, ...row }))}
              caption="Filiallar bo‘yicha operatsion ko‘rsatkichlar"
              empty={
                <EmptyState
                  bare
                  title="Filial yo‘q"
                  description="Ruxsat doirasida filial topilmadi."
                />
              }
            />
          </AnalyticsChartCard>
        </>
      )}
    </Page>
  );
}
