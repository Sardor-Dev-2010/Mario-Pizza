/**Reports module: server-computed aggregations with filters and charts.*/

import { BarChart3, Download } from "lucide-react";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { DataTable, PageHeader, type Column } from "@/components/data-display";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/feedback";
import {
  reportsApi,
  type AttendanceReportRow,
  type EmployeeMetricRow,
} from "@/services/api/reports";
import { useBranchStore } from "@/stores/branch";
import { formatMinutes, todayIso, monthBounds } from "@/utils/format";
import { toast } from "@/stores/ui";

type Tab = "attendance" | "lateness" | "worked" | "coverage" | "productivity";
const tabs: { id: Tab; label: string }[] = [
  { id: "attendance", label: "Davomat" },
  { id: "lateness", label: "Kechikish" },
  { id: "worked", label: "Ish vaqti" },
  { id: "coverage", label: "Smena qoplami" },
  { id: "productivity", label: "Unumdorlik" },
];

import { humanizedCopy } from "@/utils/copy";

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
    name: row.date.slice(5),
    value: row.present,
  }));

  const attendanceColumns: Column<AttendanceReportRow>[] = [
    { key: "date", header: "Sana", cell: (row) => row.date },
    { key: "present", header: "Ishda", cell: (row) => row.present, numeric: true },
    { key: "late", header: "Kechikdi", cell: (row) => row.late, numeric: true },
    { key: "absent", header: "Kelmadi", cell: (row) => row.absent, numeric: true },
    { key: "pending", header: "Kutilmoqda", cell: (row) => row.pending, numeric: true },
    {
      key: "hours",
      header: "Ish vaqti",
      cell: (row) => formatMinutes(row.worked_minutes),
      numeric: true,
    },
  ];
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

  return (
    <section className="space-y-5">
      <div className="flex justify-end">
        <Button
          variant="secondary"
          onClick={() => {
            const rows =
              (activeQuery.data as { rows?: Record<string, unknown>[] } | undefined)?.rows ?? [];
            if (!rows.length) {
              toast.error(humanizedCopy.exportNoData);
              return;
            }
            const keys = Object.keys(rows[0]);
            const csv = [
              keys.join(","),
              ...rows.map((r) => keys.map((k) => JSON.stringify(r[k] ?? "")).join(",")),
            ].join("\n");
            const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
            const a = document.createElement("a");
            a.href = url;
            a.download = `${tab}-${from}-${to}.csv`;
            a.click();
            URL.revokeObjectURL(url);
            toast.success("CSV yuklab olindi.");
          }}
        >
          <Download size={18} /> CSV eksport
        </Button>
      </div>
      <PageHeader
        title="Hisobotlar"
        description="Davomat, kechikish, ish vaqti va smena qoplami bo‘yicha hisobotlar."
      />

      <div className="flex flex-wrap items-end gap-3">
        <div>
          <Label htmlFor="from">Boshlanish</Label>
          <Input id="from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="to">Tugash</Label>
          <Input id="to" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
      </div>

      <div
        className="flex gap-1 overflow-x-auto rounded-card border border-fog bg-card p-1"
        role="tablist"
        aria-label="Hisobot turlari"
      >
        {tabs.map((item) => (
          <button
            key={item.id}
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={`min-h-11 shrink-0 rounded-input px-4 text-label font-semibold ${tab === item.id ? "bg-indigo text-white" : "text-ink-600 hover:bg-mist"}`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {activeQuery.isLoading && <LoadingState />}
      {activeQuery.isError && (
        <ErrorState error={activeQuery.error} onRetry={() => void activeQuery.refetch()} />
      )}

      {tab === "attendance" && attendance.data && (
        <>
          {chartData.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Kunlik davomat</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-64" role="img" aria-label="Kunlik davomat diagrammasi">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData}>
                      <CartesianGrid stroke="var(--fog)" vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Bar
                        dataKey="value"
                        fill="var(--indigo)"
                        radius={[6, 6, 0, 0]}
                        name="Ishda"
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          )}
          <Card>
            <CardHeader>
              <CardTitle>Batafsil</CardTitle>
            </CardHeader>
            <CardContent>
              <DataTable
                bare
                columns={attendanceColumns}
                rows={attendance.data.rows}
                empty={
                  <EmptyState
                    bare
                    title="Ma’lumot yo‘q"
                    description="Tanlangan davrda yozuv yo‘q."
                    icon={<BarChart3 size={32} strokeWidth={1.75} />}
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
          </CardHeader>
          <CardContent>
            <DataTable
              bare
              columns={[
                {
                  key: "date",
                  header: "Sana",
                  cell: (row: { date: string; scheduled: number; checked_in: number }) => row.date,
                },
                {
                  key: "scheduled",
                  header: "Rejalashtirilgan",
                  cell: (row: { scheduled: number }) => row.scheduled,
                  numeric: true,
                },
                {
                  key: "checked",
                  header: "Kelgan",
                  cell: (row: { checked_in: number }) => row.checked_in,
                  numeric: true,
                },
              ]}
              rows={coverage.data.rows.map((row) => ({ id: row.date, ...row }))}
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
              columns={[
                {
                  key: "metric",
                  header: "Ko‘rsatkich",
                  cell: (row: { metric_name: string }) => row.metric_name,
                },
                {
                  key: "employee",
                  header: "Xodim",
                  cell: (row: { employee_name: string }) => row.employee_name,
                },
                {
                  key: "value",
                  header: "Qiymat",
                  cell: (row: { value: string }) => <span className="font-mono">{row.value}</span>,
                  numeric: true,
                },
              ]}
              rows={productivity.data.rows.map((row, index) => ({
                id: `${row.metric_code}-${index}`,
                ...row,
              }))}
              empty={
                <EmptyState title="Ma’lumot yo‘q" description="Tanlangan davrda natija yo‘q." />
              }
            />
          </CardContent>
        </Card>
      )}
    </section>
  );
}
