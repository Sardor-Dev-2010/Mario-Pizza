/**Employee 360 history sections: attendance, shifts, breaks, productivity, activity.*/

import { Activity, Coffee, Gauge, History, Timer } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DataTable, type Column } from "@/components/data-display";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/feedback";
import { AttendanceStatusBadge } from "@/components/ui/badge";
import { formatDate, formatMinutes, formatTime, EMPTY_TEXT, formatRange } from "@/utils/format";

import {
  useEmployeeActivity,
  useEmployeeAttendance,
  useEmployeeBreaks,
  useEmployeeProductivity,
  useEmployeeShifts,
} from "../hooks/employee.queries";
import type {
  EmployeeActivityItem,
  EmployeeAttendanceRow,
  EmployeeBreakRow,
  EmployeeHistoryParams,
  EmployeeProductivityRow,
  EmployeeShiftRow,
} from "../types";

function Section({
  title,
  icon,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {icon}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

export function EmployeeHistorySections({
  employeeId,
  params,
}: {
  employeeId: string;
  params: EmployeeHistoryParams;
}) {
  const attendance = useEmployeeAttendance(employeeId, params);
  const shifts = useEmployeeShifts(employeeId, params);
  const breaks = useEmployeeBreaks(employeeId, params);
  const productivity = useEmployeeProductivity(employeeId, params);
  const activity = useEmployeeActivity(employeeId);

  const attendanceColumns: Column<EmployeeAttendanceRow>[] = [
    { key: "date", header: "Sana", cell: (row) => formatDate(row.work_date) },
    { key: "branch", header: "Filial", cell: (row) => row.branch_name },
    {
      key: "shift",
      header: "Smena",
      cell: (row) =>
        row.shift_start
          ? formatRange(formatTime(row.shift_start), formatTime(row.shift_end))
          : EMPTY_TEXT,
    },
    { key: "in", header: "Kelish", cell: (row) => formatTime(row.check_in) },
    { key: "out", header: "Ketish", cell: (row) => formatTime(row.check_out) },
    {
      key: "worked",
      header: "Ish vaqti",
      cell: (row) => formatMinutes(row.worked_minutes),
      numeric: true,
    },
    {
      key: "break",
      header: "Tanaffus",
      cell: (row) => formatMinutes(row.break_minutes),
      numeric: true,
    },
    {
      key: "late",
      header: "Kechikish",
      cell: (row) => formatMinutes(row.late_minutes),
      numeric: true,
    },
    {
      key: "status",
      header: "Holat",
      cell: (row) => <AttendanceStatusBadge status={row.status as never} />,
    },
  ];

  const shiftColumns: Column<EmployeeShiftRow>[] = [
    { key: "date", header: "Sana", cell: (row) => formatDate(row.start) },
    {
      key: "time",
      header: "Vaqt",
      cell: (row) => formatRange(formatTime(row.start), formatTime(row.end)),
    },
    { key: "branch", header: "Filial", cell: (row) => row.branch_name },
    {
      key: "status",
      header: "Holat",
      cell: (row) => (row.status === "SCHEDULED" ? "Rejalashtirilgan" : "Bekor qilingan"),
    },
  ];

  const breakColumns: Column<EmployeeBreakRow>[] = [
    { key: "start", header: "Boshlanishi", cell: (row) => formatTime(row.start_at) },
    { key: "end", header: "Tugashi", cell: (row) => formatTime(row.end_at) },
    {
      key: "duration",
      header: "Davomiyligi",
      cell: (row) => formatMinutes(row.duration_minutes),
      numeric: true,
    },
    { key: "type", header: "Turi", cell: (row) => (row.is_paid ? "Haqli" : "Haqsiz") },
    { key: "session", header: "Sessiya", cell: (row) => row.attendance.slice(0, 8) },
  ];

  const productivityColumns: Column<EmployeeProductivityRow>[] = [
    { key: "metric", header: "Ko‘rsatkich", cell: (row) => row.metric_name },
    {
      key: "period",
      header: "Davr",
      cell: (row) => formatRange(formatDate(row.period_start), formatDate(row.period_end)),
    },
    {
      key: "value",
      header: "Qiymat",
      cell: (row) => <span className="font-mono">{row.value}</span>,
      numeric: true,
    },
  ];

  const activityColumns: Column<EmployeeActivityItem>[] = [
    { key: "at", header: "Vaqt", cell: (row) => formatDate(row.at) + " " + formatTime(row.at) },
    { key: "event", header: "Hodisa", cell: (row) => row.label },
    { key: "source", header: "Manba", cell: (row) => row.source },
  ];

  return (
    <div className="space-y-4">
      <Section title="Davomat tarixi" icon={<History size={18} className="text-ink-600" />}>
        {attendance.isLoading && <LoadingState />}
        {attendance.isError && (
          <ErrorState error={attendance.error} onRetry={() => void attendance.refetch()} />
        )}
        {!attendance.isLoading && !attendance.isError && (
          <DataTable
            columns={attendanceColumns}
            rows={attendance.data?.results ?? []}
            empty={
              <EmptyState title="Davomat yo‘q" description="Tanlangan davrda yozuv topilmadi." />
            }
          />
        )}
      </Section>

      <Section title="Smenalar tarixi" icon={<Timer size={18} className="text-ink-600" />}>
        {shifts.isLoading && <LoadingState />}
        {shifts.isError && (
          <ErrorState error={shifts.error} onRetry={() => void shifts.refetch()} />
        )}
        {!shifts.isLoading && !shifts.isError && (
          <DataTable
            columns={shiftColumns}
            rows={shifts.data?.results ?? []}
            empty={
              <EmptyState title="Smena yo‘q" description="Tanlangan davrda smena topilmadi." />
            }
          />
        )}
      </Section>

      <Section title="Tanaffuslar tarixi" icon={<Coffee size={18} className="text-ink-600" />}>
        {breaks.isLoading && <LoadingState />}
        {breaks.isError && (
          <ErrorState error={breaks.error} onRetry={() => void breaks.refetch()} />
        )}
        {!breaks.isLoading && !breaks.isError && (
          <DataTable
            columns={breakColumns}
            rows={breaks.data?.results ?? []}
            empty={
              <EmptyState
                title="Tanaffus yo‘q"
                description="Tanlangan davrda tanaffus yozilmagan."
              />
            }
          />
        )}
      </Section>

      <Section title="Unumdorlik" icon={<Gauge size={18} className="text-ink-600" />}>
        {productivity.isLoading && <LoadingState />}
        {productivity.isError && (
          <ErrorState error={productivity.error} onRetry={() => void productivity.refetch()} />
        )}
        {!productivity.isLoading && !productivity.isError && (
          <DataTable
            columns={productivityColumns}
            rows={productivity.data?.results ?? []}
            empty={
              <EmptyState
                title="Ko‘rsatkich yo‘q"
                description="Bu davrda hisoblangan natija mavjud emas."
              />
            }
          />
        )}
      </Section>

      <Section title="Faoliyat vaqti" icon={<Activity size={18} className="text-ink-600" />}>
        {activity.isLoading && <LoadingState />}
        {activity.isError && (
          <ErrorState error={activity.error} onRetry={() => void activity.refetch()} />
        )}
        {!activity.isLoading && !activity.isError && (
          <DataTable
            columns={activityColumns}
            rows={(activity.data ?? []).map((item, index) => ({
              id: `${item.type}-${index}`,
              ...item,
            }))}
            empty={
              <EmptyState title="Hodisa yo‘q" description="Hali kuzatiladigan faoliyat yo‘q." />
            }
          />
        )}
      </Section>
    </div>
  );
}
