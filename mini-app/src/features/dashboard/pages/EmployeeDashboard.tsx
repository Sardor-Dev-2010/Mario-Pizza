/**Employee home: greeting, current shift, check-in panel, productivity and activity.*/

import { Bell, CalendarDays, Timer } from "lucide-react";
import { useQuery } from "@tanstack/react-query";

import { Card, CardContent, CardHeader, CardTitle, StatCard } from "@/components/ui/card";
import { AttendanceStatusBadge } from "@/components/ui/badge";
import { PageHeader } from "@/components/data-display";
import { ErrorState, LoadingState } from "@/components/ui/feedback";
import { CheckInPanel } from "@/features/attendance/components/CheckInPanel";
import { AttendanceHistory } from "@/features/attendance/components/AttendanceHistory";
import { useAttendanceSummary } from "@/features/attendance/hooks/useAttendance";
import { asRows } from "@/hooks";
import { productivityApi } from "@/services/api/productivity";
import { useAuthStore } from "@/stores/auth";
import { useBranchStore } from "@/stores/branch";
import { formatMinutes, formatTime } from "@/utils/format";

export function EmployeeDashboard() {
  const user = useAuthStore((s) => s.user);
  const activeBranch = useBranchStore((s) => s.activeBranchId);
  const { data: summary, isLoading, isError, error, refetch } = useAttendanceSummary();
  const productivity = useQuery({
    queryKey: ["productivity", "results", "mine"],
    queryFn: () => productivityApi.results({ page_size: 5 }),
    enabled: Boolean(user),
  });

  if (isLoading) return <LoadingState label="Bosh sahifa yuklanmoqda…" />;
  if (isError || !summary) return <ErrorState error={error} onRetry={() => void refetch()} />;

  const branchId = (summary.branch_id ?? activeBranch) as string | null;
  const results = asRows(productivity.data);
  const canCheckOut = summary.status === "OPEN";

  return (
    <section className="space-y-5">
      <PageHeader
        title={`Assalomu alaykum, ${user?.full_name?.split(" ")[0] ?? ""}`}
        description={`Bugun: ${new Intl.DateTimeFormat("uz-UZ", { day: "numeric", month: "long" }).format(new Date())} · ${summary.branch_name ?? "Filial tanlanmagan"}`}
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Joriy holat"
          value={
            <span className="text-[20px]">
              <AttendanceStatusBadge status={summary.status} />
            </span>
          }
          icon={<Timer size={16} />}
        />
        <StatCard label="Ishlangan vaqt" value={formatMinutes(summary.worked_minutes)} />
        <StatCard
          label="Keyingi smenalar"
          value={summary.upcoming_shifts}
          icon={<CalendarDays size={16} />}
        />
        <StatCard
          label="O‘qilmagan"
          value={summary.unread_notifications}
          icon={<Bell size={16} />}
          tone={summary.unread_notifications ? "brand" : "neutral"}
        />
      </div>

      <CheckInPanel
        mode={canCheckOut ? "out" : "in"}
        branchId={branchId}
        attendanceId={summary.record_id}
        shiftId={summary.shift_id}
        pending={summary.check_in_pending || summary.check_out_pending}
        branchName={summary.branch_name}
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Bugungi smena</CardTitle>
          </CardHeader>
          <CardContent>
            {summary.shift_start ? (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-label text-ink-600">Boshlanishi</p>
                  <p className="font-mono text-sub">{formatTime(summary.shift_start)}</p>
                </div>
                <div>
                  <p className="text-label text-ink-600">Tugashi</p>
                  <p className="font-mono text-sub">{formatTime(summary.shift_end)}</p>
                </div>
              </div>
            ) : (
              <p className="text-base text-ink-600">Bugun smena rejalashtirilmagan.</p>
            )}
          </CardContent>
        </Card>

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

      <Card>
        <CardHeader>
          <CardTitle>Oxirgi davomat</CardTitle>
        </CardHeader>
        <CardContent>
          <AttendanceHistory limit={5} />
        </CardContent>
      </Card>
    </section>
  );
}
