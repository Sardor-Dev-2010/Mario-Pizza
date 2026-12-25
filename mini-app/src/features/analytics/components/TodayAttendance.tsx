/**Today's attendance donut used by the manager and owner dashboards.*/

import { Clock3, Users } from "lucide-react";

import { Card } from "@/components/ui/card";
import type { TeamDay } from "@/services/api/reports";
import { formatMinutes } from "@/utils/format";

import { AttendanceDonutChart } from "./AnalyticsShared";

export function TodayAttendance({ rows }: { rows: TeamDay[] }) {
  const [day = {}] = rows;
  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-input bg-mist text-ink-600">
            <Users size={20} strokeWidth={1.75} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="text-sub text-ink">Bugungi davomat</h2>
            <p className="text-caption text-ink-600">Kim ishda, kim kelmadi: hozirgi holat.</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex min-h-8 items-center gap-1.5 rounded-pill bg-mist px-3 text-label text-ink-600">
            Faol ishda · <span className="tabular-nums text-ink">{day.open ?? 0}</span>
          </span>
          <span className="inline-flex min-h-8 items-center gap-1.5 rounded-pill bg-mist px-3 text-label text-ink-600">
            Kechikkan ·{" "}
            <span className="tabular-nums text-ink">
              {day.late_total ?? day.late ?? 0} ({formatMinutes(day.late_minutes ?? 0)})
            </span>
          </span>
          <span className="inline-flex min-h-8 items-center gap-1.5 rounded-pill bg-mist px-3 text-label text-ink-600">
            <Clock3 size={14} aria-hidden="true" />
            Jami ish vaqti ·{" "}
            <span className="tabular-nums text-ink">{formatMinutes(day.worked_minutes ?? 0)}</span>
          </span>
        </div>
      </div>
      <div className="mt-4">
        <AttendanceDonutChart
          compact
          title="Bugungi davomat"
          totalLabel="Jami xodim"
          emptyDescription="Faol xodimlar topilmadi."
          rows={[
            { key: "open", label: "Ishda", value: day.open ?? 0, color: "var(--indigo)" },
            {
              key: "on_time",
              label: "Vaqtida",
              value: day.on_time ?? 0,
              color: "var(--periwinkle)",
            },
            { key: "late", label: "Kechikkan", value: day.late ?? 0, color: "var(--ink-400)" },
            { key: "missing", label: "Kelmadi", value: day.missing ?? 0, color: "var(--ink)" },
            { key: "off", label: "Dam olish", value: day.off ?? 0, color: "var(--fog)" },
            {
              key: "expected",
              label: "Kutilmoqda",
              value: day.expected ?? 0,
              color: "var(--powder)",
            },
            {
              key: "pending",
              label: "Tekshiruvda",
              value: day.pending ?? 0,
              color: "var(--ink-300)",
            },
            {
              key: "unscheduled",
              label: "Smenasiz",
              value: day.unscheduled ?? 0,
              color: "var(--mist)",
            },
          ]}
        />
      </div>
    </Card>
  );
}
