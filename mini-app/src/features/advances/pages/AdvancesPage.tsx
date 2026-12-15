/**Advance management for OWNER/MANAGER: scoped list, review, payout (Phase 22).*/

import { Plus, Wallet } from "lucide-react";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { DataTable, PageHeader, type Column } from "@/components/data-display";
import { AnalyticsLink } from "@/features/analytics/components/AnalyticsLink";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/feedback";
import { FieldError, Input, Label, Select } from "@/components/ui/input";
import { asRows, useDebounced } from "@/hooks";
import { compensationApi } from "@/features/compensation/api/compensation.api";
import { employeeApi } from "@/features/employees/api/employee.api";
import { advancesApi, type AdvanceParams } from "@/services/api/advances";
import { branchesApi } from "@/services/api/branches";
import { departmentsApi } from "@/services/api/departments";
import { errorMessage } from "@/services/api/client";
import { useAuthStore } from "@/stores/auth";
import { toast } from "@/stores/ui";
import type { Advance, AdvanceStatus } from "@/types/api";

import { AdvanceStatusBadge } from "../components/advanceBadges";
import { ADVANCE_STATUS_LABELS } from "../components/advanceLabels";

interface AdvanceForm {
  employee: string;
  branch: string;
  amount: string;
  advance_date: string;
  description: string;
}

const EMPTY_FORM: AdvanceForm = {
  employee: "",
  branch: "",
  amount: "",
  advance_date: "",
  description: "",
};

type ReviewAction = "approve" | "reject" | "cancel" | "mark-paid";

const ACTION_LABELS: Record<ReviewAction, string> = {
  approve: "Tasdiqlash",
  reject: "Rad etish",
  cancel: "Bekor qilish",
  "mark-paid": "To‘langan deb belgilash",
};

const CONFIRM_DESCRIPTIONS: Record<ReviewAction, string> = {
  approve: "Avansni tasdiqlaysizmi?",
  reject: "Avans so‘rovini rad etasizmi?",
  cancel: "Avans so‘rovini bekor qilasizmi?",
  "mark-paid":
    "Avansni to‘langan deb belgilaysizmi? Payroll davr tanlangan bo‘lsa, bitta chegirma yozuvi yaratiladi.",
};

import { humanizedCopy } from "@/utils/copy";

export function AdvancesPage({ embedded = false }: { embedded?: boolean } = {}) {
  const role = useAuthStore((s) => s.user?.role);
  const isManager = role === "MANAGER";
  const queryClient = useQueryClient();

  const [params, setParams] = useState<AdvanceParams>({
    page: 1,
    page_size: 20,
    ordering: "-advance_date",
  });
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<Advance | null>(null);
  const [form, setForm] = useState<AdvanceForm>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [acting, setActing] = useState<{ row: Advance; action: ReviewAction } | null>(null);
  const [payrollPeriodId, setPayrollPeriodId] = useState("");

  const debouncedSearch = useDebounced(params.search ?? "", 300);
  const advances = useQuery({
    queryKey: ["advances", "list", { ...params, search: debouncedSearch || undefined }],
    queryFn: () => advancesApi.list({ ...params, search: debouncedSearch || undefined }),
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
  const periods = useQuery({
    queryKey: ["compensation", "periods", "advances"],
    queryFn: () => compensationApi.periods({ page_size: 100 }),
    enabled: Boolean(acting?.action === "mark-paid" || params.payroll_period),
  });
  const periodRows = asRows(periods.data).filter((period) => period.status !== "CLOSED");

  const markPaidPeriods = useMemo(() => {
    if (!acting || acting.action !== "mark-paid") return [];
    const advance = acting.row;
    return periodRows.filter((period) => {
      if (period.branch !== advance.branch) return false;
      if (period.currency && period.currency !== advance.currency) return false;
      return (
        period.period_start <= advance.advance_date && period.period_end >= advance.advance_date
      );
    });
  }, [acting, periodRows]);

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["advances"] });
    void queryClient.invalidateQueries({ queryKey: ["compensation"] });
  };

  const saveAdvance = useMutation({
    mutationFn: () => {
      const payload = {
        employee: form.employee,
        ...(form.branch ? { branch: form.branch } : {}),
        amount: Number(form.amount),
        advance_date: form.advance_date,
        description: form.description.trim(),
      };
      return editing ? advancesApi.update(editing.id, payload) : advancesApi.create(payload);
    },
    onSuccess: () => {
      toast.success(editing ? "Avans yangilandi" : "Avans so‘rovi yuborildi");
      invalidate();
      closeDialogs();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const actMutation = useMutation({
    mutationFn: ({ row, action }: { row: Advance; action: ReviewAction }) =>
      action === "mark-paid"
        ? advancesApi.markPaid(
            row.id,
            payrollPeriodId ? { payroll_period_id: payrollPeriodId } : {},
          )
        : advancesApi.act(row.id, action as "approve" | "reject" | "cancel"),
    onSuccess: (_data, variables) => {
      toast.success(
        variables.action === "approve"
          ? "Avans tasdiqlandi"
          : variables.action === "reject"
            ? "Avans rad etildi"
            : variables.action === "cancel"
              ? "Avans bekor qilindi"
              : payrollPeriodId
                ? "Avans to‘landi va payroll chegirmasi yaratildi"
                : "Avans to‘langan deb belgilandi",
      );
      invalidate();
      setActing(null);
      setPayrollPeriodId("");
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
    setForm({ ...EMPTY_FORM, branch: params.branch_id ?? "" });
    setFormError(null);
    setCreateOpen(true);
  }

  function openEdit(row: Advance): void {
    setCreateOpen(false);
    setForm({
      employee: row.employee,
      branch: row.branch,
      amount: String(row.amount),
      advance_date: row.advance_date,
      description: row.description,
    });
    setFormError(null);
    setEditing(row);
  }

  function submit(): void {
    if (!form.employee) {
      setFormError("Xodimni tanlang.");
      return;
    }
    if (form.branch && !form.branch.trim()) {
      setFormError("Filialni tanlang.");
      return;
    }
    if (isManager && !form.branch) {
      setFormError("Filial majburiy.");
      return;
    }
    const amount = Number(form.amount);
    if (!form.amount.trim() || !Number.isFinite(amount) || amount <= 0) {
      setFormError("Summa noldan katta bo‘lishi kerak.");
      return;
    }
    if (!form.advance_date) {
      setFormError("Avans sanasi majburiy.");
      return;
    }
    setFormError(null);
    saveAdvance.mutate();
  }

  const rows = asRows(advances.data);
  const count = advances.data && !Array.isArray(advances.data) ? advances.data.count : 0;
  const pageSize = params.page_size ?? 20;
  const page = params.page ?? 1;
  const totalPages = Math.max(1, Math.ceil(count / pageSize));

  const columns: Column<Advance>[] = [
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
      key: "date",
      header: "Sana",
      cell: (row) => <span className="tabular-nums">{row.advance_date}</span>,
    },
    {
      key: "amount",
      header: "Summa",
      cell: (row) => (
        <span className="font-semibold tabular-nums">
          {Number(row.amount).toLocaleString("uz-UZ")} {row.currency}
        </span>
      ),
    },
    { key: "status", header: "Holat", cell: (row) => <AdvanceStatusBadge status={row.status} /> },
    {
      key: "payroll",
      header: "Payroll",
      cell: (row) =>
        row.has_payroll_deduction ? (
          <span className="text-caption text-ink-600">
            {row.payroll_period_label ?? "Payroll chegirmasi"}
          </span>
        ) : (
          <span className="text-caption text-off">yo‘q</span>
        ),
    },
    {
      key: "actions",
      header: "",
      cell: (row) => (
        <div className="flex flex-wrap justify-end gap-3">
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
              <button
                className="text-label text-ink-600 hover:underline"
                onClick={() => setActing({ row, action: "cancel" })}
              >
                Bekor qilish
              </button>
            </>
          )}
          {row.status === "APPROVED" && (
            <>
              <button
                className="text-label text-ok hover:underline"
                onClick={() => {
                  setPayrollPeriodId("");
                  setActing({ row, action: "mark-paid" });
                }}
              >
                To‘langan deb belgilash
              </button>
              <button
                className="text-label text-ink-600 hover:underline"
                onClick={() => setActing({ row, action: "cancel" })}
              >
                Bekor qilish
              </button>
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <section className="space-y-5">
      {embedded ? (
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-sub text-ink">Avanslar</h2>
            <p className="text-caption text-ink-600">
              Xodimlar avans so‘rovlari, tasdiqlash va to‘lanish. Payroll faqat tanlangan davr bilan
              bitta chegirma sifatida hisoblanadi.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button onClick={openCreate} type="button">
              <Plus size={18} /> Yangi avans
            </Button>
            <AnalyticsLink module="advances" />
          </div>
        </div>
      ) : (
        <PageHeader
          title="Avanslar"
          description="Xodimlar avans so‘rovlari, tasdiqlash va to‘lanish. Payroll faqat tanlangan davr bilan bitta chegirma sifatida hisoblanadi."
          actions={
            <>
              <Button onClick={openCreate} type="button">
                <Plus size={18} /> Yangi avans
              </Button>
              <AnalyticsLink module="advances" />
            </>
          }
        />
      )}

      <div className="flex flex-wrap items-end gap-3">
        <div className="relative min-w-56 flex-1">
          <Label htmlFor="advance-search">Qidirish</Label>
          <Input
            id="advance-search"
            value={params.search ?? ""}
            onChange={(event) =>
              setParams((previous) => ({ ...previous, search: event.target.value, page: 1 }))
            }
            placeholder="Xodim, sabab yoki izoh"
            aria-label="Avanslarni qidirish"
          />
        </div>
        <div>
          <Label htmlFor="advance-branch">Filial bo‘yicha</Label>
          <Select
            id="advance-branch"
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
          <Label htmlFor="advance-department">Bo‘lim bo‘yicha</Label>
          <Select
            id="advance-department"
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
          <Label htmlFor="advance-status">Holat</Label>
          <Select
            id="advance-status"
            value={params.status ?? ""}
            onChange={(event) =>
              setParams((previous) => ({
                ...previous,
                status: event.target.value || undefined,
                page: 1,
              }))
            }
            className="w-44"
          >
            <option value="">Barchasi</option>
            {(Object.keys(ADVANCE_STATUS_LABELS) as AdvanceStatus[]).map((status) => (
              <option key={status} value={status}>
                {ADVANCE_STATUS_LABELS[status]}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label htmlFor="advance-from">Dan</Label>
          <Input
            id="advance-from"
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
          <Label htmlFor="advance-to">Gacha</Label>
          <Input
            id="advance-to"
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

      {advances.isPending && <LoadingState label="Avanslar yuklanmoqda…" />}
      {advances.isError && (
        <ErrorState error={advances.error} onRetry={() => void advances.refetch()} />
      )}
      {!advances.isPending && !advances.isError && !rows.length && (
        <EmptyState
          title="Avans topilmadi"
          description="Filtrlarni o‘zgartirib ko‘ring yoki yangi avans yarating."
          icon={<Wallet size={32} strokeWidth={1.75} />}
          action={
            <Button onClick={() => setCreateOpen(true)}>
              <Plus size={18} /> Yangi avans
            </Button>
          }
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

      {/* Create / edit dialog */}
      <Dialog
        open={createOpen || Boolean(editing)}
        onClose={closeDialogs}
        title={editing ? "Avansni o‘zgartirish" : "Yangi avans"}
      >
        <div className="space-y-3">
          {!editing && (
            <>
              <div>
                <Label htmlFor="advance-employee">Xodim</Label>
                <Select
                  id="advance-employee"
                  value={form.employee}
                  onChange={(event) => setForm({ ...form, employee: event.target.value })}
                >
                  <option value="">Xodim tanlang</option>
                  {asRows(employees.data).map((employee) => (
                    <option key={employee.employee_id} value={employee.employee_id}>
                      {employee.full_name}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="advance-form-branch">Filial</Label>
                <Select
                  id="advance-form-branch"
                  value={form.branch}
                  onChange={(event) => setForm({ ...form, branch: event.target.value })}
                >
                  <option value="">Filial tanlang</option>
                  {asRows(branches.data).map((branch) => (
                    <option key={branch.id} value={branch.id}>
                      {branch.name}
                    </option>
                  ))}
                </Select>
              </div>
            </>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="advance-amount">Summa</Label>
              <Input
                id="advance-amount"
                type="number"
                min={0.01}
                step="0.01"
                value={form.amount}
                onChange={(event) => setForm({ ...form, amount: event.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="advance-form-date">Sana</Label>
              <Input
                id="advance-form-date"
                type="date"
                value={form.advance_date}
                onChange={(event) => setForm({ ...form, advance_date: event.target.value })}
              />
            </div>
          </div>
          <div>
            <Label htmlFor="advance-description">Sabab / izoh</Label>
            <Input
              id="advance-description"
              value={form.description}
              onChange={(event) => setForm({ ...form, description: event.target.value })}
              placeholder="Avans sababi"
            />
          </div>
          {formError && <FieldError message={formError} />}
          <Button
            className="w-full"
            type="button"
            disabled={saveAdvance.isPending}
            onClick={submit}
          >
            {saveAdvance.isPending ? "Saqlanmoqda…" : editing ? "Saqlash" : "Yuborish"}
          </Button>
        </div>
      </Dialog>

      {/* Confirm dialog with optional payroll period for mark-paid */}
      <ConfirmDialog
        open={Boolean(acting)}
        onClose={() => {
          setActing(null);
          setPayrollPeriodId("");
        }}
        onConfirm={() => {
          if (acting) actMutation.mutate(acting);
        }}
        title={acting ? `${ACTION_LABELS[acting.action]}, ${acting.row.employee_name}` : ""}
        description={
          acting
            ? `${acting.row.advance_date} · ${Number(acting.row.amount).toLocaleString("uz-UZ")} ${acting.row.currency}. ${CONFIRM_DESCRIPTIONS[acting.action]}`
            : ""
        }
        confirmLabel={acting ? ACTION_LABELS[acting.action] : ""}
        destructive={acting?.action === "reject" || acting?.action === "cancel"}
      >
        {acting?.action === "mark-paid" && (
          <div className="space-y-1.5">
            <Label htmlFor="advance-payroll-period">Payroll davr (ixtiyoriy)</Label>
            <Select
              id="advance-payroll-period"
              value={payrollPeriodId}
              onChange={(event) => setPayrollPeriodId(event.target.value)}
            >
              <option value="">Faqat naqd / payrollga bog‘lamaslik</option>
              {markPaidPeriods.map((period) => (
                <option key={period.id} value={period.id}>
                  {humanizedCopy.range(period.period_start, period.period_end)}
                  {period.branch_name ? ` · ${period.branch_name}` : ""}
                </option>
              ))}
            </Select>
            {periods.isPending && <p className="text-caption text-ink-600">Payroll davrlar…</p>}
            {!periods.isPending && markPaidPeriods.length === 0 && (
              <p className="text-caption text-ink-600">
                Shu filial, sana va valyutaga mos ochiq payroll davr topilmadi.
              </p>
            )}
          </div>
        )}
      </ConfirmDialog>
    </section>
  );
}

// Re-exported for parity with other pages
export type { Advance } from "@/types/api";
