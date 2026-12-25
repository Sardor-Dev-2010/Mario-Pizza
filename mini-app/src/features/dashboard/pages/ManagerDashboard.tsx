/**Manager/admin home: branch pulse, attendance and exceptions.*/

import { Button } from "@/components/ui/button";
import {
  Banknote,
  Building2,
  CalendarDays,
  CheckCheck,
  Clock3,
  ListTodo,
  TrendingUp,
  UserRound,
  Users,
  Wallet,
} from "lucide-react";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { DataTable, PageHeader, type Column } from "@/components/data-display";
import { Page, PageSection } from "@/components/layout/page";
import { Card, CardContent, StatCard } from "@/components/ui/card";
import { ErrorState, LoadingState } from "@/components/ui/feedback";
import { Tabs } from "@/components/ui/tabs";
import { TodayAttendance } from "@/features/analytics/components/TodayAttendance";
import { EmployeeStatistics } from "@/features/analytics/components/EmployeeStatistics";
import { analyticsApi } from "@/features/analytics/api/analytics.api";
import type { BranchComparisonRow } from "@/features/analytics/types";
import { employeeApi } from "@/features/employees/api/employee.api";
import { usePendingEvents } from "@/features/attendance/hooks/useAttendance";
import { shiftsApi } from "@/services/api/shifts";
import { api } from "@/services/api/client";
import { endpoints } from "@/services/api/endpoints";
import { reportsApi } from "@/services/api/reports";
import { useBranchStore } from "@/stores/branch";
import { monthBounds, todayIso, EMPTY_TEXT, formatDateTime, formatMoney } from "@/utils/format";
import { auditActionLabel } from "@/utils/labels";

function resultCount(data: { count: number } | unknown[] | undefined): number {
  if (!data) return 0;
  return Array.isArray(data) ? data.length : data.count;
}

const branchColumns: Column<BranchComparisonRow>[] = [
  { key: "branch", header: "Filial", cell: (row) => row.branch_name },
  { key: "employees", header: "Xodimlar", numeric: true, cell: (row) => row.employees },
  {
    key: "attendance",
    header: "Davomat",
    numeric: true,
    cell: (row) => row.attendance_records,
  },
  { key: "tasks", header: "Vazifalar", numeric: true, cell: (row) => row.tasks },
];

type ManagerView = "today" | "detail";

export function ManagerDashboard() {
  const activeBranch = useBranchStore((s) => s.activeBranchId);
  const params = activeBranch ? { branch_id: activeBranch } : undefined;
  const today = todayIso();
  const todayPeriod = { date_from: today, date_to: today, ...params };
  const [view, setView] = useState<ManagerView>("today");
  const attendance = useQuery({
    queryKey: ["reports", "attendance", "today", todayPeriod],
    queryFn: () => reportsApi.teamDay(today, params?.branch_id),
    refetchInterval: 60000,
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
  const branchStats = useQuery({
    queryKey: ["manager", "branch-stats", period],
    queryFn: () => analyticsApi.branches(period),
  });
  const activity = useQuery({
    queryKey: ["manager", "activity", activeBranch],
    queryFn: () =>
      api.get<{ results: { id: string; action: string; created_at: string }[] }>(
        endpoints.audit.list,
        {
          params: { page_size: 5, branch_id: activeBranch ?? undefined },
        },
      ),
  });

  if (attendance.isLoading) return <LoadingState label="Boshqaruv paneli yuklanmoqda…" />;
  if (attendance.isError)
    return <ErrorState error={attendance.error} onRetry={() => void attendance.refetch()} />;

  const rows = attendance.data?.rows ?? [];
  return (
    <Page>
      <PageHeader
        title="Boshqaruv paneli"
        description="Bugun kim kelganini va kimda muammo borligini ko‘ring."
      />
      {(employees.isError ||
        activeEmployees.isError ||
        taskStats.isError ||
        payroll.isError ||
        shifts.isError ||
        branchStats.isError ||
        pending.isError) && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-input border border-powder bg-mist px-4 py-3 text-label text-ink-600"
        >
          <span>Ba’zi ko‘rsatkichlar yuklanmadi. Ular 0 deb ko‘rsatilmoqda.</span>
          <Button
            variant="secondary"
            onClick={() => {
              void employees.refetch();
              void activeEmployees.refetch();
              void taskStats.refetch();
              void payroll.refetch();
              void shifts.refetch();
              void branchStats.refetch();
              void pending.refetch();
            }}
          >
            Qaytadan yuklash
          </Button>
        </div>
      )}
      <Tabs
        idPrefix="manager-dash"
        ariaLabel="Boshqaruv paneli bo‘limlari"
        value={view}
        onChange={(next) => setView(next as ManagerView)}
        items={[
          { value: "today", label: "Bugun" },
          { value: "detail", label: "Batafsil ko‘rsatkichlar" },
        ]}
        className="w-fit"
      />

      <div
        role="tabpanel"
        id={`manager-dash-panel-${view}`}
        aria-labelledby={`manager-dash-tab-${view}`}
        className="space-y-6"
      >
        {view === "today" ? (
          <>
            <TodayAttendance rows={rows} />
            <EmployeeStatistics key={activeBranch} initialBranch={activeBranch ?? ""} />
          </>
        ) : (
          <>
            <PageSection title="Ko‘rsatkichlar" description="Filial doirasidagi jamoa va moliya.">
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <StatCard
                  label="Jami xodimlar"
                  value={employees.data?.count ?? 0}
                  icon={<Users size={16} aria-hidden="true" />}
                />
                <StatCard
                  label="Faol xodimlar"
                  value={activeEmployees.data?.count ?? 0}
                  icon={<UserRound size={16} aria-hidden="true" />}
                />
                <StatCard
                  label="Bugungi vazifalar"
                  value={(taskStats.data?.status_rows ?? []).reduce(
                    (sum, row) => sum + row.count,
                    0,
                  )}
                  icon={<ListTodo size={16} aria-hidden="true" />}
                />
                <StatCard
                  label="Bajarilgan vazifalar"
                  value={
                    taskStats.data?.status_rows?.find((r) => r.status === "COMPLETED")?.count ?? 0
                  }
                  icon={<CheckCheck size={16} aria-hidden="true" />}
                />
                <StatCard
                  label="Muddati o‘tgan vazifalar"
                  value={taskStats.data?.overdue_tasks ?? 0}
                  tone={(taskStats.data?.overdue_tasks ?? 0) > 0 ? "absent" : "neutral"}
                  icon={<Clock3 size={16} aria-hidden="true" />}
                />
                <StatCard
                  label="Oylik ish haqi"
                  value={payroll.data?.gross == null ? EMPTY_TEXT : formatMoney(payroll.data.gross)}
                  icon={<Wallet size={16} aria-hidden="true" />}
                />
                <StatCard
                  label="Sof ish haqi"
                  value={payroll.data?.net == null ? EMPTY_TEXT : formatMoney(payroll.data.net)}
                  icon={<Banknote size={16} aria-hidden="true" />}
                />
                <StatCard
                  label="Bonuslar"
                  value={
                    payroll.data?.bonuses == null ? EMPTY_TEXT : formatMoney(payroll.data.bonuses)
                  }
                  icon={<TrendingUp size={16} aria-hidden="true" />}
                />
                <StatCard
                  label="Kesimlar"
                  value={
                    payroll.data?.deductions == null
                      ? EMPTY_TEXT
                      : formatMoney(payroll.data.deductions)
                  }
                  icon={<Banknote size={16} aria-hidden="true" />}
                />
                <StatCard
                  label="Oylikdagi xodimlar"
                  value={payroll.data?.employees ?? 0}
                  icon={<Users size={16} aria-hidden="true" />}
                />
                <StatCard
                  label="Faol smenalar"
                  value={resultCount(shifts.data)}
                  icon={<CalendarDays size={16} aria-hidden="true" />}
                />
                <StatCard
                  label="Filiallar soni"
                  value={branchStats.data?.length ?? 0}
                  icon={<Building2 size={16} aria-hidden="true" />}
                />
              </div>
            </PageSection>

            <PageSection title="Filiallar bo‘yicha samaradorlik">
              <Card>
                <CardContent>
                  {branchStats.isPending && <LoadingState label="Filiallar ko‘rsatkichi…" />}
                  {branchStats.isError && (
                    <ErrorState
                      error={branchStats.error}
                      onRetry={() => void branchStats.refetch()}
                    />
                  )}
                  <DataTable
                    columns={branchColumns}
                    rows={branchStats.data ?? []}
                    caption="Filiallar samaradorligi jadvali"
                    loading={branchStats.isPending}
                  />
                </CardContent>
              </Card>
            </PageSection>

            <div className="grid gap-4 lg:grid-cols-2">
              <PageSection title="Tasdiqlash navbati">
                <Card>
                  <CardContent>
                    <p className="text-stat tabular-nums text-ink">{pending.data?.length ?? 0}</p>
                    <p className="mt-1 text-base text-ink-600">kutilayotgan hodisa</p>
                    {(pending.data?.length ?? 0) > 0 ? (
                      <ul className="mt-3 space-y-2">
                        {pending.data!.slice(0, 4).map((event) => (
                          <li key={event.id} className="rounded-input bg-mist p-2 text-label">
                            {event.employee_name} ·{" "}
                            {event.event_type === "CHECK_IN" ? "Kelish" : "Ketish"}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-3 text-label text-ink-600">Navbat bo‘sh.</p>
                    )}
                  </CardContent>
                </Card>
              </PageSection>

              <PageSection title="Oxirgi faoliyatlar">
                <Card>
                  <CardContent>
                    {activity.isPending && <LoadingState label="Faoliyat yuklanmoqda…" />}
                    {activity.isError && (
                      <ErrorState error={activity.error} onRetry={() => void activity.refetch()} />
                    )}
                    {activity.data && activity.data.results.length === 0 && (
                      <p className="text-label text-ink-600">Yozuv yo‘q.</p>
                    )}
                    {activity.data && activity.data.results.length > 0 && (
                      <ul className="divide-y divide-fog">
                        {activity.data.results.map((row) => (
                          <li key={row.id} className="flex justify-between gap-3 py-2 text-label">
                            <span className="text-ink">{auditActionLabel(row.action)}</span>
                            <span className="shrink-0 text-ink-600">
                              {formatDateTime(row.created_at)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </CardContent>
                </Card>
              </PageSection>
            </div>
          </>
        )}
      </div>
    </Page>
  );
}
