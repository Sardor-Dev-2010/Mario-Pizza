/**Manager approval queue: pending events with GPS evidence.*/

import { AlertCircle, CheckCircle2, Clock3, RefreshCw, XCircle } from "lucide-react";
import { useState } from "react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { GpsBadge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import { FieldError, Input, Label } from "@/components/ui/input";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/feedback";
import { PageHeader } from "@/components/data-display";
import { formatDateTime, formatDistance, EMPTY_TEXT } from "@/utils/format";
import type { ApprovalDecision, AttendanceEvent } from "@/types/api";
import { useDecision, usePendingEvents } from "../hooks/useAttendance";

export function ApprovalsPage() {
  const { data: events, isLoading, isError, error, refetch } = usePendingEvents();
  const decision = useDecision();
  const [active, setActive] = useState<{
    event: AttendanceEvent;
    decision: ApprovalDecision;
  } | null>(null);
  const [note, setNote] = useState("");

  const submit = async () => {
    if (!active) return;
    await decision.mutateAsync({ id: active.event.id, decision: active.decision, note });
    setActive(null);
    setNote("");
  };

  return (
    <section className="space-y-5">
      <PageHeader
        title="Tasdiqlash navbati"
        description="Xodimlarning kelish va ketish vaqtlarini ko‘rib chiqing."
      />

      {isLoading && <LoadingState label="Navbat yuklanmoqda…" />}
      {isError && <ErrorState error={error} onRetry={() => void refetch()} />}
      {!isLoading && !isError && !events?.length && (
        <EmptyState
          title="Kutilayotgan ariza yo‘q"
          description="Yangi kelish/ketish yozuvlari tasdiqlash uchun shu yerda paydo bo‘ladi."
          icon={<CheckCircle2 size={32} strokeWidth={1.75} />}
          action={
            <Button variant="secondary" onClick={() => void refetch()}>
              <RefreshCw size={16} /> Yangilash
            </Button>
          }
        />
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {events?.map((event) => (
          <Card key={event.id}>
            <CardHeader>
              <CardTitle>{event.employee_name ?? "Xodim"}</CardTitle>
              <span className="flex items-center gap-1.5 text-label text-late">
                <Clock3 size={14} /> {formatDateTime(event.occurred_at)}
              </span>
            </CardHeader>
            <CardContent>
              <div className="space-y-2 text-base">
                <p>
                  <span className="text-ink-600">Filial:</span> {event.branch_name ?? EMPTY_TEXT}
                </p>
                <p>
                  <span className="text-ink-600">Hodisa:</span>{" "}
                  {event.event_type === "CHECK_IN" ? "Kelish" : "Ketish"}
                </p>
                <div className="flex flex-wrap gap-2">
                  <GpsBadge verified={event.gps_verified} />
                </div>
                <p className="text-caption text-ink-600">
                  Masofa: {formatDistance(event.distance_meters)} · Aniqlik:{" "}
                  {formatDistance(String(event.gps_accuracy_meters ?? ""))}
                </p>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button onClick={() => setActive({ event, decision: "APPROVED" })}>
                  <CheckCircle2 size={18} /> Tasdiqlash
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => setActive({ event, decision: "REJECTED" })}
                >
                  <XCircle size={18} /> Rad etish
                </Button>
                <Button variant="ghost" onClick={() => setActive({ event, decision: "REVIEW" })}>
                  <AlertCircle size={18} /> Tekshiruvga
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog
        open={Boolean(active)}
        onClose={() => setActive(null)}
        title={
          active?.decision === "APPROVED"
            ? "Tasdiqlash"
            : active?.decision === "REJECTED"
              ? "Rad etish"
              : "Tekshiruvga yuborish"
        }
      >
        <div className="space-y-3">
          <p className="text-base text-ink-600">
            {active?.event.employee_name} ·{" "}
            {active?.event.event_type === "CHECK_IN" ? "Kelish" : "Ketish"} ·{" "}
            {formatDateTime(active?.event.occurred_at)}
          </p>
          <div>
            <Label htmlFor="approval-note">Izoh (ixtiyoriy)</Label>
            <Input
              id="approval-note"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Qaror sababi"
            />
            <FieldError />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setActive(null)}>
              Bekor qilish
            </Button>
            <Button onClick={() => void submit()} disabled={decision.isPending}>
              {decision.isPending ? "Yuborilmoqda…" : "Yuborish"}
            </Button>
          </div>
        </div>
      </Dialog>
    </section>
  );
}
