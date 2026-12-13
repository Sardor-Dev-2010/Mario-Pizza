/**Shared Employee Statistics: real attendance/schedule data + filters + table + CSV.*/

import { Download, Search } from "lucide-react";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { DataTable, type Column } from "@/components/data-display";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/feedback";
import { Input, Label, Select } from "@/components/ui/input";
import { employeeApi } from "@/features/employees/api/employee.api";
import type { EmployeeDirectoryRow } from "@/features/employees/types";
import { branchesApi } from "@/services/api/branches";
import { asRows } from "@/hooks";
import { formatDateTime, formatRange, todayIso } from "@/utils/format";
import { statusLabel } from "@/utils/labels";

/**Table cells use a neutral dash so a true 0 stays distinguishable from no data.*/
const NO_VALUE = "—";

const ATTENDANCE_STATUSES = [
  { value: "", label: "Barchasi" },
  { value: "PENDING", label: "Kutilmoqda" },
  { value: "OPEN", label: "Ochiq" },
  { value: "CLOSED", label: "Yopilgan / kelgan" },
  { value: "REJECTED", label: "Rad etilgan / kelmagan" },
  { value: "REVIEW", label: "Tekshiruvda" },
  { value: "NO_RECORD", label: "Davomat yozuvi yo‘q" },
];

function schedule(row: EmployeeDirectoryRow): string {
  if (!row.schedule_start) return NO_VALUE;
  const start = formatDateTime(row.schedule_start);
  const end = row.schedule_end ? formatDateTime(row.schedule_end) : "";
  return end ? formatRange(start, end) : start;
}

function downloadCsv(rows: EmployeeDirectoryRow[]) {
  if (!rows.length) return;
  const headers = [
    "Ism va familiya",
    "Filial",
    "Bo‘lim",
    "Lavozim",
    "Ish vaqti",
    "Keldi",
    "Ketdi",
    "Davomat",
    "Ish vaqti (daqiqa)",
  ];
  const value = (input: string | number | null | undefined) => JSON.stringify(input ?? "");
  const csv = [
    headers.join(","),
    ...rows.map((row) =>
      [
        value(row.full_name),
        value(row.branch),
        value(row.department),
        value(row.position),
        value(schedule(row)),
        value(row.check_in ? formatDateTime(row.check_in) : null),
        value(row.check_out ? formatDateTime(row.check_out) : null),
        value(row.attendance ?? row.latest_attendance_status),
        value(row.worked_minutes),
      ].join(","),
    ),
  ].join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `employee-statistics-${todayIso()}.csv`;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function EmployeeStatistics() {
  const [search, setSearch] = useState("");
  const [date, setDate] = useState(todayIso());
  const [branchId, setBranchId] = useState("");
  const [attendanceStatus, setAttendanceStatus] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const branches = useQuery({
    queryKey: ["branches", "list"],
    queryFn: () => branchesApi.list({ is_active: true }),
  });
  const params = {
    search: search.trim() || undefined,
    date_from: date || undefined,
    date_to: date || undefined,
    branch_id: branchId || undefined,
    attendance_status: attendanceStatus || undefined,
    page,
    page_size: pageSize,
    ordering: "full_name",
  };
  const list = useQuery({
    queryKey: ["analytics", "employee-statistics", params],
    queryFn: () => employeeApi.list(params),
    placeholderData: (previous) => previous,
  });

  const rows = list.data?.results ?? [];
  const visibleRows =
    attendanceStatus === ""
      ? rows
      : attendanceStatus === "NO_RECORD"
        ? rows.filter((row) => !(row.attendance ?? row.latest_attendance_status))
        : rows.filter(
            (row) => (row.attendance ?? row.latest_attendance_status) === attendanceStatus,
          );

  const columns: Column<EmployeeDirectoryRow>[] = [
    {
      key: "name",
      header: "Ism va familiya",
      cell: (row) => <span className="font-semibold text-ink">{row.full_name}</span>,
    },
    { key: "branch", header: "Filial", cell: (row) => row.branch ?? NO_VALUE },
    { key: "department", header: "Bo‘lim", cell: (row) => row.department ?? NO_VALUE },
    { key: "position", header: "Lavozim", cell: (row) => row.position || NO_VALUE },
    { key: "schedule", header: "Ish vaqti", cell: schedule },
    {
      key: "check_in",
      header: "Keldi",
      cell: (row) => (row.check_in ? formatDateTime(row.check_in) : NO_VALUE),
    },
    {
      key: "check_out",
      header: "Ketdi",
      cell: (row) => (row.check_out ? formatDateTime(row.check_out) : NO_VALUE),
    },
    {
      key: "attendance",
      header: "Davomat",
      cell: (row) => statusLabel(row.attendance ?? row.latest_attendance_status),
    },
  ];

  const count = list.data?.count ?? 0;
  const pageCount = Math.max(Math.ceil(count / pageSize), 1);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Xodimlar statistikasi</CardTitle>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            onClick={() => downloadCsv(visibleRows)}
            disabled={!visibleRows.length}
          >
            <Download size={18} /> Hisobotni olish
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-56 flex-1">
            <Label htmlFor="employee-stat-search">Qidiruv</Label>
            <div className="relative">
              <Search size={16} className="absolute left-3 top-3 text-ink-400" />
              <Input
                id="employee-stat-search"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                className="pl-9"
                placeholder="Ism, ID, filial, rol va ish holati"
              />
            </div>
          </div>
          <div>
            <Label htmlFor="employee-stat-date">Sana</Label>
            <Input
              id="employee-stat-date"
              type="date"
              value={date}
              onChange={(event) => {
                setDate(event.target.value);
                setPage(1);
              }}
            />
          </div>
          <div>
            <Label htmlFor="employee-stat-branch">Filial</Label>
            <Select
              id="employee-stat-branch"
              value={branchId}
              onChange={(event) => {
                setBranchId(event.target.value);
                setPage(1);
              }}
              className="w-48"
            >
              <option value="">Barchasi</option>
              {asRows(branches.data).map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="employee-stat-attendance">Davomat</Label>
            <Select
              id="employee-stat-attendance"
              value={attendanceStatus}
              onChange={(event) => {
                setAttendanceStatus(event.target.value);
                setPage(1);
              }}
              className="w-48"
            >
              {ATTENDANCE_STATUSES.map((status) => (
                <option key={status.value} value={status.value}>
                  {status.label}
                </option>
              ))}
            </Select>
          </div>
        </div>

        {list.isPending && <LoadingState />}
        {list.isError && <ErrorState error={list.error} onRetry={() => void list.refetch()} />}
        {list.data && (
          <>
            <DataTable
              columns={columns}
              rows={visibleRows}
              rowClassName={(row) => {
                const status = row.attendance ?? row.latest_attendance_status;
                if (status === "CLOSED" || status === "OPEN") return "row-tint-present";
                if (status === "REJECTED") return "row-tint-absent";
                if (status === "PENDING" || status === "REVIEW") return "row-tint-late";
                return "";
              }}
              empty={
                <EmptyState
                  title="Xodim topilmadi"
                  description="Qidiruv, sana yoki filtrlarni o‘zgartiring."
                />
              }
            />
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-fog pt-3 text-label text-ink-600">
              <span>
                {count} ta xodim · Sahifa {page} / {pageCount}
              </span>
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  disabled={page <= 1 || list.isFetching}
                  onClick={() => setPage((value) => Math.max(value - 1, 1))}
                >
                  Oldingi
                </Button>
                <Button
                  variant="secondary"
                  disabled={page >= pageCount || list.isFetching}
                  onClick={() => setPage((value) => Math.min(value + 1, pageCount))}
                >
                  Keyingi
                </Button>
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
