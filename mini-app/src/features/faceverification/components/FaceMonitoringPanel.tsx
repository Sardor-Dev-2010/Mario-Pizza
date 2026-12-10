import { CheckCircle2, CircleAlert, RefreshCw, XCircle } from "lucide-react";
import { useQuery } from "@tanstack/react-query";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { faceApi } from "@/services/api/faceverification";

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

export function FaceMonitoringPanel() {
  const statusQuery = useQuery({
    queryKey: ["face-monitoring-status"],
    queryFn: faceApi.getStatus,
    refetchInterval: 10_000,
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
              Online
            </StatusBadge>
          ) : (
            <StatusBadge tone="absent" icon={<XCircle size={14} aria-hidden="true" />}>
              Offline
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
              {status.recent.length === 0 ? (
                <p className="mt-2 text-label text-ink-600">Hali tekshiruvlar yo‘q.</p>
              ) : (
                <div className="mt-2 overflow-x-auto">
                  <table className="w-full text-label">
                    <thead>
                      <tr className="border-b border-fog text-left text-caption text-ink-600">
                        <th scope="col" className="py-2 pr-3">
                          Xodim
                        </th>
                        <th scope="col" className="py-2 pr-3">
                          Holat
                        </th>
                        <th scope="col" className="py-2 pr-3">
                          Liveness
                        </th>
                        <th scope="col" className="py-2 pr-3">
                          Vaqt
                        </th>
                        <th scope="col" className="py-2">
                          Sabab
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {status.recent.map((item, index) => (
                        <tr
                          key={`${item.created_at}-${item.employee_name}-${index}`}
                          className="border-b border-fog"
                        >
                          <td className="py-2 pr-3">{item.employee_name}</td>
                          <td className="py-2 pr-3">
                            {verificationLabels[item.status] ?? item.status}
                          </td>
                          <td className="py-2 pr-3">{item.liveness_status}</td>
                          <td className="whitespace-nowrap py-2 pr-3">
                            {fmtTime(item.created_at)}
                          </td>
                          <td className="py-2 text-ink-600">{item.reason || "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </CardContent>
    </Card>
  );
}
