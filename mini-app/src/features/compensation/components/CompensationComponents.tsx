/**Shared Compensation UI: tables, status badges, forms and dialogs.*/

import { zodResolver } from "@hookform/resolvers/zod";
import {
  Calculator,
  CheckCircle2,
  Clock3,
  FileText,
  Gift,
  Info,
  Lock,
  MinusCircle,
  Users,
  Wallet,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";

import { DataTable, type Column } from "@/components/data-display";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAuthStore } from "@/stores/auth";
import { Card, CardContent, CardHeader, CardTitle, StatCard } from "@/components/ui/card";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input, Select, Textarea } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/feedback";
import { Switch } from "@/components/ui/switch";
import {
  currentMonthIso,
  formatAmount,
  formatDate,
  formatMinutes,
  EMPTY_TEXT,
  formatRange,
  todayIso,
} from "@/utils/format";
import { statusLabel } from "@/utils/labels";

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

type BadgeTone = "present" | "late" | "absent" | "off" | "info" | "brand";

export function Money({ value, currency }: { value: string; currency: string }) {
  return (
    <span className="whitespace-nowrap font-mono tabular-nums">
      {formatAmount(value)} <span className="font-sans text-caption text-ink-600">{currency}</span>
    </span>
  );
}

const PAYROLL_STATUS_META: Record<string, { tone: BadgeTone; icon: ReactNode }> = {
  DRAFT: { tone: "off", icon: <FileText size={14} aria-hidden="true" /> },
  CALCULATED: { tone: "info", icon: <Calculator size={14} aria-hidden="true" /> },
  PENDING_APPROVAL: { tone: "late", icon: <Clock3 size={14} aria-hidden="true" /> },
  APPROVED: { tone: "present", icon: <CheckCircle2 size={14} aria-hidden="true" /> },
  CLOSED: { tone: "present", icon: <Lock size={14} aria-hidden="true" /> },
};

export function PayrollStatusBadge({ status }: { status: string }) {
  const meta = PAYROLL_STATUS_META[status] ?? {
    tone: "off" as BadgeTone,
    icon: <MinusCircle size={14} aria-hidden="true" />,
  };
  return (
    <StatusBadge tone={meta.tone} icon={meta.icon}>
      {statusLabel(status)}
    </StatusBadge>
  );
}

export function SummaryCards({ report }: { report?: CompensationSummary }) {
  const totals = report?.totals;
  return (
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
      <StatCard
        label="Jami maosh"
        value={totals ? <Money value={totals.net_amount} currency="UZS" /> : EMPTY_TEXT}
        icon={<Wallet size={16} aria-hidden="true" />}
        tone="brand"
      />
      <StatCard
        label="Xodimlar"
        value={totals?.employees ?? 0}
        icon={<Users size={16} aria-hidden="true" />}
      />
      <StatCard
        label="Mukofotlar"
        value={totals ? <Money value={totals.bonus_total} currency="UZS" /> : EMPTY_TEXT}
        icon={<Gift size={16} aria-hidden="true" />}
      />
      <StatCard
        label="Chegirmalar"
        value={totals ? <Money value={totals.deduction_total} currency="UZS" /> : EMPTY_TEXT}
        tone="late"
        neutral={String(report?.totals.deduction_total ?? "0") === "0"}
        icon={<MinusCircle size={16} aria-hidden="true" />}
      />
    </div>
  );
}

export function SalaryTable({ rows, loading = false }: { rows: SalaryRow[]; loading?: boolean }) {
  const activate = useActivateSalary();
  const columns: Column<SalaryRow>[] = [
    {
      key: "employee",
      header: "Xodim",
      cell: (row) => <span className="font-semibold">{row.employee_name}</span>,
    },
    { key: "branch", header: "Filial", cell: (row) => row.branch_name, hideOnMobile: true },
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
    {
      key: "effective",
      header: "Kuchga kiradi",
      cell: (row) => <span className="tabular-nums">{formatDate(row.effective_from)}</span>,
      hideOnMobile: true,
    },
    {
      key: "status",
      header: "Holat",
      cell: (row) => (
        <StatusBadge
          tone={row.status === "ACTIVE" ? "present" : "off"}
          icon={
            row.status === "ACTIVE" ? (
              <CheckCircle2 size={14} aria-hidden="true" />
            ) : (
              <Clock3 size={14} aria-hidden="true" />
            )
          }
        >
          {statusLabel(row.status)}
        </StatusBadge>
      ),
    },
    {
      key: "action",
      header: <span className="sr-only">Harakatlar</span>,
      cell: (row) =>
        row.status === "DRAFT" ? (
          <Button
            size="sm"
            variant="ghost"
            loading={activate.isPending}
            onClick={() => activate.mutate(row.id)}
          >
            Faollashtirish
          </Button>
        ) : (
          EMPTY_TEXT
        ),
    },
  ];
  if (!rows.length && !loading)
    return (
      <EmptyState
        title="Maosh shartnomasi yo‘q"
        description="Yangi shartnoma yaratish uchun formani to‘ldiring."
      />
    );
  return (
    <DataTable columns={columns} rows={rows} loading={loading} caption="Maosh shartnomalari" />
  );
}

export function AdjustmentTable({
  rows,
  canApprove,
  onAction,
  loading = false,
}: {
  rows: AdjustmentRow[];
  canApprove: boolean;
  onAction: (id: string, action: string, payload?: object) => void;
  loading?: boolean;
}) {
  const currentUserId = useAuthStore((state) => state.user?.id);
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [rejectNote, setRejectNote] = useState("");
  const [reversing, setReversing] = useState<string | null>(null);
  const [reversalReason, setReversalReason] = useState("");
  const columns: Column<AdjustmentRow>[] = [
    {
      key: "employee",
      header: "Xodim",
      cell: (row) => <span className="font-semibold">{row.employee_name}</span>,
    },
    {
      key: "type",
      header: "Turi",
      cell: (row) => (
        <span className="inline-flex items-center gap-1.5 text-ink-600">
          {row.adjustment_type === "BONUS" ? (
            <Gift size={14} aria-hidden="true" />
          ) : (
            <MinusCircle size={14} aria-hidden="true" />
          )}
          {row.adjustment_type === "BONUS" ? "Mukofot" : "Chegirma"}
        </span>
      ),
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
        <span className="line-clamp-2 max-w-xs" title={row.reason}>
          {row.reason}
        </span>
      ),
      hideOnMobile: true,
    },
    {
      key: "date",
      header: "Sana",
      cell: (row) => <span className="tabular-nums">{formatDate(row.effective_date)}</span>,
    },
    {
      key: "status",
      header: "Holat",
      cell: (row) => {
        const tone: BadgeTone =
          row.status === "APPROVED" ? "present" : row.status === "REJECTED" ? "absent" : "late";
        return (
          <StatusBadge
            tone={tone}
            icon={
              row.status === "APPROVED" ? (
                <CheckCircle2 size={14} aria-hidden="true" />
              ) : row.status === "REJECTED" ? (
                <MinusCircle size={14} aria-hidden="true" />
              ) : (
                <Clock3 size={14} aria-hidden="true" />
              )
            }
          >
            {statusLabel(row.status)}
          </StatusBadge>
        );
      },
    },
    {
      key: "actions",
      header: <span className="sr-only">Harakatlar</span>,
      cell: (row) => (
        <div className="flex flex-wrap justify-end gap-1">
          {canApprove && row.status === "PENDING" && (
            <>
              {currentUserId && row.created_by === currentUserId ? (
                <span className="inline-flex items-center gap-1.5 text-caption text-ink-600">
                  <Info size={14} aria-hidden="true" className="shrink-0" />
                  Boshqa rahbar tasdig‘i kerak
                </span>
              ) : (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => onAction(row.id, "approve", { note: "" })}
                >
                  Tasdiqlash
                </Button>
              )}
              <Button
                size="sm"
                variant="ghost"
                className="text-absent hover:bg-absent-bg hover:text-absent"
                onClick={() => {
                  setRejecting(row.id);
                  setRejectNote("");
                }}
              >
                Rad etish
              </Button>
            </>
          )}
          {canApprove && row.status === "APPROVED" && (
            <>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => onAction(row.id, "mark-paid", { note: "" })}
              >
                To‘langan
              </Button>
              {!row.reverses && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setReversing(row.id);
                    setReversalReason("");
                  }}
                >
                  Qaytarish
                </Button>
              )}
            </>
          )}
        </div>
      ),
    },
  ];
  if (!rows.length && !loading)
    return <EmptyState title="Tuzatish yo‘q" description="Mukofot yoki chegirma yaratilmagan." />;
  return (
    <>
      <DataTable columns={columns} rows={rows} loading={loading} caption="Mukofot va chegirmalar" />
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
          placeholder="Rad etish sababi…"
        />
      </ConfirmDialog>
      <ConfirmDialog
        open={Boolean(reversing)}
        onClose={() => setReversing(null)}
        onConfirm={() => {
          if (reversing) onAction(reversing, "reverse", { reason: reversalReason || "Tuzatish" });
          setReversing(null);
          setReversalReason("");
        }}
        title="Qaytarish / tuzatish"
        description="Asl yozuv o‘chirilmaydi; yangi tuzatish yozuvi yaratiladi."
      >
        <Textarea
          aria-label="Qaytarish sababi"
          value={reversalReason}
          onChange={(event) => setReversalReason(event.target.value)}
          placeholder="Qaytarish sababi…"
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
  loading = false,
}: {
  rows: PayrollPeriodRow[];
  onSelect: (id: string) => void;
  onAction: (id: string, action: string, payload?: object) => void;
  canManage: boolean;
  canClose: boolean;
  loading?: boolean;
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
    {
      key: "branch",
      header: "Filial",
      cell: (row) => <span className="font-semibold">{row.branch_name}</span>,
    },
    {
      key: "range",
      header: "Davr",
      cell: (row) => (
        <span className="tabular-nums">
          {formatRange(formatDate(row.period_start), formatDate(row.period_end))}
        </span>
      ),
    },
    { key: "status", header: "Holat", cell: (row) => <PayrollStatusBadge status={row.status} /> },
    {
      key: "records",
      header: "Xodimlar",
      cell: (row) => (
        <span className="inline-flex items-center gap-1.5 tabular-nums">
          <Users size={14} aria-hidden="true" className="text-ink-400" />
          {row.record_count}
        </span>
      ),
      numeric: true,
    },
    {
      key: "currency",
      header: "Valyuta",
      cell: (row) => (
        <span className="font-mono text-label text-ink-600">{row.currency || "belgilanmagan"}</span>
      ),
      hideOnMobile: true,
    },
    {
      key: "actions",
      header: <span className="sr-only">Harakatlar</span>,
      cell: (row) => (
        <div className="flex flex-wrap justify-end gap-1">
          <Button size="sm" variant="ghost" onClick={() => onSelect(row.id)}>
            Batafsil
          </Button>
          {canManage && row.status === "DRAFT" && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() =>
                row.record_count > 0
                  ? setPending({
                      id: row.id,
                      action: "calculate",
                      label: "Qayta hisoblash",
                      description: "Mavjud hisoblar yangilanadi. Davom etasizmi?",
                    })
                  : onAction(row.id, "calculate")
              }
            >
              {row.record_count > 0 ? "Qayta hisoblash" : "Hisoblash"}
            </Button>
          )}
          {canManage && row.status === "CALCULATED" && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() =>
                setPending({
                  id: row.id,
                  action: "submit",
                  label: "Yuborish",
                  description:
                    "Yuborilgach, davrni tahrirlab bo‘lmaydi. Uni davrni yaratmagan biznes egasi yoki shu filial menejeri tasdiqlashi kerak. Davom etasizmi?",
                })
              }
            >
              Yuborish
            </Button>
          )}
          {canManage &&
            row.status === "PENDING_APPROVAL" &&
            (row.created_by === currentUserId ? (
              <p className="flex basis-full items-start gap-1.5 text-caption text-ink-600">
                <Info size={14} aria-hidden="true" className="mt-0.5 shrink-0" />
                Siz yaratgan davrni boshqa biznes egasi yoki shu filial menejeri tasdiqlashi kerak.
              </p>
            ) : (
              <Button
                size="sm"
                variant="ghost"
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
              </Button>
            ))}
          {canClose && row.status === "APPROVED" && (
            <Button
              size="sm"
              variant="ghost"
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
            </Button>
          )}
          {canClose && row.status === "CLOSED" && (
            <Button
              size="sm"
              variant="ghost"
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
            </Button>
          )}
        </div>
      ),
    },
  ];
  if (!rows.length && !loading)
    return (
      <EmptyState
        title="Maosh davri yo‘q"
        description="Yangi davr yaratish uchun formani to‘ldiring."
      />
    );
  return (
    <>
      <DataTable columns={columns} rows={rows} loading={loading} caption="Maosh davrlari" />
      <ConfirmDialog
        open={!!pending}
        onClose={() => setPending(null)}
        onConfirm={() => {
          if (pending?.action === "calculate")
            onAction(pending.id, pending.action, { force: true });
          else if (pending) onAction(pending.id, pending.action);
        }}
        title={pending?.label ?? "Tasdiqlash"}
        description={pending?.description ?? ""}
        confirmLabel={pending?.label}
        destructive={pending?.destructive}
      />
    </>
  );
}

export function PayrollRecordTable({
  rows,
  loading = false,
}: {
  rows: PayrollRecordRow[];
  loading?: boolean;
}) {
  const columns: Column<PayrollRecordRow>[] = [
    {
      key: "employee",
      header: "Xodim",
      cell: (row) => <span className="font-semibold">{row.employee_name}</span>,
    },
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
      hideOnMobile: true,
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
      hideOnMobile: true,
    },
    {
      key: "net",
      header: "To‘lanadigan",
      cell: (row) => (
        <span className="font-semibold">
          <Money value={row.net_amount} currency={row.currency} />
        </span>
      ),
      numeric: true,
    },
  ];
  if (!rows.length && !loading)
    return (
      <EmptyState
        title="Yozuv yo‘q"
        description="Davr hisoblanganda xodimlar bo‘yicha natijalar paydo bo‘ladi."
      />
    );
  return (
    <DataTable columns={columns} rows={rows} loading={loading} caption="Xodimlar bo‘yicha maosh" />
  );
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
      effective_from: todayIso(),
    },
  });
  return (
    <Dialog open={open} onClose={onClose} title="Yangi maosh shartnomasi" size="lg">
      <form
        onSubmit={form.handleSubmit(async (values) => {
          await create.mutateAsync(values);
          onClose();
        })}
        className="space-y-3"
      >
        <Field
          label="Xodim"
          htmlFor="salary-employee"
          error={form.formState.errors.employee_id?.message}
        >
          <Select {...form.register("employee_id")}>
            <option value="">Tanlang</option>
            {employees.map((item) => (
              <option key={item.id} value={item.id}>
                {item.full_name}
              </option>
            ))}
          </Select>
        </Field>
        <Field
          label="Filial"
          htmlFor="salary-branch"
          error={form.formState.errors.branch_id?.message}
        >
          <Select {...form.register("branch_id")}>
            <option value="">Tanlang</option>
            {branches.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Maosh turi" htmlFor="salary-type">
          <Select {...form.register("salary_type")}>
            <option value="MONTHLY">Oylik</option>
            <option value="HOURLY">Soatlik</option>
          </Select>
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field
            label="Oylik maosh"
            htmlFor="salary-base"
            error={form.formState.errors.base_salary?.message}
          >
            <Input inputMode="decimal" {...form.register("base_salary")} />
          </Field>
          <Field
            label="Soatlik stavka"
            htmlFor="salary-rate"
            error={form.formState.errors.hourly_rate?.message}
          >
            <Input inputMode="decimal" {...form.register("hourly_rate")} />
          </Field>
        </div>
        <Field
          label="Kuchga kirish sanasi"
          htmlFor="salary-from"
          error={form.formState.errors.effective_from?.message}
        >
          <Input type="date" {...form.register("effective_from")} />
        </Field>
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" onClick={onClose}>
            Bekor qilish
          </Button>
          <Button type="submit" loading={create.isPending}>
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
      effective_date: todayIso(),
    },
  });
  const selectedType = useWatch({ control: form.control, name: "adjustment_type" });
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
          await create.mutateAsync(values);
          onClose();
        })}
        className="space-y-3"
      >
        <Field
          label="Xodim"
          htmlFor="adj-employee"
          error={form.formState.errors.employee_id?.message}
        >
          <Select {...form.register("employee_id")}>
            <option value="">Tanlang</option>
            {employees.map((item) => (
              <option key={item.id} value={item.id}>
                {item.full_name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Filial" htmlFor="adj-branch" error={form.formState.errors.branch_id?.message}>
          <Select {...form.register("branch_id")}>
            <option value="">Tanlang</option>
            {branches.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </Select>
        </Field>
        {!lockedAdjustmentType && (
          <Field label="Turi" htmlFor="adj-type">
            <Select
              {...form.register("adjustment_type", {
                onChange: () => form.setValue("reason_code", "OTHER"),
              })}
            >
              <option value="BONUS">Mukofot</option>
              <option value="DEDUCTION">Chegirma</option>
            </Select>
          </Field>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Miqdor" htmlFor="adj-amount" error={form.formState.errors.amount?.message}>
            <Input inputMode="decimal" {...form.register("amount")} />
          </Field>
          <Field label="Sana" htmlFor="adj-date">
            <Input type="date" {...form.register("effective_date")} />
          </Field>
        </div>
        <Field
          label={selectedType === "BONUS" ? "Bonus turi" : "Jarima turi"}
          htmlFor="adj-reason-code"
        >
          <Select {...form.register("reason_code")}>
            {(selectedType === "BONUS"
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
        </Field>
        <Field label="Sabab" htmlFor="adj-reason" error={form.formState.errors.reason?.message}>
          <Textarea {...form.register("reason")} />
        </Field>
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" onClick={onClose}>
            Bekor qilish
          </Button>
          <Button type="submit" loading={create.isPending}>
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
  const today = todayIso();
  const form = useForm<PeriodPayloadShape>({
    resolver: zodResolver(periodSchema),
    defaultValues: {
      branch_id: "",
      period_start: `${currentMonthIso()}-01`,
      period_end: today,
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
        <Field
          label="Filial"
          htmlFor="period-branch"
          error={form.formState.errors.branch_id?.message}
        >
          <Select {...form.register("branch_id")}>
            <option value="">Tanlang</option>
            {branches.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </Select>
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Boshlanishi" htmlFor="period-start">
            <Input type="date" {...form.register("period_start")} />
          </Field>
          <Field label="Tugashi" htmlFor="period-end">
            <Input type="date" {...form.register("period_end")} />
          </Field>
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" onClick={onClose}>
            Bekor qilish
          </Button>
          <Button type="submit" loading={create.isPending}>
            Yaratish
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function policyDefaults(policy?: CompensationPolicyData | null): PolicyPayloadShape {
  return {
    currency: policy?.currency === "USD" ? "USD" : "UZS",
    monthly_proration:
      (policy?.monthly_proration as PolicyPayloadShape["monthly_proration"]) ?? "FULL_PERIOD",
    minutes_per_hour: policy?.minutes_per_hour ?? 60,
    working_days_per_month: policy?.working_days_per_month ?? 27,
    hours_per_day: policy?.hours_per_day ?? 8,
    overtime_enabled: policy?.overtime_enabled ?? false,
    overtime_multiplier: policy?.overtime_multiplier ?? "",
  };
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
    defaultValues: policyDefaults(policy),
  });
  // The query resolves after mount and the branch can change: keep the form in
  // sync instead of freezing the first-render defaults.
  useEffect(() => {
    form.reset(policyDefaults(policy));
  }, [policy, form]);
  const overtimeEnabled = useWatch({ control: form.control, name: "overtime_enabled" });
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Wallet size={18} aria-hidden="true" className="text-ink-600" />
          <CardTitle>Moliyaviy siyosat</CardTitle>
        </div>
        {policy && (
          <StatusBadge
            tone={policy.is_complete ? "present" : "late"}
            icon={
              policy.is_complete ? (
                <CheckCircle2 size={14} aria-hidden="true" />
              ) : (
                <Clock3 size={14} aria-hidden="true" />
              )
            }
          >
            {policy.is_complete ? "To‘liq" : "To‘ldirilmagan"}
          </StatusBadge>
        )}
      </CardHeader>
      <CardContent>
        {!canEdit ? (
          <p className="text-base text-ink-600">
            Siyosatni faqat biznes egasi o‘zgartirishi mumkin.
          </p>
        ) : (
          <form
            onSubmit={form.handleSubmit(async (values) => {
              await update.mutateAsync({
                branchId,
                payload: {
                  currency: values.currency,
                  monthly_proration: values.monthly_proration,
                  minutes_per_hour: values.minutes_per_hour,
                  working_days_per_month: values.working_days_per_month,
                  hours_per_day: values.hours_per_day,
                  overtime_enabled: values.overtime_enabled,
                  ...(values.overtime_enabled && values.overtime_multiplier
                    ? { overtime_multiplier: values.overtime_multiplier }
                    : {}),
                },
              });
            })}
            className="space-y-3"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Valyuta" htmlFor="policy-currency">
                <Select {...form.register("currency")}>
                  <option value="UZS">UZS</option>
                  <option value="USD">USD</option>
                </Select>
              </Field>
              <Field label="Oylik hisoblash" htmlFor="policy-proration">
                <Select {...form.register("monthly_proration")}>
                  <option value="FULL_PERIOD">To‘liq davr</option>
                  <option value="CALENDAR_DAYS">Kalendar kunlari</option>
                  <option value="SCHEDULED_DAYS">Ish kunlari</option>
                </Select>
              </Field>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Ish kuni / oy" htmlFor="policy-working-days">
                <Input
                  type="number"
                  min={1}
                  {...form.register("working_days_per_month", { valueAsNumber: true })}
                />
              </Field>
              <Field label="Soat / ish kuni" htmlFor="policy-hours-day">
                <Input
                  type="number"
                  min={1}
                  {...form.register("hours_per_day", { valueAsNumber: true })}
                />
              </Field>
              <Field label="Daqiqa / soat" htmlFor="policy-minutes-hour">
                <Input
                  type="number"
                  min={1}
                  {...form.register("minutes_per_hour", { valueAsNumber: true })}
                />
              </Field>
            </div>
            <Controller
              control={form.control}
              name="overtime_enabled"
              render={({ field }) => (
                <Switch
                  id="policy-overtime"
                  checked={Boolean(field.value)}
                  onChange={field.onChange}
                  label="Qo‘shimcha ish vaqtini hisoblash"
                />
              )}
            />
            {overtimeEnabled && (
              <div className="max-w-xs">
                <Field
                  label="Koeffitsiyent"
                  htmlFor="policy-overtime-multiplier"
                  error={form.formState.errors.overtime_multiplier?.message}
                >
                  <Input
                    type="number"
                    step="0.1"
                    min="1"
                    max="10"
                    {...form.register("overtime_multiplier")}
                  />
                </Field>
              </div>
            )}
            <p className="flex items-start gap-1.5 text-caption text-ink-600">
              <Info size={14} aria-hidden="true" className="mt-0.5 shrink-0" />
              Kechikish va kelmaganlik uchun avtomatik pul chegirma qilinmaydi. Faqat tasdiqlangan
              tuzatishlar hisobga olinadi.
            </p>
            <Button type="submit" loading={update.isPending}>
              Siyosatni saqlash
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
