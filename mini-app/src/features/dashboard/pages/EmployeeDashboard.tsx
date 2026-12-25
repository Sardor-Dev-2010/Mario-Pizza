/**Employee home: greeting, one-tap check-in, quick actions and today's work.*/

import {
  Banknote,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  ListTodo,
  ScanFace,
  Settings2,
  Sun,
  Wallet,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { formatMonthYear, monthBounds } from "@/utils/format";

import { Page, PageSection } from "@/components/layout/page";
import { PageHeader } from "@/components/data-display";
import { Card, CardContent, CardTitle } from "@/components/ui/card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/feedback";
import { AttendanceHistory } from "@/features/attendance/components/AttendanceHistory";
import { CheckInPanel } from "@/features/attendance/components/CheckInPanel";
import {
  useAttendanceSummary,
  resolveAttendanceBranch,
} from "@/features/attendance/hooks/useAttendance";
import { QuickGrid, QuickTile } from "@/features/employee/components/MobileUI";
import { TaskStatusBadge } from "@/features/tasks/components/TaskComponents";
import { useMyTasks } from "@/features/tasks/hooks/tasks.queries";
import { useAuthStore } from "@/stores/auth";
import { useBranchStore } from "@/stores/branch";
import { formatDateTime, formatLongDate } from "@/utils/format";

export function EmployeeDashboard() {
  const [month, setMonth] = useState(() => new Date());
  const period = monthBounds(month);
  const changeMonth = (delta: number) =>
    setMonth(new Date(month.getFullYear(), month.getMonth() + delta, 1));
  const user = useAuthStore((s) => s.user);
  const activeBranch = useBranchStore((s) => s.activeBranchId);
  const { data: summary, isLoading, isError, error, refetch } = useAttendanceSummary();
  const tasks = useMyTasks({ page_size: 20 });

  if (isLoading) return <LoadingState label="Bosh sahifa yuklanmoqda…" />;
  if (isError || !summary) return <ErrorState error={error} onRetry={() => void refetch()} />;

  const branchId = resolveAttendanceBranch(summary, activeBranch);
  const canCheckOut = summary.status === "OPEN";
  const taskRows = tasks.data?.results ?? [];
  const activeTasks = taskRows.filter((task) =>
    ["OPEN", "IN_PROGRESS", "SUBMITTED"].includes(task.status),
  );

  return (
    <Page className="space-y-5">
      <PageHeader
        title={`Assalomu alaykum, ${user?.full_name?.split(" ")[0] ?? ""}`}
        description={formatLongDate()}
      />

      <CheckInPanel
        mode={canCheckOut ? "out" : "in"}
        branchId={branchId}
        attendanceId={summary.record_id}
        shiftId={summary.shift_id}
        pending={summary.check_in_pending || summary.check_out_pending}
        branchName={summary.branch_id === branchId ? summary.branch_name : undefined}
        summary={summary}
      />

      <PageSection title="Tezkor amallar">
        <QuickGrid>
          <QuickTile to="/employee/attendance" icon={ClipboardList} label="Davomatim" />
          <QuickTile to="/employee/shifts" icon={CalendarDays} label="Smenalarim" />
          <QuickTile to="/employee/tasks/my" icon={ListTodo} label="Vazifalarim" />
          <QuickTile to="/employee/compensation/me" icon={Wallet} label="Maoshim" />
          <QuickTile to="/employee/advances" icon={Banknote} label="Avanslarim" />
          <QuickTile to="/employee/day-offs" icon={Sun} label="Dam olishlarim" />
          <QuickTile to="/employee/face" icon={ScanFace} label="Yuz tekshiruvi" />
          <QuickTile to="/employee/settings" icon={Settings2} label="Sozlamalar" />
        </QuickGrid>
      </PageSection>

      <PageSection
        title="Bugungi vazifalar"
        actions={
          <Link
            to="/employee/tasks/my"
            className="inline-flex min-h-11 items-center text-label font-semibold text-brand-600 hover:underline"
          >
            Barchasi
          </Link>
        }
      >
        <Card>
          <CardContent>
            {tasks.isLoading && <LoadingState label="Vazifalar yuklanmoqda…" />}
            {tasks.isError && (
              <ErrorState error={tasks.error} onRetry={() => void tasks.refetch()} />
            )}
            {!tasks.isLoading && !tasks.isError && !activeTasks.length && (
              <EmptyState
                bare
                title="Bugun uchun faol vazifa yo‘q"
                description="Yangi vazifa biriktirilganda shu yerda ko‘rinadi."
              />
            )}
            {activeTasks.length > 0 && (
              <ul className="divide-y divide-fog">
                {activeTasks.slice(0, 3).map((task) => (
                  <li
                    key={task.id}
                    className="flex items-center justify-between gap-3 py-2 first:pt-0"
                  >
                    <Link
                      to={`/employee/tasks/${task.id}`}
                      className="min-h-11 min-w-0 flex-1 py-2 text-label font-bold text-ink hover:underline"
                    >
                      {task.title}
                      <span className="mt-0.5 block truncate text-caption font-normal text-ink-600">
                        {formatDateTime(task.due_at)}
                      </span>
                    </Link>
                    <span className="shrink-0">
                      <TaskStatusBadge status={task.status} />
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </PageSection>

      <PageSection title="Ish kunlari">
        <Card>
          <CardTitle className="mb-3">Oylik davomat</CardTitle>
          <CardContent>
            <div className="mb-3 flex items-center justify-between gap-2 rounded-input bg-ice">
              <button
                aria-label="Oldingi oy"
                className="grid size-11 place-items-center rounded-input hover:bg-mist"
                onClick={() => changeMonth(-1)}
              >
                <ChevronLeft size={18} aria-hidden="true" />
              </button>
              <span aria-live="polite" className="text-label font-bold capitalize">
                {formatMonthYear(month)}
              </span>
              <button
                aria-label="Keyingi oy"
                className="grid size-11 place-items-center rounded-input hover:bg-mist disabled:text-ink-400"
                disabled={period.from >= monthBounds().from}
                onClick={() => changeMonth(1)}
              >
                <ChevronRight size={18} aria-hidden="true" />
              </button>
            </div>
            <AttendanceHistory key={period.from} period={period} limit={10} bare />
          </CardContent>
        </Card>
      </PageSection>
    </Page>
  );
}
