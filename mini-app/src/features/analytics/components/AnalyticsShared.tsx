/**Shared analytics UI: filter bar, KPI cards, chart frames and Recharts wrappers.

Every chart also renders a screen-reader table of its values, so the numbers are
never available only by hovering a shape.
*/

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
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

import { Percent, PieChart as PieChartIcon, SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { Card, CardContent, CardHeader, CardTitle, StatCard } from "@/components/ui/card";
import { EmptyState, Skeleton } from "@/components/ui/feedback";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { branchesApi } from "@/services/api/branches";

import { asRows } from "@/hooks";
import { currentMonthIso, formatDate, todayIso } from "@/utils/format";
import { statusLabel } from "@/utils/labels";

import type { AnalyticsParams } from "../types";

/* ------------------------------------------------------------------ */
/* Filters                                                             */
/* ------------------------------------------------------------------ */

function isoDate(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function weekStartIso(): string {
  const date = new Date(`${todayIso()}T00:00:00`);
  date.setDate(date.getDate() - 6);
  return isoDate(date);
}

type PeriodPreset = "today" | "week" | "month" | "custom";

function presetRange(preset: Exclude<PeriodPreset, "custom">): AnalyticsParams {
  const today = todayIso();
  if (preset === "today") return { date_from: today, date_to: today };
  if (preset === "week") return { date_from: weekStartIso(), date_to: today };
  // The month starts at the first day of the current month (currentMonthIso is YYYY-MM).
  return { date_from: `${currentMonthIso()}-01`, date_to: today };
}

/**URL-synced period + branch filter bar shared by every analytics page.*/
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

  const today = todayIso();
  const monthStart = `${currentMonthIso()}-01`;
  const preset: PeriodPreset =
    params.date_from === today && params.date_to === today
      ? "today"
      : params.date_to === today && params.date_from === weekStartIso()
        ? "week"
        : params.date_from === monthStart && params.date_to === today
          ? "month"
          : "custom";
  const presetOptions: { value: PeriodPreset; label: string }[] = [
    { value: "today", label: "Bugun" },
    { value: "week", label: "7 kun" },
    { value: "month", label: "Joriy oy" },
  ];

  return (
    <Card className="p-4 md:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-label font-semibold text-ink">
          <SlidersHorizontal size={16} className="text-ink-600" aria-hidden="true" />
          Filtrlar
        </h2>
        <p className="text-caption tabular-nums text-ink-600">
          {formatDate(params.date_from)} – {formatDate(params.date_to)}
        </p>
      </div>
      <div className="mt-3 grid items-end gap-3 lg:grid-cols-[auto_1fr]">
        <div className="min-w-0">
          <span className="mb-1 block text-label text-ink-600">Davr</span>
          <SegmentedControl
            ariaLabel="Tez davr tanlash"
            options={presetOptions}
            value={preset}
            onChange={(value) => {
              if (value === "custom") return;
              onChange(presetRange(value));
            }}
          />
        </div>
        <div className="grid min-w-0 gap-3 sm:grid-cols-3">
          <Field label="Boshlanish" htmlFor="an-from">
            <Input
              type="date"
              value={params.date_from ?? ""}
              max={params.date_to ?? undefined}
              onChange={(event) => onChange({ date_from: event.target.value })}
            />
          </Field>
          <Field label="Tugash" htmlFor="an-to">
            <Input
              type="date"
              value={params.date_to ?? ""}
              min={params.date_from ?? undefined}
              onChange={(event) => onChange({ date_to: event.target.value })}
            />
          </Field>
          <Field label="Filial" htmlFor="an-branch">
            <Select
              value={params.branch_id ?? ""}
              onChange={(event) => onChange({ branch_id: event.target.value || undefined })}
            >
              <option value="">Barchasi</option>
              {asRows(branches.data).map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* KPI cards                                                           */
/* ------------------------------------------------------------------ */

export function RateCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: number | null;
  hint?: string;
}) {
  const percent = value === null ? null : Math.max(0, Math.min(100, value));
  const toneClass = value === null ? "text-ink" : value < 80 ? "text-late" : "text-present";
  return (
    <Card className="min-w-0">
      <div className="flex items-center gap-2 text-caption text-ink-600">
        <Percent size={14} aria-hidden="true" />
        <span>{label}</span>
      </div>
      {value === null ? (
        <p className="mt-2 text-sub text-ink-600">Ma’lumot yo‘q</p>
      ) : (
        <p className={`mt-2 text-stat tabular-nums ${toneClass}`}>{value}%</p>
      )}
      {percent !== null && (
        <div
          className="mt-2 h-1.5 overflow-hidden rounded-pill bg-fog"
          role="img"
          aria-label={`${label}: ${value} foiz`}
        >
          <div className="h-full rounded-pill bg-indigo" style={{ width: `${percent}%` }} />
        </div>
      )}
      <p className="mt-2 text-caption text-ink-600">
        {value === null ? "Tanlangan davrda ma’lumot yo‘q." : (hint ?? "Foiz ko‘rsatkichi")}
      </p>
    </Card>
  );
}

export function AnalyticsKpiCard({
  label,
  value,
  hint,
  icon,
  tone = "neutral",
  neutral,
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon?: React.ReactNode;
  tone?: "neutral" | "present" | "late" | "absent" | "brand";
  neutral?: boolean;
}) {
  return (
    <StatCard label={label} value={value} hint={hint} icon={icon} tone={tone} neutral={neutral} />
  );
}

/* ------------------------------------------------------------------ */
/* Layout helpers                                                      */
/* ------------------------------------------------------------------ */

/**White card with a titled chart inside; keeps every analytics panel identical.*/
export function AnalyticsChartCard({
  title,
  description,
  action,
  children,
  className,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Card className={className}>
      <CardHeader className="items-start">
        <div className="min-w-0">
          <CardTitle>{title}</CardTitle>
          {description && <p className="mt-1 text-caption text-ink-600">{description}</p>}
        </div>
        {action}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

/**Screen-reader table carrying the same values as the chart above it.*/
export function ChartDataTable({
  caption,
  columns,
  rows,
}: {
  caption: string;
  columns: string[];
  rows: (string | number)[][];
}) {
  return (
    <div className="sr-only">
      <table>
        <caption>{caption}</caption>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column} scope="col">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIndex) => (
            <tr key={rowIndex}>
              {row.map((cell, cellIndex) => (
                <td key={cellIndex}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function AnalyticsEmpty({
  title = "Ma’lumot yo‘q",
  description = "Tanlangan davrda ko‘rsatkich topilmadi. Filtrni o‘zgartirib ko‘ring.",
}: {
  title?: string;
  description?: string;
}) {
  return <EmptyState bare title={title} description={description} />;
}

/**KPI and chart placeholders that keep the page shape stable while loading.*/
export function AnalyticsLoading({ cards = 4, charts = 1 }: { cards?: number; charts?: number }) {
  return (
    <div className="space-y-4" role="status" aria-label="Analitika yuklanmoqda">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: cards }).map((_, index) => (
          <div key={index} className="min-w-0 rounded-card border border-fog bg-card p-5 shadow-1">
            <Skeleton className="h-3 w-1/2" />
            <Skeleton className="mt-3 h-8 w-2/3" />
            <Skeleton className="mt-3 h-2 w-full" />
          </div>
        ))}
      </div>
      {Array.from({ length: charts }).map((_, index) => (
        <div key={index} className="rounded-card border border-fog bg-card p-5 shadow-1">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="mt-4 h-64 w-full" />
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Recharts wrappers                                                   */
/* ------------------------------------------------------------------ */

export function ChartTooltip() {
  return (
    <Tooltip
      cursor={{ fill: "var(--mist)" }}
      contentStyle={{
        background: "var(--card)",
        border: "1px solid var(--border)",
        borderRadius: 12,
        boxShadow: "var(--shadow-1)",
        fontSize: 12,
        color: "var(--ink)",
      }}
      labelStyle={{ color: "var(--ink)", fontWeight: 600 }}
      itemStyle={{ color: "var(--ink-600)" }}
    />
  );
}

/**Recharts colors legend text with the series color; use readable ink instead.*/
function legendText(value: string) {
  return <span className="text-ink-600">{value}</span>;
}

export function ChartLegend() {
  return (
    <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} formatter={legendText} />
  );
}

const axisTick = { fill: "var(--ink-600)", fontSize: 12 };

/**`2026-12-05` → `05.12` for compact axis labels.*/
function shortDay(value: string): string {
  const match = /^\d{4}-(\d{2})-(\d{2})$/.exec(value);
  return match ? `${match[2]}.${match[1]}` : value;
}

export function StatusChart({
  rows,
  title,
}: {
  rows: { status: string; count: number }[];
  title: string;
}) {
  const localized = rows
    .map((row) => ({ ...row, label: statusLabel(row.status) }))
    .filter((row) => row.count > 0);
  if (!localized.length) {
    return (
      <AnalyticsEmpty
        title="Ma’lumot yo‘q"
        description={`${title} uchun tanlangan davrda yozuv topilmadi.`}
      />
    );
  }
  return (
    <div>
      <div
        role="img"
        aria-label={title}
        className="w-full"
        style={{ height: Math.max(localized.length * 44 + 56, 200) }}
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={localized}
            layout="vertical"
            margin={{ top: 4, right: 32, left: 0, bottom: 4 }}
            barCategoryGap={10}
          >
            <CartesianGrid stroke="var(--fog)" horizontal={false} />
            <XAxis type="number" allowDecimals={false} tick={axisTick} />
            <YAxis type="category" dataKey="label" width={128} tick={axisTick} />
            <ChartTooltip />
            <Bar
              dataKey="count"
              name="Soni"
              fill="var(--indigo)"
              radius={[0, 6, 6, 0]}
              maxBarSize={22}
            >
              <LabelList dataKey="count" position="right" fill="var(--ink-600)" fontSize={12} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <ChartDataTable
        caption={title}
        columns={["Holat", "Soni"]}
        rows={localized.map((row) => [row.label, row.count])}
      />
    </div>
  );
}

export const TaskStatusChart = StatusChart;

export function TrendChart({
  rows,
  title,
}: {
  rows: { day: string; value: number }[];
  title: string;
}) {
  if (!rows.length) {
    return <AnalyticsEmpty title="Ma’lumot yo‘q" description={`${title} uchun yozuv topilmadi.`} />;
  }
  const data = rows.map((row) => ({ ...row, label: shortDay(row.day) }));
  return (
    <div>
      <div role="img" aria-label={title} className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 8 }}>
            <CartesianGrid stroke="var(--fog)" vertical={false} />
            <XAxis dataKey="label" tick={axisTick} />
            <YAxis allowDecimals={false} tick={axisTick} />
            <ChartTooltip />
            <Bar
              dataKey="value"
              name="Soni"
              fill="var(--indigo)"
              radius={[6, 6, 0, 0]}
              maxBarSize={36}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <ChartDataTable
        caption={title}
        columns={["Sana", "Soni"]}
        rows={data.map((row) => [row.day, row.value])}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Donut                                                               */
/* ------------------------------------------------------------------ */

export interface AttendanceDonutSlice {
  key: string;
  label: string;
  value: number;
  color?: string;
}

/**Chart series stay inside indigo / ink / periwinkle / ink-400 (DESIGN.md §2.7).*/
const attendanceChartColors = [
  "var(--indigo)",
  "var(--ink)",
  "var(--periwinkle)",
  "var(--ink-400)",
  "var(--powder)",
  "var(--fog)",
];

function sliceColor(row: AttendanceDonutSlice, index: number): string {
  return row.color ?? attendanceChartColors[index % attendanceChartColors.length];
}

function share(value: number, total: number): number {
  return total ? Math.round((value / total) * 100) : 0;
}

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
  /**Shorter chart for dashboards where vertical space is tight.*/
  compact?: boolean;
  /**Context-specific empty copy; the default assumes a period filter exists.*/
  emptyDescription?: string;
}) {
  const positiveRows = rows.filter((row) => row.value > 0);
  const total = positiveRows.reduce((sum, row) => sum + row.value, 0);
  // A one-slice donut would otherwise render in whatever (possibly very light)
  // tone that slice owns and read as an empty chart. It is always the ring.
  const onlyKey = positiveRows.length === 1 ? positiveRows[0].key : null;
  const colorOf = (row: AttendanceDonutSlice, index: number) =>
    row.key === onlyKey ? attendanceChartColors[0] : sliceColor(row, index);

  if (!total) {
    return (
      <div
        className={`flex ${compact ? "min-h-44" : "h-72"} w-full flex-col items-center justify-center px-4 text-center`}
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
    <div className={compact ? "grid items-center gap-4 md:grid-cols-[minmax(180px,34%)_1fr]" : ""}>
      <div
        className={`relative ${compact ? "h-52" : "h-64"} w-full`}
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
                <Cell key={row.key} fill={colorOf(row, index)} />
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
      {/* Compact donuts sit in narrow cards: one legend column keeps every label readable. */}
      <ul className={compact ? "grid gap-1.5" : "mt-2 grid gap-1.5 sm:grid-cols-2"}>
        {rows.map((row, index) => (
          <li
            key={row.key}
            className={`flex min-w-0 items-center gap-2 text-label ${
              row.value > 0 ? "text-ink-600" : "text-ink-500"
            }`}
          >
            <span
              aria-hidden="true"
              className="size-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: colorOf(row, index) }}
            />
            <span className="truncate">{row.label}</span>
            <span className="ml-auto font-semibold tabular-nums text-ink">{row.value}</span>
            <span className="w-9 text-right text-caption tabular-nums text-ink-600">
              {share(row.value, total)}%
            </span>
          </li>
        ))}
      </ul>
      <ChartDataTable
        caption={`${title} (${totalLabel}: ${total})`}
        columns={["Kategoriya", "Soni", "Ulush"]}
        rows={rows.map((row) => [row.label, row.value, `${share(row.value, total)}%`])}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Branch performance                                                  */
/* ------------------------------------------------------------------ */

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

const BRANCH_METRICS = [
  { value: "employees", label: "Xodimlar", unit: "ta" },
  { value: "attendance_rate", label: "Davomat", unit: "%" },
  { value: "late", label: "Kechikish", unit: "ta" },
  { value: "tasks", label: "Vazifalar", unit: "ta" },
  { value: "worked_hours", label: "Soat", unit: "soat" },
] as const;

type BranchMetric = (typeof BRANCH_METRICS)[number]["value"];

export function BranchPerformanceChart({ rows }: { rows: BranchPerformanceInput[] }) {
  const [metric, setMetric] = useState<BranchMetric>("employees");
  if (!rows.length) {
    return (
      <AnalyticsEmpty
        title="Filial ma’lumoti yo‘q"
        description="Tanlangan davrda filiallar bo‘yicha ko‘rsatkich topilmadi."
      />
    );
  }
  const active = BRANCH_METRICS.find((item) => item.value === metric) ?? BRANCH_METRICS[0];
  const data = rows
    .map((row) => ({ name: row.branch_name, value: Number(row[metric] ?? 0) }))
    .sort((a, b) => b.value - a.value);
  return (
    <div>
      <SegmentedControl
        ariaLabel="Filial ko‘rsatkichi"
        options={BRANCH_METRICS.map(({ value, label }) => ({ value, label }))}
        value={metric}
        onChange={setMetric}
        className="mb-4"
      />
      <div
        role="img"
        aria-label={`Filiallar bo‘yicha ${active.label}`}
        className="w-full"
        style={{ height: Math.max(data.length * 44 + 48, 220) }}
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            layout="vertical"
            margin={{ top: 4, right: 36, left: 0, bottom: 4 }}
            barCategoryGap={10}
          >
            <CartesianGrid stroke="var(--fog)" horizontal={false} />
            <XAxis type="number" tick={axisTick} unit={active.unit === "%" ? "%" : undefined} />
            <YAxis type="category" dataKey="name" width={116} tick={axisTick} />
            <ChartTooltip />
            <Bar
              dataKey="value"
              name={active.label}
              fill="var(--indigo)"
              radius={[0, 6, 6, 0]}
              maxBarSize={22}
            >
              <LabelList dataKey="value" position="right" fill="var(--ink-600)" fontSize={12} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <ChartDataTable
        caption={`Filiallar bo‘yicha ${active.label}`}
        columns={["Filial", active.label]}
        rows={data.map((row) => [row.name, row.value])}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Attendance trend                                                    */
/* ------------------------------------------------------------------ */

export function AttendanceTrendChart({
  rows,
  title = "Davomat tendensiyasi",
}: {
  rows: {
    date: string;
    present: number;
    late: number;
    absent: number;
    pending?: number;
    open?: number;
  }[];
  title?: string;
}) {
  if (!rows.length) {
    return <AnalyticsEmpty title="Ma’lumot yo‘q" description={`${title} uchun yozuv topilmadi.`} />;
  }
  const data = rows.map((row) => ({
    name: shortDay(row.date),
    date: row.date,
    on_time: Math.max(row.present - row.late, 0),
    open: row.open ?? 0,
    late: row.late,
    absent: row.absent,
    pending: row.pending ?? 0,
  }));
  return (
    <div>
      <div role="img" aria-label={title} className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 8 }}>
            <CartesianGrid stroke="var(--fog)" vertical={false} />
            <XAxis dataKey="name" tick={axisTick} />
            <YAxis allowDecimals={false} tick={axisTick} />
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
              stroke="var(--periwinkle)"
              strokeWidth={2}
              dot={false}
            />
            <Line
              type="monotone"
              dataKey="absent"
              name="Rad etilgan"
              stroke="var(--ink)"
              strokeWidth={2}
              dot={false}
            />
            <Line
              type="monotone"
              dataKey="open"
              name="Ochiq smenalar"
              stroke="var(--ink-400)"
              strokeWidth={2}
              strokeDasharray="6 4"
              dot={false}
            />
            <Line
              type="monotone"
              dataKey="pending"
              name="Kutilmoqda"
              stroke="var(--ink-400)"
              strokeWidth={2}
              strokeDasharray="2 4"
              dot={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <ChartDataTable
        caption={title}
        columns={[
          "Sana",
          "Vaqtida kelganlar",
          "Kechikkanlar",
          "Rad etilganlar",
          "Ochiq",
          "Kutilayotganlar",
        ]}
        rows={data.map((row) => [
          row.date,
          row.on_time,
          row.late,
          row.absent,
          row.open,
          row.pending,
        ])}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Workforce                                                           */
/* ------------------------------------------------------------------ */

export function WorkforceChart({ rows }: { rows: { employment_status: string; count: number }[] }) {
  if (!rows.length) {
    return (
      <AnalyticsEmpty title="Xodim ma’lumoti yo‘q" description="Davr ichida xodim topilmadi." />
    );
  }
  const data = rows
    .map((row) => ({ name: statusLabel(row.employment_status), count: row.count }))
    .sort((a, b) => b.count - a.count);
  return (
    <div>
      <div
        role="img"
        aria-label="Xodimlar holati"
        className="w-full"
        style={{ height: Math.max(data.length * 44 + 48, 200) }}
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            layout="vertical"
            margin={{ top: 4, right: 32, left: 0, bottom: 4 }}
            barCategoryGap={10}
          >
            <CartesianGrid stroke="var(--fog)" horizontal={false} />
            <XAxis type="number" allowDecimals={false} tick={axisTick} />
            <YAxis type="category" dataKey="name" width={128} tick={axisTick} />
            <ChartTooltip />
            <Bar
              dataKey="count"
              name="Xodimlar"
              fill="var(--indigo)"
              radius={[0, 6, 6, 0]}
              maxBarSize={22}
            >
              <LabelList dataKey="count" position="right" fill="var(--ink-600)" fontSize={12} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <ChartDataTable
        caption="Xodimlar holati"
        columns={["Ish holati", "Xodimlar"]}
        rows={data.map((row) => [row.name, row.count])}
      />
    </div>
  );
}
