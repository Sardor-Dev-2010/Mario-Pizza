/**Employee permission request: ask a manager to excuse minutes of one work day.
 * An approved request removes those minutes from the lateness that is fined. */

import { ShieldCheck, X } from "lucide-react";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Select } from "@/components/ui/input";
import { dayOffsApi } from "@/services/api/dayoffs";
import { errorMessage } from "@/services/api/client";
import { toast } from "@/stores/ui";
import { Input, Textarea } from "@/components/ui/input";
import { EmptyState, LoadingState } from "@/components/ui/feedback";
import { asRows } from "@/hooks";
import type { ExcuseRequestStatus } from "@/types/api";
import { formatDate, todayIso } from "@/utils/format";

import { useCancelExcuse, useCreateExcuse, useExcuseRequests } from "../hooks/useAttendance";

const STATUS: Record<
  ExcuseRequestStatus,
  { label: string; tone: "present" | "late" | "absent" | "off" }
> = {
  PENDING: { label: "Kutilmoqda", tone: "late" },
  APPROVED: { label: "Tasdiqlangan", tone: "present" },
  REJECTED: { label: "Rad etilgan", tone: "absent" },
  CANCELLED: { label: "Bekor qilingan", tone: "off" },
};

export function ExcuseRequestCard({ branchId }: { branchId: string | null }) {
  const requests = useExcuseRequests({ mine: true, page_size: 5 });
  const create = useCreateExcuse();
  const cancel = useCancelExcuse();
  const [workDate, setWorkDate] = useState(todayIso());
  const [minutes, setMinutes] = useState("");
  const [reason, setReason] = useState("");
  const [mode, setMode] = useState<"minutes" | "day_off">("minutes");
  const [paySource, setPaySource] = useState<"PAID_LEAVE" | "UNPAID_LEAVE">("PAID_LEAVE");
  const [localError, setLocalError] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const createDayOff = useMutation({
    mutationFn: () =>
      dayOffsApi.create({
        start_date: workDate,
        end_date: workDate,
        day_off_type: paySource,
        reason: reason.trim(),
      }),
    onSuccess: () => {
      setReason("");
      toast.success("1 kunlik dam olish so‘rovi yuborildi");
      void queryClient.invalidateQueries({ queryKey: ["dayOffs"] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const rows = asRows(requests.data);

  const submit = () => {
    if (!branchId) {
      setLocalError("Filial biriktirilmagan; menejer bilan bog‘laning.");
      return;
    }
    if (mode === "day_off") {
      if (!reason.trim()) {
        setLocalError("Dam olish sababini yozing.");
        return;
      }
      setLocalError(null);
      createDayOff.mutate();
      return;
    }
    const value = Number(minutes);
    if (!Number.isFinite(value) || value < 1 || value > 240) {
      setLocalError("Ruxsat 1 dan 240 daqiqagacha bo‘lishi kerak.");
      return;
    }
    if (!reason.trim()) {
      setLocalError("Ruxsat sababini yozing.");
      return;
    }
    setLocalError(null);
    create.mutate(
      { branch_id: branchId, work_date: workDate, minutes: value, reason: reason.trim() },
      {
        onSuccess: () => {
          setMinutes("");
          setReason("");
        },
      },
    );
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ShieldCheck size={18} className="text-ink-600" aria-hidden="true" /> Ruxsat so‘rash
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="max-w-[70ch] text-caption text-ink-600">
          Ishga kech qolsangiz yoki kelmay qolsangiz, menejerdan ruxsat so‘rang. Menejer tasdiqlagan
          vaqtdan boshlab shu daqiqalar ichida kelsangiz jarima yo‘q; ruxsat vaqti tugagandan keyin
          kelgan har bir daqiqa uchun jarima yoziladi.
        </p>
        <form
          noValidate
          className="grid gap-3 sm:grid-cols-2"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <Field label="Sana" htmlFor="excuse-date">
            <Input
              type="date"
              value={workDate}
              max={mode === "minutes" ? todayIso() : undefined}
              onChange={(event) => setWorkDate(event.target.value)}
            />
          </Field>
          <Field label="So‘rov turi" htmlFor="excuse-mode">
            <Select
              id="excuse-mode"
              value={mode}
              onChange={(event) => {
                setMode(event.target.value as "minutes" | "day_off");
                setLocalError(null);
              }}
            >
              <option value="minutes">Kechikish / ruxsat daqiqalari</option>
              <option value="day_off">1 kun dam olish</option>
            </Select>
          </Field>
          {mode === "minutes" ? (
            <div className="sm:col-span-2">
              <Field label="Daqiqa" htmlFor="excuse-minutes" hint="1–240 daqiqa yoki tez tanlang.">
                <Input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={240}
                  value={minutes}
                  onChange={(event) => setMinutes(event.target.value)}
                  placeholder="Masalan: 60"
                />
              </Field>
              <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Ruxsat vaqti">
                {[
                  { label: "15 daq", value: 15 },
                  { label: "30 daq", value: 30 },
                  { label: "1 soat", value: 60 },
                  { label: "2 soat", value: 120 },
                ].map((preset) => (
                  <button
                    key={preset.value}
                    type="button"
                    aria-pressed={minutes === String(preset.value)}
                    onClick={() => setMinutes(String(preset.value))}
                    className={`min-h-10 rounded-pill border px-3 text-label font-semibold transition-colors ${
                      minutes === String(preset.value)
                        ? "border-indigo bg-indigo text-white"
                        : "border-fog bg-white text-ink-600 hover:bg-mist"
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <Field
              label="Dam olish hisobi"
              htmlFor="excuse-pay-source"
              hint="Ishxona hisobidan maosh saqlanadi; o‘z oyligidan tanlansa maoshdan ushlanadi."
              className="sm:col-span-2"
            >
              <Select
                id="excuse-pay-source"
                value={paySource}
                onChange={(event) =>
                  setPaySource(event.target.value as "PAID_LEAVE" | "UNPAID_LEAVE")
                }
              >
                <option value="PAID_LEAVE">Ishxona nomidan (maosh saqlanadi)</option>
                <option value="UNPAID_LEAVE">O‘z oyligidan (maoshdan ushlanadi)</option>
              </Select>
            </Field>
          )}
          <Field
            label="Sabab"
            htmlFor="excuse-reason"
            hint={
              mode === "day_off"
                ? "1 kunlik dam olish so‘rovi «Dam olishlarim» bo‘limida ko‘rinadi."
                : undefined
            }
            className="sm:col-span-2"
          >
            <Textarea
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Masalan: yo‘l tirbandligi, shifokorga bordim…"
              rows={2}
            />
          </Field>
          {localError && (
            <p role="alert" className="text-label text-absent sm:col-span-2">
              {localError}
            </p>
          )}
          <div className="sm:col-span-2">
            <Button type="submit" loading={create.isPending || createDayOff.isPending}>
              So‘rov yuborish
            </Button>
          </div>
        </form>

        {requests.isLoading && <LoadingState label="So‘rovlar yuklanmoqda…" />}
        {!requests.isLoading && !rows.length && (
          <EmptyState
            bare
            title="So‘rov yo‘q"
            description="Hali ruxsat so‘ramagansiz. Yuqoridagi forma orqali yuboring."
          />
        )}
        {rows.length > 0 && (
          <ul className="space-y-2">
            {rows.map((row) => (
              <li
                key={row.id}
                className="flex flex-wrap items-center gap-2 rounded-input border border-fog bg-ice px-3 py-2"
              >
                <span className="text-label font-semibold tabular-nums text-ink">
                  {formatDate(row.work_date)}
                </span>
                <span className="text-label text-ink-600">{row.minutes} daq</span>
                <StatusBadge tone={STATUS[row.status].tone}>{STATUS[row.status].label}</StatusBadge>
                <span className="min-w-0 flex-1 truncate text-caption text-ink-600">
                  {row.reason}
                </span>
                {row.status === "PENDING" && (
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label="So‘rovni bekor qilish"
                    loading={cancel.isPending}
                    onClick={() => cancel.mutate(row.id)}
                  >
                    <X size={16} aria-hidden="true" /> Bekor qilish
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
