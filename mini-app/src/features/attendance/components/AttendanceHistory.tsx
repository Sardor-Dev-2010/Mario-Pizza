/**Employee attendance history table with detail drawer.*/

const GPS_STATUS_LABELS: Record<string, string> = {
  VERIFIED_INSIDE: "Geofence ichida",
  OUTSIDE_GEOFENCE: "Geofence tashqarisida",
  LOW_ACCURACY: "Past aniqlik",
  LOCATION_PERMISSION_DENIED: "Joylashuv ruxsati yo‘q",
  LOCATION_UNAVAILABLE: "Joylashuv mavjud emas",
  LOCATION_REVIEW_REQUIRED: "Tekshiruv kerak",
};

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { DataTable, type Column } from "@/components/data-display";
import { AttendanceStatusBadge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/feedback";
import { attendanceApi } from "@/services/api/attendance";
import { attendanceKeys, useAttendanceRecords } from "../hooks/useAttendance";
import { useQueryClient } from "@tanstack/react-query";
import type { AttendanceRecord } from "@/types/api";
import { asRows } from "@/hooks";
import { formatDate, formatMinutes, EMPTY_TEXT } from "@/utils/format";

export function AttendanceHistory({
  limit = 10,
  bare = false,
  period,
}: {
  period?: { from: string; to: string };
  limit?: number;
  bare?: boolean;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, error, refetch } = useAttendanceRecords({
    page_size: limit,
    page,
    ...(period && { date_from: period.from, date_to: period.to }),
  });
  const rows = asRows(data);
  const hasNext = !Array.isArray(data) && Boolean(data?.next);
  const client = useQueryClient();
  const {
    data: detail,
    isLoading: detailLoading,
    isError: detailError,
    error: detailFailure,
    refetch: refetchDetail,
  } = useQuery({
    queryKey: attendanceKeys.record(selected ?? "none"),
    queryFn: () => attendanceApi.record(selected!),
    enabled: Boolean(selected),
  });

  const columns: Column<AttendanceRecord>[] = [
    { key: "date", header: "Sana", cell: (row) => formatDate(row.work_date) },
    { key: "branch", header: "Filial", cell: (row) => row.branch_name ?? EMPTY_TEXT },
    {
      key: "late",
      header: "Kechikish",
      cell: (row) => {
        const mins = Number(row.late_minutes ?? 0);
        if (mins <= 0) return <span className="font-semibold text-present">O‘z vaqtida (0m)</span>;
        const tone = mins <= 10 ? "late" : "absent";
        return (
          <span
            className={
              tone === "late" ? "font-semibold text-amber-600" : "font-semibold text-absent"
            }
          >
            {formatMinutes(mins)} kech
          </span>
        );
      },
    },
    {
      key: "status",
      header: "Holat",
      cell: (row) => <AttendanceStatusBadge status={row.status} />,
    },
    {
      key: "open",
      header: <span className="sr-only">Harakatlar</span>,
      cell: (row) => (
        <button
          className="inline-flex min-h-11 min-w-11 items-center text-label text-brand-600 hover:underline"
          aria-label={`${formatDate(row.work_date)} uchun davomat tafsilotlari`}
          onClick={() => setSelected(row.id)}
        >
          Batafsil
        </button>
      ),
    },
  ];

  if (isLoading) return <LoadingState label="Davomat tarixi yuklanmoqda…" />;
  if (isError) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!rows.length) {
    return (
      <EmptyState
        title={period ? "Bu oyda davomat yo‘q" : "Hali davomat yo‘q"}
        description={
          period ? "Boshqa oyni tanlang." : "Ish boshlaganingizda birinchi yozuv paydo bo‘ladi."
        }
      />
    );
  }

  return (
    <>
      <DataTable
        bare={bare}
        columns={columns}
        rows={rows}
        rowClassName={(row) => {
          if (row.status === "CLOSED" || row.status === "OPEN") return "row-tint-present";
          if (row.status === "REJECTED") return "row-tint-absent";
          if (row.status === "PENDING" || row.status === "REVIEW") return "row-tint-late";
          return "";
        }}
      />
      {(page > 1 || hasNext) && (
        <div className="flex justify-between gap-2 text-label text-brand-600">
          <button
            className="min-h-11 disabled:text-ink-400"
            disabled={page === 1}
            onClick={() => setPage(page - 1)}
          >
            Oldingi sahifa
          </button>
          <button
            className="min-h-11 disabled:text-ink-400"
            disabled={!hasNext}
            onClick={() => setPage(page + 1)}
          >
            Keyingi sahifa
          </button>
        </div>
      )}
      <Dialog
        open={Boolean(selected)}
        onClose={() => {
          setSelected(null);
          void client.invalidateQueries({ queryKey: ["attendance"] });
        }}
        title="Davomat tafsiloti"
      >
        {detailLoading && <LoadingState />}
        {detailError && <ErrorState error={detailFailure} onRetry={() => void refetchDetail()} />}
        {detail && (
          <div className="space-y-3 text-base">
            <p>
              <span className="text-ink-600">Sana:</span> {formatDate(detail.work_date)}
            </p>
            <p>
              <span className="text-ink-600">Holat:</span>{" "}
              <AttendanceStatusBadge status={detail.status} />
            </p>
            <ul className="space-y-2">
              {detail.events.map((event) => (
                <li
                  key={event.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-input bg-mist p-3 text-label"
                >
                  <span>{event.event_type === "CHECK_IN" ? "Kelish" : "Ketish"}</span>
                  <span className="font-mono">
                    {new Date(event.occurred_at).toLocaleTimeString("uz-UZ")}
                  </span>
                  <span className="text-ink-600">
                    {GPS_STATUS_LABELS[event.gps_status] ??
                      (event.gps_verified ? "Joylashuv tasdiqlangan" : "Joylashuv tasdiqlanmagan")}
                  </span>
                </li>
              ))}
            </ul>
            {detail.breaks.length > 0 && (
              <p className="text-ink-600">Tanaffuslar: {detail.breaks.length}</p>
            )}
          </div>
        )}
      </Dialog>
    </>
  );
}
