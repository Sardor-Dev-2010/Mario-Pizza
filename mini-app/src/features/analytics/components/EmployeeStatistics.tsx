/**Shared Employee Statistics: real attendance/schedule data + filters + table + CSV.*/

import { Download, Search } from "lucide-react";
import { useState, type InputHTMLAttributes } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";

import { panelForRole } from "@/app/guards/panel";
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
import { formatDateTime, formatMinutes, formatRange, todayIso, NO_VALUE } from "@/utils/format";
import { statusLabel } from "@/utils/labels";
import { buildXlsx, type CellValue } from "@/utils/xlsx";
import { useAuthStore } from "@/stores/auth";
import { toast } from "@/stores/ui";
import { saveFile } from "@/utils/download";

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
  if (row.schedule_start) {
    const start = formatDateTime(row.schedule_start);
    const end = row.schedule_end ? formatDateTime(row.schedule_end) : "";
    return end ? formatRange(start, end) : start;
  }
  if (row.work_start) {
    return row.work_end ? `${row.work_start} – ${row.work_end}` : row.work_start;
  }
  return NO_VALUE;
}

async function downloadExcel(rows: EmployeeDirectoryRow[]) {
  if (!rows.length) return;
  const headers = [
    "Ism va familiya",
    "Filial",
    "Bo‘lim",
    "Lavozim",
    "Ish vaqti",
    "Keldi",
    "Kechikish (daq)",
    "Ketdi",
    "Davomat",
    "Ish vaqti (daqiqa)",
  ];
  const blob = buildXlsx({
    name: "Xodimlar statistikasi",
    headers,
    rows: rows.map(
      (row) =>
        [
          row.full_name,
          row.branch,
          row.department,
          row.position,
          schedule(row),
          row.check_in ? formatDateTime(row.check_in) : "",
          Number(row.late_minutes ?? 0),
          row.check_out ? formatDateTime(row.check_out) : "",
          row.attendance ?? row.latest_attendance_status,
          row.worked_minutes,
        ] as CellValue[],
    ),
  });
  const result = await saveFile(blob, `xodimlar-statistikasi-${todayIso()}.xlsx`);
  if (result === "shared") toast.success("Excel hisobot ulashildi.");
  else if (result === "downloaded") toast.success("Excel hisobot yuklab olindi.");
}

export function EmployeeStatistics({ initialBranch = "" }: { initialBranch?: string }) {
  const role = useAuthStore((s) => s.user?.role);
  const panel = panelForRole(role);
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
    is_active: true,
    employment_status: "ACTIVE",
    page,
    page_size: pageSize,
    ordering: "full_name",
  };
  const list = useQuery({
    queryKey: ["analytics", "employee-statistics", params],
    queryFn: () => employeeApi.list(params),
    placeholderData: (previous) => previous,
  });

  // This table is a workforce roster: only active EMPLOYEE-role staff belong in it.
  // Owners, managers, and deactivated accounts are excluded.
  const isEmployeeRow = (row: EmployeeDirectoryRow) =>
    (row.role ?? "").toUpperCase() === "EMPLOYEE" &&
    row.is_active !== false &&
    row.employment_status === "ACTIVE";
  const rows = (list.data?.results ?? []).filter(isEmployeeRow);
  const matchesAttendance = (row: EmployeeDirectoryRow) =>
    attendanceStatus === ""
      ? true
      : attendanceStatus === "NO_RECORD"
        ? !(row.attendance ?? row.latest_attendance_status)
        : (row.attendance ?? row.latest_attendance_status) === attendanceStatus;
  const visibleRows = rows.filter(matchesAttendance);

  /**The export always covers the whole filtered set, not just this page.*/
  const [exporting, setExporting] = useState(false);
  async function exportAllRows() {
    setExporting(true);
    try {
      const all: EmployeeDirectoryRow[] = [];
      let nextPage = 1;
      for (;;) {
        const response = await employeeApi.list({ ...params, page: nextPage, page_size: 100 });
        all.push(...response.results.filter(isEmployeeRow));
        if (!response.next) break;
        nextPage += 1;
      }
      await downloadExcel(all.filter(matchesAttendance));
    } catch {
      toast.error("Hisobot tayyorlanmadi. Qaytadan urinib ko‘ring.");
    } finally {
      setExporting(false);
    }
  }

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
      cell: (row) => (
        <Link
          to={`/${panel}/employees/${row.employee_id}`}
          className="inline-flex min-h-11 items-center font-semibold text-brand-600 hover:underline"
        >
          {row.full_name}
        </Link>
      ),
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
      key: "late_minutes",
      header: "Kechikish",
      cell: (row) => {
        const mins = Number(row.late_minutes ?? 0);
        if (mins > 0) {
          return (
            <span className="font-semibold text-late tabular-nums">{formatMinutes(mins)}</span>
          );
        }
        return row.check_in ? (
          <span className="text-present">O‘z vaqtida</span>
        ) : (
          NO_VALUE
        );
      },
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

  // Count what the table actually shows: other roles are excluded by the
  // workforce filter, so a raw backend count would be misleading.
  const count = visibleRows.length;
  const pageCount = Math.max(Math.ceil(count / pageSize), 1);

  return (
    <Card className="p-4 md:p-5">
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
            onClick={() => void exportAllRows()}
            loading={exporting}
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
              placeholder="Ism yoki ID…"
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
