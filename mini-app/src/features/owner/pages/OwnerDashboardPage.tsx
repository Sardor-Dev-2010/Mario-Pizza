/**OWNER dashboard: global business overview from real analytics data only.*/

import { Button } from "@/components/ui/button";
import {
  Banknote,
  Building2,
  CheckCheck,
  Clock3,
  TrendingUp,
  UserRound,
  Users,
  Wallet,
} from "lucide-react";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { PageHeader } from "@/components/data-display";
import { Page, PageSection } from "@/components/layout/page";
import { Card, CardContent, CardHeader, CardTitle, StatCard } from "@/components/ui/card";
import { ErrorState, LoadingState } from "@/components/ui/feedback";
import { Tabs } from "@/components/ui/tabs";
import { analyticsApi } from "@/features/analytics/api/analytics.api";
import { TodayAttendance } from "@/features/analytics/components/TodayAttendance";
import { AttendanceDonutChart, StatusChart } from "@/features/analytics/components/AnalyticsShared";
import { employeeApi } from "@/features/employees/api/employee.api";
import { EmployeeStatistics } from "@/features/analytics/components/EmployeeStatistics";
import { asRows } from "@/hooks";
import { branchesApi } from "@/services/api/branches";
import { reportsApi } from "@/services/api/reports";
import { formatMoney, monthBounds, todayIso, EMPTY_TEXT } from "@/utils/format";

const MONTHS = [
  "yanvar",
  "fevral",
  "mart",
  "aprel",
  "may",
  "iyun",
  "iyul",
  "avgust",
  "sentabr",
  "oktabr",
  "noyabr",
  "dekabr",
];

/**Human period label, e.g. "1 – 13 dekabr 2026". */
function periodLabel(fromIso: string, toIso: string): string {
  const from = new Date(`${fromIso}T00:00:00`);
  const to = new Date(`${toIso}T00:00:00`);
  const start = `${from.getDate()} ${MONTHS[from.getMonth()]}`;
  const end = `${to.getDate()} ${MONTHS[to.getMonth()]}`;
  return `${start} – ${end} ${to.getFullYear()}`;
}

type DashboardView = "today" | "month";

export function OwnerDashboardPage() {
  const bounds = monthBounds();
  const params = { date_from: bounds.from, date_to: todayIso() };
  const [view, setView] = useState<DashboardView>("today");
  const overview = useQuery({
    queryKey: ["analytics", "overview", params],
    queryFn: () => analyticsApi.overview(params),
  });
  const workforce = useQuery({
    queryKey: ["analytics", "workforce", params],
    queryFn: () => analyticsApi.workforce(params),
  });
  const payroll = useQuery({
    queryKey: ["analytics", "compensation", params],
    queryFn: () => analyticsApi.compensation(params),
  });
  const tasks = useQuery({
    queryKey: ["analytics", "tasks", params],
    queryFn: () => analyticsApi.tasks(params),
  });
  const managers = useQuery({
    queryKey: ["owner", "managers"],
    queryFn: () => employeeApi.list({ role: "MANAGER", page_size: 1 }),
  });
  const today = useQuery({
    queryKey: ["owner", "attendance-today", todayIso()],
    queryFn: () => reportsApi.teamDay(todayIso()),
    refetchInterval: 60000,
  });
  const branchDirectory = useQuery({
    queryKey: ["branches", "list", { is_active: true }],
    queryFn: () => branchesApi.list({ is_active: true }),
  });

  if (overview.isLoading) return <LoadingState label="Biznes ko‘rsatkichlari yuklanmoqda…" />;
  if (overview.isError)
    return <ErrorState error={overview.error} onRetry={() => void overview.refetch()} />;

  const activeBranches = asRows(branchDirectory.data).filter((branch) => branch.is_active);
  const totalBranches = asRows(branchDirectory.data).length;
  const rate = overview.data?.approval_rate;
  const completion = tasks.data?.completion_rate;
  const overdue = overview.data?.overdue_tasks ?? 0;

  return (
    <Page>
      <PageHeader
        title="Jamoa nazorati"
        description={`Barcha filiallar · ${periodLabel(bounds.from, todayIso())}`}
      />
      {(workforce.isError ||
        managers.isError ||
        payroll.isError ||
        tasks.isError ||
        overview.isError) && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-input border border-powder bg-mist px-4 py-3 text-label text-ink-600"
        >
          <span>Ba’zi ko‘rsatkichlar yuklanmadi. Ular 0 deb ko‘rsatilmoqda.</span>
          <Button
            variant="secondary"
            onClick={() => {
              void workforce.refetch();
              void managers.refetch();
              void payroll.refetch();
              void tasks.refetch();
              void overview.refetch();
            }}
          >
            Qaytadan yuklash
          </Button>
        </div>
      )}
      <Tabs
        idPrefix="owner-dash"
        ariaLabel="Bosh sahifa davri"
        value={view}
        onChange={(next) => setView(next as DashboardView)}
        items={[
          { value: "today", label: "Bugun" },
          { value: "month", label: "Oylik ko‘rsatkichlar" },
        ]}
        className="w-fit"
      />

      <div
        role="tabpanel"
        id={`owner-dash-panel-${view}`}
        aria-labelledby={`owner-dash-tab-${view}`}
        className="space-y-6"
      >
        {view === "today" ? (
          <>
            {today.isLoading ? (
              <LoadingState label="Bugungi davomat yuklanmoqda…" />
            ) : today.isError ? (
              <ErrorState error={today.error} onRetry={() => void today.refetch()} />
            ) : (
              <TodayAttendance rows={today.data?.rows ?? []} />
            )}
            <EmployeeStatistics />
          </>
        ) : (
          <>
            <PageSection title="Jamoa" description="Xodimlar va tasdiqlash ko‘rsatkichlari.">
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <StatCard
                  label="Jami xodimlar"
                  value={overview.data?.employees ?? 0}
                  icon={<Users size={16} aria-hidden="true" />}
                />
                <StatCard
                  label="Faol xodimlar"
                  value={overview.data?.active_employees ?? 0}
                  hint={`Yangi: ${workforce.data?.new_hires ?? 0}`}
                  icon={<UserRound size={16} aria-hidden="true" />}
                />
                <StatCard
                  label="Tasdiqlash foizi"
                  value={rate == null ? EMPTY_TEXT : `${rate}%`}
                  icon={<CheckCheck size={16} aria-hidden="true" />}
                />
                <StatCard
                  label="Muddati o‘tgan vazifa"
                  value={overdue}
                  tone={overdue > 0 ? "absent" : "neutral"}
                  icon={<Clock3 size={16} aria-hidden="true" />}
                />
              </div>
            </PageSection>

            <PageSection title="Filiallar" description="Tashkilot qamrovi va jamoa sig‘imi.">
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <StatCard
                  label="Jami filiallar"
                  value={totalBranches}
                  icon={<Building2 size={16} aria-hidden="true" />}
                />
                <StatCard
                  label="Faol filiallar"
                  value={activeBranches.length}
                  icon={<Building2 size={16} aria-hidden="true" />}
                />
                <StatCard
                  label="Faol menejerlar"
                  value={managers.isError ? EMPTY_TEXT : (managers.data?.count ?? 0)}
                  icon={<UserRound size={16} aria-hidden="true" />}
                />
                <StatCard
                  label="Vazifa bajarilishi"
                  value={completion == null ? EMPTY_TEXT : `${completion}%`}
                  icon={<TrendingUp size={16} aria-hidden="true" />}
                />
              </div>
            </PageSection>

            <PageSection
              title="Diagrammalar"
              description="Oy bo‘yicha taqsimot: vazifalar va xodimlar tarkibi."
            >
              <div className="grid gap-4 lg:grid-cols-2">
                <Card>
                  <CardHeader>
                    <CardTitle>Vazifalar holati</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <StatusChart rows={tasks.data?.status_rows ?? []} title="Vazifalar holati" />
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader>
                    <CardTitle>Xodimlar tarkibi</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <AttendanceDonutChart
                      compact
                      title="Xodimlar tarkibi"
                      totalLabel="Jami xodim"
                      emptyDescription="Xodim ma’lumoti topilmadi."
                      rows={[
                        {
                          key: "active",
                          label: "Faol",
                          value: overview.data?.active_employees ?? 0,
                          color: "var(--indigo)",
                        },
                        {
                          key: "inactive",
                          label: "Nofaol",
                          value: Math.max(
                            0,
                            (overview.data?.employees ?? 0) -
                              (overview.data?.active_employees ?? 0),
                          ),
                          color: "var(--ink-300)",
                        },
                      ]}
                    />
                  </CardContent>
                </Card>
              </div>
            </PageSection>

            <PageSection title="Moliya" description="Tasdiqlangan oylik davrlari bo‘yicha.">
              {payroll.isError ? (
                <ErrorState error={payroll.error} onRetry={() => void payroll.refetch()} />
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                    <StatCard
                      label="Tasdiqlangan jami"
                      value={formatMoney(payroll.data?.gross)}
                      icon={<Wallet size={16} aria-hidden="true" />}
                    />
                    <StatCard
                      label="To‘lanadigan"
                      value={formatMoney(payroll.data?.net)}
                      icon={<Banknote size={16} aria-hidden="true" />}
                    />
                    <StatCard
                      label="Mukofotlar"
                      value={formatMoney(payroll.data?.bonuses)}
                      icon={<TrendingUp size={16} aria-hidden="true" />}
                    />
                    <StatCard
                      label="Chegirmalar"
                      value={formatMoney(payroll.data?.deductions)}
                      icon={<Banknote size={16} aria-hidden="true" />}
                    />
                  </div>
                  <p className="text-caption text-ink-600">
                    Faqat tasdiqlangan va yopilgan oylik davrlari hisobga olingan.
                  </p>
                </>
              )}
            </PageSection>
          </>
        )}
      </div>
    </Page>
  );
}
