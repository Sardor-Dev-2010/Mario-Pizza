/**Employee home: greeting, current state, check-in action, today's shift, tasks and history.*/

import { Bell, CalendarDays, Timer } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";

import { Card, CardContent, CardHeader, CardTitle, StatCard } from "@/components/ui/card";
import { AttendanceStatusBadge } from "@/components/ui/badge";
import { PageHeader } from "@/components/data-display";
import { ErrorState, LoadingState } from "@/components/ui/feedback";
import { CheckInPanel } from "@/features/attendance/components/CheckInPanel";
import { AttendanceHistory } from "@/features/attendance/components/AttendanceHistory";
import { useAttendanceSummary } from "@/features/attendance/hooks/useAttendance";
import { TaskStatusBadge } from "@/features/tasks/components/TaskComponents";
import { useMyTasks } from "@/features/tasks/hooks/tasks.queries";
import { asRows } from "@/hooks";
import { productivityApi } from "@/services/api/productivity";
import { useAuthStore } from "@/stores/auth";
import { useBranchStore } from "@/stores/branch";
import { formatDateTime, formatLongDate, formatMinutes, formatTime } from "@/utils/format";

export function EmployeeDashboard() {
  const user = useAuthStore((s) => s.user);
  const activeBranch = useBranchStore((s) => s.activeBranchId);
  const { data: summary, isLoading, isError, error, refetch } = useAttendanceSummary();
  const productivity = useQuery({
    queryKey: ["productivity", "results", "mine"],
    queryFn: () => productivityApi.results({ page_size: 5 }),
    enabled: Boolean(user),
  });
  const tasks = useMyTasks({ page_size: 20 });

  if (isLoading) return <LoadingState label="Bosh sahifa yuklanmoqda…" />;
  if (isError || !summary) return <ErrorState error={error} onRetry={() => void refetch()} />;

  const branchId = (summary.branch_id ?? activeBranch) as string | null;
  const results = asRows(productivity.data);
  const canCheckOut = summary.status === "OPEN";
  const taskRows = tasks.data?.results ?? [];
  const activeTasks = taskRows.filter((task) =>
    ["OPEN", "IN_PROGRESS", "SUBMITTED"].includes(task.status),
  );
  const upcomingTasks = activeTasks.slice(0, 3);

  return (
    <section className="space-y-5">
      <PageHeader
        title={`Assalomu alaykum, ${user?.full_name?.split(" ")[0] ?? ""}`}
        description={`Bugun: ${formatLongDate()} · ${summary.branch_name ?? "Filial tanlanmagan"}`}
      />

      <div className="grid grid-cols-2 gap-3">
        <StatCard
          label="Joriy holat"
          value={
            <span>
              <AttendanceStatusBadge status={summary.status} />
            </span>
          }
          icon={<Timer size={16} />}
        />
        <Link
          to="/employee/notifications"
          className="min-w-0 rounded-card focus-visible:outline-none"
        >
          <Card className="h-full min-w-0 transition-colors hover:bg-ice">
            <div className="flex items-center gap-2 text-caption text-ink-600">
              <Bell size={16} aria-hidden="true" />
              <span>O‘qilmagan xabar</span>
            </div>
            <div className="mt-2 text-stat tabular-nums text-ink">
              {summary.unread_notifications}
            </div>
          </Card>
        </Link>
      </div>

      <CheckInPanel
        mode={canCheckOut ? "out" : "in"}
        branchId={branchId}
        attendanceId={summary.record_id}
        shiftId={summary.shift_id}
        pending={summary.check_in_pending || summary.check_out_pending}
        branchName={summary.branch_name}
      />

      <Card>
        <CardHeader>
          <CardTitle>Bugungi smena</CardTitle>
          <span className="text-caption text-ink-600">
            Keyingi smenalar: {summary.upcoming_shifts}
          </span>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <p className="text-label text-ink-600">Boshlanishi</p>
              <p className="font-mono text-sub">
                {summary.shift_start ? formatTime(summary.shift_start) : "—"}
              </p>
            </div>
            <div>
              <p className="text-label text-ink-600">Tugashi</p>
              <p className="font-mono text-sub">
                {summary.shift_end ? formatTime(summary.shift_end) : "—"}
              </p>
            </div>
            <div>
              <p className="text-label text-ink-600">Ishlangan</p>
              <p className="font-mono text-sub">{formatMinutes(summary.worked_minutes)}</p>
            </div>
            <div>
              <p className="text-label text-ink-600">Kechikish</p>
              <p className="font-mono text-sub">{formatMinutes(summary.late_minutes)}</p>
            </div>
          </div>
          {!summary.shift_start && (
            <p className="mt-3 text-base text-ink-600">Bugun smena rejalashtirilmagan.</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Bugungi vazifalar</CardTitle>
          <Link
            to="/employee/tasks/my"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-btn text-label text-indigo hover:underline md:min-h-6 md:min-w-0"
          >
            Barchasi
          </Link>
        </CardHeader>
        <CardContent>
          {tasks.isLoading ? (
            <p className="text-base text-ink-600">Vazifalar yuklanmoqda…</p>
          ) : upcomingTasks.length ? (
            <ul className="divide-y divide-fog">
              {upcomingTasks.map((task) => (
                <li
                  key={task.id}
                  className="flex items-center justify-between gap-3 py-2 first:pt-0"
                >
                  <Link
                    to={`/employee/tasks/${task.id}`}
                    className="min-w-0 truncate text-label font-semibold text-ink hover:underline"
                  >
                    {task.title}
                  </Link>
                  <span className="flex shrink-0 items-center gap-2">
                    <TaskStatusBadge status={task.status} />
                    <span className="hidden text-caption text-ink-600 sm:inline">
                      {formatDateTime(task.due_at)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-base text-ink-600">Bugun uchun faol vazifa yo‘q.</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Oxirgi davomat</CardTitle>
          <CalendarDays size={18} className="text-ink-600" aria-hidden="true" />
        </CardHeader>
        <CardContent>
          <AttendanceHistory limit={5} bare />
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Unumdorlik</CardTitle>
          </CardHeader>
          <CardContent>
            {results.length ? (
              <ul className="space-y-2">
                {results.slice(0, 3).map((result) => (
                  <li
                    key={result.id}
                    className="flex items-center justify-between gap-3 border-b border-fog pb-2 last:border-0 last:pb-0"
                  >
                    <span className="text-label text-ink-600">{result.metric_name}</span>
                    <span className="font-mono text-label tabular-nums text-ink">
                      {result.value}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-base text-ink-600">Hali unumdorlik ko‘rsatkichlari yo‘q.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Mening bo‘limim</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sub font-semibold">
              {user?.department_name || "Bo‘lim biriktirilmagan"}
            </p>
            <p className="mt-1 text-label text-ink-600">
              {user?.branch_name ?? summary.branch_name ?? "Filial tanlanmagan"}
            </p>
            <p className="mt-2 text-caption text-ink-600">
              Bo‘limni menejer yoki biznes egasi biriktiradi.
            </p>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
