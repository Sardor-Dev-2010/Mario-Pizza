import { toast } from "@/stores/ui";
import { isManagerRole } from "@/types/api";
/**Manager-only break control inside an attendance session.*/

import { Coffee, Play, Square } from "lucide-react";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Checkbox, Label } from "@/components/ui/input";
import { ErrorState, LoadingState } from "@/components/ui/feedback";
import { attendanceApi } from "@/services/api/attendance";
import { useAuthStore } from "@/stores/auth";
import { errorMessage } from "@/services/api/client";
import { formatMinutes, formatTime } from "@/utils/format";
import { attendanceKeys, useBreakActions } from "../hooks/useAttendance";

export function BreakControl({ attendanceId }: { attendanceId: string }) {
  const role = useAuthStore((s) => s.user?.role);
  const [confirmStart, setConfirmStart] = useState(false);
  const [isPaid, setIsPaid] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const { start, end } = useBreakActions();

  const detail = useQuery({
    queryKey: attendanceKeys.record(attendanceId),
    queryFn: () => attendanceApi.record(attendanceId),
    enabled: isManagerRole(role),
  });

  if (!isManagerRole(role)) return null;
  if (detail.isLoading) return <LoadingState label="Tanaffuslar yuklanmoqda…" />;
  if (detail.isError)
    return <ErrorState error={detail.error} onRetry={() => void detail.refetch()} />;

  const breaks = detail.data?.breaks ?? [];
  const activeBreak = breaks.find((item) => item.end_at === null);
  const duration = (startAt: string, endAt: string | null) => {
    const seconds =
      ((endAt ? new Date(endAt).getTime() : Date.now()) - new Date(startAt).getTime()) / 1000;
    return formatMinutes(String(Math.max(0, seconds / 60)));
  };

  return (
    <section
      className="rounded-card border border-fog bg-card p-5 shadow-1 md:p-6"
      aria-labelledby="break-control-title"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="break-control-title" className="text-sub text-ink">
          Tanaffuslar
        </h2>
        {activeBreak ? (
          <StatusBadge tone="late" icon={<Coffee size={14} aria-hidden="true" />}>
            Tanaffus davom etmoqda
          </StatusBadge>
        ) : (
          <StatusBadge tone="off" icon={<Coffee size={14} aria-hidden="true" />}>
            Faol tanaffus yo‘q
          </StatusBadge>
        )}
      </div>

      {activeBreak && (
        <p className="mt-3 text-base text-ink-600">
          Boshlangan:{" "}
          <span className="font-mono text-label">{formatTime(activeBreak.start_at)}</span> ·
          Davomiyligi:{" "}
          <span className="font-mono text-label">{duration(activeBreak.start_at, null)}</span>
        </p>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        {!activeBreak && (
          <Button onClick={() => setConfirmStart(true)} disabled={start.isPending}>
            <Play size={18} aria-hidden="true" /> Tanaffus boshlash
          </Button>
        )}
        {activeBreak && (
          <Button variant="secondary" onClick={() => setConfirmEnd(true)} disabled={end.isPending}>
            <Square size={18} aria-hidden="true" /> Tanaffusni tugatish
          </Button>
        )}
      </div>

      {breaks.length > 0 && (
        <ul className="mt-4 divide-y divide-line border-t border-fog">
          {breaks.map((item) => (
            <li
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-2 py-3 text-base"
            >
              <span className="font-mono text-label">
                {formatTime(item.start_at)} dan
                {item.end_at ? formatTime(item.end_at) : "davom etmoqda"}
              </span>
              <span className="flex items-center gap-2">
                <StatusBadge tone={item.is_paid ? "present" : "off"}>
                  {item.is_paid ? "Haqli" : "Haqsiz"}
                </StatusBadge>
                <span className="font-mono text-label tabular-nums">
                  {duration(item.start_at, item.end_at)}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
      <ConfirmDialog
        open={confirmStart}
        onClose={() => setConfirmStart(false)}
        onConfirm={async () => {
          try {
            await start.mutateAsync({ id: attendanceId, isPaid, notes: "" });
            setConfirmStart(false);
          } catch {
            toast.error("Tanaffus boshlanmadi. Qaytadan urinib ko‘ring.");
          }
        }}
        title="Tanaffus boshlash"
        description="Tanaffus faqat ruxsatli menejer tomonidan boshlanadi. Ish vaqti hisobiga ta‘siri haqli/haqsiz turga bog‘liq."
        confirmLabel="Boshlash"
      >
        <div className="mt-3 flex items-center gap-2">
          <Checkbox
            id="break-paid"
            checked={isPaid}
            onChange={(event) => setIsPaid(event.target.checked)}
            aria-label="Haqli tanaffus"
          />
          <Label htmlFor="break-paid">Haqli tanaffus</Label>
        </div>
      </ConfirmDialog>

      <ConfirmDialog
        open={confirmEnd}
        onClose={() => setConfirmEnd(false)}
        onConfirm={async () => {
          try {
            await end.mutateAsync({ id: attendanceId, at: new Date().toISOString() });
            setConfirmEnd(false);
          } catch {
            toast.error("Tanaffus tugatilmadi. Qaytadan urinib ko‘ring.");
          }
        }}
        title="Tanaffusni tugatish"
        description="Tanaffus tugatilgandan keyin ish vaqti qayta hisoblanadi."
        confirmLabel="Tugatish"
      />

      {(start.isError || end.isError) && (
        <p className="mt-3 text-label text-brand-600" role="alert">
          {errorMessage(start.error ?? end.error)}
        </p>
      )}
    </section>
  );
}
