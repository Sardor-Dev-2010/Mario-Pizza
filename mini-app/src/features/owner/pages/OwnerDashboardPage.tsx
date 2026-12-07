/**OWNER dashboard: global business overview from real analytics data only.*/

import { useQuery } from "@tanstack/react-query";

import { PageHeader } from "@/components/data-display";
import { Card, CardContent, CardHeader, CardTitle, StatCard } from "@/components/ui/card";
import { ErrorState, LoadingState } from "@/components/ui/feedback";
import { analyticsApi } from "@/features/analytics/api/analytics.api";
import { employeeApi } from "@/features/employees/api/employee.api";
import { reportsApi } from "@/services/api/reports";
import { monthBounds, todayIso } from "@/utils/format";

export function OwnerDashboardPage() {
  const bounds = monthBounds();
  const params = { date_from: bounds.from, date_to: todayIso() };
  const overview = useQuery({
    queryKey: ["analytics", "overview", params],
    queryFn: () => analyticsApi.overview(params),
  });
  const workforce = useQuery({
    queryKey: ["analytics", "workforce", params],
    queryFn: () => analyticsApi.workforce(params),
  });
  const branches = useQuery({
    queryKey: ["analytics", "branches", params],
    queryFn: () => analyticsApi.branches(params),
  });
  const payroll = useQuery({
    queryKey: ["analytics", "compensation", params],
    queryFn: () => analyticsApi.compensation(params),
  });
  const tasks = useQuery({
    queryKey: ["analytics", "tasks", params],
    queryFn: () => analyticsApi.tasks(params),
  });
  const managers = useQuery({
    queryKey: ["owner", "managers"],
    queryFn: () => employeeApi.list({ role: "MANAGER", page_size: 1 }),
  });
  const today = useQuery({
    queryKey: ["owner", "attendance-today", todayIso()],
    queryFn: () => reportsApi.attendance({ date_from: todayIso(), date_to: todayIso() }),
  });

  if (overview.isLoading) return <LoadingState label="Biznes ko‘rsatkichlari yuklanmoqda…" />;
  if (overview.isError)
    return <ErrorState error={overview.error} onRetry={() => void overview.refetch()} />;

  const money = (value: string | null | undefined) =>
    value === null || value === undefined ? "—" : Number(value).toLocaleString("uz-UZ");

  return (
    <section className="space-y-5">
      <PageHeader
        title="Biznes ko‘rinishi"
        description="Barcha filiallar bo‘yicha tasdiqlangan operatsion ma’lumotlar."
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Jami filiallar" value={branches.data?.length ?? 0} />
        <StatCard label="Jami xodimlar" value={overview.data?.employees ?? 0} />
        <StatCard label="Faol menejerlar" value={managers.data?.count ?? 0} />
        <StatCard label="Faol xodimlar" value={overview.data?.active_employees ?? 0} />
        <StatCard
          label="Bugungi davomat"
          value={(today.data?.rows ?? []).reduce((sum, row) => sum + row.present, 0)}
        />
        <StatCard
          label="Kechikkanlar"
          value={(today.data?.rows ?? []).reduce((sum, row) => sum + row.late, 0)}
        />
        <StatCard
          label="Tasdiqlash foizi"
          value={overview.data?.approval_rate === null ? "—" : `${overview.data?.approval_rate}%`}
        />
        <StatCard
          label="Vazifa bajarilishi"
          value={
            tasks.data?.completion_rate === null || tasks.data?.completion_rate === undefined
              ? "—"
              : `${tasks.data.completion_rate}%`
          }
        />
        <StatCard label="Muddati o‘tgan vazifa" value={overview.data?.overdue_tasks ?? 0} />
        <StatCard label="Yangi xodimlar" value={workforce.data?.new_hires ?? 0} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Moliyaviy ko‘rinish</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Tasdiqlangan jami" value={money(payroll.data?.gross)} />
            <StatCard label="To‘lanadigan" value={money(payroll.data?.net)} />
            <StatCard label="Mukofotlar" value={money(payroll.data?.bonuses)} />
            <StatCard label="Chegirmalar" value={money(payroll.data?.deductions)} />
          </div>
          <p className="mt-3 text-caption text-ink-600">
            Faqat APPROVED va CLOSED payroll davrlari. Tushum, sof foyda va rentabellik uchun
            ma’lumot mavjud emas.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Filiallar bo‘yicha taqqoslash</CardTitle>
        </CardHeader>
        <CardContent>
          {branches.data?.length ? (
            <ul className="divide-y divide-line">
              {branches.data.map((branch) => (
                <li key={branch.branch_id} className="flex flex-wrap justify-between gap-2 py-3">
                  <span className="font-semibold text-ink">{branch.branch_name}</span>
                  <span className="flex gap-4 font-mono text-label text-ink-600">
                    <span>{branch.employees} xodim</span>
                    <span>{branch.attendance_records} davomat</span>
                    <span>{branch.tasks} vazifa</span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-base text-ink-600">Filial ma’lumoti yo‘q.</p>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
