/**Manager/OWNER online tracking from real attendance GPS events. No map or invented presence.*/

import { MapPinned } from "lucide-react";
import { useQuery } from "@tanstack/react-query";

import { PageHeader } from "@/components/data-display";
import { StatusBadge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/feedback";
import { attendanceApi, type AttendanceGPSStatus } from "@/services/api/attendance";
import { formatDateTime } from "@/utils/format";

import { LiveGpsMap } from "../components/LiveGpsMap";

const GPS_LABELS: Record<AttendanceGPSStatus, string> = {
  VERIFIED_INSIDE: "Ofis hududida",
  OUTSIDE_GEOFENCE: "Hududdan tashqarida",
  LOW_ACCURACY: "GPS aniqligi past",
  LOCATION_PERMISSION_DENIED: "GPS ruxsati yo‘q",
  LOCATION_UNAVAILABLE: "GPS ma’lumoti yo‘q",
  LOCATION_REVIEW_REQUIRED: "Tekshiruv kerak",
};

const EVENT_LABELS: Record<string, string> = {
  CHECK_IN: "Kelish",
  CHECK_OUT: "Ketish",
};

export function OnlineTrackingPage() {
  const tracking = useQuery({
    queryKey: ["attendance", "online"],
    queryFn: attendanceApi.online,
    refetchInterval: 30_000,
  });

  return (
    <section className="space-y-5">
      <PageHeader
        title="Onlayn kuzatuv"
        description="Bugungi davomat va GPS hodisalari bo‘yicha xodimlar holati. Real vaqtda xaritadan kuzatuv ulanmagan."
        actions={
          <span className="text-caption text-ink-600">
            {tracking.data ? `Yangilangan: ${formatDateTime(tracking.data.checked_at)}` : ""}
          </span>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MapPinned size={18} strokeWidth={1.75} aria-hidden="true" /> Bugungi holat
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-caption text-ink-600">
            Bu yerda faqat tizimga yozilgan davomat hodisalari ko‘rsatiladi. “Ofis hududida” degan
            holat geofence tekshiruvining natijasidir; xodimning jonli joylashuvi yoki kamerasi
            ko‘rsatilmaydi.
          </p>
          {tracking.isLoading && <LoadingState label="Holat yuklanmoqda…" />}
          {tracking.isError && (
            <ErrorState error={tracking.error} onRetry={() => void tracking.refetch()} />
          )}
          {tracking.data && tracking.data.rows.length === 0 && (
            <EmptyState
              title="Bugun hodisa yo‘q"
              description="Xodimlar kelganida yoki ketganida GPS holati shu yerda paydo bo‘ladi."
              icon={<MapPinned size={32} strokeWidth={1.75} />}
            />
          )}
          {tracking.data && tracking.data.rows.length > 0 && (
            <LiveGpsMap rows={tracking.data.rows} />
          )}
          {tracking.data && tracking.data.rows.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-label">
                <thead>
                  <tr className="border-b border-fog text-left text-caption text-ink-600">
                    <th scope="col" className="py-2 pr-3">
                      Xodim
                    </th>
                    <th scope="col" className="py-2 pr-3">
                      Filial
                    </th>
                    <th scope="col" className="py-2 pr-3">
                      Sessiya
                    </th>
                    <th scope="col" className="py-2 pr-3">
                      Oxirgi hodisa
                    </th>
                    <th scope="col" className="py-2 pr-3">
                      GPS holati
                    </th>
                    <th scope="col" className="py-2">
                      Vaqt
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {tracking.data.rows.map((row) => (
                    <tr key={row.employee_id} className="border-b border-fog">
                      <td className="py-2 pr-3 font-semibold text-ink">{row.full_name}</td>
                      <td className="py-2 pr-3 text-ink-600">{row.branch_name}</td>
                      <td className="py-2 pr-3">
                        {row.open_session ? (
                          <StatusBadge tone="present">Ishda</StatusBadge>
                        ) : (
                          <StatusBadge tone="info">{row.session_status}</StatusBadge>
                        )}
                      </td>
                      <td className="py-2 pr-3">
                        {row.latest_event
                          ? (EVENT_LABELS[row.latest_event.event_type] ??
                            row.latest_event.event_type)
                          : "—"}
                      </td>
                      <td className="py-2 pr-3 text-ink-600">
                        {row.latest_event
                          ? (GPS_LABELS[row.latest_event.gps_status] ?? row.latest_event.gps_status)
                          : "Ma’lumot yo‘q"}
                      </td>
                      <td className="whitespace-nowrap py-2 text-ink-600">
                        {row.latest_event ? formatDateTime(row.latest_event.occurred_at) : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
