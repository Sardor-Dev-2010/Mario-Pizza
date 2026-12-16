/**Analytics overview page: cross-domain KPIs, one attendance trend and employee statistics.*/

import {
  AlertTriangle,
  CalendarCheck2,
  CheckCheck,
  Clock3,
  Hourglass,
  ListTodo,
  Timer,
  UserCheck,
  Users,
  XCircle,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";

import { PageHeader } from "@/components/data-display";
import { Page, PageSection } from "@/components/layout/page";
import { StatCard } from "@/components/ui/card";
import { EmptyState, ErrorState } from "@/components/ui/feedback";
import { reportsApi } from "@/services/api/reports";

import {
  AnalyticsChartCard,
  AnalyticsFilters,
  AnalyticsLoading,
  AttendanceTrendChart,
  RateCard,
} from "../components/AnalyticsShared";
import { useAnalyticsFilters } from "../hooks/useAnalyticsFilters";
import { useAnalyticsOverview } from "../hooks/analytics.queries";

export function AnalyticsOverviewPage() {
  const [filters, setFilters] = useAnalyticsFilters();
  const overview = useAnalyticsOverview(filters);
  const attendanceReport = useQuery({
    queryKey: ["analytics", "employee-statistics-report", filters],
    queryFn: () => reportsApi.attendance(filters),
  });

  const attendanceRows = attendanceReport.data?.rows ?? [];
  const open = attendanceRows.reduce((sum, row) => sum + (row.open ?? 0), 0);
  const present = attendanceRows.reduce((sum, row) => sum + row.present, 0);
  const late = attendanceRows.reduce((sum, row) => sum + row.late, 0);
  const absent = attendanceRows.reduce((sum, row) => sum + row.absent, 0);
  const pending = attendanceRows.reduce((sum, row) => sum + row.pending, 0);
  const onTime = Math.max(present - late, 0);

  return (
    <Page>
      <PageHeader
        title="Analitika"
        description="Real operatsion ma’lumotlardan hisoblangan ko‘rsatkichlar."
      />
      <AnalyticsFilters params={filters} onChange={setFilters} />

      {overview.isLoading && <AnalyticsLoading cards={4} charts={1} />}
      {overview.isError && (
        <ErrorState error={overview.error} onRetry={() => void overview.refetch()} />
      )}
      {overview.data && (
        <>
          <PageSection title="Xodimlar" description="Jamoa hajmi va faolligi.">
            <div className="grid grid-cols-2 gap-3">
              <StatCard
                label="Jami xodimlar"
                value={overview.data.employees}
                icon={<Users size={16} aria-hidden="true" />}
                hint={`Faol: ${overview.data.active_employees} · Nofaol: ${Math.max(
                  overview.data.employees - overview.data.active_employees,
                  0,
                )}`}
              />
              <StatCard
                label="Faol xodimlar"
                value={overview.data.active_employees}
                icon={<UserCheck size={16} aria-hidden="true" />}
                hint="Hozirda faol hisoblanadi."
              />
            </div>
          </PageSection>

          <PageSection
            title="Davomat"
            description="Tanlangan davrdagi kelish, kechikish va tasdiqlash."
          >
            {attendanceReport.isLoading ? (
              <AnalyticsLoading cards={4} charts={0} />
            ) : attendanceReport.isError ? (
              <ErrorState
                error={attendanceReport.error}
                onRetry={() => void attendanceReport.refetch()}
              />
            ) : (
              <>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                  <StatCard
                    label="Davomat yozuvlari"
                    value={overview.data.attendance_records}
                    icon={<CalendarCheck2 size={16} aria-hidden="true" />}
                  />
                  <StatCard
                    label="Ochiq smenalar"
                    value={open}
                    icon={<Clock3 size={16} aria-hidden="true" />}
                  />
                  <StatCard
                    label="Ishga vaqtida kelganlar"
                    value={onTime}
                    tone="present"
                    icon={<CheckCheck size={16} aria-hidden="true" />}
                  />
                  <StatCard
                    label="Ishga kech qolgan"
                    value={late}
                    tone="late"
                    neutral={late === 0}
                    icon={<Clock3 size={16} aria-hidden="true" />}
                  />
                  <StatCard
                    label="Rad etilgan"
                    value={absent}
                    tone="absent"
                    neutral={absent === 0}
                    icon={<XCircle size={16} aria-hidden="true" />}
                  />
                  <StatCard
                    label="Tasdiq kutilmoqda"
                    value={pending}
                    icon={<Hourglass size={16} aria-hidden="true" />}
                  />
                  <RateCard
                    label="Tasdiqlash foizi"
                    value={overview.data.approval_rate}
                    hint="Tasdiqlangan davomat yozuvlari ulushi."
                  />
                </div>
                {/* One chart only: the donut repeated the six KPI numbers above and the task
                chart repeated the task KPIs; the trend is the only unique series. */}
                <AnalyticsChartCard
                  title="Davomat tendensiyasi"
                  description="Kunlik kelganlar, kechikkanlar va rad etilganlar."
                >
                  {attendanceRows.length ? (
                    <AttendanceTrendChart rows={attendanceRows} />
                  ) : (
                    <EmptyState
                      bare
                      title="Tendensiya yo‘q"
                      description="Tanlangan davrda yozuv topilmadi."
                    />
                  )}
                </AnalyticsChartCard>
              </>
            )}
          </PageSection>

          <PageSection title="Vazifalar" description="Vazifa hajmi va bajarilish sifati.">
            <div className="grid gap-3 sm:grid-cols-3">
              <StatCard
                label="Jami vazifa"
                value={overview.data.tasks}
                icon={<ListTodo size={16} aria-hidden="true" />}
              />
              <RateCard
                label="Bajarish foizi"
                value={overview.data.completion_rate}
                hint="Bajarilgan vazifalar ulushi."
              />
              <StatCard
                label="Muddati o‘tgan vazifa"
                value={overview.data.overdue_tasks}
                tone={overview.data.overdue_tasks > 0 ? "absent" : "neutral"}
                icon={
                  overview.data.overdue_tasks > 0 ? (
                    <AlertTriangle size={16} aria-hidden="true" />
                  ) : (
                    <Timer size={16} aria-hidden="true" />
                  )
                }
                hint={
                  overview.data.overdue_tasks > 0
                    ? "Muddatidan o‘tgan vazifalar bor."
                    : "Muddati o‘tgan vazifa yo‘q."
                }
              />
            </div>
          </PageSection>
        </>
      )}
    </Page>
  );
}
