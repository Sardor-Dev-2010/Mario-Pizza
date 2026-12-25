/**Day-off management for OWNER/MANAGER: scoped list, review and self-service create (Phase 22).*/

import { CalendarDays, Plus, Search } from "lucide-react";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { DataTable, PageHeader, type Column } from "@/components/data-display";
import { Page } from "@/components/layout/page";
import { AnalyticsLink } from "@/features/analytics/components/AnalyticsLink";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { EmptyState, ErrorState } from "@/components/ui/feedback";
import { Field } from "@/components/ui/field";
import { Input, Label, Select } from "@/components/ui/input";
import { Pagination } from "@/components/ui/pagination";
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
const ACTION_CONFIRM: Record<"approve" | "reject" | "cancel", string> = {
  approve: "tasdiqlaysizmi",
  reject: "rad etasizmi",
  cancel: "bekor qilasizmi",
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
  const [errorField, setErrorField] = useState<string | null>(null);

  /**Focus the invalid control and tie the message to it through <Field error>.*/
  function fail(id: string, message: string): void {
    setErrorField(id);
    setFormError(message);
    requestAnimationFrame(() => document.getElementById(id)?.focus());
  }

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
      }),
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
    setErrorField(null);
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
      fail("dayoff-start", "Boshlanish va tugash sanalari majburiy.");
      return;
    }
    if (form.end_date < form.start_date) {
      fail("dayoff-end", "Tugash sanasi boshlanish sanasidan oldin bo‘lishi mumkin emas.");
      return;
    }
    if (!isManager && !form.employee) {
      fail("dayoff-employee", "Xodimni tanlang.");
      return;
    }
    if (isManager && !form.branch) {
      fail("dayoff-form-branch", "Filial majburiy.");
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
        <span className="whitespace-nowrap tabular-nums">
          {humanizedCopy.range(row.start_date, row.end_date)}
        </span>
      ),
    },
    {
      key: "type",
      header: "Turi",
      cell: (row) => DAY_OFF_TYPE_LABELS[row.day_off_type],
      hideOnMobile: true,
    },
    {
      key: "status",
      header: "Holat",
      cell: (row) => <DayOffStatusBadge status={row.status} />,
    },
    {
      key: "actions",
      header: <span className="sr-only">Harakatlar</span>,
      cell: (row) => (
        <div className="flex flex-wrap justify-end gap-1">
          {row.status === "PENDING" && (
            <>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setActing({ row, action: "approve" })}
              >
                Tasdiqlash
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="text-absent hover:bg-absent-bg hover:text-absent"
                onClick={() => setActing({ row, action: "reject" })}
              >
                Rad etish
              </Button>
              <Button size="sm" variant="secondary" onClick={() => openEdit(row)}>
                {humanizedCopy.edit}
              </Button>
            </>
          )}
          {row.status === "APPROVED" && (
            <Button
              size="sm"
              variant="ghost"
              className="text-ink-600 hover:text-ink"
              onClick={() => setActing({ row, action: "cancel" })}
            >
              Bekor qilish
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <Page>
      <PageHeader
        title="Dam olish so‘rovlari"
        description="Xodimlarning dam olish va ta‘til so‘rovlari, tasdiqlash va rad etish."
        actions={
          <>
            <Button onClick={openCreate} type="button">
              <Plus size={18} aria-hidden="true" /> Yangi so‘rov
            </Button>
            <AnalyticsLink module="day-offs" />
          </>
        }
      />

      <div className="rounded-card border border-fog bg-white p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          <div className="sm:col-span-2">
            <div>
              <Label htmlFor="dayoff-search">Qidirish</Label>
              <div className="relative">
                <Search
                  size={16}
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400"
                />
                <Input
                  id="dayoff-search"
                  value={params.search ?? ""}
                  onChange={(event) =>
                    setParams((previous) => ({ ...previous, search: event.target.value, page: 1 }))
                  }
                  placeholder="Xodim ismi yoki sabab…"
                  aria-label="Dam olish so‘rovlarini qidirish"
                  className="pl-9"
                />
              </div>
            </div>
          </div>
          <Field label="Filial bo‘yicha" htmlFor="dayoff-branch">
            <Select
              value={params.branch_id ?? ""}
              onChange={(event) =>
                setParams((previous) => ({
                  ...previous,
                  branch_id: event.target.value || undefined,
                  page: 1,
                }))
              }
            >
              <option value="">Barchasi</option>
              {asRows(branches.data).map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Bo‘lim bo‘yicha" htmlFor="dayoff-department">
            <Select
              value={params.department_id ?? ""}
              onChange={(event) =>
                setParams((previous) => ({
                  ...previous,
                  department_id: event.target.value || undefined,
                  page: 1,
                }))
              }
            >
              <option value="">Barchasi</option>
              {asRows(departments.data).map((department) => (
                <option key={department.id} value={department.id}>
                  {department.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Holat" htmlFor="dayoff-status">
            <Select
              value={params.status ?? ""}
              onChange={(event) =>
                setParams((previous) => ({
                  ...previous,
                  status: event.target.value || undefined,
                  page: 1,
                }))
              }
            >
              <option value="">Barchasi</option>
              {(Object.keys(DAY_OFF_STATUS_LABELS) as DayOffStatus[]).map((status) => (
                <option key={status} value={status}>
                  {DAY_OFF_STATUS_LABELS[status]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Turi" htmlFor="dayoff-type">
            <Select
              value={params.day_off_type ?? ""}
              onChange={(event) =>
                setParams((previous) => ({
                  ...previous,
                  day_off_type: event.target.value || undefined,
                  page: 1,
                }))
              }
            >
              <option value="">Barchasi</option>
              {Object.entries(DAY_OFF_TYPE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Dan" htmlFor="dayoff-from">
            <Input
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
          </Field>
          <Field label="Gacha" htmlFor="dayoff-to">
            <Input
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
          </Field>
        </div>
      </div>

      {dayOffs.isError && (
        <ErrorState error={dayOffs.error} onRetry={() => void dayOffs.refetch()} />
      )}
      {!dayOffs.isError && (
        <div className="space-y-3">
          <DataTable
            columns={columns}
            rows={rows}
            loading={dayOffs.isPending}
            caption="Dam olish so‘rovlari"
            empty={
              <EmptyState
                title="Dam olish so‘rovi topilmadi"
                description="Filtrlarni o‘zgartirib ko‘ring yoki yangi so‘rov yarating."
                icon={<CalendarDays size={32} strokeWidth={1.75} aria-hidden="true" />}
              />
            }
          />
          <Pagination
            page={page}
            hasNext={page < totalPages}
            onChange={(next) => setParams((previous) => ({ ...previous, page: next }))}
            totalPages={totalPages}
          />
        </div>
      )}

      <Dialog
        open={createOpen || Boolean(editing)}
        onClose={closeDialogs}
        title={editing ? "So‘rovni o‘zgartirish" : "Yangi dam olish so‘rovi"}
      >
        <div className="space-y-3">
          {!isManager && (
            <Field
              label="Xodim"
              htmlFor="dayoff-employee"
              error={errorField === "dayoff-employee" ? (formError ?? undefined) : undefined}
            >
              <Select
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
            </Field>
          )}
          <Field
            label="Filial"
            htmlFor="dayoff-form-branch"
            error={errorField === "dayoff-form-branch" ? (formError ?? undefined) : undefined}
          >
            <Select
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
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field
              label="Boshlanish"
              htmlFor="dayoff-start"
              error={errorField === "dayoff-start" ? (formError ?? undefined) : undefined}
            >
              <Input
                type="date"
                value={form.start_date}
                onChange={(event) => setForm({ ...form, start_date: event.target.value })}
              />
            </Field>
            <Field
              label="Tugash"
              htmlFor="dayoff-end"
              error={errorField === "dayoff-end" ? (formError ?? undefined) : undefined}
            >
              <Input
                type="date"
                value={form.end_date}
                onChange={(event) => setForm({ ...form, end_date: event.target.value })}
              />
            </Field>
          </div>
          <Field label="Turi" htmlFor="dayoff-form-type">
            <Select
              value={form.day_off_type}
              onChange={(event) => setForm({ ...form, day_off_type: event.target.value })}
            >
              {Object.entries(DAY_OFF_TYPE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Sabab" htmlFor="dayoff-reason">
            <Input
              value={form.reason}
              onChange={(event) => setForm({ ...form, reason: event.target.value })}
              placeholder="Ixtiyoriy sabab…"
            />
          </Field>
          {formError && !errorField && (
            <p
              role="alert"
              className="flex items-start gap-1.5 border-l-2 border-absent pl-2 text-label text-absent"
            >
              {formError}
            </p>
          )}
          <Button className="w-full" type="button" loading={saveDayOff.isPending} onClick={submit}>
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
            ? `${humanizedCopy.range(acting.row.start_date, acting.row.end_date)} sanalari uchun so‘rovni ${ACTION_CONFIRM[acting.action]}?`
            : ""
        }
        confirmLabel={acting ? ACTION_LABELS[acting.action] : ""}
        destructive={acting?.action !== "approve"}
      />
    </Page>
  );
}
