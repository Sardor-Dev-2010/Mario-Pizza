/**Employee 360 history sections: attendance, shifts, breaks, productivity, activity.*/

import { Activity, CalendarClock, Coffee, Gauge, History, Timer, XCircle } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DataTable, type Column } from "@/components/data-display";
import { EmptyState, ErrorState } from "@/components/ui/feedback";
import { AttendanceStatusBadge, StatusBadge } from "@/components/ui/badge";
import { formatDate, formatMinutes, formatTime, EMPTY_TEXT, formatRange } from "@/utils/format";
import { statusLabel } from "@/utils/labels";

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
  count,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  count?: number;
  children: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="flex h-9 w-9 items-center justify-center rounded-input bg-mist text-brand-600"
          >
            {icon}
          </span>
          <CardTitle>{title}</CardTitle>
        </div>
        {count !== undefined && (
          <span className="text-caption tabular-nums text-ink-600">{count} ta yozuv</span>
        )}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

export type HistorySectionKey = "attendance" | "shifts" | "breaks" | "productivity" | "activity";

export function EmployeeHistorySections({
  employeeId,
  params,
  only,
}: {
  employeeId: string;
  params: EmployeeHistoryParams;
  /**Render a single section (detail tabs) or all of them (legacy view).*/
  only?: HistorySectionKey[];
}) {
  const show = (key: HistorySectionKey) => !only || only.includes(key);
  const attendance = useEmployeeAttendance(employeeId, params);
  const shifts = useEmployeeShifts(employeeId, params);
  const breaks = useEmployeeBreaks(employeeId, params);
  const productivity = useEmployeeProductivity(employeeId, params);
  const activity = useEmployeeActivity(employeeId);

  const attendanceColumns: Column<EmployeeAttendanceRow>[] = [
    { key: "date", header: "Sana", cell: (row) => formatDate(row.work_date) },
    {
      key: "branch",
      header: "Filial",
      hideOnMobile: true,
      cell: (row) => row.branch_name,
    },
    {
      key: "shift",
      header: "Smena",
      hideOnMobile: true,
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
      hideOnMobile: true,
      cell: (row) => formatMinutes(row.break_minutes),
      numeric: true,
    },
    {
      key: "late",
      header: "Kechikish",
      hideOnMobile: true,
      cell: (row) => formatMinutes(row.late_minutes),
      numeric: true,
    },
    {
      key: "status",
      header: "Holat",
      cell: (row) => <AttendanceStatusBadge status={row.status} />,
    },
  ];

  const shiftColumns: Column<EmployeeShiftRow>[] = [
    { key: "date", header: "Sana", cell: (row) => formatDate(row.start) },
    {
      key: "time",
      header: "Vaqt",
      cell: (row) => formatRange(formatTime(row.start), formatTime(row.end)),
    },
    { key: "branch", header: "Filial", hideOnMobile: true, cell: (row) => row.branch_name },
    {
      key: "status",
      header: "Holat",
      cell: (row) => (
        <StatusBadge
          tone={row.status === "SCHEDULED" ? "info" : "off"}
          icon={
            row.status === "SCHEDULED" ? (
              <CalendarClock size={14} aria-hidden="true" />
            ) : (
              <XCircle size={14} aria-hidden="true" />
            )
          }
        >
          {row.status === "SCHEDULED"
            ? "Rejalashtirilgan"
            : row.status === "CANCELLED"
              ? "Bekor qilingan"
              : statusLabel(row.status)}
        </StatusBadge>
      ),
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
    {
      key: "type",
      header: "Turi",
      cell: (row) => (
        <StatusBadge tone={row.is_paid ? "info" : "off"}>
          {row.is_paid ? "Haqli" : "Haqsiz"}
        </StatusBadge>
      ),
    },
    {
      key: "session",
      header: "Sessiya",
      hideOnMobile: true,
      cell: (row) => <span className="font-mono text-label">{row.attendance.slice(0, 8)}</span>,
    },
  ];

  const productivityColumns: Column<EmployeeProductivityRow>[] = [
    { key: "metric", header: "Ko‘rsatkich", cell: (row) => row.metric_name },
    {
      key: "period",
      header: "Davr",
      hideOnMobile: true,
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
    {
      key: "at",
      header: "Vaqt",
      cell: (row) => (
        <span className="whitespace-nowrap font-mono text-label">
          {formatDate(row.at)} {formatTime(row.at)}
        </span>
      ),
    },
    { key: "event", header: "Hodisa", cell: (row) => row.label },
    { key: "source", header: "Manba", hideOnMobile: true, cell: (row) => row.source },
  ];

  return (
    <div className="space-y-4">
      {show("attendance") && (
        <Section
          title="Davomat tarixi"
          icon={<History size={18} aria-hidden="true" />}
          count={attendance.data?.results.length}
        >
          {attendance.isError && (
            <ErrorState error={attendance.error} onRetry={() => void attendance.refetch()} />
          )}
          {!attendance.isError && (
            <DataTable
              bare
              loading={attendance.isLoading}
              columns={attendanceColumns}
              rows={attendance.data?.results ?? []}
              caption="Davomat tarixi"
              empty={
                <EmptyState title="Davomat yo‘q" description="Tanlangan davrda yozuv topilmadi." />
              }
            />
          )}
        </Section>
      )}

      {show("shifts") && (
        <Section
          title="Smenalar tarixi"
          icon={<Timer size={18} aria-hidden="true" />}
          count={shifts.data?.results.length}
        >
          {shifts.isError && (
            <ErrorState error={shifts.error} onRetry={() => void shifts.refetch()} />
          )}
          {!shifts.isError && (
            <DataTable
              bare
              loading={shifts.isLoading}
              columns={shiftColumns}
              rows={shifts.data?.results ?? []}
              caption="Smenalar tarixi"
              empty={
                <EmptyState title="Smena yo‘q" description="Tanlangan davrda smena topilmadi." />
              }
            />
          )}
        </Section>
      )}

      {show("breaks") && (
        <Section
          title="Tanaffuslar tarixi"
          icon={<Coffee size={18} aria-hidden="true" />}
          count={breaks.data?.results.length}
        >
          {breaks.isError && (
            <ErrorState error={breaks.error} onRetry={() => void breaks.refetch()} />
          )}
          {!breaks.isError && (
            <DataTable
              bare
              loading={breaks.isLoading}
              columns={breakColumns}
              rows={breaks.data?.results ?? []}
              caption="Tanaffuslar tarixi"
              empty={
                <EmptyState
                  title="Tanaffus yo‘q"
                  description="Tanlangan davrda tanaffus yozilmagan."
                />
              }
            />
          )}
        </Section>
      )}

      {show("productivity") && (
        <Section
          title="Unumdorlik"
          icon={<Gauge size={18} aria-hidden="true" />}
          count={productivity.data?.results.length}
        >
          {productivity.isError && (
            <ErrorState error={productivity.error} onRetry={() => void productivity.refetch()} />
          )}
          {!productivity.isError && (
            <DataTable
              bare
              loading={productivity.isLoading}
              columns={productivityColumns}
              rows={productivity.data?.results ?? []}
              caption="Unumdorlik ko‘rsatkichlari"
              empty={
                <EmptyState
                  title="Ko‘rsatkich yo‘q"
                  description="Bu davrda hisoblangan natija mavjud emas."
                />
              }
            />
          )}
        </Section>
      )}

      {show("activity") && (
        <Section
          title="Faoliyat vaqti"
          icon={<Activity size={18} aria-hidden="true" />}
          count={activity.data?.length}
        >
          {activity.isError && (
            <ErrorState error={activity.error} onRetry={() => void activity.refetch()} />
          )}
          {!activity.isError && (
            <DataTable
              bare
              loading={activity.isLoading}
              columns={activityColumns}
              rows={(activity.data ?? []).map((item, index) => ({
                id: `${item.type}-${index}`,
                ...item,
              }))}
              caption="Faoliyat vaqti"
              empty={
                <EmptyState title="Hodisa yo‘q" description="Hali kuzatiladigan faoliyat yo‘q." />
              }
            />
          )}
        </Section>
      )}
    </div>
  );
}
