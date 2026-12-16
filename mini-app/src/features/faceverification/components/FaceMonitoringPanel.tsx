import { CheckCircle2, CircleAlert, RefreshCw, XCircle } from "lucide-react";
import { useQuery } from "@tanstack/react-query";

import { DataTable, type Column } from "@/components/data-display";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/feedback";
import { faceApi, type FaceMonitoringStatus } from "@/services/api/faceverification";

function fmtTime(value: string | null): string {
  if (!value) return "Hali yo‘q";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("uz-UZ", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    day: "2-digit",
    month: "2-digit",
  }).format(date);
}

const verificationLabels: Record<string, string> = {
  VERIFIED: "Tasdiqlangan",
  INCONCLUSIVE: "Aniqlanmadi",
  REJECTED: "Rad etilgan",
  NOT_RUN: "Bajarilmagan",
};

const livenessLabels: Record<string, string> = {
  PASS: "O‘tdi",
  FAIL: "O‘tmadi",
  NOT_RUN: "Bajarilmagan",
};

type RecentFaceCheck = FaceMonitoringStatus["recent"][number];

function verificationTone(status: string): "present" | "late" | "absent" | "off" {
  if (status === "VERIFIED") return "present";
  if (status === "INCONCLUSIVE") return "late";
  if (status === "REJECTED") return "absent";
  return "off";
}

const recentColumns: Column<RecentFaceCheck>[] = [
  {
    key: "employee",
    header: "Xodim",
    cell: (item) => <span className="font-semibold text-ink">{item.employee_name}</span>,
  },
  {
    key: "status",
    header: "Holat",
    cell: (item) => (
      <StatusBadge tone={verificationTone(item.status)}>
        {verificationLabels[item.status] ?? item.status}
      </StatusBadge>
    ),
  },
  {
    key: "liveness",
    header: "Jonlilik",
    cell: (item) => livenessLabels[item.liveness_status] ?? item.liveness_status,
  },
  { key: "time", header: "Vaqt", cell: (item) => fmtTime(item.created_at) },
  {
    key: "reason",
    header: "Sabab",
    cell: (item) => (item.reason ? item.reason : "Ko‘rsatilmagan"),
  },
];

export function FaceMonitoringPanel() {
  const statusQuery = useQuery({
    queryKey: ["face-monitoring-status"],
    queryFn: faceApi.getStatus,
    refetchInterval: 60_000,
    retry: false,
  });

  const status = statusQuery.data;
  const online = statusQuery.isSuccess && (status?.service_online ?? false);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <RefreshCw size={18} strokeWidth={1.75} aria-hidden="true" /> Face ID online kuzatuv
        </CardTitle>
        <span className="flex items-center gap-2 text-label">
          {online ? (
            <StatusBadge tone="present" icon={<CheckCircle2 size={14} aria-hidden="true" />}>
              Onlayn
            </StatusBadge>
          ) : (
            <StatusBadge tone="absent" icon={<XCircle size={14} aria-hidden="true" />}>
              Oflayn
            </StatusBadge>
          )}
        </span>
      </CardHeader>
      <CardContent className="space-y-4">
        {statusQuery.isError ? (
          <p role="alert" className="text-label text-brand-600">
            Face ID holati olinmadi. Backend ulanishi va Face ID xizmatini tekshiring.
          </p>
        ) : null}

        {!status ? (
          <p className="text-label text-ink-600">Holat yuklanmoqda…</p>
        ) : (
          <>
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              <div className="rounded-input border border-fog p-3">
                <dt className="text-caption text-ink-600">Xodimlar</dt>
                <dd className="mt-1 text-sub font-semibold text-ink">{status.total_employees}</dd>
              </div>
              <div className="rounded-input border border-fog p-3">
                <dt className="text-caption text-ink-600">Yuzi ro‘yxatga olingan</dt>
                <dd className="mt-1 text-sub font-semibold text-ink">
                  {status.enrolled_count}/{status.total_employees}
                </dd>
              </div>
              <div className="rounded-input border border-fog p-3">
                <dt className="text-caption text-ink-600">Rozilik faol</dt>
                <dd className="mt-1 text-sub font-semibold text-ink">
                  {status.consent_active_count}
                  <span className="text-caption font-normal text-ink-600">
                    {" "}
                    / {status.consent_granted_count} berilgan
                  </span>
                </dd>
              </div>
              <div className="rounded-input border border-fog p-3">
                <dt className="text-caption text-ink-600">Bugun tekshiruvlar</dt>
                <dd className="mt-1 text-sub font-semibold text-ink">
                  {status.today.VERIFIED}
                  <span className="text-caption font-normal text-ink-600"> tasdiqlangan</span>
                </dd>
              </div>
              <div className="rounded-input border border-fog p-3">
                <dt className="text-caption text-ink-600">Bugun aniqlanmadi</dt>
                <dd className="mt-1 text-sub font-semibold text-ink">
                  {status.today.INCONCLUSIVE}
                </dd>
              </div>
              <div className="rounded-input border border-fog p-3">
                <dt className="text-caption text-ink-600">Bugun rad etilgan</dt>
                <dd className="mt-1 text-sub font-semibold text-ink">{status.today.REJECTED}</dd>
              </div>
              <div className="rounded-input border border-fog p-3">
                <dt className="text-caption text-ink-600">Oxirgi tekshiruv</dt>
                <dd className="mt-1 text-label font-semibold text-ink">
                  {fmtTime(status.last_verification_at)}
                </dd>
              </div>
              <div className="rounded-input border border-fog p-3">
                <dt className="text-caption text-ink-600">Yangilangan</dt>
                <dd className="mt-1 text-label font-semibold text-ink">
                  {fmtTime(status.checked_at)}
                </dd>
              </div>
            </dl>

            <div className="flex flex-wrap items-center gap-2 text-caption text-ink-600">
              <CircleAlert size={14} aria-hidden="true" />
              <span>Adapter: {status.adapter}</span>
              <span>· Rozilik matni: {status.consent_text_loaded ? "yuklandi" : "xato"}</span>
              <span>· Real kamera/model testi alohida talab qilinadi; kadrlar saqlanmaydi.</span>
            </div>

            <section aria-labelledby="face-recent-title">
              <h3 id="face-recent-title" className="text-sub text-ink">
                Oxirgi tekshiruvlar
              </h3>
              <div className="mt-2">
                <DataTable
                  bare
                  columns={recentColumns}
                  rows={status.recent}
                  empty={
                    <EmptyState
                      bare
                      title="Tekshiruv yo‘q"
                      description="Yuz tekshiruvi o‘tkazilganda natijalar shu yerda ko‘rinadi."
                    />
                  }
                />
              </div>
            </section>
          </>
        )}
      </CardContent>
    </Card>
  );
}
