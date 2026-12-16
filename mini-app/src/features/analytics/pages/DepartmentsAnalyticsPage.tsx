/**Department analytics: headcount, attendance, worked hours and task performance.*/

import { Clock3, Folders, ListChecks, Users } from "lucide-react";

import { DataTable, PageHeader, type Column } from "@/components/data-display";
import { Page } from "@/components/layout/page";
import { StatCard } from "@/components/ui/card";
import { EmptyState, ErrorState } from "@/components/ui/feedback";

import {
  AnalyticsChartCard,
  AnalyticsFilters,
  AnalyticsLoading,
  AttendanceDonutChart,
  BranchPerformanceChart,
} from "../components/AnalyticsShared";
import { useDepartmentsAnalytics } from "../hooks/analytics.queries";
import { useAnalyticsFilters } from "../hooks/useAnalyticsFilters";
import type { DepartmentAnalyticsRow } from "../types";
import { EMPTY_TEXT } from "@/utils/format";

export function DepartmentsAnalyticsPage() {
  const [filters, setFilters] = useAnalyticsFilters();
  const { data, isLoading, isError, error, refetch } = useDepartmentsAnalytics(filters);

  const columns: Column<DepartmentAnalyticsRow>[] = [
    {
      key: "name",
      header: "Bo‘lim",
      cell: (row) => <span className="font-semibold text-ink">{row.name}</span>,
    },
    { key: "branch", header: "Filial", cell: (row) => row.branch_name },
    { key: "employees", header: "Xodimlar", cell: (row) => row.employee_count, numeric: true },
    {
      key: "attendance",
      header: "Davomat",
      hideOnMobile: true,
      cell: (row) => row.attendance_records,
      numeric: true,
    },
    {
      key: "hours",
      header: "Soat",
      cell: (row) => <span className="font-mono tabular-nums">{row.worked_hours}</span>,
      numeric: true,
    },
    {
      key: "tasks",
      header: "Vazifa",
      cell: (row) => (
        <span className="tabular-nums">
          {row.task_completed}/{row.task_total}
        </span>
      ),
      numeric: true,
    },
    {
      key: "rate",
      header: "Bajarish %",
      hideOnMobile: true,
      cell: (row) =>
        row.task_completion_rate === null ? EMPTY_TEXT : `${row.task_completion_rate}%`,
      numeric: true,
    },
  ];

  return (
    <Page>
      <PageHeader
        title="Bo‘limlar analitikasi"
        description="Bo‘limlar bo‘yicha xodimlar, davomat, ishlangan soatlar va vazifa natijalari."
      />
      <AnalyticsFilters params={filters} onChange={setFilters} />
      {isLoading && <AnalyticsLoading cards={4} charts={2} />}
      {isError && <ErrorState error={error} onRetry={() => void refetch()} />}
      {data && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard
              label="Bo‘limlar"
              value={data.total_departments}
              icon={<Folders size={16} aria-hidden="true" />}
            />
            <StatCard
              label="Xodimlar"
              value={data.total_employees}
              icon={<Users size={16} aria-hidden="true" />}
            />
            <StatCard
              label="Jami ishlangan soat"
              value={data.rows
                .reduce((sum, row) => sum + Number(row.worked_hours), 0)
                .toLocaleString("uz-UZ")}
              tone="present"
              icon={<Clock3 size={16} aria-hidden="true" />}
            />
            <StatCard
              label="Bajarilgan vazifalar"
              value={data.rows.reduce((sum, row) => sum + row.task_completed, 0)}
              tone="present"
              icon={<ListChecks size={16} aria-hidden="true" />}
            />
          </div>

          {!data.rows.length ? (
            <EmptyState
              bare
              title="Bo‘lim ma‘lumoti yo‘q"
              description="Tanlangan filial va davr bo‘yicha bo‘lim topilmadi."
            />
          ) : (
            <>
              <AnalyticsChartCard
                title="Bo‘limlar bo‘yicha samaradorlik"
                description="Ko‘rsatkichni almashtirib, bo‘limlarni taqqoslang."
              >
                <BranchPerformanceChart
                  rows={data.rows.map((row) => ({
                    branch_id: row.id,
                    branch_name: row.name,
                    employees: row.employee_count,
                    attendance_records: row.attendance_records,
                    tasks: row.task_total,
                    worked_hours: row.worked_hours,
                  }))}
                />
              </AnalyticsChartCard>

              <div className="grid gap-4 lg:grid-cols-2">
                <AnalyticsChartCard
                  title="Tasdiqlash usullari"
                  description="Davomat yozuvlari qanday tasdiqlangan."
                >
                  <AttendanceDonutChart
                    rows={[
                      { key: "face", label: "Yuz tasdiqlangan", value: data.face_verified ?? 0 },
                      {
                        key: "gps",
                        label: "Joylashuv tasdiqlangan",
                        value: data.gps_verified ?? 0,
                      },
                      { key: "manual", label: "Qo‘lda tekshirish", value: data.manual_review ?? 0 },
                    ]}
                    title="Tasdiqlash usullari"
                    totalLabel="Jami tekshiruv"
                    emptyDescription="Tanlangan davrda tasdiqlash ma’lumoti yo‘q."
                  />
                  <p className="text-caption text-ink-600">
                    Davomat kunlari:{" "}
                    <span className="tabular-nums text-ink">
                      {(data.attendance_trend ?? []).reduce((sum, point) => sum + point.count, 0)}
                    </span>
                  </p>
                </AnalyticsChartCard>

                <AnalyticsChartCard
                  title="Xodimlar bo‘limlar bo‘yicha"
                  description="Har bir bo‘limdagi xodimlar ulushi."
                >
                  <AttendanceDonutChart
                    rows={data.rows.map((row) => ({
                      key: row.id,
                      label: row.name,
                      value: row.employee_count,
                    }))}
                    title="Bo‘limlar bo‘yicha xodimlar"
                    totalLabel="Jami xodimlar"
                  />
                </AnalyticsChartCard>
              </div>

              <AnalyticsChartCard
                title="Bo‘limlar ro‘yxati"
                description="Barcha ko‘rsatkichlar; mobil ko‘rinishda asosiylari qoladi."
              >
                <DataTable
                  bare
                  columns={columns}
                  rows={data.rows}
                  caption="Bo‘limlar bo‘yicha ko‘rsatkichlar"
                  empty={
                    <EmptyState
                      bare
                      title="Bo‘lim ma‘lumoti yo‘q"
                      description="Tanlangan filial va davr bo‘yicha bo‘lim topilmadi."
                    />
                  }
                />
              </AnalyticsChartCard>
            </>
          )}
        </>
      )}
    </Page>
  );
}
