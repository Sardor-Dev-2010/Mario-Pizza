/**Employee self-service day-offs: create, track and cancel requests, mobile-first.*/

import { CalendarDays, Plus, Search } from "lucide-react";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { Page, PageSection } from "@/components/layout/page";
import { PageHeader } from "@/components/data-display";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog, Dialog, DialogFooter } from "@/components/ui/dialog";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/feedback";
import { Field } from "@/components/ui/field";
import { FieldError, Input, Label, Select } from "@/components/ui/input";
import { DataRow } from "@/features/employee/components/MobileUI";
import { asRows, useDebounced } from "@/hooks";
import { dayOffsApi, type DayOffParams } from "@/services/api/dayoffs";
import { errorMessage } from "@/services/api/client";
import { toast } from "@/stores/ui";
import type { DayOff } from "@/types/api";
import { humanizedCopy } from "@/utils/copy";

import { DayOffStatusBadge } from "../components/dayOffBadges";
import { DAY_OFF_STATUS_LABELS, DAY_OFF_TYPE_LABELS } from "../components/dayOffLabels";

interface DayOffForm {
  start_date: string;
  end_date: string;
  day_off_type: string;
  reason: string;
}

const EMPTY_FORM: DayOffForm = {
  start_date: "",
  end_date: "",
  day_off_type: "REGULAR",
  reason: "",
};

export function MyDayOffsPage() {
  const queryClient = useQueryClient();
  const [params, setParams] = useState<DayOffParams>({
    page: 1,
    page_size: 10,
    ordering: "-start_date",
  });
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState<DayOffForm>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [errorField, setErrorField] = useState<string | null>(null);

  /**Focus the invalid control and tie the message to it through <Field error>.*/
  function fail(id: string, message: string): void {
    setErrorField(id);
    setFormError(message);
    requestAnimationFrame(() => document.getElementById(id)?.focus());
  }

  const [cancelling, setCancelling] = useState<DayOff | null>(null);

  const debouncedSearch = useDebounced(params.search ?? "", 300);
  const dayOffs = useQuery({
    queryKey: ["dayOffs", "mine", { ...params, search: debouncedSearch || undefined }],
    queryFn: () => dayOffsApi.list({ ...params, search: debouncedSearch || undefined }),
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["dayOffs"] });
  };

  const createDayOff = useMutation({
    mutationFn: () =>
      dayOffsApi.create({
        start_date: form.start_date,
        end_date: form.end_date,
        day_off_type: form.day_off_type,
        reason: form.reason.trim(),
      }),
    onSuccess: () => {
      toast.success("Dam olish so‘rovi yuborildi");
      invalidate();
      closeDialog();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const cancelDayOff = useMutation({
    mutationFn: (id: string) => dayOffsApi.act(id, "cancel"),
    onSuccess: () => {
      toast.success("So‘rov bekor qilindi");
      invalidate();
      setCancelling(null);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  function closeDialog(): void {
    setCreateOpen(false);
    setForm(EMPTY_FORM);
    setFormError(null);
    setErrorField(null);
  }

  function submit(): void {
    if (!form.start_date || !form.end_date) {
      fail("my-dayoff-start", "Boshlanish va tugash sanalari majburiy.");
      return;
    }
    if (form.end_date < form.start_date) {
      fail("my-dayoff-end", "Tugash sanasi boshlanish sanasidan oldin bo‘lishi mumkin emas.");
      return;
    }
    setFormError(null);
    setErrorField(null);
    createDayOff.mutate();
  }

  const rows = asRows(dayOffs.data);
  const count = !Array.isArray(dayOffs.data) ? (dayOffs.data?.count ?? rows.length) : rows.length;
  const totalPages = Math.max(1, Math.ceil(count / (params.page_size ?? 10)));
  const page = params.page ?? 1;

  return (
    <Page>
      <PageHeader
        title="Mening dam olishlarim"
        description="Dam olish va ta‘til so‘rovlaringiz, ularning holati va bekor qilish."
        actions={
          <Button
            type="button"
            className="w-full sm:w-auto"
            onClick={() => {
              setForm(EMPTY_FORM);
              setFormError(null);
              setCreateOpen(true);
            }}
          >
            <Plus size={18} aria-hidden="true" /> Yangi so‘rov
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {/* Field would inject the id onto the wrapper div while the input keeps
            its own, producing a duplicate id; label the input directly instead. */}
        <div className="min-w-0">
          <Label htmlFor="my-dayoff-search">Qidirish</Label>
          <div className="relative">
            <Search
              size={16}
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400"
            />
            <Input
              id="my-dayoff-search"
              value={params.search ?? ""}
              onChange={(event) =>
                setParams((previous) => ({ ...previous, search: event.target.value, page: 1 }))
              }
              placeholder="Sabab bo‘yicha…"
              className="pl-9"
            />
          </div>
        </div>
        <Field label="Holat" htmlFor="my-dayoff-status">
          <Select
            id="my-dayoff-status"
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
            {Object.entries(DAY_OFF_STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Turi" htmlFor="my-dayoff-type">
          <Select
            id="my-dayoff-type"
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
      </div>

      <PageSection title="So‘rovlarim">
        {!dayOffs.isPending && !dayOffs.isError && !rows.length ? (
          <EmptyState
            title="Hali so‘rovlar yo‘q"
            description="Yangi dam olish so‘rovi yarating va tasdiqlanishini kuting."
            icon={<CalendarDays size={32} strokeWidth={1.75} aria-hidden="true" />}
          />
        ) : (
          <Card>
            <CardContent>
              {dayOffs.isPending && <LoadingState label="So‘rovlar yuklanmoqda…" />}
              {dayOffs.isError && (
                <ErrorState error={dayOffs.error} onRetry={() => void dayOffs.refetch()} />
              )}
              {rows.length > 0 && (
                <ul className="space-y-3">
                  {rows.map((row) => (
                    <DataRow
                      key={row.id}
                      icon={CalendarDays}
                      title={humanizedCopy.range(row.start_date, row.end_date)}
                      subtitle={
                        <>
                          {DAY_OFF_TYPE_LABELS[row.day_off_type]}
                          {row.reason ? ` · ${row.reason}` : ""}
                        </>
                      }
                      trailing={<DayOffStatusBadge status={row.status} />}
                      action={
                        (row.status === "PENDING" || row.status === "APPROVED") && (
                          <Button variant="secondary" size="sm" onClick={() => setCancelling(row)}>
                            Bekor qilish
                          </Button>
                        )
                      }
                    />
                  ))}
                </ul>
              )}
              {totalPages > 1 && (
                <div className="flex items-center justify-between gap-2 pt-3">
                  <Button
                    variant="secondary"
                    className="flex-1"
                    disabled={page <= 1}
                    onClick={() => setParams((previous) => ({ ...previous, page: page - 1 }))}
                  >
                    Oldingi
                  </Button>
                  <span className="shrink-0 text-label tabular-nums text-ink-600">
                    {page} / {totalPages}
                  </span>
                  <Button
                    variant="secondary"
                    className="flex-1"
                    disabled={page >= totalPages}
                    onClick={() => setParams((previous) => ({ ...previous, page: page + 1 }))}
                  >
                    Keyingi
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </PageSection>

      <Dialog open={createOpen} onClose={closeDialog} title="Yangi dam olish so‘rovi">
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Field
              label="Boshlanish"
              htmlFor="my-dayoff-start"
              error={errorField === "my-dayoff-start" ? (formError ?? undefined) : undefined}
            >
              <Input
                id="my-dayoff-start"
                type="date"
                value={form.start_date}
                onChange={(event) => setForm({ ...form, start_date: event.target.value })}
              />
            </Field>
            <Field
              label="Tugash"
              htmlFor="my-dayoff-end"
              error={errorField === "my-dayoff-end" ? (formError ?? undefined) : undefined}
            >
              <Input
                id="my-dayoff-end"
                type="date"
                value={form.end_date}
                onChange={(event) => setForm({ ...form, end_date: event.target.value })}
              />
            </Field>
          </div>
          <Field
            label="Turi"
            htmlFor="my-dayoff-form-type"
            hint="Tasdiqlangan ta‘til turlari ish haqi hisobingizga ta‘sir qilishi mumkin."
          >
            <Select
              id="my-dayoff-form-type"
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
          <Field label="Sabab" htmlFor="my-dayoff-reason">
            <Input
              id="my-dayoff-reason"
              value={form.reason}
              onChange={(event) => setForm({ ...form, reason: event.target.value })}
              placeholder="Sababni yozing…"
            />
          </Field>
          {formError && !errorField && <FieldError message={formError} />}
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={closeDialog}>
              Bekor qilish
            </Button>
            <Button
              type="button"
              className="flex-1"
              disabled={createDayOff.isPending}
              onClick={submit}
            >
              {createDayOff.isPending ? "Yuborilmoqda…" : "Yuborish"}
            </Button>
          </DialogFooter>
        </div>
      </Dialog>

      <ConfirmDialog
        open={Boolean(cancelling)}
        onClose={() => setCancelling(null)}
        onConfirm={() => {
          if (cancelling) cancelDayOff.mutate(cancelling.id);
        }}
        title="So‘rovni bekor qilish"
        description={`${humanizedCopy.range(cancelling?.start_date ?? "", cancelling?.end_date ?? "")} sanalari uchun so‘rov bekor qilinadi. Bu amalni ortga qaytarib bo‘lmaydi.`}
        confirmLabel="Ha, bekor qilish"
        destructive
      />
    </Page>
  );
}
