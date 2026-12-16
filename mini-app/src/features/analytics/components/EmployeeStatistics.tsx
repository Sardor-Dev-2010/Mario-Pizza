/**Shared Employee Statistics: real attendance/schedule data + filters + table + CSV.*/

import { Download, Search } from "lucide-react";
import { useState, type InputHTMLAttributes } from "react";
import { useQuery } from "@tanstack/react-query";

import { DataTable, type Column } from "@/components/data-display";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, ErrorState } from "@/components/ui/feedback";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { Pagination } from "@/components/ui/pagination";
import { employeeApi } from "@/features/employees/api/employee.api";
import type { EmployeeDirectoryRow } from "@/features/employees/types";
import { branchesApi } from "@/services/api/branches";
import { asRows } from "@/hooks";
import { formatDateTime, formatRange, todayIso, NO_VALUE } from "@/utils/format";
import { statusLabel } from "@/utils/labels";
import { csvCell } from "@/utils/csv";

const ATTENDANCE_STATUSES = [
  { value: "", label: "Barchasi" },
  { value: "PENDING", label: "Kutilmoqda" },
  { value: "OPEN", label: "Ochiq" },
  { value: "CLOSED", label: "Yopilgan / kelgan" },
  { value: "REJECTED", label: "Rad etilgan" },
  { value: "REVIEW", label: "Tekshiruvda" },
  { value: "NO_RECORD", label: "Davomat yozuvi yo‘q" },
];

/**Forwards the id/aria props Field injects onto the real input inside the icon wrapper.*/
function SearchInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="relative">
      <Search size={16} aria-hidden="true" className="absolute left-3 top-3 text-ink-400" />
      <Input {...props} className="pl-9" />
    </div>
  );
}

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
  const csv = [
    headers.join(","),
    ...rows.map((row) =>
      [
        row.full_name,
        row.branch,
        row.department,
        row.position,
        schedule(row),
        row.check_in ? formatDateTime(row.check_in) : null,
        row.check_out ? formatDateTime(row.check_out) : null,
        row.attendance ?? row.latest_attendance_status,
        row.worked_minutes,
      ]
        .map(csvCell)
        .join(","),
    ),
  ].join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `employee-statistics-${todayIso()}.csv`;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function EmployeeStatistics({ initialBranch = "" }: { initialBranch?: string }) {
  const [search, setSearch] = useState("");
  const [date, setDate] = useState(todayIso());
  const [branchId, setBranchId] = useState(initialBranch);
  const [attendanceStatus, setAttendanceStatus] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const branches = useQuery({
    queryKey: ["branches", "list", { is_active: true }],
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

  const hasFilters = Boolean(search.trim() || branchId || attendanceStatus || date !== todayIso());
  const resetFilters = () => {
    setSearch("");
    setDate(todayIso());
    setBranchId(initialBranch);
    setAttendanceStatus("");
    setPage(1);
  };

  const columns: Column<EmployeeDirectoryRow>[] = [
    {
      key: "name",
      header: "Ism va familiya",
      cell: (row) => <span className="font-semibold text-ink">{row.full_name}</span>,
    },
    { key: "branch", header: "Filial", cell: (row) => row.branch ?? NO_VALUE },
    {
      key: "department",
      header: "Bo‘lim",
      hideOnMobile: true,
      cell: (row) => row.department ?? NO_VALUE,
    },
    {
      key: "position",
      header: "Lavozim",
      hideOnMobile: true,
      cell: (row) => row.position || NO_VALUE,
    },
    { key: "schedule", header: "Ish vaqti", hideOnMobile: true, cell: schedule },
    {
      key: "check_in",
      header: "Keldi",
      cell: (row) =>
        row.check_in ? (
          <span className="font-mono text-label tabular-nums">{formatDateTime(row.check_in)}</span>
        ) : (
          NO_VALUE
        ),
    },
    {
      key: "check_out",
      header: "Ketdi",
      cell: (row) =>
        row.check_out ? (
          <span className="font-mono text-label tabular-nums">{formatDateTime(row.check_out)}</span>
        ) : (
          NO_VALUE
        ),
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
      <CardHeader className="flex-wrap">
        <div className="min-w-0">
          <CardTitle>Xodimlar statistikasi</CardTitle>
          <p className="mt-1 text-caption text-ink-600">
            Kunlik davomat, smena va ish vaqti bir jadvalda.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {hasFilters && (
            <Button variant="ghost" size="sm" onClick={resetFilters}>
              Tozalash
            </Button>
          )}
          <Button
            variant="secondary"
            size="sm"
            onClick={() => downloadCsv(visibleRows)}
            disabled={!visibleRows.length}
          >
            <Download size={16} aria-hidden="true" /> Hisobotni olish
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-[2fr_1fr_1fr_1fr] [&>*]:min-w-0">
          <Field
            label="Qidiruv"
            htmlFor="employee-stat-search"
            hint="Ism, ID, filial, rol yoki ish holati bo‘yicha."
          >
            <SearchInput
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Ism yoki ID"
            />
          </Field>
          <Field label="Sana" htmlFor="employee-stat-date">
            <Input
              type="date"
              value={date}
              onChange={(event) => {
                setDate(event.target.value);
                setPage(1);
              }}
            />
          </Field>
          <Field label="Filial" htmlFor="employee-stat-branch">
            <Select
              value={branchId}
              onChange={(event) => {
                setBranchId(event.target.value);
                setPage(1);
              }}
              className="w-full"
            >
              <option value="">Barchasi</option>
              {asRows(branches.data).map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Davomat" htmlFor="employee-stat-attendance">
            <Select
              value={attendanceStatus}
              onChange={(event) => {
                setAttendanceStatus(event.target.value);
                setPage(1);
              }}
              className="w-full"
            >
              {ATTENDANCE_STATUSES.map((status) => (
                <option key={status.value} value={status.value}>
                  {status.label}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        {list.isError ? (
          <ErrorState error={list.error} onRetry={() => void list.refetch()} />
        ) : (
          <>
            <DataTable
              bare
              loading={list.isPending}
              caption="Xodimlar statistikasi"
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
                  action={
                    hasFilters ? (
                      <Button variant="secondary" onClick={resetFilters}>
                        Filtrlarni tozalash
                      </Button>
                    ) : undefined
                  }
                />
              }
            />
            {list.data && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-fog pt-3">
                <span className="text-label tabular-nums text-ink-600">
                  {count} ta xodim · Sahifa {page} / {pageCount}
                </span>
                <Pagination
                  page={page}
                  hasNext={page < pageCount}
                  hasPrevious={page > 1}
                  totalPages={pageCount}
                  onChange={setPage}
                  label="Xodimlar statistikasi sahifalari"
                />
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
