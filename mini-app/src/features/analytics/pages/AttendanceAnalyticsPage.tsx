/**Attendance analytics page: approvals, GPS-verified events and status split.*/

import { LogIn, LogOut, MapPin, MapPinned } from "lucide-react";
import { Link } from "react-router-dom";

import { DataTable, PageHeader, type Column } from "@/components/data-display";
import { Page } from "@/components/layout/page";
import { StatCard } from "@/components/ui/card";
import { EmptyState, ErrorState } from "@/components/ui/feedback";
import { panelPath } from "@/app/navigation";
import { useAuthStore } from "@/stores/auth";

import {
  AnalyticsChartCard,
  AnalyticsFilters,
  AnalyticsLoading,
  RateCard,
  StatusChart,
} from "../components/AnalyticsShared";
import { useAnalyticsFilters } from "../hooks/useAnalyticsFilters";
import { useAttendanceAnalytics } from "../hooks/analytics.queries";
import type { StatusRow } from "../types";
import { statusLabel } from "@/utils/labels";

export function AttendanceAnalyticsPage() {
  const role = useAuthStore((state) => state.user?.role) ?? "OWNER";
  const [filters, setFilters] = useAnalyticsFilters();
  const { data, isLoading, isError, error, refetch } = useAttendanceAnalytics(filters);
  const columns: Column<StatusRow & { id: string }>[] = [
    {
      key: "status",
      header: "Holat",
      cell: (row) => <span className="font-semibold text-ink">{statusLabel(row.status)}</span>,
    },
    { key: "employees", header: "Xodimlar", cell: (row) => row.employees ?? 0, numeric: true },
    { key: "count", header: "Yozuvlar", cell: (row) => row.count, numeric: true },
  ];
  return (
    <Page>
      <PageHeader
        title="Davomat analitikasi"
        description="Tasdiqlangan va rad etilgan yozuvlar, kelish/ketish statistikasi."
        actions={
          <Link
            to={panelPath(role, "/online")}
            className="inline-flex min-h-11 items-center gap-2 rounded-btn border border-fog bg-white px-5 font-semibold text-ink transition-colors duration-150 hover:bg-mist"
          >
            <MapPinned size={18} aria-hidden="true" /> Jonli kuzatuv
          </Link>
        }
      />
      <AnalyticsFilters params={filters} onChange={setFilters} />
      {isLoading && <AnalyticsLoading cards={4} charts={1} />}
      {isError && <ErrorState error={error} onRetry={() => void refetch()} />}
      {data && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <RateCard
              label="Tasdiqlash foizi"
              value={data.approval_rate}
              hint="Tasdiqlangan davomat yozuvlari ulushi."
            />
            <StatCard
              label="Tasdiqlangan kelishlar"
              value={data.approved_check_ins}
              icon={<LogIn size={16} aria-hidden="true" />}
            />
            <StatCard
              label="Tasdiqlangan ketishlar"
              value={data.approved_check_outs}
              icon={<LogOut size={16} aria-hidden="true" />}
            />
            <StatCard
              label="GPS tasdiqlangan"
              value={data.gps_verified_events}
              icon={<MapPin size={16} aria-hidden="true" />}
              hint="Joylashuvi tekshirilgan hodisalar."
            />
          </div>

          <AnalyticsChartCard
            title="Holatlar taqsimoti"
            description="Davomat yozuvlari holat bo‘yicha."
          >
            <StatusChart rows={data.status_rows} title="Davomat holatlari" />
          </AnalyticsChartCard>

          <AnalyticsChartCard
            title="Holatlar jadvali"
            description="Diagrammadagi qiymatlarning jadval ko‘rinishi."
          >
            <DataTable
              bare
              columns={columns}
              rows={data.status_rows.map((row) => ({ id: row.status, ...row }))}
              caption="Davomat holatlari bo‘yicha yozuvlar"
              empty={
                <EmptyState
                  bare
                  title="Yozuv yo‘q"
                  description="Tanlangan davrda davomat yozilmagan."
                />
              }
            />
          </AnalyticsChartCard>
        </>
      )}
    </Page>
  );
}
