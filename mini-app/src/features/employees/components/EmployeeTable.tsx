/**Employee directory table with server-provided pagination.*/

import { CheckCircle2, Clock3, ListPlus, MinusCircle, XCircle } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";

import { panelForRole } from "@/app/guards/panel";
import { DataTable, type Column } from "@/components/data-display";
import { AttendanceStatusBadge, RoleBadge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Pagination } from "@/components/ui/pagination";
import { useAuthStore } from "@/stores/auth";
import { formatDate, formatMinutes, initials, EMPTY_TEXT } from "@/utils/format";

import { AssignTaskDialog } from "./AssignTaskDialog";
import type { EmployeeDirectoryRow, EmploymentStatus } from "../types";

const EMPLOYMENT: Record<
  EmploymentStatus,
  { tone: "present" | "late" | "off" | "absent"; icon: React.ReactNode }
> = {
  ACTIVE: { tone: "present", icon: <CheckCircle2 size={14} aria-hidden="true" /> },
  INACTIVE: { tone: "off", icon: <MinusCircle size={14} aria-hidden="true" /> },
  SUSPENDED: { tone: "late", icon: <Clock3 size={14} aria-hidden="true" /> },
  TERMINATED: { tone: "absent", icon: <XCircle size={14} aria-hidden="true" /> },
};

const EMPLOYMENT_LABELS: Record<EmploymentStatus, string> = {
  ACTIVE: "Faol",
  INACTIVE: "Faol emas",
  SUSPENDED: "To‘xtatilgan",
  TERMINATED: "Ishdan chiqarilgan",
};

export function EmployeeTable({
  rows,
  page,
  count,
  pageSize,
  onPageChange,
  entityLabel = "Xodim",
}: {
  rows: EmployeeDirectoryRow[];
  page: number;
  count: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  entityLabel?: string;
}) {
  const role = useAuthStore((s) => s.user?.role);
  const panel = panelForRole(role);
  const [taskTarget, setTaskTarget] = useState<EmployeeDirectoryRow | null>(null);
  const columns: Column<EmployeeDirectoryRow>[] = [
    {
      key: "employee",
      header: entityLabel,
      cell: (row) => (
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-pill bg-powder text-label font-bold text-brand-700"
          >
            {initials(row.full_name)}
          </span>
          <div className="min-w-0">
            <Link
              to={`/${panel}/employees/${row.employee_id}`}
              className="inline-flex min-h-11 min-w-11 items-center font-semibold text-brand-600 hover:underline"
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
      cell: (row) => (
        <span className="block break-words">
          {row.branches.map((branch) => branch.name).join(", ") || EMPTY_TEXT}
        </span>
      ),
    },
    {
      key: "status",
      header: "Ish holati",
      cell: (row) => (
        <StatusBadge
          tone={EMPLOYMENT[row.employment_status]?.tone ?? "off"}
          icon={EMPLOYMENT[row.employment_status]?.icon}
        >
          {EMPLOYMENT_LABELS[row.employment_status] ?? row.employment_status}
        </StatusBadge>
      ),
    },
    {
      key: "attendance",
      header: "Oxirgi davomat",
      cell: (row) =>
        row.latest_attendance_status ? (
          <AttendanceStatusBadge status={row.latest_attendance_status} />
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
    {
      key: "joined",
      header: "Qo‘shilgan",
      hideOnMobile: true,
      cell: (row) => formatDate(row.date_joined),
    },
    {
      key: "actions",
      header: "Harakatlar",
      cell: (row) => (
        <Button
          size="sm"
          variant="secondary"
          onClick={() => setTaskTarget(row)}
          aria-label={`${row.full_name} ga vazifa biriktirish`}
        >
          <ListPlus size={16} aria-hidden="true" /> Vazifa
        </Button>
      ),
    },
  ];

  const totalPages = Math.max(1, Math.ceil(count / pageSize));
  return (
    <div className="space-y-3">
      <DataTable
        bare
        columns={columns}
        rows={rows}
        caption="Xodimlar ro‘yxati: ism, rol, filial, holat va ish vaqti"
      />
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-fog pt-3">
        <span className="text-label text-ink-600">
          <span className="font-semibold tabular-nums text-ink">{count}</span> ta xodim
        </span>
        {totalPages > 1 && (
          <Pagination
            page={page}
            hasNext={page < totalPages}
            hasPrevious={page > 1}
            onChange={onPageChange}
            totalPages={totalPages}
          />
        )}
      </div>
      {taskTarget && (
        <AssignTaskDialog
          open={Boolean(taskTarget)}
          onClose={() => setTaskTarget(null)}
          employeeId={taskTarget.employee_id}
          employeeName={taskTarget.full_name}
          branchId={taskTarget.branches[0]?.id}
        />
      )}
    </div>
  );
}
