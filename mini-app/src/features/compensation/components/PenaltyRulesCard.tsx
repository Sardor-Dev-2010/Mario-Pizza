/**Configurable fine templates per branch: a LATE rule replaces the salary-based
 * late fine with an explicit per-minute amount. Owner configures, managers read. */

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog, Dialog, DialogFooter } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Checkbox, Input, Select } from "@/components/ui/input";
import { EmptyState, LoadingState } from "@/components/ui/feedback";
import { formatAmount } from "@/utils/format";
import type { PenaltyRuleData } from "../types";
import {
  useCreatePenaltyRule,
  useDeletePenaltyRule,
  usePenaltyRules,
  useUpdatePenaltyRule,
} from "../hooks/compensation.queries";

const REASONS = [
  { value: "LATE", label: "Kechikish" },
  { value: "EARLY_LEAVE", label: "Erta ketish" },
  { value: "ABSENCE", label: "Kelmaslik" },
  { value: "OUTSIDE", label: "Ish vaqtida tashqarida" },
  { value: "OTHER", label: "Boshqa" },
];

function reasonLabel(code: string): string {
  return REASONS.find((reason) => reason.value === code)?.label ?? code;
}

interface FormState {
  id?: string;
  reason_code: string;
  name: string;
  per_minute_amount: string;
  fixed_amount: string;
  is_active: boolean;
}

const EMPTY_FORM: FormState = {
  reason_code: "LATE",
  name: "",
  per_minute_amount: "",
  fixed_amount: "",
  is_active: true,
};

export function PenaltyRulesCard({
  branchId,
  canEdit,
}: {
  branchId: string | null;
  canEdit: boolean;
}) {
  const rules = usePenaltyRules(branchId ?? undefined);
  const create = useCreatePenaltyRule();
  const update = useUpdatePenaltyRule();
  const remove = useDeletePenaltyRule();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PenaltyRuleData | null>(null);

  const openCreate = () => {
    setForm(EMPTY_FORM);
    setFormError(null);
    setOpen(true);
  };

  const openEdit = (rule: PenaltyRuleData) => {
    setForm({
      id: rule.id,
      reason_code: rule.reason_code,
      name: rule.name,
      per_minute_amount: rule.per_minute_amount ?? "",
      fixed_amount: rule.fixed_amount ?? "",
      is_active: rule.is_active,
    });
    setFormError(null);
    setOpen(true);
  };

  const submit = () => {
    if (!form.name.trim()) {
      setFormError("Shablon nomini yozing.");
      return;
    }
    if (!form.per_minute_amount && !form.fixed_amount) {
      setFormError("Kamida bitta summa kiriting: daqiqa uchun yoki qat’iy summa.");
      return;
    }
    const payload = {
      reason_code: form.reason_code,
      name: form.name.trim(),
      per_minute_amount: form.per_minute_amount || null,
      fixed_amount: form.fixed_amount || null,
      is_active: form.is_active,
    };
    const done = { onSuccess: () => setOpen(false) };
    if (form.id) update.mutate({ id: form.id, payload }, done);
    else if (branchId) create.mutate({ branchId, payload }, done);
  };

  const rows = rules.data ?? [];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Jarima shabloni</CardTitle>
        {canEdit && (
          <Button size="sm" variant="secondary" onClick={openCreate} disabled={!branchId}>
            <Plus size={16} aria-hidden="true" /> Qo‘shish
          </Button>
        )}
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="max-w-[70ch] text-caption text-ink-600">
          Shablon bo‘lmasa, kechikish jarimasi har bir xodimning o‘z oyligi va o‘sha kundagi ish
          soatiga mutanosib hisoblanadi. Boshliq «Kechikish» shabloni kiritsa, shu stavka
          qo‘llanadi.
        </p>
        {rules.isLoading && <LoadingState label="Shablonlar yuklanmoqda…" />}
        {!rules.isLoading && !rows.length && (
          <EmptyState
            bare
            title="Shablon yo‘q"
            description="Hozir jarima har bir xodimning o‘z oyligi va kunlik ish soati asosida hisoblanadi. Boshliq alohida stavka belgilamoqchi bo‘lsa, shablon qo‘shing."
          />
        )}
        {rows.length > 0 && (
          <ul className="divide-y divide-fog">
            {rows.map((rule) => (
              <li key={rule.id} className="flex flex-wrap items-center gap-2 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-base font-semibold text-ink">{rule.name}</p>
                  <p className="text-caption text-ink-600">
                    {reasonLabel(rule.reason_code)}
                    {rule.per_minute_amount
                      ? ` · 1 daq = ${formatAmount(rule.per_minute_amount)} so‘m`
                      : ""}
                    {rule.fixed_amount ? ` · qat’iy ${formatAmount(rule.fixed_amount)} so‘m` : ""}
                  </p>
                </div>
                <span
                  className={
                    rule.is_active
                      ? "rounded-pill bg-present-bg px-2.5 py-1 text-caption font-semibold text-present"
                      : "rounded-pill bg-off-bg px-2.5 py-1 text-caption font-semibold text-off"
                  }
                >
                  {rule.is_active ? "Faol" : "Faol emas"}
                </span>
                {canEdit && (
                  <>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`${rule.name} shablonini tahrirlash`}
                      onClick={() => openEdit(rule)}
                    >
                      <Pencil size={16} aria-hidden="true" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-absent hover:bg-absent-bg hover:text-absent"
                      aria-label={`${rule.name} shablonini o‘chirish`}
                      onClick={() => setDeleteTarget(rule)}
                    >
                      <Trash2 size={16} aria-hidden="true" />
                    </Button>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </CardContent>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={form.id ? "Shablonni tahrirlash" : "Yangi jarima shabloni"}
      >
        <div className="space-y-3">
          <Field label="Sabab" htmlFor="penalty-reason">
            <Select
              value={form.reason_code}
              onChange={(event) => setForm({ ...form, reason_code: event.target.value })}
            >
              {REASONS.map((reason) => (
                <option key={reason.value} value={reason.value}>
                  {reason.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Nomi" htmlFor="penalty-name">
            <Input
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
              placeholder="Masalan: 15 daqiqadan keyin jarima"
            />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={"Daqiqa uchun (so'm)"} htmlFor="penalty-per-minute">
              <Input
                type="number"
                inputMode="decimal"
                min={0}
                value={form.per_minute_amount}
                onChange={(event) => setForm({ ...form, per_minute_amount: event.target.value })}
              />
            </Field>
            <Field label={"Qat'iy summa (so'm)"} htmlFor="penalty-fixed">
              <Input
                type="number"
                inputMode="decimal"
                min={0}
                value={form.fixed_amount}
                onChange={(event) => setForm({ ...form, fixed_amount: event.target.value })}
              />
            </Field>
          </div>
          <label className="flex min-h-11 items-center gap-2 text-label text-ink-600">
            <Checkbox
              checked={form.is_active}
              onChange={(event) => setForm({ ...form, is_active: event.target.checked })}
              aria-label="Shablon faol"
            />
            Faol
          </label>
          {formError && (
            <p role="alert" className="text-label text-absent">
              {formError}
            </p>
          )}
          <DialogFooter>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Bekor qilish
            </Button>
            <Button
              loading={create.isPending || update.isPending}
              onClick={submit}
              disabled={!branchId}
            >
              Saqlash
            </Button>
          </DialogFooter>
        </div>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) remove.mutate(deleteTarget.id);
        }}
        title="Shablonni o‘chirish"
        description={`"${deleteTarget?.name ?? ""}" shabloni o‘chiriladi. Bu amalni qaytarib bo‘lmaydi.`}
        confirmLabel="O‘chirish"
        destructive
      />
    </Card>
  );
}
