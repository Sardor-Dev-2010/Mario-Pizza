/**Task dashboard with real counts and operational reports.*/

import { panelForRole } from "@/app/guards/panel";
import { useQuery } from "@tanstack/react-query";
import { Building2, ClipboardCheck, Store } from "lucide-react";

import { PageHeader } from "@/components/data-display";
import { Page, PageSection } from "@/components/layout/page";
import { StatusBadge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/feedback";
import { branchesApi } from "@/services/api/branches";
import { useAuthStore } from "@/stores/auth";
import { asRows } from "@/hooks";

import { TaskDashboardCards, TaskTable } from "../components/TaskComponents";
import { useTaskDashboard, useTasks } from "../hooks/tasks.queries";
import { useNavigate } from "react-router-dom";

export function TaskDashboardPage() {
  const role = useAuthStore((s) => s.user?.role);
  const dashboard = useTaskDashboard();
  const submitted = useTasks({ status: "SUBMITTED" });
  const branches = useQuery({
    queryKey: ["branches", "list"],
    queryFn: () => branchesApi.list({ is_active: true }),
  });
  const navigate = useNavigate();
  const panel = panelForRole(role);

  return (
    <Page>
      <PageHeader
        title="Vazifalar monitoringi"
        description="Filiallar bo‘yicha vazifa holati va tekshirish navbati."
      />
      <PageSection title="Ko‘rsatkichlar" description="Barcha filiallar bo‘yicha jamlanma.">
        {dashboard.isLoading && <LoadingState label="Vazifa ko‘rsatkichlari yuklanmoqda…" />}
        {dashboard.isError && (
          <ErrorState error={dashboard.error} onRetry={() => void dashboard.refetch()} />
        )}
        {dashboard.data && <TaskDashboardCards data={dashboard.data} />}
      </PageSection>
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <ClipboardCheck size={18} aria-hidden="true" className="text-ink-600" />
            <CardTitle>Tekshirish navbati</CardTitle>
          </div>
          {submitted.data && (
            <span className="text-caption tabular-nums text-ink-600">
              {submitted.data.count} ta vazifa
            </span>
          )}
        </CardHeader>
        <CardContent>
          {submitted.isError && (
            <ErrorState error={submitted.error} onRetry={() => void submitted.refetch()} />
          )}
          {!submitted.isError && (
            <TaskTable
              rows={submitted.data?.results ?? []}
              loading={submitted.isLoading}
              onOpen={(id) => navigate(`/${panel}/tasks/${id}`)}
            />
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Building2 size={18} aria-hidden="true" className="text-ink-600" />
            <CardTitle>Filiallar</CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          {branches.isError && (
            <ErrorState error={branches.error} onRetry={() => void branches.refetch()} />
          )}
          {!branches.isError && asRows(branches.data).length === 0 && (
            <EmptyState
              bare
              title="Filial yo‘q"
              description="Sizga filial biriktirilmagan."
              icon={<Store size={32} strokeWidth={1.75} aria-hidden="true" />}
            />
          )}
          {asRows(branches.data).length > 0 && (
            <ul className="divide-y divide-fog">
              {asRows(branches.data).map((branch) => (
                <li key={branch.id} className="flex items-center justify-between gap-3 py-3">
                  <span className="inline-flex items-center gap-2 text-base text-ink">
                    <Store size={16} aria-hidden="true" className="text-ink-400" />
                    {branch.name}
                  </span>
                  <StatusBadge tone={role === "EMPLOYEE" ? "off" : "info"}>
                    {role === "EMPLOYEE" ? "ko‘rish cheklangan" : "boshqaruv ruxsati"}
                  </StatusBadge>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </Page>
  );
}
