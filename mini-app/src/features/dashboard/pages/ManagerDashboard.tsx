/**Manager/admin home: branch pulse, attendance and exceptions.*/

import { AlertTriangle, CheckCircle2, Clock3, Users } from "lucide-react";
import { useQuery } from "@tanstack/react-query";

import { Card, CardContent, CardHeader, CardTitle, StatCard } from "@/components/ui/card";
import { PageHeader } from "@/components/data-display";
import { DataTable, type Column } from "@/components/data-display";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/feedback";
import { useBranchStore } from "@/stores/branch";
import { reportsApi, type AttendanceReportRow } from "@/services/api/reports";
import { shiftsApi } from "@/services/api/shifts";
import { api } from "@/services/api/client";
import { employeeApi } from "@/features/employees/api/employee.api";
import { analyticsApi } from "@/features/analytics/api/analytics.api";
import {
  AttendanceDonutChart,
  AttendanceTrendChart,
  BranchPerformanceChart,
  TaskStatusChart,
  WorkforceChart,
} from "@/features/analytics/components/AnalyticsShared";
import { EmployeeStatistics } from "@/features/analytics/components/EmployeeStatistics";
import { monthBounds, todayIso, EMPTY_TEXT } from "@/utils/format";
import { usePendingEvents } from "@/features/attendance/hooks/useAttendance";
import { formatMinutes } from "@/utils/format";

function money(value: string | number | null | undefined): string {
  return value == null ? EMPTY_TEXT : Number(value).toLocaleString("uz-UZ");
}

function resultCount(data: { count: number } | unknown[] | undefined): number {
  if (!data) return 0;
  return Array.isArray(data) ? data.length : data.count;
}

export function ManagerDashboard() {
  const activeBranch = useBranchStore((s) => s.activeBranchId);
  const params = activeBranch ? { branch_id: activeBranch } : undefined;
  const today = todayIso();
  const todayPeriod = { date_from: today, date_to: today, ...params };
  const attendance = useQuery({
    queryKey: ["reports", "attendance", "today", params],
    queryFn: () => reportsApi.attendance({ ...params, date_from: today, date_to: today }),
  });
  const pending = usePendingEvents();
  const employees = useQuery({
    queryKey: ["manager", "employees-count", params],
    queryFn: () => employeeApi.list({ ...params, page_size: 1 }),
  });
  const activeEmployees = useQuery({
    queryKey: ["manager", "active-employees-count", params],
    queryFn: () => employeeApi.list({ ...params, is_active: true, page_size: 1 }),
  });
  const bounds = monthBounds();
  const period = { date_from: bounds.from, date_to: today, ...params };
  const taskStats = useQuery({
    queryKey: ["manager", "task-stats", todayPeriod],
    queryFn: () => analyticsApi.tasks(todayPeriod),
  });
  const payroll = useQuery({
    queryKey: ["manager", "payroll-stats", period],
    queryFn: () => analyticsApi.compensation(period),
  });
  const shifts = useQuery({
    queryKey: ["manager", "shifts", "active", params],
    queryFn: () => shiftsApi.list({ ...params, active: true, page_size: 1 }),
  });
  const workforce = useQuery({
    queryKey: ["manager", "workforce", params],
    queryFn: () => analyticsApi.workforce(params),
  });
  const attendanceTrend = useQuery({
    queryKey: ["manager", "attendance-trend", period],
    queryFn: () => reportsApi.attendance({ ...params, date_from: bounds.from, date_to: today }),
  });
  const branchStats = useQuery({
    queryKey: ["manager", "branch-stats", period],
    queryFn: () => analyticsApi.branches(period),
  });
  const activity = useQuery({
    queryKey: ["manager", "activity", activeBranch],
    queryFn: () =>
      api.get<{ results: { id: string; action: string; created_at: string }[] }>("/audit/", {
        params: { page_size: 5, branch_id: activeBranch ?? undefined },
      }),
  });

  if (attendance.isLoading) return <LoadingState label="Boshqaruv paneli yuklanmoqda…" />;
  if (attendance.isError)
    return <ErrorState error={attendance.error} onRetry={() => void attendance.refetch()} />;

  const rows = attendance.data?.rows ?? [];
  const present = rows.reduce((sum, row) => sum + row.present, 0);
  const late = rows.reduce((sum, row) => sum + row.late, 0);
  const absent = rows.reduce((sum, row) => sum + row.absent, 0);
  const hours = rows.reduce((sum, row) => sum + row.worked_minutes, 0);
  const onTime = Math.max(present - late, 0);
  const donutRows = [
    { key: "on_time", label: "Vaqtida kelganlar", value: onTime },
    { key: "late", label: "Ishga kech qolgan", value: late },
    { key: "absent", label: "Ishga kelmagan", value: absent },
    {
      key: "unclassified",
      label: "Holat aniqlanmagan",
      value: rows.reduce((sum, row) => sum + row.pending, 0),
    },
  ];

  const columns: Column<AttendanceReportRow>[] = [
    { key: "date", header: "Sana", cell: (row) => row.date },
    { key: "present", header: "Ishda", cell: (row) => row.present, numeric: true },
    { key: "late", header: "Kechikdi", cell: (row) => row.late, numeric: true },
    { key: "absent", header: "Kelmadi", cell: (row) => row.absent, numeric: true },
    {
      key: "worked",
      header: "Soat",
      cell: (row) => formatMinutes(row.worked_minutes),
      numeric: true,
    },
  ];

  return (
    <section className="space-y-5">
      <PageHeader
        title="Boshqaruv paneli"
        description="Filialingizning davomat holati va istisnolari."
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Bugungi davomat"
          value={present}
          icon={<CheckCircle2 size={16} />}
          tone="present"
        />
        <StatCard
          label="Kechikdi"
          value={late}
          icon={<Clock3 size={16} />}
          tone="late"
          neutral={late === 0}
        />
        <StatCard
          label="Kelmadi"
          value={absent}
          icon={<AlertTriangle size={16} />}
          tone="absent"
          neutral={absent === 0}
        />
        <StatCard label="Jami ish vaqti" value={formatMinutes(hours)} icon={<Users size={16} />} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Xodimlar statistikasi</CardTitle>
          </CardHeader>
          <CardContent>
            <AttendanceDonutChart
              rows={donutRows}
              totalLabel="Jami xodimlar"
              unavailableLabels={["Dam olish kunidagilar", "Ish vaqti hali kelmagan"]}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Davomat tendensiyasi</CardTitle>
          </CardHeader>
          <CardContent>
            <AttendanceTrendChart rows={attendanceTrend.data?.rows ?? []} />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Bugungi davomat</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            bare
            columns={columns}
            rows={rows}
            empty={
              <EmptyState
                bare
                title="Davomat ma’lumoti yo‘q"
                description="Tanlangan davrda yozuv topilmadi. Boshqa davr tanlang."
              />
            }
          />
        </CardContent>
      </Card>

      <details className="rounded-card border border-fog bg-card p-4 shadow-1">
        <summary className="cursor-pointer text-sub font-semibold text-ink">
          Batafsil ko‘rsatkichlar, vazifalar va faoliyat
        </summary>
        <div className="mt-4 space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard label="Jami xodimlar" value={employees.data?.count ?? 0} />
            <StatCard label="Faol xodimlar" value={activeEmployees.data?.count ?? 0} />
            <StatCard
              label="Bugungi vazifalar"
              value={(taskStats.data?.status_rows ?? []).reduce((sum, row) => sum + row.count, 0)}
            />
            <StatCard
              label="Bajarilgan vazifalar"
              value={taskStats.data?.status_rows?.find((r) => r.status === "COMPLETED")?.count ?? 0}
            />
            <StatCard label="Muddati o‘tgan vazifalar" value={taskStats.data?.overdue_tasks ?? 0} />
            <StatCard label="Oylik ish haqi" value={money(payroll.data?.gross)} />
            <StatCard label="Sof ish haqi" value={money(payroll.data?.net)} />
            <StatCard label="Bonuslar" value={money(payroll.data?.bonuses)} />
            <StatCard label="Kesimlar" value={money(payroll.data?.deductions)} />
            <StatCard label="Payroll xodimlari" value={payroll.data?.employees ?? 0} />
            <StatCard label="Faol smenalar" value={resultCount(shifts.data)} />
            <StatCard label="Filiallar soni" value={branchStats.data?.length ?? 0} />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Vazifalar holati</CardTitle>
              </CardHeader>
              <CardContent>
                <TaskStatusChart
                  rows={taskStats.data?.status_rows ?? []}
                  title="Vazifa holatlari"
                />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Xodimlar holati</CardTitle>
              </CardHeader>
              <CardContent>
                <WorkforceChart rows={workforce.data?.by_employment_status ?? []} />
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Filiallar bo‘yicha samaradorlik</CardTitle>
            </CardHeader>
            <CardContent>
              {branchStats.isPending && <p className="text-label text-ink-600">Yuklanmoqda…</p>}
              {branchStats.isError && (
                <p className="text-label text-brand-600">Filiallar ko‘rsatkichi yuklanmadi.</p>
              )}
              {branchStats.data?.length === 0 && (
                <p className="text-label text-ink-600">Ma’lumot yo‘q.</p>
              )}
              {branchStats.data && branchStats.data.length > 0 && (
                <>
                  <BranchPerformanceChart rows={branchStats.data} />
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full text-label">
                      <thead className="border-b border-fog text-ink-600">
                        <tr>
                          <th className="py-2 text-left font-semibold">Filial</th>
                          <th className="py-2 text-right font-semibold">Xodimlar</th>
                          <th className="py-2 text-right font-semibold">Davomat</th>
                          <th className="py-2 text-right font-semibold">Vazifalar</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-fog">
                        {branchStats.data.map((branch) => (
                          <tr key={branch.branch_id}>
                            <td className="py-2 text-ink">{branch.branch_name}</td>
                            <td className="py-2 text-right tabular-nums">{branch.employees}</td>
                            <td className="py-2 text-right tabular-nums">
                              {branch.attendance_records}
                            </td>
                            <td className="py-2 text-right tabular-nums">{branch.tasks}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Tasdiqlash navbati</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-stat tabular-nums text-ink">{pending.data?.length ?? 0}</p>
              <p className="mt-1 text-base text-ink-600">kutilayotgan hodisa</p>
              {(pending.data?.length ?? 0) > 0 && (
                <ul className="mt-3 space-y-2">
                  {pending.data!.slice(0, 4).map((event) => (
                    <li key={event.id} className="rounded-input bg-mist p-2 text-label">
                      {event.employee_name} ·{" "}
                      {event.event_type === "CHECK_IN" ? "Kelish" : "Ketish"}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Oxirgi faoliyatlar</CardTitle>
            </CardHeader>
            <CardContent>
              {activity.isPending && <p className="text-label text-ink-600">Yuklanmoqda…</p>}
              {activity.isError && (
                <p className="text-label text-brand-600">Faoliyat yuklanmadi.</p>
              )}
              {activity.data && activity.data.results.length === 0 && (
                <p className="text-label text-ink-600">Yozuv yo‘q.</p>
              )}
              {activity.data && activity.data.results.length > 0 && (
                <ul className="divide-y divide-fog">
                  {activity.data.results.map((row) => (
                    <li key={row.id} className="flex justify-between py-2 text-label">
                      <span className="text-ink">{row.action}</span>
                      <span className="text-ink-600">{row.created_at}</span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <EmployeeStatistics />
        </div>
      </details>
    </section>
  );
}
