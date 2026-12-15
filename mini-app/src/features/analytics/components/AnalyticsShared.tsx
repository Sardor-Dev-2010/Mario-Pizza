/**Shared analytics UI: URL-synced filters, KPI cards and Recharts wrappers.*/

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { PieChart as PieChartIcon } from "lucide-react";

import { StatCard } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import { branchesApi } from "@/services/api/branches";
import { useQuery } from "@tanstack/react-query";

import { asRows } from "@/hooks";
import { statusLabel } from "@/utils/labels";

import type { AnalyticsParams } from "../types";

export function AnalyticsFilters({
  params,
  onChange,
}: {
  params: AnalyticsParams;
  onChange: (patch: Partial<AnalyticsParams>) => void;
}) {
  const branches = useQuery({
    queryKey: ["branches", "list"],
    queryFn: () => branchesApi.list({ is_active: true }),
  });
  return (
    <div className="flex flex-wrap items-end gap-3">
      <div>
        <Label htmlFor="an-from">Boshlanish</Label>
        <Input
          id="an-from"
          type="date"
          value={params.date_from ?? ""}
          onChange={(e) => onChange({ date_from: e.target.value })}
        />
      </div>
      <div>
        <Label htmlFor="an-to">Tugash</Label>
        <Input
          id="an-to"
          type="date"
          value={params.date_to ?? ""}
          onChange={(e) => onChange({ date_to: e.target.value })}
        />
      </div>
      <div>
        <Label htmlFor="an-branch">Filial</Label>
        <Select
          id="an-branch"
          value={params.branch_id ?? ""}
          onChange={(e) => onChange({ branch_id: e.target.value || undefined })}
          className="w-48"
        >
          <option value="">Barchasi</option>
          {asRows(branches.data).map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </Select>
      </div>
    </div>
  );
}

export function RateCard({ label, value }: { label: string; value: number | null }) {
  const display = value === null ? "Ma’lumot yo‘q" : `${value}%`;
  return (
    <StatCard
      label={label}
      value={display}
      tone={value !== null && value < 80 ? "late" : "present"}
    />
  );
}

export function StatusChart({
  rows,
  title,
}: {
  rows: { status: string; count: number }[];
  title: string;
}) {
  if (!rows.length) return <p className="text-base text-ink-600">{title} uchun ma’lumot yo‘q.</p>;
  const localized = rows.map((row) => ({ ...row, status: statusLabel(row.status) }));
  return (
    <div role="img" aria-label={title} className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={localized} margin={{ top: 8, right: 8, left: 0, bottom: 8 }}>
          <CartesianGrid stroke="var(--fog)" vertical={false} />
          <XAxis dataKey="status" tick={{ fill: "var(--ink-600)", fontSize: 12 }} />
          <YAxis allowDecimals={false} tick={{ fill: "var(--ink-600)", fontSize: 12 }} />
          <Tooltip
            contentStyle={{
              background: "var(--card)",
              border: "1px solid var(--border)",
              borderRadius: 12,
            }}
          />
          <Legend wrapperStyle={{ fontSize: 12 }} formatter={legendText} />
          <Bar dataKey="count" name="Soni" fill="var(--indigo)" radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ChartTooltip() {
  return (
    <Tooltip
      contentStyle={{
        background: "var(--card)",
        border: "1px solid var(--border)",
        borderRadius: 12,
      }}
      labelStyle={{ color: "var(--ink)" }}
    />
  );
}

/**Recharts colors legend text with the series color; use readable ink instead.*/
function legendText(value: string) {
  return <span className="text-ink-600">{value}</span>;
}

export function ChartLegend() {
  return <Legend wrapperStyle={{ fontSize: 12 }} formatter={legendText} />;
}

export function AnalyticsKpiCard({ label, value }: { label: string; value: string | number }) {
  return <StatCard label={label} value={value} />;
}

export function AnalyticsDateFilter({
  value,
  onChange,
  id = "analytics-date",
}: {
  value: string;
  onChange: (value: string) => void;
  id?: string;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-label text-ink-600">
        Sana
      </label>
      <input
        id={id}
        type="date"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="min-h-11 rounded-input border border-fog bg-white px-3 text-base text-ink"
      />
    </div>
  );
}

export function TrendChart({
  rows,
  title,
}: {
  rows: { day: string; value: number }[];
  title: string;
}) {
  if (!rows.length) return <p className="text-base text-ink-600">{title} uchun ma’lumot yo‘q.</p>;
  return (
    <div role="img" aria-label={title} className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 8 }}>
          <CartesianGrid stroke="var(--fog)" vertical={false} />
          <XAxis dataKey="day" tick={{ fill: "var(--ink-600)", fontSize: 12 }} />
          <YAxis allowDecimals={false} tick={{ fill: "var(--ink-600)", fontSize: 12 }} />
          <ChartTooltip />
          <ChartLegend />
          <Bar dataKey="value" name="Soni" fill="var(--indigo)" radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export interface AttendanceDonutSlice {
  key: string;
  label: string;
  value: number;
  color?: string;
}

const attendanceChartColors = [
  "var(--indigo)",
  "var(--cornflower)",
  "var(--periwinkle)",
  "var(--brand-300)",
  "var(--ink-400)",
  "var(--fog)",
];

export function AttendanceDonutChart({
  rows,
  title = "Xodimlar statistikasi",
  totalLabel = "Jami yozuvlar",
  compact = false,
  emptyDescription = "Tanlangan davrda yozuv topilmadi. Boshqa davr tanlang.",
}: {
  rows: AttendanceDonutSlice[];
  title?: string;
  totalLabel?: string;
  /**Shorter chart for dashboards where vertical space is tight. */
  compact?: boolean;
  /**Context-specific empty copy; the default assumes a period filter exists. */
  emptyDescription?: string;
}) {
  const positiveRows = rows.filter((row) => row.value > 0);
  const total = positiveRows.reduce((sum, row) => sum + row.value, 0);
  if (!total) {
    // Match the rendered chart's height so the sibling card in a two-column
    // grid does not tower over a single line of text.
    return (
      <div
        className={`flex ${compact ? "h-56" : "h-72"} w-full flex-col items-center justify-center px-4 text-center`}
        role="img"
        aria-label={`${title}: ma’lumot yo‘q`}
      >
        <PieChartIcon size={32} strokeWidth={1.75} className="text-ink-400" aria-hidden="true" />
        <p className="mt-3 text-sub text-ink">{title}</p>
        <p className="mt-1 max-w-[40ch] text-base text-ink-600">{emptyDescription}</p>
      </div>
    );
  }
  return (
    <div className="w-full">
      <div
        className={`relative ${compact ? "h-56" : "h-72"} w-full`}
        role="img"
        aria-label={`${title} (${totalLabel}: ${total})`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <PieChart margin={{ top: 8, right: 8, bottom: 8, left: 8 }}>
            <Pie
              data={positiveRows}
              dataKey="value"
              nameKey="label"
              innerRadius="54%"
              outerRadius="78%"
              paddingAngle={1}
              stroke="var(--card)"
              strokeWidth={2}
            >
              {positiveRows.map((row, index) => (
                <Cell
                  key={row.key}
                  fill={row.color ?? attendanceChartColors[index % attendanceChartColors.length]}
                />
              ))}
            </Pie>
            <ChartTooltip />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <p className={`${compact ? "text-sub" : "text-stat"} tabular-nums text-ink`}>{total}</p>
          <p className="text-caption text-ink-600">{totalLabel}</p>
        </div>
      </div>
      {/* Values are always visible so the reader never has to hover to decode the chart. */}
      <ul className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5">
        {positiveRows.map((row, index) => (
          <li key={row.key} className="flex items-center gap-1.5 text-caption text-ink-600">
            <span
              aria-hidden="true"
              className="size-2.5 shrink-0 rounded-full"
              style={{
                backgroundColor:
                  row.color ?? attendanceChartColors[index % attendanceChartColors.length],
              }}
            />
            <span>{row.label}</span>
            <span className="font-semibold tabular-nums text-ink">{row.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function BranchPerformanceChart({ rows }: { rows: BranchPerformanceInput[] }) {
  if (!rows.length) return <p className="text-base text-ink-600">Filiallar ma’lumoti yo‘q.</p>;
  const data = rows.map((row) => ({
    name: row.branch_name,
    employees: row.employees,
    attendance_rate: row.attendance_rate ?? 0,
    late: row.late ?? 0,
    tasks: row.tasks,
    worked_hours: Number(row.worked_hours ?? 0),
  }));
  return (
    <div role="img" aria-label="Filiallar bo‘yicha samaradorlik" className="h-80 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 8 }}>
          <CartesianGrid stroke="var(--fog)" vertical={false} />
          <XAxis dataKey="name" tick={{ fill: "var(--ink-600)", fontSize: 12 }} />
          <YAxis allowDecimals={false} tick={{ fill: "var(--ink-600)", fontSize: 12 }} />
          <ChartTooltip />
          <ChartLegend />
          <Bar dataKey="employees" name="Xodimlar" fill="var(--indigo)" radius={[6, 6, 0, 0]} />
          <Bar
            dataKey="attendance_rate"
            name="Davomat %"
            fill="var(--cornflower)"
            radius={[6, 6, 0, 0]}
          />
          <Bar dataKey="late" name="Kechikishlar" fill="var(--brand-300)" radius={[6, 6, 0, 0]} />
          <Bar dataKey="tasks" name="Vazifalar" fill="var(--periwinkle)" radius={[6, 6, 0, 0]} />
          <Bar
            dataKey="worked_hours"
            name="Ishlangan soat"
            fill="var(--brand-300)"
            radius={[6, 6, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export interface BranchPerformanceInput {
  branch_id: string;
  branch_name: string;
  employees: number;
  attendance_records: number;
  tasks: number;
  attendance_rate?: number | null;
  late?: number | null;
  worked_minutes?: string | number | null;
  worked_hours?: string | number | null;
}

export const TaskStatusChart = StatusChart;

export function AttendanceTrendChart({
  rows,
  title = "Davomat tendensiyasi",
}: {
  rows: { date: string; present: number; late: number; absent: number; pending?: number }[];
  title?: string;
}) {
  if (!rows.length) return <p className="text-base text-ink-600">{title} uchun ma’lumot yo‘q.</p>;
  const data = rows.map((row) => ({
    name: row.date.slice(5),
    on_time: Math.max(row.present - row.late, 0),
    late: row.late,
    absent: row.absent,
    pending: row.pending ?? 0,
  }));
  return (
    <div role="img" aria-label={title} className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 8 }}>
          <CartesianGrid stroke="var(--fog)" vertical={false} />
          <XAxis dataKey="name" tick={{ fill: "var(--ink-600)", fontSize: 12 }} />
          <YAxis allowDecimals={false} tick={{ fill: "var(--ink-600)", fontSize: 12 }} />
          <ChartTooltip />
          <ChartLegend />
          <Line
            type="monotone"
            dataKey="on_time"
            name="Vaqtida keldi"
            stroke="var(--indigo)"
            strokeWidth={2}
            dot={false}
          />
          <Line
            type="monotone"
            dataKey="late"
            name="Kechikdi"
            stroke="var(--late)"
            strokeWidth={2}
            dot={false}
          />
          <Line
            type="monotone"
            dataKey="absent"
            name="Kelmadi"
            stroke="var(--ink-400)"
            strokeWidth={2}
            dot={false}
          />
          <Line
            type="monotone"
            dataKey="pending"
            name="Kutilmoqda"
            stroke="var(--cornflower)"
            strokeWidth={2}
            dot={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function WorkforceChart({ rows }: { rows: { employment_status: string; count: number }[] }) {
  if (!rows.length) return <p className="text-base text-ink-600">Xodimlar ma’lumoti yo‘q.</p>;
  const localized = rows.map((row) => ({
    ...row,
    employment_status: statusLabel(row.employment_status),
  }));
  return (
    <div role="img" aria-label="Xodimlar holati" className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={localized} margin={{ top: 8, right: 8, left: 0, bottom: 8 }}>
          <CartesianGrid stroke="var(--fog)" vertical={false} />
          <XAxis dataKey="employment_status" tick={{ fill: "var(--ink-600)", fontSize: 12 }} />
          <YAxis allowDecimals={false} tick={{ fill: "var(--ink-600)", fontSize: 12 }} />
          <ChartTooltip />
          <Bar dataKey="count" name="Xodimlar" fill="var(--indigo)" radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
