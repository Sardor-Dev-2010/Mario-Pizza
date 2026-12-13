/**Shared Compensation UI: tables, status badges, forms and dialogs.*/

import { zodResolver } from "@hookform/resolvers/zod";
import { Info } from "lucide-react";
import { useForm } from "react-hook-form";
import { useState } from "react";

import { DataTable, type Column } from "@/components/data-display";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAuthStore } from "@/stores/auth";
import { Card, CardContent, CardHeader, CardTitle, StatCard } from "@/components/ui/card";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { FieldError, Input, Label, Select, Textarea } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/feedback";
import { formatAmount, formatDate, formatMinutes, EMPTY_TEXT, formatRange } from "@/utils/format";

import {
  useActivateSalary,
  useCreateAdjustment,
  useCreatePeriod,
  useCreateSalary,
  useUpdatePolicy,
} from "../hooks/compensation.queries";
import {
  adjustmentSchema,
  periodSchema,
  policySchema,
  salarySchema,
  type AdjustmentPayloadShape,
  type PeriodPayloadShape,
  type PolicyPayloadShape,
  type SalaryPayloadShape,
} from "../schemas/compensation.schemas";
import type {
  AdjustmentRow,
  CompensationPolicyData,
  CompensationSummary,
  PayrollPeriodRow,
  PayrollRecordRow,
  SalaryRow,
} from "../types";

export function Money({ value, currency }: { value: string; currency: string }) {
  return (
    <span className="font-mono tabular-nums">
      {formatAmount(value)} <span className="text-caption text-ink-600">{currency}</span>
    </span>
  );
}

export function PayrollStatusBadge({ status }: { status: string }) {
  const tone =
    status === "CLOSED" || status === "APPROVED"
      ? "present"
      : status === "PENDING_APPROVAL"
        ? "late"
        : "off";
  const labels: Record<string, string> = {
    DRAFT: "Qoralama",
    CALCULATED: "Hisoblangan",
    PENDING_APPROVAL: "Tasdiqlash kutilmoqda",
    APPROVED: "Tasdiqlangan",
    CLOSED: "Yopilgan",
  };
  return <StatusBadge tone={tone}>{labels[status] ?? status}</StatusBadge>;
}

export function SummaryCards({ report }: { report?: CompensationSummary }) {
  const totals = report?.totals;
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <StatCard
        label="Jami maosh"
        value={totals ? <Money value={totals.net_amount} currency="UZS" /> : EMPTY_TEXT}
      />
      <StatCard label="Xodimlar" value={totals?.employees ?? 0} />
      <StatCard
        label="Mukofotlar"
        value={totals ? <Money value={totals.bonus_total} currency="UZS" /> : EMPTY_TEXT}
      />
      <StatCard
        label="Chegirmalar"
        value={totals ? <Money value={totals.deduction_total} currency="UZS" /> : EMPTY_TEXT}
        tone="late"
        neutral={String(report?.totals.deduction_total ?? "0") === "0"}
      />
    </div>
  );
}

export function SalaryTable({ rows }: { rows: SalaryRow[] }) {
  const activate = useActivateSalary();
  const columns: Column<SalaryRow>[] = [
    {
      key: "employee",
      header: "Xodim",
      cell: (row) => <span className="font-semibold">{row.employee_name}</span>,
    },
    { key: "branch", header: "Filial", cell: (row) => row.branch_name },
    {
      key: "type",
      header: "Turi",
      cell: (row) => (row.salary_type === "MONTHLY" ? "Oylik" : "Soatlik"),
    },
    {
      key: "amount",
      header: "Miqdor",
      cell: (row) => (
        <Money value={row.base_salary ?? row.hourly_rate ?? "0"} currency={row.currency} />
      ),
      numeric: true,
    },
    { key: "effective", header: "Kuchga kiradi", cell: (row) => formatDate(row.effective_from) },
    {
      key: "status",
      header: "Holat",
      cell: (row) => (
        <StatusBadge tone={row.status === "ACTIVE" ? "present" : "off"}>{row.status}</StatusBadge>
      ),
    },
    {
      key: "action",
      header: "",
      cell: (row) =>
        row.status === "DRAFT" ? (
          <button
            className="inline-flex min-h-11 items-center text-label text-brand-600 hover:underline md:min-h-6"
            onClick={() => void activate.mutateAsync(row.id)}
          >
            Faollashtirish
          </button>
        ) : (
          EMPTY_TEXT
        ),
    },
  ];
  if (!rows.length)
    return (
      <EmptyState
        title="Maosh shartnomasi yo‘q"
        description="Yangi shartnoma yaratish uchun formani to‘ldiring."
      />
    );
  return <DataTable columns={columns} rows={rows} />;
}

export function AdjustmentTable({
  rows,
  canApprove,
  onAction,
}: {
  rows: AdjustmentRow[];
  canApprove: boolean;
  onAction: (id: string, action: string, payload?: object) => void;
}) {
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [rejectNote, setRejectNote] = useState("");
  const [reversing, setReversing] = useState<string | null>(null);
  const [reversalReason, setReversalReason] = useState("");
  const columns: Column<AdjustmentRow>[] = [
    { key: "employee", header: "Xodim", cell: (row) => row.employee_name },
    {
      key: "type",
      header: "Turi",
      cell: (row) => (row.adjustment_type === "BONUS" ? "Mukofot" : "Chegirma"),
    },
    {
      key: "amount",
      header: "Miqdor",
      cell: (row) => <Money value={row.amount} currency={row.currency} />,
      numeric: true,
    },
    {
      key: "reason",
      header: "Sabab",
      cell: (row) => (
        <span className="line-clamp-2 max-w-xs">
          {row.reason}
          {row.reason_code ? ` · ${row.reason_code}` : ""}
        </span>
      ),
    },
    { key: "date", header: "Sana", cell: (row) => formatDate(row.effective_date) },
    {
      key: "status",
      header: "Holat",
      cell: (row) => (
        <StatusBadge
          tone={
            row.status === "APPROVED" ? "present" : row.status === "REJECTED" ? "absent" : "off"
          }
        >
          {row.status}
        </StatusBadge>
      ),
    },
    {
      key: "actions",
      header: "",
      cell: (row) => (
        <div className="flex flex-wrap gap-2">
          {canApprove && row.status === "PENDING" && (
            <>
              <button
                className="inline-flex min-h-11 items-center text-label text-brand-600 hover:underline md:min-h-6"
                onClick={() => onAction(row.id, "approve", { note: "" })}
              >
                Tasdiqlash
              </button>
              <button
                className="inline-flex min-h-11 items-center text-label text-brand-600 hover:underline md:min-h-6"
                onClick={() => {
                  setRejecting(row.id);
                  setRejectNote("");
                }}
              >
                Rad etish
              </button>
            </>
          )}
          {canApprove && row.status === "APPROVED" && (
            <>
              <button
                className="inline-flex min-h-11 items-center text-label text-brand-600 hover:underline md:min-h-6"
                onClick={() => onAction(row.id, "mark-paid", { note: "" })}
              >
                To‘langan
              </button>
              {!row.reverses && (
                <button
                  className="inline-flex min-h-11 items-center text-label text-brand-600 hover:underline md:min-h-6"
                  onClick={() => {
                    setReversing(row.id);
                    setReversalReason("");
                  }}
                >
                  Qaytarish
                </button>
              )}
            </>
          )}
        </div>
      ),
    },
  ];
  if (!rows.length)
    return <EmptyState title="Tuzatish yo‘q" description="Mukofot yoki chegirma yaratilmagan." />;
  return (
    <>
      <DataTable columns={columns} rows={rows} />
      <ConfirmDialog
        open={Boolean(rejecting)}
        onClose={() => setRejecting(null)}
        onConfirm={() => {
          if (rejecting) onAction(rejecting, "reject", { note: rejectNote });
          setRejecting(null);
          setRejectNote("");
        }}
        title="Rad etish"
        description="Ushbu tuzatish rad etiladi va maosh hisobiga kiritilmaydi."
        confirmLabel="Rad etish"
        destructive
      >
        <Textarea
          aria-label="Rad etish sababi"
          value={rejectNote}
          onChange={(event) => setRejectNote(event.target.value)}
          placeholder="Rad etish sababi"
        />
      </ConfirmDialog>
      <ConfirmDialog
        open={Boolean(reversing)}
        onClose={() => setReversing(null)}
        onConfirm={() => {
          if (reversing) onAction(reversing, "reverse", { reason: reversalReason || "Correction" });
          setReversing(null);
          setReversalReason("");
        }}
        title="Qaytarish / tuzatish"
        description="Asl yozuv o‘chirilmaydi; yangi reversal (tuzatish) yozuvi yaratiladi."
      >
        <Textarea
          aria-label="Qaytarish sababi"
          value={reversalReason}
          onChange={(event) => setReversalReason(event.target.value)}
          placeholder="Qaytarish sababi"
        />
      </ConfirmDialog>
    </>
  );
}

export function PayrollPeriodTable({
  rows,
  onSelect,
  onAction,
  canManage,
  canClose,
}: {
  rows: PayrollPeriodRow[];
  onSelect: (id: string) => void;
  onAction: (id: string, action: string, payload?: object) => void;
  canManage: boolean;
  canClose: boolean;
}) {
  const currentUserId = useAuthStore((state) => state.user?.id);
  const [pending, setPending] = useState<{
    id: string;
    action: string;
    label: string;
    description: string;
    destructive?: boolean;
  } | null>(null);
  const columns: Column<PayrollPeriodRow>[] = [
    { key: "branch", header: "Filial", cell: (row) => row.branch_name },
    {
      key: "range",
      header: "Davr",
      cell: (row) => formatRange(formatDate(row.period_start), formatDate(row.period_end)),
    },
    { key: "status", header: "Holat", cell: (row) => <PayrollStatusBadge status={row.status} /> },
    { key: "records", header: "Xodimlar", cell: (row) => row.record_count, numeric: true },
    { key: "currency", header: "Valyuta", cell: (row) => row.currency || "belgilanmagan" },
    {
      key: "actions",
      header: "",
      cell: (row) => (
        <div className="flex flex-wrap gap-2">
          <button
            className="inline-flex min-h-11 items-center text-label text-brand-600 hover:underline md:min-h-6"
            onClick={() => onSelect(row.id)}
          >
            Batafsil
          </button>
          {canManage && row.status === "DRAFT" && (
            <button
              className="inline-flex min-h-11 items-center text-label text-brand-600 hover:underline md:min-h-6"
              onClick={() => onAction(row.id, "calculate")}
            >
              Hisoblash
            </button>
          )}
          {canManage && row.status === "CALCULATED" && (
            <button
              className="inline-flex min-h-11 items-center text-label text-brand-600 hover:underline md:min-h-6"
              onClick={() =>
                setPending({
                  id: row.id,
                  action: "submit",
                  label: "Yuborish",
                  description:
                    "Davr tasdiqlash uchun yuboriladi va o‘zgartirish uchun yopiladi. Davom etasizmi?",
                })
              }
            >
              Yuborish
            </button>
          )}
          {canManage &&
            row.status === "PENDING_APPROVAL" &&
            (row.created_by === currentUserId ? (
              <p className="flex basis-full items-start gap-1.5 text-caption text-ink-600">
                <Info size={14} aria-hidden="true" className="mt-0.5 shrink-0" />
                Siz yaratgansiz - tasdiqlash uchun boshqa administrator kerak.
              </p>
            ) : (
              <button
                className="inline-flex min-h-11 items-center text-label text-brand-600 hover:underline md:min-h-6"
                onClick={() =>
                  setPending({
                    id: row.id,
                    action: "approve",
                    label: "Tasdiqlash",
                    description:
                      "Davr tasdiqlanadi va xodimlarga oylik bildirishnomalari ketadi. Davom etasizmi?",
                  })
                }
              >
                Tasdiqlash
              </button>
            ))}
          {canClose && row.status === "APPROVED" && (
            <button
              className="inline-flex min-h-11 items-center text-label text-brand-600 hover:underline md:min-h-6"
              onClick={() =>
                setPending({
                  id: row.id,
                  action: "close",
                  label: "Yopish",
                  description: "Yopilgan davr o‘zgarishga yopiq bo‘ladi. Davom etasizmi?",
                })
              }
            >
              Yopish
            </button>
          )}
          {canClose && row.status === "CLOSED" && (
            <button
              className="inline-flex min-h-11 items-center text-label text-brand-600 hover:underline md:min-h-6"
              onClick={() =>
                setPending({
                  id: row.id,
                  action: "reopen",
                  label: "Qayta ochish",
                  description: "Davr qayta ochiladi va qoralama holatiga qaytadi. Davom etasizmi?",
                })
              }
            >
              Qayta ochish
            </button>
          )}
        </div>
      ),
    },
  ];
  if (!rows.length)
    return (
      <EmptyState
        title="Maosh davri yo‘q"
        description="Yangi davr yaratish uchun formani to‘ldiring."
      />
    );
  return (
    <>
      <DataTable columns={columns} rows={rows} />
      <ConfirmDialog
        open={!!pending}
        onClose={() => setPending(null)}
        onConfirm={() => {
          if (pending) onAction(pending.id, pending.action);
        }}
        title={pending?.label ?? "Tasdiqlash"}
        description={pending?.description ?? ""}
        confirmLabel={pending?.label}
        destructive={pending?.destructive}
      />
    </>
  );
}

export function PayrollRecordTable({ rows }: { rows: PayrollRecordRow[] }) {
  const columns: Column<PayrollRecordRow>[] = [
    { key: "employee", header: "Xodim", cell: (row) => row.employee_name },
    {
      key: "worked",
      header: "Ish vaqti",
      cell: (row) => formatMinutes(row.worked_minutes),
      numeric: true,
    },
    {
      key: "overtime",
      header: "Qo‘shimcha",
      cell: (row) => formatMinutes(row.overtime_minutes),
      numeric: true,
    },
    {
      key: "bonus",
      header: "Mukofot",
      cell: (row) => <Money value={row.bonus_total} currency={row.currency} />,
      numeric: true,
    },
    {
      key: "deduction",
      header: "Chegirma",
      cell: (row) => <Money value={row.deduction_total} currency={row.currency} />,
      numeric: true,
    },
    {
      key: "gross",
      header: "Jami",
      cell: (row) => <Money value={row.gross_amount} currency={row.currency} />,
      numeric: true,
    },
    {
      key: "net",
      header: "To‘lanadigan",
      cell: (row) => <Money value={row.net_amount} currency={row.currency} />,
      numeric: true,
    },
  ];
  if (!rows.length)
    return (
      <EmptyState
        title="Yozuv yo‘q"
        description="Davr hisoblanganda xodimlar bo‘yicha natijalar paydo bo‘ladi."
      />
    );
  return <DataTable columns={columns} rows={rows} />;
}

export function SalaryForm({
  open,
  onClose,
  employees,
  branches,
}: {
  open: boolean;
  onClose: () => void;
  employees: { id: string; full_name: string }[];
  branches: { id: string; name: string }[];
}) {
  const create = useCreateSalary();
  const form = useForm<SalaryPayloadShape>({
    resolver: zodResolver(salarySchema),
    defaultValues: {
      employee_id: "",
      branch_id: "",
      salary_type: "MONTHLY",
      base_salary: "",
      effective_from: new Date().toISOString().slice(0, 10),
    },
  });
  return (
    <Dialog open={open} onClose={onClose} title="Yangi maosh shartnomasi" size="lg">
      <form
        onSubmit={form.handleSubmit(async (values) => {
          await create.mutateAsync(values as never);
          onClose();
        })}
        className="space-y-3"
      >
        <div>
          <Label htmlFor="salary-employee">Xodim</Label>
          <Select id="salary-employee" {...form.register("employee_id")}>
            <option value="">Tanlang</option>
            {employees.map((item) => (
              <option key={item.id} value={item.id}>
                {item.full_name}
              </option>
            ))}
          </Select>
          <FieldError message={form.formState.errors.employee_id?.message} />
        </div>
        <div>
          <Label htmlFor="salary-branch">Filial</Label>
          <Select id="salary-branch" {...form.register("branch_id")}>
            <option value="">Tanlang</option>
            {branches.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </Select>
          <FieldError message={form.formState.errors.branch_id?.message} />
        </div>
        <div>
          <Label htmlFor="salary-type">Maosh turi</Label>
          <Select id="salary-type" {...form.register("salary_type")}>
            <option value="MONTHLY">Oylik</option>
            <option value="HOURLY">Soatlik</option>
          </Select>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="salary-base">Oylik maosh</Label>
            <Input id="salary-base" inputMode="decimal" {...form.register("base_salary")} />
            <FieldError message={form.formState.errors.base_salary?.message} />
          </div>
          <div>
            <Label htmlFor="salary-rate">Soatlik stavka</Label>
            <Input id="salary-rate" inputMode="decimal" {...form.register("hourly_rate")} />
            <FieldError message={form.formState.errors.hourly_rate?.message} />
          </div>
        </div>
        <div>
          <Label htmlFor="salary-from">Kuchga kirish sanasi</Label>
          <Input id="salary-from" type="date" {...form.register("effective_from")} />
          <FieldError message={form.formState.errors.effective_from?.message} />
        </div>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Bekor qilish
          </Button>
          <Button type="submit" disabled={create.isPending}>
            Saqlash
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export function AdjustmentForm({
  open,
  onClose,
  employees,
  branches,
  lockedAdjustmentType,
}: {
  open: boolean;
  onClose: () => void;
  employees: { id: string; full_name: string }[];
  branches: { id: string; name: string }[];
  lockedAdjustmentType?: "BONUS" | "DEDUCTION";
}) {
  const create = useCreateAdjustment();
  const form = useForm<AdjustmentPayloadShape>({
    resolver: zodResolver(adjustmentSchema),
    defaultValues: {
      employee_id: "",
      branch_id: "",
      adjustment_type: lockedAdjustmentType ?? "BONUS",
      amount: "",
      reason: "",
      reason_code: "OTHER",
      effective_date: new Date().toISOString().slice(0, 10),
    },
  });
  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="lg"
      title={
        lockedAdjustmentType === "BONUS"
          ? "Yangi bonus"
          : lockedAdjustmentType === "DEDUCTION"
            ? "Yangi jarima"
            : "Yangi tuzatish"
      }
    >
      <form
        onSubmit={form.handleSubmit(async (values) => {
          await create.mutateAsync(values as never);
          onClose();
        })}
        className="space-y-3"
      >
        <div>
          <Label htmlFor="adj-employee">Xodim</Label>
          <Select id="adj-employee" {...form.register("employee_id")}>
            <option value="">Tanlang</option>
            {employees.map((item) => (
              <option key={item.id} value={item.id}>
                {item.full_name}
              </option>
            ))}
          </Select>
          <FieldError message={form.formState.errors.employee_id?.message} />
        </div>
        <div>
          <Label htmlFor="adj-branch">Filial</Label>
          <Select id="adj-branch" {...form.register("branch_id")}>
            <option value="">Tanlang</option>
            {branches.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </Select>
          <FieldError message={form.formState.errors.branch_id?.message} />
        </div>
        {!lockedAdjustmentType && (
          <div>
            <Label htmlFor="adj-type">Turi</Label>
            <Select id="adj-type" {...form.register("adjustment_type")}>
              <option value="BONUS">Mukofot</option>
              <option value="DEDUCTION">Chegirma</option>
            </Select>
          </div>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="adj-amount">Miqdor</Label>
            <Input id="adj-amount" inputMode="decimal" {...form.register("amount")} />
            <FieldError message={form.formState.errors.amount?.message} />
          </div>
          <div>
            <Label htmlFor="adj-date">Sana</Label>
            <Input id="adj-date" type="date" {...form.register("effective_date")} />
          </div>
        </div>
        <div>
          <Label htmlFor="adj-reason-code">
            {lockedAdjustmentType === "BONUS" ? "Bonus turi" : "Jarima turi"}
          </Label>
          <Select id="adj-reason-code" {...form.register("reason_code")}>
            {(lockedAdjustmentType === "BONUS"
              ? [
                  ["PERFORMANCE", "Samaradorlik"],
                  ["KPI", "KPI"],
                  ["EXTRA_WORK", "Qo‘shimcha ish"],
                  ["MANAGER_REWARD", "Menejer mukofoti"],
                  ["OTHER", "Boshqa"],
                ]
              : [
                  ["LATE", "Kech qolgani uchun"],
                  ["OUTSIDE", "Tashqariga chiqqani uchun"],
                  ["EARLY_LEAVE", "Erta ketgani uchun"],
                  ["ATTENDANCE", "Davomat"],
                  ["POLICY_VIOLATION", "Qoida buzilishi"],
                  ["PROPERTY_DAMAGE", "Mulkka zarar"],
                  ["OTHER", "Boshqa"],
                ]
            ).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label htmlFor="adj-reason">Sabab</Label>
          <Textarea id="adj-reason" {...form.register("reason")} />
          <FieldError message={form.formState.errors.reason?.message} />
        </div>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Bekor qilish
          </Button>
          <Button type="submit" disabled={create.isPending}>
            Yaratish
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export function PeriodForm({
  open,
  onClose,
  branches,
}: {
  open: boolean;
  onClose: () => void;
  branches: { id: string; name: string }[];
}) {
  const create = useCreatePeriod();
  const form = useForm<PeriodPayloadShape>({
    resolver: zodResolver(periodSchema),
    defaultValues: {
      branch_id: "",
      period_start: `${new Date().toISOString().slice(0, 7)}-01`,
      period_end: new Date().toISOString().slice(0, 10),
    },
  });
  return (
    <Dialog open={open} onClose={onClose} title="Yangi maosh davri" size="lg">
      <form
        onSubmit={form.handleSubmit(async (values) => {
          await create.mutateAsync(values);
          onClose();
        })}
        className="space-y-3"
      >
        <div>
          <Label htmlFor="period-branch">Filial</Label>
          <Select id="period-branch" {...form.register("branch_id")}>
            <option value="">Tanlang</option>
            {branches.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </Select>
          <FieldError message={form.formState.errors.branch_id?.message} />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="period-start">Boshlanishi</Label>
            <Input id="period-start" type="date" {...form.register("period_start")} />
          </div>
          <div>
            <Label htmlFor="period-end">Tugashi</Label>
            <Input id="period-end" type="date" {...form.register("period_end")} />
          </div>
        </div>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Bekor qilish
          </Button>
          <Button type="submit" disabled={create.isPending}>
            Yaratish
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export function PolicyCard({
  policy,
  branchId,
  canEdit,
}: {
  policy?: CompensationPolicyData | null;
  branchId: string;
  canEdit: boolean;
}) {
  const update = useUpdatePolicy();
  const form = useForm<PolicyPayloadShape>({
    resolver: zodResolver(policySchema),
    defaultValues: {
      currency: policy?.currency === "USD" ? "USD" : "UZS",
      monthly_proration: (policy?.monthly_proration as "FULL_PERIOD") ?? "FULL_PERIOD",
      minutes_per_hour: policy?.minutes_per_hour ?? 60,
      working_days_per_month: policy?.working_days_per_month ?? 27,
      hours_per_day: policy?.hours_per_day ?? 8,
      overtime_enabled: policy?.overtime_enabled ?? false,
    },
  });
  return (
    <Card>
      <CardHeader>
        <CardTitle>Moliyaviy siyosat</CardTitle>
        {policy && (
          <StatusBadge tone={policy.is_complete ? "present" : "late"}>
            {policy.is_complete ? "To‘liq" : "To‘ldirilmagan"}
          </StatusBadge>
        )}
      </CardHeader>
      <CardContent>
        {!canEdit ? (
          <p className="text-base text-ink-600">
            Siyosatni faqat administrator o‘zgartirishi mumkin.
          </p>
        ) : (
          <form
            onSubmit={form.handleSubmit(async (values) => {
              await update.mutateAsync({ branchId, payload: values as never });
            })}
            className="space-y-3"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="policy-currency">Valyuta</Label>
                <Select id="policy-currency" {...form.register("currency")}>
                  <option value="UZS">UZS</option>
                  <option value="USD">USD</option>
                </Select>
              </div>
              <div>
                <Label htmlFor="policy-proration">Oylik hisoblash</Label>
                <Select id="policy-proration" {...form.register("monthly_proration")}>
                  <option value="FULL_PERIOD">To‘liq davr</option>
                  <option value="CALENDAR_DAYS">Kalendar kunlari</option>
                  <option value="SCHEDULED_DAYS">Ish kunlari</option>
                </Select>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <Label htmlFor="policy-working-days">Ish kuni / oy</Label>
                <Input
                  id="policy-working-days"
                  type="number"
                  min={1}
                  {...form.register("working_days_per_month")}
                />
              </div>
              <div>
                <Label htmlFor="policy-hours-day">Soat / ish kuni</Label>
                <Input
                  id="policy-hours-day"
                  type="number"
                  min={1}
                  {...form.register("hours_per_day")}
                />
              </div>
              <div>
                <Label htmlFor="policy-minutes-hour">Daqiqa / soat</Label>
                <Input
                  id="policy-minutes-hour"
                  type="number"
                  min={1}
                  {...form.register("minutes_per_hour")}
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <input
                id="policy-overtime"
                type="checkbox"
                {...form.register("overtime_enabled")}
                className="h-5 w-5 accent-indigo"
              />
              <Label htmlFor="policy-overtime">Qo‘shimcha ish vaqtini hisoblash</Label>
            </div>
            <p className="text-caption text-ink-600">
              Kechikish va kelmaganlik uchun avtomatik pul chegirma qilinmaydi. Faqat tasdiqlangan
              tuzatishlar hisobga olinadi.
            </p>
            <Button type="submit" disabled={update.isPending}>
              Siyosatni saqlash
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
