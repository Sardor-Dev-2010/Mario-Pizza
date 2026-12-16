/**Manager approval queue: pending events with GPS evidence.*/

import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Clock3,
  LogIn,
  LogOut,
  MapPin,
  RefreshCw,
  XCircle,
} from "lucide-react";
import { useState } from "react";

import { PageHeader } from "@/components/data-display";
import { Page } from "@/components/layout/page";
import { GpsBadge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, StatCard } from "@/components/ui/card";
import { Dialog, DialogFooter } from "@/components/ui/dialog";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/feedback";
import { Field } from "@/components/ui/field";
import { Textarea } from "@/components/ui/input";
import { EMPTY_TEXT, formatDateTime, formatDistance, initials } from "@/utils/format";
import { statusLabel } from "@/utils/labels";
import type { ApprovalDecision, AttendanceEvent } from "@/types/api";
import { useDecision, usePendingEvents } from "../hooks/useAttendance";

const DECISION_COPY: Record<ApprovalDecision, { title: string; confirm: string }> = {
  APPROVED: { title: "Tasdiqlash", confirm: "Tasdiqlash" },
  REJECTED: { title: "Rad etish", confirm: "Rad etish" },
  REVIEW: { title: "Tekshiruvga yuborish", confirm: "Tekshiruvga yuborish" },
};

function accuracyText(value: number | null): string {
  return value == null ? EMPTY_TEXT : formatDistance(String(value));
}

export function ApprovalsPage() {
  const { data: events, isLoading, isError, error, refetch } = usePendingEvents();
  const decision = useDecision();
  const [active, setActive] = useState<{
    event: AttendanceEvent;
    decision: ApprovalDecision;
  } | null>(null);
  const [note, setNote] = useState("");

  const pending = events?.length ?? 0;
  const gpsVerified = events?.filter((event) => event.gps_verified).length ?? 0;
  const needsReview = pending - gpsVerified;
  const activeCopy = active ? DECISION_COPY[active.decision] : null;

  const closeDecision = () => {
    setActive(null);
    setNote("");
  };

  const submit = async () => {
    if (!active) return;
    await decision.mutateAsync({ id: active.event.id, decision: active.decision, note });
    closeDecision();
  };

  return (
    <Page>
      <PageHeader
        title="Tasdiqlash navbati"
        description="Xodimlarning kelish va ketish vaqtlarini ko‘rib chiqing."
        actions={
          <Button variant="secondary" onClick={() => void refetch()} disabled={isLoading}>
            <RefreshCw size={16} className={isLoading ? "animate-spin" : undefined} /> Yangilash
          </Button>
        }
      />

      {isLoading && <LoadingState label="Navbat yuklanmoqda…" />}
      {isError && <ErrorState error={error} onRetry={() => void refetch()} />}

      {!isLoading && !isError && !pending && (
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

      {pending > 0 && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            <StatCard
              label="Navbatda"
              value={pending}
              icon={<Clock3 size={16} aria-hidden="true" />}
            />
            <StatCard
              label="GPS tasdiqlangan"
              value={gpsVerified}
              tone="present"
              icon={<MapPin size={16} aria-hidden="true" />}
            />
            <StatCard
              label="Tekshiruv kerak"
              value={needsReview}
              tone={needsReview > 0 ? "late" : "neutral"}
              icon={<AlertCircle size={16} aria-hidden="true" />}
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {events?.map((event) => (
              <Card key={event.id} className="flex flex-col">
                <CardHeader className="mb-3 items-start border-b border-fog pb-4">
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      aria-hidden="true"
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-pill bg-powder text-label font-bold text-brand-700"
                    >
                      {initials(event.employee_name ?? "Xodim")}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-ink">
                        {event.employee_name ?? "Xodim"}
                      </p>
                      <p className="font-mono text-caption tabular-nums text-ink-600">
                        {formatDateTime(event.occurred_at)}
                      </p>
                    </div>
                  </div>
                  <StatusBadge
                    tone="info"
                    icon={
                      event.event_type === "CHECK_IN" ? (
                        <LogIn size={14} aria-hidden="true" />
                      ) : (
                        <LogOut size={14} aria-hidden="true" />
                      )
                    }
                  >
                    {statusLabel(event.event_type)}
                  </StatusBadge>
                </CardHeader>
                <CardContent className="flex flex-1 flex-col">
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-label">
                    <div className="min-w-0">
                      <dt className="text-caption text-ink-600">Filial</dt>
                      <dd className="mt-0.5 flex items-center gap-1.5 text-ink">
                        <Building2 size={14} className="shrink-0 text-ink-600" aria-hidden="true" />
                        <span className="truncate">{event.branch_name ?? EMPTY_TEXT}</span>
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-caption text-ink-600">GPS holati</dt>
                      <dd className="mt-0.5 truncate text-ink">{statusLabel(event.gps_status)}</dd>
                    </div>
                    <div>
                      <dt className="text-caption text-ink-600">Masofa</dt>
                      <dd className="mt-0.5 font-mono tabular-nums text-ink">
                        {formatDistance(event.distance_meters)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-caption text-ink-600">Aniqlik</dt>
                      <dd className="mt-0.5 font-mono tabular-nums text-ink">
                        {accuracyText(event.gps_accuracy_meters)}
                      </dd>
                    </div>
                  </dl>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <GpsBadge verified={event.gps_verified} />
                  </div>

                  <div className="mt-auto flex flex-wrap gap-2 border-t border-fog pt-4">
                    <Button size="sm" onClick={() => setActive({ event, decision: "APPROVED" })}>
                      <CheckCircle2 size={16} aria-hidden="true" /> Tasdiqlash
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setActive({ event, decision: "REJECTED" })}
                    >
                      <XCircle size={16} aria-hidden="true" /> Rad etish
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setActive({ event, decision: "REVIEW" })}
                    >
                      <AlertCircle size={16} aria-hidden="true" /> Tekshiruvga
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}

      <Dialog open={Boolean(active)} onClose={closeDecision} title={activeCopy?.title ?? "Qaror"}>
        {active && (
          <div className="space-y-4">
            <div className="rounded-input border border-fog bg-ice p-3">
              <p className="font-semibold text-ink">{active.event.employee_name ?? "Xodim"}</p>
              <p className="mt-0.5 text-label text-ink-600">
                {statusLabel(active.event.event_type)} ·{" "}
                <span className="font-mono tabular-nums">
                  {formatDateTime(active.event.occurred_at)}
                </span>
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <GpsBadge verified={active.event.gps_verified} />
                <StatusBadge tone="info">
                  Masofa: {formatDistance(active.event.distance_meters)}
                </StatusBadge>
              </div>
            </div>

            <Field
              label="Izoh (ixtiyoriy)"
              htmlFor="approval-note"
              hint="Qaror sababini qisqa yozib qoldiring."
            >
              <Textarea
                id="approval-note"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="Qaror sababi"
                rows={3}
              />
            </Field>

            <DialogFooter>
              <Button variant="secondary" onClick={closeDecision}>
                Bekor qilish
              </Button>
              <Button
                variant={active.decision === "REJECTED" ? "destructive" : "primary"}
                onClick={() => void submit()}
                loading={decision.isPending}
              >
                {activeCopy?.confirm}
              </Button>
            </DialogFooter>
          </div>
        )}
      </Dialog>
    </Page>
  );
}
