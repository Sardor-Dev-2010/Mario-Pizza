/**Day-off management for OWNER/MANAGER: scoped list, review and self-service create (Phase 22).*/

import { CalendarDays, Plus } from "lucide-react";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { DataTable, PageHeader, type Column } from "@/components/data-display";
import { AnalyticsLink } from "@/features/analytics/components/AnalyticsLink";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/feedback";
import { FieldError, Input, Label, Select } from "@/components/ui/input";
import { asRows, useDebounced } from "@/hooks";
import { branchesApi } from "@/services/api/branches";
import { dayOffsApi, type DayOffParams } from "@/services/api/dayoffs";
import { departmentsApi } from "@/services/api/departments";
import { employeeApi } from "@/features/employees/api/employee.api";
import { errorMessage } from "@/services/api/client";
import { useAuthStore } from "@/stores/auth";
import { toast } from "@/stores/ui";
import type { DayOff, DayOffStatus } from "@/types/api";

import { DayOffStatusBadge } from "../components/dayOffBadges";
import { DAY_OFF_STATUS_LABELS, DAY_OFF_TYPE_LABELS } from "../components/dayOffLabels";

interface DayOffForm {
  employee: string;
  branch: string;
  start_date: string;
  end_date: string;
  day_off_type: string;
  reason: string;
}

const EMPTY_FORM: DayOffForm = {
  employee: "",
  branch: "",
  start_date: "",
  end_date: "",
  day_off_type: "REGULAR",
  reason: "",
};

const ACTION_LABELS: Record<"approve" | "reject" | "cancel", string> = {
  approve: "Tasdiqlash",
  reject: "Rad etish",
  cancel: "Bekor qilish",
};

import { humanizedCopy } from "@/utils/copy";

export function DayOffsPage() {
  const role = useAuthStore((s) => s.user?.role);
  const isManager = role === "MANAGER";
  const queryClient = useQueryClient();

  const [params, setParams] = useState<DayOffParams>({
    page: 1,
    page_size: 20,
    ordering: "-start_date",
  });
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<DayOff | null>(null);
  const [form, setForm] = useState<DayOffForm>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [acting, setActing] = useState<{
    row: DayOff;
    action: "approve" | "reject" | "cancel";
  } | null>(null);

  const debouncedSearch = useDebounced(params.search ?? "", 300);
  const dayOffs = useQuery({
    queryKey: ["dayOffs", "list", { ...params, search: debouncedSearch || undefined }],
    queryFn: () => dayOffsApi.list({ ...params, search: debouncedSearch || undefined }),
  });
  const branches = useQuery({
    queryKey: ["branches", "list"],
    queryFn: () => branchesApi.list({ is_active: true }),
  });
  const departments = useQuery({
    queryKey: ["departments", "list"],
    queryFn: () => departmentsApi.list({ page_size: 100, is_active: true }),
  });
  const employees = useQuery({
    queryKey: ["employees", "directory", { branch_id: params.branch_id }],
    queryFn: () =>
      employeeApi.list({
        ...(params.branch_id ? { branch_id: params.branch_id } : {}),
        page_size: 100,
      } as never),
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["dayOffs"] });
  };

  const saveDayOff = useMutation({
    mutationFn: () => {
      const payload = {
        ...(form.employee ? { employee: form.employee } : {}),
        ...(form.branch ? { branch: form.branch } : {}),
        start_date: form.start_date,
        end_date: form.end_date,
        day_off_type: form.day_off_type,
        reason: form.reason.trim(),
      };
      return editing ? dayOffsApi.update(editing.id, payload) : dayOffsApi.create(payload);
    },
    onSuccess: () => {
      toast.success(editing ? "So‘rov yangilandi" : "Dam olish so‘rovi yuborildi");
      invalidate();
      closeDialogs();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const actMutation = useMutation({
    mutationFn: ({ row, action }: { row: DayOff; action: "approve" | "reject" | "cancel" }) =>
      dayOffsApi.act(row.id, action),
    onSuccess: (_data, variables) => {
      toast.success(
        variables.action === "approve"
          ? "Dam olish tasdiqlandi"
          : variables.action === "reject"
            ? "So‘rov rad etildi"
            : "So‘rov bekor qilindi",
      );
      invalidate();
      setActing(null);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  function closeDialogs(): void {
    setCreateOpen(false);
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError(null);
  }

  function openCreate(): void {
    setEditing(null);
    setForm({
      ...EMPTY_FORM,
      branch: params.branch_id ?? "",
      employee: "",
    });
    setFormError(null);
    setCreateOpen(true);
  }

  function openEdit(row: DayOff): void {
    setCreateOpen(false);
    setForm({
      employee: row.employee,
      branch: row.branch,
      start_date: row.start_date,
      end_date: row.end_date,
      day_off_type: row.day_off_type,
      reason: row.reason,
    });
    setFormError(null);
    setEditing(row);
  }

  function submit(): void {
    if (!form.start_date || !form.end_date) {
      setFormError("Boshlanish va tugash sanalari majburiy.");
      return;
    }
    if (form.end_date < form.start_date) {
      setFormError("Tugash sanasi boshlanish sanasidan oldin bo‘lishi mumkin emas.");
      return;
    }
    if (!isManager && !form.employee) {
      setFormError("Xodimni tanlang.");
      return;
    }
    if (isManager && !form.branch) {
      setFormError("Filial majburiy.");
      return;
    }
    setFormError(null);
    saveDayOff.mutate();
  }

  const rows = asRows(dayOffs.data);
  const count = dayOffs.data && !Array.isArray(dayOffs.data) ? dayOffs.data.count : 0;
  const pageSize = params.page_size ?? 20;
  const page = params.page ?? 1;
  const totalPages = Math.max(1, Math.ceil(count / pageSize));

  const columns: Column<DayOff>[] = [
    {
      key: "employee",
      header: "Xodim",
      cell: (row) => (
        <div>
          <span className="font-semibold">{row.employee_name}</span>
          <p className="truncate text-caption text-ink-600">
            {row.department_name ?? "Bo‘lumsiz"} · {row.branch_name}
          </p>
        </div>
      ),
    },
    {
      key: "dates",
      header: "Sanalar",
      cell: (row) => (
        <span className="tabular-nums">{humanizedCopy.range(row.start_date, row.end_date)}</span>
      ),
    },
    {
      key: "type",
      header: "Turi",
      cell: (row) => DAY_OFF_TYPE_LABELS[row.day_off_type],
    },
    {
      key: "status",
      header: "Holat",
      cell: (row) => <DayOffStatusBadge status={row.status} />,
    },
    {
      key: "actions",
      header: "",
      cell: (row) => (
        <div className="flex justify-end gap-3">
          {row.status === "PENDING" && (
            <>
              <button
                className="text-label text-ok hover:underline"
                onClick={() => setActing({ row, action: "approve" })}
              >
                Tasdiqlash
              </button>
              <button
                className="inline-flex min-h-11 items-center text-label text-brand-600 hover:underline md:min-h-6"
                onClick={() => setActing({ row, action: "reject" })}
              >
                Rad etish
              </button>
              <button
                className="text-label text-ink-600 hover:underline"
                onClick={() => openEdit(row)}
              >
                {humanizedCopy.edit}
              </button>
            </>
          )}
          {row.status === "APPROVED" && (
            <button
              className="text-label text-ink-600 hover:underline"
              onClick={() => setActing({ row, action: "cancel" })}
            >
              Bekor qilish
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <section className="space-y-5">
      <PageHeader
        title="Dam olish so‘rovlari"
        description="Xodimlarining dam olish va ta‘til so‘rovlari, tasdiqlash va rad etish."
        actions={
          <>
            <Button onClick={openCreate} type="button">
              <Plus size={18} /> Yangi so‘rov
            </Button>
            <AnalyticsLink module="day-offs" />
          </>
        }
      />

      <div className="flex flex-wrap items-end gap-3">
        <div className="relative min-w-56 flex-1">
          <Label htmlFor="dayoff-search">Qidirish</Label>
          <Input
            id="dayoff-search"
            value={params.search ?? ""}
            onChange={(event) =>
              setParams((previous) => ({ ...previous, search: event.target.value, page: 1 }))
            }
            placeholder="Xodim ismi yoki sabab"
            aria-label="Dam olish so‘rovlarini qidirish"
          />
        </div>
        <div>
          <Label htmlFor="dayoff-branch">Filial bo‘yicha</Label>
          <Select
            id="dayoff-branch"
            value={params.branch_id ?? ""}
            onChange={(event) =>
              setParams((previous) => ({
                ...previous,
                branch_id: event.target.value || undefined,
                page: 1,
              }))
            }
            className="w-44"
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
          <Label htmlFor="dayoff-department">Bo‘lim bo‘yicha</Label>
          <Select
            id="dayoff-department"
            value={params.department_id ?? ""}
            onChange={(event) =>
              setParams((previous) => ({
                ...previous,
                department_id: event.target.value || undefined,
                page: 1,
              }))
            }
            className="w-44"
          >
            <option value="">Barchasi</option>
            {asRows(departments.data).map((department) => (
              <option key={department.id} value={department.id}>
                {department.name}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label htmlFor="dayoff-status">Holat</Label>
          <Select
            id="dayoff-status"
            value={params.status ?? ""}
            onChange={(event) =>
              setParams((previous) => ({
                ...previous,
                status: event.target.value || undefined,
                page: 1,
              }))
            }
            className="w-40"
          >
            <option value="">Barchasi</option>
            {(Object.keys(DAY_OFF_STATUS_LABELS) as DayOffStatus[]).map((status) => (
              <option key={status} value={status}>
                {DAY_OFF_STATUS_LABELS[status]}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label htmlFor="dayoff-type">Turi</Label>
          <Select
            id="dayoff-type"
            value={params.day_off_type ?? ""}
            onChange={(event) =>
              setParams((previous) => ({
                ...previous,
                day_off_type: event.target.value || undefined,
                page: 1,
              }))
            }
            className="w-44"
          >
            <option value="">Barchasi</option>
            {Object.entries(DAY_OFF_TYPE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label htmlFor="dayoff-from">Dan</Label>
          <Input
            id="dayoff-from"
            type="date"
            value={params.date_from ?? ""}
            onChange={(event) =>
              setParams((previous) => ({
                ...previous,
                date_from: event.target.value || undefined,
                page: 1,
              }))
            }
          />
        </div>
        <div>
          <Label htmlFor="dayoff-to">Gacha</Label>
          <Input
            id="dayoff-to"
            type="date"
            value={params.date_to ?? ""}
            onChange={(event) =>
              setParams((previous) => ({
                ...previous,
                date_to: event.target.value || undefined,
                page: 1,
              }))
            }
          />
        </div>
      </div>

      {dayOffs.isPending && <LoadingState label="So‘rovlar yuklanmoqda…" />}
      {dayOffs.isError && (
        <ErrorState error={dayOffs.error} onRetry={() => void dayOffs.refetch()} />
      )}
      {!dayOffs.isPending && !dayOffs.isError && !rows.length && (
        <EmptyState
          title="Dam olish so‘rovi topilmadi"
          description="Filtrlarni o‘zgartirib ko‘ring yoki yangi so‘rov yarating."
          icon={<CalendarDays size={32} strokeWidth={1.75} />}
        />
      )}
      {rows.length > 0 && (
        <div className="space-y-3">
          <DataTable columns={columns} rows={rows} />
          {count > pageSize && (
            <div className="flex items-center justify-between gap-2">
              <Button
                variant="secondary"
                disabled={page <= 1}
                onClick={() => setParams((previous) => ({ ...previous, page: page - 1 }))}
              >
                Oldingi
              </Button>
              <span className="text-label text-ink-600">
                {page} / {totalPages}
              </span>
              <Button
                variant="secondary"
                disabled={page >= totalPages}
                onClick={() => setParams((previous) => ({ ...previous, page: page + 1 }))}
              >
                Keyingi
              </Button>
            </div>
          )}
        </div>
      )}

      <Dialog
        open={createOpen || Boolean(editing)}
        onClose={closeDialogs}
        title={editing ? "So‘rovni o‘zgartirish" : "Yangi dam olish so‘rovi"}
      >
        <div className="space-y-3">
          {!isManager && (
            <div>
              <Label htmlFor="dayoff-employee">Xodim</Label>
              <Select
                id="dayoff-employee"
                value={form.employee}
                onChange={(event) => setForm({ ...form, employee: event.target.value })}
                disabled={Boolean(editing)}
              >
                <option value="">Xodim tanlang</option>
                {asRows(employees.data).map((employee) => (
                  <option key={employee.employee_id} value={employee.employee_id}>
                    {employee.full_name}
                  </option>
                ))}
              </Select>
            </div>
          )}
          <div>
            <Label htmlFor="dayoff-form-branch">Filial</Label>
            <Select
              id="dayoff-form-branch"
              value={form.branch}
              onChange={(event) => setForm({ ...form, branch: event.target.value })}
              disabled={Boolean(editing)}
            >
              <option value="">Filial tanlang</option>
              {asRows(branches.data).map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="dayoff-start">Boshlanish</Label>
              <Input
                id="dayoff-start"
                type="date"
                value={form.start_date}
                onChange={(event) => setForm({ ...form, start_date: event.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="dayoff-end">Tugash</Label>
              <Input
                id="dayoff-end"
                type="date"
                value={form.end_date}
                onChange={(event) => setForm({ ...form, end_date: event.target.value })}
              />
            </div>
          </div>
          <div>
            <Label htmlFor="dayoff-form-type">Turi</Label>
            <Select
              id="dayoff-form-type"
              value={form.day_off_type}
              onChange={(event) => setForm({ ...form, day_off_type: event.target.value })}
            >
              {Object.entries(DAY_OFF_TYPE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="dayoff-reason">Sabab</Label>
            <Input
              id="dayoff-reason"
              value={form.reason}
              onChange={(event) => setForm({ ...form, reason: event.target.value })}
              placeholder="Ixtiyoriy sabab"
            />
          </div>
          {formError && <FieldError message={formError} />}
          <Button className="w-full" type="button" disabled={saveDayOff.isPending} onClick={submit}>
            {saveDayOff.isPending ? "Saqlanmoqda…" : editing ? "Saqlash" : "Yuborish"}
          </Button>
        </div>
      </Dialog>

      <ConfirmDialog
        open={Boolean(acting)}
        onClose={() => setActing(null)}
        onConfirm={() => {
          if (acting) actMutation.mutate(acting);
        }}
        title={acting ? `${ACTION_LABELS[acting.action]}, ${acting.row.employee_name}` : ""}
        description={
          acting
            ? `${humanizedCopy.range(acting.row.start_date, acting.row.end_date)} sanalari uchun so‘rovni ${ACTION_LABELS[acting.action].toLowerCase()}ni tasdiqlaysizmi?`
            : ""
        }
        confirmLabel={acting ? ACTION_LABELS[acting.action] : ""}
        destructive={acting?.action !== "approve"}
      />
    </section>
  );
}
