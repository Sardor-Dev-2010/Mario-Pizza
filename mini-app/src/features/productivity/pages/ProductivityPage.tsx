import { isManagerRole } from "@/types/api";
/**Productivity module: server-computed metrics with responsive Recharts charts.*/

import { Gauge } from "lucide-react";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { PageHeader } from "@/components/data-display";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/feedback";
import { asRows } from "@/hooks";
import { productivityApi } from "@/services/api/productivity";
import { useAuthStore } from "@/stores/auth";
import { useBranchStore } from "@/stores/branch";
import { currentMonthIso, formatDate, monthBounds } from "@/utils/format";

export function ProductivityPage() {
  const role = useAuthStore((s) => s.user?.role);
  const activeBranch = useBranchStore((s) => s.activeBranchId);
  const isManager = isManagerRole(role);
  const [month, setMonth] = useState(() => currentMonthIso());
  const bounds = monthBounds(new Date(`${month}-01`));

  const results = useQuery({
    queryKey: ["productivity", "results", month, activeBranch],
    queryFn: () =>
      productivityApi.results({
        date_from: bounds.from,
        date_to: bounds.to,
        branch_id: activeBranch ?? undefined,
        page_size: 100,
      }),
  });
  const metrics = useQuery({
    queryKey: ["productivity", "metrics", activeBranch],
    queryFn: () => productivityApi.metrics({ branch_id: activeBranch ?? undefined }),
  });

  if (results.isLoading) return <LoadingState label="Unumdorlik yuklanmoqda…" />;
  if (results.isError)
    return <ErrorState error={results.error} onRetry={() => void results.refetch()} />;

  const rows = asRows(results.data);
  const chartData = rows.slice(0, 12).map((row) => ({
    name: isManager ? row.employee_name.split(" ")[0] : row.metric_name,
    value: Number(row.value),
  }));

  return (
    <section className="space-y-5">
      <PageHeader
        title="Unumdorlik"
        description="Hisoblar serverda qilingan, natijasini shu yerda ko‘rasiz."
      />
      <div className="flex items-center gap-2">
        <Label htmlFor="productivity-month">Oy</Label>
        <Input
          id="productivity-month"
          type="month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          className="max-w-48"
        />
      </div>

      {!rows.length ? (
        <EmptyState
          title="Ko‘rsatkich yo‘q"
          description="Ushbu oy uchun hisoblangan natijalar mavjud emas."
          icon={<Gauge size={32} strokeWidth={1.75} aria-hidden="true" />}
        />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>{isManager ? "Xodimlar bo‘yicha" : "Mening ko‘rsatkichlarim"}</CardTitle>
            <span className="text-caption text-ink-600">
              {formatDate(bounds.from)} dan {formatDate(bounds.to)} gacha
            </span>
          </CardHeader>
          <CardContent>
            <div
              className="h-72 w-full"
              role="img"
              aria-label="Unumdorlik ko‘rsatkichlari bo‘yicha ustunli diagramma"
            >
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 8 }}>
                  <CartesianGrid stroke="var(--fog)" vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: "var(--ink-600)", fontSize: 12 }} />
                  <YAxis tick={{ fill: "var(--ink-600)", fontSize: 12 }} />
                  <Tooltip
                    contentStyle={{
                      background: "var(--card)",
                      border: "1px solid var(--fog)",
                      borderRadius: 12,
                    }}
                  />
                  <Bar dataKey="value" fill="var(--indigo)" radius={[6, 6, 0, 0]} name="Qiymat" />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <table className="mt-4 w-full text-left text-label">
              <caption className="sr-only">Unumdorlik natijalari jadvali</caption>
              <thead>
                <tr className="border-b border-fog text-ink-600">
                  <th scope="col">Ko‘rsatkich</th>
                  <th scope="col" className="text-right">
                    Qiymat
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} className="border-b border-fog last:border-0">
                    <td className="py-2">
                      {row.metric_name} · {row.employee_name}
                    </td>
                    <td className="py-2 text-right font-mono tabular-nums">{row.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {metrics.isError && (
        <ErrorState error={metrics.error} onRetry={() => void metrics.refetch()} />
      )}
      {metrics.data && metrics.data.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Ko‘rsatkich tavsiflari</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {metrics.data.map((metric) => (
                <li key={metric.id} className="border-b border-fog pb-2 last:border-0">
                  <p className="font-semibold text-ink">{metric.name}</p>
                  <p className="text-base text-ink-600">{metric.description || "Tavsif yo‘q."}</p>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </section>
  );
}
