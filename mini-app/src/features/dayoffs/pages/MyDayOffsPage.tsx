/**Employee self-service day-offs: create own requests, track status, cancel (Phase 22).*/

import { CalendarDays, Plus } from "lucide-react";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { PageHeader } from "@/components/data-display";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/feedback";
import { FieldError, Input, Label, Select } from "@/components/ui/input";
import { asRows, useDebounced } from "@/hooks";
import { dayOffsApi, type DayOffParams } from "@/services/api/dayoffs";
import { errorMessage } from "@/services/api/client";
import { toast } from "@/stores/ui";
import type { DayOff } from "@/types/api";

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

import { humanizedCopy } from "@/utils/copy";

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
    setFormError(null);
    createDayOff.mutate();
  }

  const rows = asRows(dayOffs.data);
  const count = dayOffs.data && !Array.isArray(dayOffs.data) ? dayOffs.data.count : 0;
  const pageSize = params.page_size ?? 10;
  const page = params.page ?? 1;
  const totalPages = Math.max(1, Math.ceil(count / pageSize));

  return (
    <section className="space-y-5">
      <PageHeader
        title="Mening dam olishlarim"
        description="Dam olish va ta‘til so‘rovlaringiz, ularning holati va bekor qilish."
        actions={
          <Button
            type="button"
            onClick={() => {
              setForm(EMPTY_FORM);
              setFormError(null);
              setCreateOpen(true);
            }}
          >
            <Plus size={18} /> Yangi so‘rov
          </Button>
        }
      />

      <div className="flex flex-wrap items-end gap-3">
        <div className="relative min-w-56 flex-1">
          <Label htmlFor="my-dayoff-search">Qidirish</Label>
          <Input
            id="my-dayoff-search"
            value={params.search ?? ""}
            onChange={(event) =>
              setParams((previous) => ({ ...previous, search: event.target.value, page: 1 }))
            }
            placeholder="Sabab bo‘yicha"
            aria-label="Dam olish so‘rovlarini qidirish"
          />
        </div>
        <div>
          <Label htmlFor="my-dayoff-status">Holat</Label>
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
            className="w-44"
          >
            <option value="">Barchasi</option>
            {Object.entries(DAY_OFF_STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label htmlFor="my-dayoff-type">Turi</Label>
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
      </div>

      <Card>
        <CardHeader>
          <CardTitle>So‘rovlarim</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {dayOffs.isPending && <LoadingState label="So‘rovlar yuklanmoqda…" />}
          {dayOffs.isError && (
            <ErrorState error={dayOffs.error} onRetry={() => void dayOffs.refetch()} />
          )}
          {!dayOffs.isPending && !dayOffs.isError && !rows.length && (
            <EmptyState
              title="Hali so‘rovlar yo‘q"
              description="Yangi dam olish so‘rovi yarating va tasdiqlanishini kuting."
              icon={<CalendarDays size={32} strokeWidth={1.75} />}
            />
          )}
          {rows.length > 0 && (
            <ul className="space-y-3">
              {rows.map((row) => (
                <li
                  key={row.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-powder bg-white p-4"
                >
                  <div>
                    <p className="font-semibold">
                      {humanizedCopy.range(row.start_date, row.end_date)}
                    </p>
                    <p className="text-caption text-ink-600">
                      {DAY_OFF_TYPE_LABELS[row.day_off_type]}
                      {row.reason ? ` · ${row.reason}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <DayOffStatusBadge status={row.status} />
                    {(row.status === "PENDING" || row.status === "APPROVED") && (
                      <button
                        className="inline-flex min-h-11 items-center text-label text-brand-600 hover:underline md:min-h-6"
                        onClick={() => setCancelling(row)}
                      >
                        Bekor qilish
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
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
        </CardContent>
      </Card>

      <Dialog open={createOpen} onClose={closeDialog} title="Yangi dam olish so‘rovi">
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="my-dayoff-start">Boshlanish</Label>
              <Input
                id="my-dayoff-start"
                type="date"
                value={form.start_date}
                onChange={(event) => setForm({ ...form, start_date: event.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="my-dayoff-end">Tugash</Label>
              <Input
                id="my-dayoff-end"
                type="date"
                value={form.end_date}
                onChange={(event) => setForm({ ...form, end_date: event.target.value })}
              />
            </div>
          </div>
          <div>
            <Label htmlFor="my-dayoff-form-type">Turi</Label>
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
            <p className="mt-1 text-caption text-ink-600">
              Tasdiqlangan ta‘til turlari sizning ish haqi hisobingizga ta‘sir qilishi mumkin.
            </p>
          </div>
          <div>
            <Label htmlFor="my-dayoff-reason">Sabab</Label>
            <Input
              id="my-dayoff-reason"
              value={form.reason}
              onChange={(event) => setForm({ ...form, reason: event.target.value })}
              placeholder="Sababni yozing"
            />
          </div>
          {formError && <FieldError message={formError} />}
          <Button
            className="w-full"
            type="button"
            disabled={createDayOff.isPending}
            onClick={submit}
          >
            {createDayOff.isPending ? "Yuborilmoqda…" : "Yuborish"}
          </Button>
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
    </section>
  );
}
