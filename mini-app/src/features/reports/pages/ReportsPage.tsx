/**Reports module: server-computed aggregations with filters and charts.*/

import { BarChart3, CalendarRange, Download } from "lucide-react";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { DataTable, PageHeader, type Column } from "@/components/data-display";
import { Page } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/ui/feedback";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Tabs } from "@/components/ui/tabs";
import {
  reportsApi,
  type AttendanceReportRow,
  type CoverageRow,
  type EmployeeMetricRow,
  type ProductivityReportRow,
} from "@/services/api/reports";
import { useBranchStore } from "@/stores/branch";
import { formatDate, formatDayMonth, formatMinutes, monthBounds, todayIso } from "@/utils/format";
import { toast } from "@/stores/ui";
import { humanizedCopy } from "@/utils/copy";
import { buildXlsx, type CellValue } from "@/utils/xlsx";
import { saveFile } from "@/utils/download";
import { TelegramSendButton } from "../TelegramSendButton";

type Tab = "attendance" | "lateness" | "worked" | "coverage" | "productivity";
const tabs: { id: Tab; label: string }[] = [
  { id: "attendance", label: "Davomat" },
  { id: "lateness", label: "Kechikish" },
  { id: "worked", label: "Ish vaqti" },
  { id: "coverage", label: "Smena qoplami" },
  { id: "productivity", label: "Unumdorlik" },
];

/**Rows from any report response, checked at runtime instead of cast blindly.*/
/**Column keys are API fields; the workbook shows the same Uzbek names as the tables.*/
const COLUMN_TITLES: Record<string, string> = {
  date: "Sana",
  open: "Ochiq",
  present: "Yopilgan",
  late: "Kechikdi",
  absent: "Rad etilgan",
  pending: "Kutilmoqda",
  worked_minutes: "Ish vaqti (daq)",
  scheduled: "Rejalashtirilgan",
  checked_in: "Kelgan",
  employee_id: "Xodim ID",
  employee_name: "Xodim",
  late_minutes: "Kechikish (daq)",
  sessions: "Sessiyalar",
  metric_code: "Ko‘rsatkich kodi",
  metric_name: "Ko‘rsatkich",
  value: "Qiymat",
  period_start: "Davr boshlanishi",
  period_end: "Davr tugashi",
};

function columnTitle(key: string): string {
  return COLUMN_TITLES[key] ?? key.replace(/_/g, " ");
}

function cellValue(value: unknown): CellValue {
  if (value === null || value === undefined) return "";
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (typeof value === "string") {
    // Numeric strings (money, minutes) stay text: Excel never guesses their type.
    return value;
  }
  return JSON.stringify(value);
}

function rowsOf(data: unknown): Record<string, unknown>[] {
  if (!data || typeof data !== "object" || !("rows" in data)) return [];
  const rows = (data as { rows?: unknown }).rows;
  if (!Array.isArray(rows)) return [];
  return rows.filter(
    (row): row is Record<string, unknown> => typeof row === "object" && row !== null,
  );
}

const attendanceColumns: Column<AttendanceReportRow>[] = [
  {
    key: "date",
    header: "Sana",
    cell: (row) => (
      <span className="font-mono text-label tabular-nums">{formatDate(row.date)}</span>
    ),
  },
  { key: "open", header: "Ochiq", cell: (row) => row.open ?? 0, numeric: true },
  { key: "present", header: "Yopilgan", cell: (row) => row.present, numeric: true },
  { key: "late", header: "Kechikdi", cell: (row) => row.late, numeric: true },
  { key: "absent", header: "Rad etilgan", cell: (row) => row.absent, numeric: true },
  { key: "pending", header: "Kutilmoqda", cell: (row) => row.pending, numeric: true },
  {
    key: "hours",
    header: "Ish vaqti",
    cell: (row) => formatMinutes(row.worked_minutes),
    numeric: true,
  },
];

type CoverageTableRow = CoverageRow & { id: string };
const coverageColumns: Column<CoverageTableRow>[] = [
  {
    key: "date",
    header: "Sana",
    cell: (row) => (
      <span className="font-mono text-label tabular-nums">{formatDate(row.date)}</span>
    ),
  },
  { key: "scheduled", header: "Rejalashtirilgan", cell: (row) => row.scheduled, numeric: true },
  { key: "checked", header: "Kelgan", cell: (row) => row.checked_in, numeric: true },
];

type ProductivityTableRow = ProductivityReportRow & { id: string };
const productivityColumns: Column<ProductivityTableRow>[] = [
  { key: "metric", header: "Ko‘rsatkich", cell: (row) => row.metric_name },
  { key: "employee", header: "Xodim", cell: (row) => row.employee_name },
  {
    key: "value",
    header: "Qiymat",
    cell: (row) => <span className="font-mono tabular-nums">{row.value}</span>,
    numeric: true,
  },
];

export function ReportsPage() {
  const activeBranch = useBranchStore((s) => s.activeBranchId);
  const bounds = monthBounds();
  const [from, setFrom] = useState(bounds.from);
  const [to, setTo] = useState(todayIso());
  const [tab, setTab] = useState<Tab>("attendance");
  const params = { date_from: from, date_to: to, branch_id: activeBranch ?? undefined };

  const attendance = useQuery({
    queryKey: ["reports", "attendance", params],
    queryFn: () => reportsApi.attendance(params),
    enabled: tab === "attendance",
  });
  const lateness = useQuery({
    queryKey: ["reports", "lateness", params],
    queryFn: () => reportsApi.lateness(params),
    enabled: tab === "lateness",
  });
  const worked = useQuery({
    queryKey: ["reports", "workedTime", params],
    queryFn: () => reportsApi.workedTime(params),
    enabled: tab === "worked",
  });
  const coverage = useQuery({
    queryKey: ["reports", "coverage", params],
    queryFn: () => reportsApi.shiftCoverage(params),
    enabled: tab === "coverage",
  });
  const productivity = useQuery({
    queryKey: ["reports", "productivity", params],
    queryFn: () => reportsApi.productivity(params),
    enabled: tab === "productivity",
  });

  const activeQuery = { attendance, lateness, worked, coverage, productivity }[tab];
  const chartData = (attendance.data?.rows ?? []).map((row) => ({
    name: formatDayMonth(row.date),
    value: row.present,
    open: row.open ?? 0,
  }));
  const closedTotal = chartData.reduce((sum, row) => sum + row.value, 0);
  const openTotal = chartData.reduce((sum, row) => sum + row.open, 0);

  const employeeColumns: Column<EmployeeMetricRow>[] = [
    { key: "name", header: "Xodim", cell: (row) => row.employee_name },
    {
      key: "value",
      header: tab === "lateness" ? "Kechikish" : "Ish vaqti",
      cell: (row) =>
        formatMinutes((tab === "lateness" ? row.late_minutes : row.worked_minutes) ?? 0),
      numeric: true,
    },
    { key: "sessions", header: "Sessiyalar", cell: (row) => row.sessions, numeric: true },
  ];

  const changeTab = (next: string) => {
    const match = tabs.find((item) => item.id === next);
    if (match) setTab(match.id);
  };

  /**Same workbook for the download and the Telegram delivery. */
  function buildWorkbook() {
    const rows = rowsOf(activeQuery.data);
    if (!rows.length) return null;
    const keys = Object.keys(rows[0]);
    return {
      blob: buildXlsx({
        name: tabs.find((item) => item.id === tab)?.label ?? "Hisobot",
        headers: keys.map(columnTitle),
        rows: rows.map((row) => keys.map((key) => cellValue(row[key]))),
      }),
      filename: `hisobot-${tab}-${from}-${to}.xlsx`,
    };
  }

  const exportExcel = async () => {
    const file = buildWorkbook();
    if (!file) {
      toast.error(humanizedCopy.exportNoData);
      return;
    }
    const result = await saveFile(file.blob, file.filename);
    if (result === "shared") toast.success("Excel hisobot ulashildi.");
    else if (result === "downloaded") toast.success("Excel hisobot yuklab olinmoqda.");
  };

  return (
    <Page>
      <PageHeader
        title="Hisobotlar"
        description="Davomat, kechikish, ish vaqti va smena qoplami bo‘yicha hisobotlar."
        actions={
          <>
            <TelegramSendButton build={buildWorkbook} />
            <Button variant="secondary" onClick={() => void exportExcel()}>
              <Download size={18} aria-hidden="true" /> Excel eksport
            </Button>
          </>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CalendarRange size={18} strokeWidth={1.75} aria-hidden="true" /> Davr
          </CardTitle>
          <span className="font-mono text-caption tabular-nums text-ink-600">
            {formatDate(from)} – {formatDate(to)}
          </span>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          <Field label="Boshlanish" htmlFor="from">
            <Input id="from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </Field>
          <Field label="Tugash" htmlFor="to">
            <Input id="to" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </Field>
        </CardContent>
      </Card>

      <Tabs
        idPrefix="reports"
        items={tabs.map((item) => ({ value: item.id, label: item.label }))}
        value={tab}
        onChange={changeTab}
        ariaLabel="Hisobot turlari"
      />

      <div role="tabpanel" id={`reports-panel-${tab}`} aria-labelledby={`reports-tab-${tab}`}>
        {activeQuery.isLoading && <TableSkeleton rows={5} columns={5} />}
        {activeQuery.isError && (
          <ErrorState error={activeQuery.error} onRetry={() => void activeQuery.refetch()} />
        )}

        {tab === "attendance" && attendance.data && (
          <>
            {chartData.length > 0 && (
              <Card>
                <CardHeader className="flex-wrap">
                  <CardTitle>Kunlik davomat</CardTitle>
                  <div className="flex flex-wrap gap-3 text-caption text-ink-600">
                    <span className="tabular-nums">Yopilgan: {closedTotal}</span>
                    <span className="tabular-nums">Ochiq: {openTotal}</span>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="h-64" role="img" aria-label="Kunlik davomat diagrammasi">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartData}>
                        <CartesianGrid stroke="var(--fog)" vertical={false} />
                        <XAxis
                          dataKey="name"
                          tick={{ fontSize: 12, fill: "var(--ink-600)" }}
                          tickLine={false}
                        />
                        <YAxis
                          allowDecimals={false}
                          tick={{ fontSize: 12, fill: "var(--ink-600)" }}
                          tickLine={false}
                          axisLine={false}
                        />
                        <Tooltip
                          cursor={{ fill: "var(--mist)" }}
                          contentStyle={{
                            borderRadius: 12,
                            border: "1px solid var(--fog)",
                            boxShadow: "var(--shadow-1)",
                            fontSize: 13,
                          }}
                        />
                        <Bar
                          dataKey="open"
                          fill="var(--periwinkle)"
                          name="Ochiq smenalar"
                          radius={[6, 6, 0, 0]}
                        />
                        <Bar
                          dataKey="value"
                          fill="var(--indigo)"
                          radius={[6, 6, 0, 0]}
                          name="Yopilgan smenalar"
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-4 text-caption text-ink-600">
                    <span className="inline-flex items-center gap-1.5">
                      <span aria-hidden="true" className="h-2.5 w-2.5 rounded-sm bg-indigo" />
                      Yopilgan smenalar
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span aria-hidden="true" className="h-2.5 w-2.5 rounded-sm bg-periwinkle" />
                      Ochiq smenalar
                    </span>
                  </div>
                </CardContent>
              </Card>
            )}
            <Card>
              <CardHeader>
                <CardTitle>Batafsil</CardTitle>
                <span className="text-caption tabular-nums text-ink-600">
                  {attendance.data.rows.length} qator
                </span>
              </CardHeader>
              <CardContent>
                <DataTable
                  bare
                  columns={attendanceColumns}
                  rows={attendance.data.rows}
                  caption="Kunlik davomat jadvali"
                  empty={
                    <EmptyState
                      bare
                      title="Ma’lumot yo‘q"
                      description="Tanlangan davrda yozuv yo‘q."
                      icon={<BarChart3 size={32} strokeWidth={1.75} aria-hidden="true" />}
                    />
                  }
                />
              </CardContent>
            </Card>
          </>
        )}

        {(tab === "lateness" || tab === "worked") &&
          (tab === "lateness" ? lateness : worked).data && (
            <Card>
              <CardHeader>
                <CardTitle>
                  {tab === "lateness" ? "Kechikish bo‘yicha" : "Ish vaqti bo‘yicha"}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <DataTable
                  bare
                  columns={employeeColumns}
                  rows={(tab === "lateness" ? lateness : worked).data!.rows}
                  caption="Xodimlar bo‘yicha ko‘rsatkichlar"
                  empty={
                    <EmptyState
                      bare
                      title="Ma’lumot yo‘q"
                      description="Tanlangan davrda yozuv yo‘q."
                    />
                  }
                />
              </CardContent>
            </Card>
          )}

        {tab === "coverage" && coverage.data && (
          <Card>
            <CardHeader>
              <CardTitle>Smena qoplami</CardTitle>
              <span className="text-caption tabular-nums text-ink-600">
                {coverage.data.rows.length} kun
              </span>
            </CardHeader>
            <CardContent>
              <DataTable
                bare
                columns={coverageColumns}
                rows={coverage.data.rows.map((row) => ({ id: row.date, ...row }))}
                caption="Kunlar bo‘yicha smena qoplami"
                empty={
                  <EmptyState title="Ma’lumot yo‘q" description="Tanlangan davrda smena yo‘q." />
                }
              />
            </CardContent>
          </Card>
        )}

        {tab === "productivity" && productivity.data && (
          <Card>
            <CardHeader>
              <CardTitle>Unumdorlik hisoboti</CardTitle>
            </CardHeader>
            <CardContent>
              <DataTable
                bare
                columns={productivityColumns}
                rows={productivity.data.rows.map((row, index) => ({
                  id: `${row.metric_code}-${index}`,
                  ...row,
                }))}
                caption="Unumdorlik ko‘rsatkichlari"
                empty={
                  <EmptyState title="Ma’lumot yo‘q" description="Tanlangan davrda natija yo‘q." />
                }
              />
            </CardContent>
          </Card>
        )}
      </div>
    </Page>
  );
}
