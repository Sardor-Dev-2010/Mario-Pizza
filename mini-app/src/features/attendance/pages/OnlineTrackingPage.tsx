/**Manager/OWNER online tracking from real attendance GPS events. No map or invented presence.*/

import {
  Building2,
  CheckCircle2,
  Clock3,
  Info,
  LogIn,
  LogOut,
  MapPinned,
  MapPin,
  MinusCircle,
  Radio,
  RefreshCw,
  Users,
  XCircle,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";

import { DataTable, PageHeader, type Column } from "@/components/data-display";
import { Page } from "@/components/layout/page";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Card, CardContent, CardHeader, CardTitle, StatCard } from "@/components/ui/card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/feedback";
import {
  attendanceApi,
  type AttendanceGPSStatus,
  type OnlineTrackingRow,
} from "@/services/api/attendance";
import { formatDateTime } from "@/utils/format";
import { statusLabel } from "@/utils/labels";

import { LiveGpsMap, type MapLegendItem } from "../components/LiveGpsMap";
import { zoneOf, type Zone } from "../utils/onlineZones";

const MISSING = "Ma’lumot yo‘q";

const GPS_FALLBACK = {
  tone: "off" as const,
  icon: <MinusCircle size={14} aria-hidden="true" />,
};

const GPS_TONE: Record<
  AttendanceGPSStatus,
  { tone: "present" | "late" | "absent" | "off"; icon: ReactNode }
> = {
  VERIFIED_INSIDE: { tone: "present", icon: <CheckCircle2 size={14} aria-hidden="true" /> },
  OUTSIDE_GEOFENCE: { tone: "absent", icon: <XCircle size={14} aria-hidden="true" /> },
  LOW_ACCURACY: { tone: "late", icon: <Clock3 size={14} aria-hidden="true" /> },
  LOCATION_PERMISSION_DENIED: { tone: "absent", icon: <XCircle size={14} aria-hidden="true" /> },
  LOCATION_UNAVAILABLE: { tone: "off", icon: <MinusCircle size={14} aria-hidden="true" /> },
  LOCATION_REVIEW_REQUIRED: { tone: "late", icon: <MapPin size={14} aria-hidden="true" /> },
};

const columns: Column<OnlineTrackingRow>[] = [
  {
    key: "employee",
    header: "Xodim",
    cell: (row) => <span className="font-semibold text-ink">{row.full_name}</span>,
  },
  { key: "branch", header: "Filial", hideOnMobile: true, cell: (row) => row.branch_name },
  {
    key: "session",
    header: "Sessiya",
    cell: (row) =>
      row.live_location ? (
        <StatusBadge tone="present" icon={<Radio size={14} aria-hidden="true" />}>
          Jonli
        </StatusBadge>
      ) : row.open_session ? (
        <StatusBadge tone="present" icon={<CheckCircle2 size={14} aria-hidden="true" />}>
          Ishda
        </StatusBadge>
      ) : (
        <StatusBadge tone="off" icon={<Clock3 size={14} aria-hidden="true" />}>
          {statusLabel(row.session_status)}
        </StatusBadge>
      ),
  },
  {
    key: "event",
    header: "Oxirgi hodisa",
    hideOnMobile: true,
    cell: (row) =>
      row.latest_event ? (
        <span className="inline-flex items-center gap-1.5">
          {row.latest_event.event_type === "CHECK_IN" ? (
            <LogIn size={14} className="text-ink-600" aria-hidden="true" />
          ) : (
            <LogOut size={14} className="text-ink-600" aria-hidden="true" />
          )}
          {statusLabel(row.latest_event.event_type)}
        </span>
      ) : (
        MISSING
      ),
  },
  {
    key: "gps",
    header: "GPS holati",
    cell: (row) =>
      row.latest_event ? (
        <StatusBadge
          tone={(GPS_TONE[row.latest_event.gps_status] ?? GPS_FALLBACK).tone}
          icon={(GPS_TONE[row.latest_event.gps_status] ?? GPS_FALLBACK).icon}
        >
          {statusLabel(row.latest_event.gps_status)}
        </StatusBadge>
      ) : (
        MISSING
      ),
  },
  {
    key: "time",
    header: "Vaqt",
    hideOnMobile: true,
    className: "whitespace-nowrap font-mono text-label tabular-nums",
    cell: (row) => {
      const value = row.live_location?.updated_at ?? row.latest_event?.occurred_at;
      return value ? formatDateTime(value) : MISSING;
    },
  },
];

export function OnlineTrackingPage() {
  const [zone, setZone] = useState<Zone>("all");
  const [search, setSearch] = useState("");
  const tracking = useQuery({
    queryKey: ["attendance", "online"],
    queryFn: attendanceApi.online,
    refetchInterval: 30_000,
  });

  const rows = tracking.data?.rows ?? [];
  const liveCount = rows.filter((row) => row.live_location).length;
  const openCount = rows.filter((row) => row.open_session).length;
  const branchCount = new Set(rows.map((row) => row.branch_name)).size;
  const zoneCounts = {
    inside: rows.filter((row) => zoneOf(row) === "inside").length,
    outside: rows.filter((row) => zoneOf(row) === "outside").length,
    missing: rows.filter((row) => zoneOf(row) === "missing").length,
    unknown: rows.filter((row) => zoneOf(row) === "unknown").length,
  };
  const legend: MapLegendItem[] = [
    { label: "Ofisda", count: zoneCounts.inside, tone: "inside" },
    { label: "Tashqarida", count: zoneCounts.outside, tone: "outside" },
    { label: "Kelmagan", count: zoneCounts.missing, tone: "missing" },
    ...(zoneCounts.unknown
      ? [{ label: "Aniqlanmagan", count: zoneCounts.unknown, tone: "unknown" as const }]
      : []),
  ];
  const needle = search.trim().toLowerCase();
  const filteredRows = rows.filter((row) => {
    if (zone !== "all" && zoneOf(row) !== zone) return false;
    if (!needle) return true;
    return (
      row.full_name.toLowerCase().includes(needle) || row.branch_name.toLowerCase().includes(needle)
    );
  });

  return (
    <Page>
      <PageHeader
        title="Onlayn kuzatuv"
        description="Kim qayerdaligini xaritada ko‘ring."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {tracking.data && (
              <span className="hidden font-mono text-caption tabular-nums text-ink-600 sm:inline">
                Yangilangan: {formatDateTime(tracking.data.checked_at)}
              </span>
            )}
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void tracking.refetch()}
              disabled={tracking.isFetching}
            >
              <RefreshCw
                size={16}
                className={tracking.isFetching ? "animate-spin" : undefined}
                aria-hidden="true"
              />
              Yangilash
            </Button>
          </div>
        }
      />

      {tracking.data && rows.length > 0 && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard
            label="Kuzatuvda"
            value={rows.length}
            icon={<Users size={16} aria-hidden="true" />}
          />
          <StatCard
            label="Jonli joylashuv"
            value={liveCount}
            tone="present"
            icon={<Radio size={16} aria-hidden="true" />}
          />
          <StatCard
            label="Ochiq sessiya"
            value={openCount}
            icon={<Clock3 size={16} aria-hidden="true" />}
          />
          <StatCard
            label="Filiallar"
            value={branchCount}
            icon={<Building2 size={16} aria-hidden="true" />}
          />
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MapPinned size={18} strokeWidth={1.75} aria-hidden="true" /> Bugungi holat
          </CardTitle>
          {tracking.data && (
            <StatusBadge tone="info" icon={<Users size={14} aria-hidden="true" />}>
              {rows.length} xodim
            </StatusBadge>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="flex items-start gap-2 rounded-input bg-mist p-3 text-caption text-ink-600">
            <Info size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>
              Bu yerda tizimga yozilgan davomat hodisalari ko‘rsatiladi. “Ofis hududida” holati
              geofence tekshiruvi natijasidir. Jonli joylashuv faqat xodim smenada joylashuv
              ulashishga rozilik berganda ko‘rinadi; kamera hech qachon ko‘rsatilmaydi.
            </span>
          </p>

          {tracking.isLoading && <LoadingState label="Holat yuklanmoqda…" />}
          {tracking.isError && (
            <ErrorState error={tracking.error} onRetry={() => void tracking.refetch()} />
          )}
          {tracking.data && rows.length === 0 && (
            <EmptyState
              title="Bugun hodisa yo‘q"
              description="Kelish va ketish paytida yuborilgan joylashuv shu yerda ko‘rinadi."
              icon={<MapPinned size={32} strokeWidth={1.75} aria-hidden="true" />}
              action={
                <Button variant="secondary" onClick={() => void tracking.refetch()}>
                  <RefreshCw size={16} aria-hidden="true" /> Yangilash
                </Button>
              }
            />
          )}
          {tracking.data && rows.length > 0 && (
            <>
              <div className="grid gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] sm:items-center">
                <SegmentedControl
                  ariaLabel="Joylashuv bo‘yicha filtr"
                  value={zone}
                  onChange={setZone}
                  options={[
                    { value: "all", label: "Barchasi", count: rows.length },
                    { value: "inside", label: "Ofisda", count: zoneCounts.inside },
                    { value: "outside", label: "Tashqarida", count: zoneCounts.outside },
                    { value: "missing", label: "Kelmagan", count: zoneCounts.missing },
                    ...(zoneCounts.unknown
                      ? [
                          {
                            value: "unknown" as const,
                            label: "Noma’lum",
                            count: zoneCounts.unknown,
                          },
                        ]
                      : []),
                  ]}
                />
                <Input
                  type="search"
                  aria-label="Xodim yoki filial bo‘yicha qidirish"
                  placeholder="Qidiruv…"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </div>
              {filteredRows.length === 0 ? (
                <EmptyState
                  bare
                  title="Filtrga mos xodim yo‘q"
                  description="Boshqa holat yoki qidiruv so‘zini tanlab ko‘ring."
                  icon={<MapPinned size={32} strokeWidth={1.75} aria-hidden="true" />}
                />
              ) : (
                <>
                  <LiveGpsMap rows={filteredRows} legend={legend} />
                  <DataTable
                    bare
                    columns={columns}
                    rows={filteredRows}
                    caption="Xodimlar bo‘yicha onlayn kuzatuv"
                  />
                </>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </Page>
  );
}
