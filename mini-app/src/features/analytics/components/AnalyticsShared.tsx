/**Shared analytics UI: URL-synced filters, KPI cards and Recharts wrappers.*/

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { StatCard } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import { branchesApi } from "@/services/api/branches";
import { useQuery } from "@tanstack/react-query";

import { asRows } from "@/hooks";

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
  return (
    <div role="img" aria-label={title} className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 8 }}>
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
          <Legend wrapperStyle={{ fontSize: 12, color: "var(--ink-600)" }} />
          <Bar dataKey="count" name="Soni" fill="var(--indigo)" radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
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
          <Tooltip
            contentStyle={{
              background: "var(--card)",
              border: "1px solid var(--border)",
              borderRadius: 12,
            }}
          />
          <Legend wrapperStyle={{ fontSize: 12, color: "var(--ink-600)" }} />
          <Bar dataKey="value" name="Soni" fill="var(--indigo)" radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
