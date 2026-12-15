/**Employee directory table with server-provided pagination.*/

import { Link } from "react-router-dom";

import { panelForRole } from "@/app/guards/panel";
import { DataTable, type Column } from "@/components/data-display";
import { AttendanceStatusBadge, RoleBadge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAuthStore } from "@/stores/auth";
import { formatDate, formatMinutes, initials, EMPTY_TEXT } from "@/utils/format";

import type { EmployeeDirectoryRow } from "../types";

export function EmployeeTable({
  rows,
  page,
  count,
  pageSize,
  onPageChange,
}: {
  rows: EmployeeDirectoryRow[];
  page: number;
  count: number;
  pageSize: number;
  onPageChange: (page: number) => void;
}) {
  const role = useAuthStore((s) => s.user?.role);
  const panel = panelForRole(role);
  const columns: Column<EmployeeDirectoryRow>[] = [
    {
      key: "employee",
      header: "Xodim",
      cell: (row) => (
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-pill bg-powder text-caption font-bold text-ink">
            {initials(row.full_name)}
          </span>
          <div className="min-w-0">
            <Link
              to={`/${panel}/employees/${row.employee_id}`}
              className="inline-flex min-h-11 items-center font-semibold text-brand-600 hover:underline md:min-h-6"
            >
              {row.full_name}
            </Link>
            <p className="truncate font-mono text-caption text-ink-600">
              {row.employee_id.slice(0, 8)}
            </p>
          </div>
        </div>
      ),
    },
    { key: "role", header: "Rol", cell: (row) => <RoleBadge role={row.role} /> },
    {
      key: "branch",
      header: "Filial",
      cell: (row) => row.branches.map((branch) => branch.name).join(", ") || EMPTY_TEXT,
    },
    {
      key: "status",
      header: "Ish holati",
      cell: (row) => (
        <StatusBadge
          tone={
            row.employment_status === "ACTIVE"
              ? "present"
              : row.employment_status === "SUSPENDED"
                ? "late"
                : "off"
          }
        >
          {{
            ACTIVE: "Faol",
            INACTIVE: "Faol emas",
            SUSPENDED: "To‘xtatilgan",
            TERMINATED: "Ishdan chiqarilgan",
          }[row.employment_status] ?? row.employment_status}
        </StatusBadge>
      ),
    },
    {
      key: "attendance",
      header: "Oxirgi davomat",
      cell: (row) =>
        row.latest_attendance_status ? (
          <AttendanceStatusBadge status={row.latest_attendance_status as never} />
        ) : (
          EMPTY_TEXT
        ),
    },
    {
      key: "worked",
      header: "Ish vaqti",
      cell: (row) => formatMinutes(row.worked_minutes),
      numeric: true,
    },
    { key: "joined", header: "Qo‘shilgan", cell: (row) => formatDate(row.date_joined) },
  ];

  const totalPages = Math.max(1, Math.ceil(count / pageSize));
  return (
    <div className="space-y-3">
      <DataTable columns={columns} rows={rows} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-label text-ink-600">
          {count} ta xodim · Sahifa {page} / {totalPages}
        </span>
        {count > pageSize && (
          <div className="flex gap-2">
            <Button variant="secondary" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
              Oldingi
            </Button>
            <Button
              variant="secondary"
              disabled={page >= totalPages}
              onClick={() => onPageChange(page + 1)}
            >
              Keyingi
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
